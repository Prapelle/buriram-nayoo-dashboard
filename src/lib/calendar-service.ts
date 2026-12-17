/**
 * ปฏิทินบริษัท (ระบบทีม เฟส 5A, 10/12/2026) — บริการฝั่ง Server
 * สิทธิ์ (ตรวจที่นี่ทุกฟังก์ชัน):
 * - สร้างนัด / แท็กคน = ทุก Role ยกเว้น Observer · แก้ / ยกเลิก = คนสร้าง และ Super Admin
 * - นัด "เฉพาะคนที่ถูกแท็ก" = คนที่ถูกแท็ก คนสร้าง Super Admin
 * - โน้ต = เขียน/แก้/ลบได้เฉพาะเจ้าของ · Super Admin อ่านอย่างเดียว · คนอื่นไม่เห็น (รวม Admin)
 * - นัดลูกค้าฝ่ายขาย (วันติดต่อครั้งถัดไปใน Kanban) = เจ้าของการ์ด และ Super Admin เท่านั้น
 * ไม่สร้างข้อมูลซ้ำ: การ์ด Content อ่านจากบอร์ดเดิม · โน้ตใช้ตาราง CAL_NOTES ที่เดียว (Production Calendar ใช้ตารางเดียวกัน)
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { logError } from "./log";
import { notify, emailsOfStaff } from "./notify-service";
import { cardHref, devHref, leadHref, type NotifInput } from "./notify";
import { CAL_ATTENDEE_COLUMNS, CAL_ATTENDEES_TAB, CAL_EVENT_COLUMNS, CAL_EVENTS_TAB, CAL_NOTE_COLUMNS, CAL_NOTES_TAB } from "./calendar-schema";
import {
  addDays, bkkMs, changedFields, dayOf, dueNotes, dueReminders, expandGroups, filterItems, isDay, isEventId, lc, LAYERS, newEventId, todayBkk,
  validateEvent, validateNote, whenText, yes, noteAudience, splitEmails, NOTE_VISIBILITY, type CalItem, type Layer, type Row,
  minutesText,
} from "./calendar";
import { MEETING_TASKS_TAB, MEETINGS_TAB } from "./meetings-schema";
import { PLAN_TASKS_TAB, PLANS_TAB } from "./plans-schema";
import { parseJson, planHref } from "./plans";
import { OO_TAB } from "./one-on-one-schema";
import { devNeedsNext, leadNeedsNext } from "./next-contact";
import { SELL_NEEDS } from "./lead-options";
import { parsePositions, staffNameOf } from "./perf";
import { normRole } from "./roles";
import { atomicWrite, readTabs, toRow, type AtomicOp } from "./sheets";
import { cancelEvent as gcalCancel, gcalEnabled, insertEvent as gcalInsert, patchEvent as gcalPatch, type GEvent } from "./gcal";

export class CalendarError extends Error {
  constructor(public status: number, message: string, public code: string, public fields?: Record<string, string>) { super(message); }
}
type Tab = { headers: string[]; rows: Row[] };
type V = { email: string; role: string };
const isActive = (v: unknown) => ["TRUE", "1", "YES"].includes(String(v ?? "").toUpperCase());
const isSuper = (v: V) => normRole(v.role) === "super_admin";
const canWrite = (v: V) => !!normRole(v.role) && normRole(v.role) !== "observer";
export const eventHref = (id: string) => `/calendar?event=${encodeURIComponent(id)}`;
const COLS: Record<string, string[]> = { [CAL_EVENTS_TAB]: CAL_EVENT_COLUMNS, [CAL_ATTENDEES_TAB]: CAL_ATTENDEE_COLUMNS, [CAL_NOTES_TAB]: CAL_NOTE_COLUMNS };

async function load(extra: string[] = []): Promise<Record<string, Tab>> {
  if (!(await getD1())) throw new CalendarError(409, "ปฏิทินต้องใช้ฐานข้อมูล D1 — ผูก D1 (binding DB) แล้ว Deploy ใหม่", "NO_D1");
  const t = await readTabs([...Object.keys(COLS), "APP_USERS", "PERF_POSITIONS", ...extra]);
  for (const [n, h] of Object.entries(COLS)) if (!t[n].headers.length) t[n] = { headers: h, rows: [] };
  return t;
}
async function opt(name: string): Promise<Row[]> { try { return (await readTabs([name]))[name]?.rows ?? []; } catch { return []; } }
const activeUsers = (t: Record<string, Tab>) => t.APP_USERS.rows.filter((u) => u.email && isActive(u.active));
/** คนที่แท็กได้ = ผู้ใช้ที่ใช้งานอยู่ ยกเว้น Observer */
const taggable = (t: Record<string, Tab>) => activeUsers(t).filter((u) => normRole(u.role) !== "observer").map((u) => lc(u.email));
const nameOf = (t: Record<string, Tab>) => (e: string) => { const u = t.APP_USERS.rows.find((x) => lc(x.email) === lc(e)); return u ? staffNameOf(u) : e.split("@")[0]; };
const positionsMap = (t: Record<string, Tab>) => new Map(t.PERF_POSITIONS.rows.filter((r) => r.user_email).map((r) => [lc(r.user_email), parsePositions(r.positions)]));
const attendeesOf = (t: Record<string, Tab>, id: string) => t[CAL_ATTENDEES_TAB].rows.filter((a) => a.event_id === id && a.user_email);
const canSeeEvent = (v: V, ev: Row, att: Row[]) => isSuper(v) || ev.visibility !== "attendees" || lc(ev.created_by) === lc(v.email) || att.some((a) => lc(a.user_email) === lc(v.email));
const canEditEvent = (v: V, ev: Row) => isSuper(v) || lc(ev.created_by) === lc(v.email);

// ── รายการในปฏิทิน ──
const inRange = (start: string, end: string, from: string, to: string) => !!start && dayOf(start) <= to && dayOf(end || start) >= from;

export async function calendarFeed(viewer: V, q: { from?: string; to?: string; view?: string; as?: string; layers?: string }) {
  const from = String(q.from ?? ""), to = String(q.to ?? "");
  if (!isDay(from) || !isDay(to) || to < from || bkkMs(to) - bkkMs(from) > 100 * 864e5) throw new CalendarError(422, "ช่วงวันที่ไม่ถูกต้อง (ไม่เกิน 100 วัน)", "VALIDATION");
  const layers = (q.layers ? q.layers.split(",") : [...LAYERS]).filter((l): l is Layer => (LAYERS as readonly string[]).includes(l));
  const want = new Set(layers);
  // ความเร็ว (11/12/2026): อ่านทุกตารางที่ชั้นที่เลือกใช้ในรอบเดียว + งาน Production / อีเวนต์บริษัท พร้อมกัน (เดิมอ่านต่อกันทีละชั้น ~7 รอบ)
  const extra = [...(want.has("meeting") ? [MEETING_TASKS_TAB, MEETINGS_TAB] : []), ...(want.has("plan") ? [PLAN_TASKS_TAB, PLANS_TAB] : []), ...(want.has("oo") ? [OO_TAB] : []), ...(want.has("client") ? ["LEADS", "DEVELOPERS"] : [])];
  const boardP = want.has("production") ? import("./content-service").then((m) => m.getBoard()).catch((e) => { logError("calendar.production", e); return null; }) : Promise.resolve(null);
  const companyP = want.has("company") ? import("./account-service").then((m) => m.companyEvents()).catch((e) => { logError("calendar.company", e); return []; }) : Promise.resolve([]);
  const t = await load(extra).catch(async () => { // ตารางเสริมบางตัวยังไม่มี → อ่านตารางหลัก แล้วตารางเสริมทีละตัว (ไม่มี = ว่าง)
    const base = await load(), more = await Promise.all(extra.map(opt));
    extra.forEach((n, i) => { base[n] = { headers: [], rows: more[i] }; });
    return base;
  });
  const rowsOf = (n: string) => t[n]?.rows ?? [];
  const name = nameOf(t), users = activeUsers(t), items: CalItem[] = [];
  const me = lc(viewer.email), superA = isSuper(viewer);

  if (want.has("event")) {
    for (const ev of t[CAL_EVENTS_TAB].rows) {
      if (!ev.event_id || !inRange(ev.start_at, ev.end_at, from, to)) continue;
      const att = attendeesOf(t, ev.event_id).map((a) => lc(a.user_email));
      items.push({ id: ev.event_id, layer: "event", title: ev.title, start: ev.start_at, end: ev.end_at, all_day: yes(ev.all_day), href: eventHref(ev.event_id), done: false, cancelled: ev.status === "cancelled",
        involved: [...new Set([...att, lc(ev.created_by)])], visibleTo: ev.visibility === "attendees" ? [...new Set([...att, lc(ev.created_by)])] : null,
        sub: [ev.kind, ev.location].filter(Boolean).join(" · "), meta: { kind: ev.kind, location: ev.location, meet_url: ev.meet_url, attendees: String(att.length) } });
    }
  }
  if (want.has("company")) {
    // อีเวนต์บริษัท (Top deal / Home expo / Celebrate night): จาก ตั้งค่า → รายการอีเวนต์ (ที่ใส่วันจัดงานแล้ว) · ทุกคนเห็น · นับเป็น "ของฉัน" ของทุกคน
    const everyone = users.map((u) => lc(u.email));
    for (const ce of await companyP) {
      if (!inRange(ce.start, ce.end, from, to)) continue;
      items.push({ id: `company:${ce.name}`, layer: "company", title: ce.name, start: ce.start, end: ce.end, all_day: true, href: "", done: false, involved: everyone, visibleTo: null, sub: ce.location, meta: { location: ce.location } });
    }
  }
  if (want.has("note")) {
    for (const n of t[CAL_NOTES_TAB].rows) {
      if (!n.note_id || !inRange(n.note_date, n.note_date, from, to)) continue;
      const o = lc(n.owner_email), aud = noteAudience(n), vis = n.visibility || "private";
      // แชร์โน้ต (11/12/2026): คนที่ถูกแชร์เห็นใน "ของฉัน" ด้วย · ทั้งบริษัท = ทุกคนเห็น (ไม่นับเป็น "ของฉัน")
      items.push({ id: n.note_id, layer: "note", title: n.text, start: n.note_time ? `${n.note_date}T${n.note_time}` : n.note_date, end: "", all_day: !n.note_time, href: "", done: yes(n.done),
        involved: aud ?? [o], visibleTo: aud, sub: o === me ? (vis === "private" ? "" : `แชร์: ${vis === "company" ? "ทั้งบริษัท" : (aud ?? []).filter((e) => e !== o).map(name).join(", ")}`) : `โน้ตของ ${name(o)}`,
        meta: { owner: o, remind_at: n.remind_at, source: n.source, visibility: vis, shared_with: vis === "people" ? splitEmails(n.shared_with).join(",") : "" } });
    }
  }
  if (want.has("meeting")) {
    const tasks = rowsOf(MEETING_TASKS_TAB), meetings = rowsOf(MEETINGS_TAB);
    const mBy = new Map(meetings.filter((m) => m.meeting_id).map((m) => [m.meeting_id, m.title]));
    for (const x of tasks) {
      if (!x.task_id || !mBy.has(x.meeting_id) || !inRange(x.due_date, x.due_date, from, to)) continue;
      items.push({ id: x.task_id, layer: "meeting", title: x.what, start: x.due_date, end: "", all_day: true, href: `/meetings?id=${encodeURIComponent(x.meeting_id)}`, done: x.status === "เสร็จ",
        involved: [lc(x.assignee)], visibleTo: null, sub: `${name(x.assignee)} · ${mBy.get(x.meeting_id)}` });
    }
  }
  // แผนงาน (17/12/2026): งานย่อยตามวันกำหนด + ช่วงเฟส (ทั้งวัน) · ทุกคนเห็น · "ของฉัน" = คนรับผิดชอบงาน / สมาชิกแผน
  if (want.has("plan")) {
    const plans = rowsOf(PLANS_TAB).filter((p) => p.plan_id && p.status !== "ยกเลิก");
    const pBy = new Map(plans.map((p) => [p.plan_id, p]));
    for (const x of rowsOf(PLAN_TASKS_TAB)) {
      const p = pBy.get(x.plan_id);
      if (!x.task_id || !p || !inRange(x.due_date, x.due_date, from, to)) continue;
      items.push({ id: x.task_id, layer: "plan", title: x.title, start: x.due_date, end: "", all_day: true, href: planHref(p.plan_id), done: x.status === "เสร็จ",
        involved: [lc(x.assignee)], visibleTo: null, sub: `${name(x.assignee)} · ${p.name}` });
    }
    for (const p of plans) {
      const members = parseJson<string[]>(p.members, []).map(lc);
      for (const [i, ph] of parseJson<{ name: string; start: string; end: string }[]>(p.phases, []).entries()) {
        if (!isDay(ph.start) || !isDay(ph.end) || !inRange(ph.start, ph.end, from, to)) continue;
        items.push({ id: `phase:${p.plan_id}:${i}`, layer: "plan", title: `${p.name}: ${ph.name}`, start: ph.start, end: ph.end, all_day: true, href: planHref(p.plan_id), done: p.status === "เสร็จ",
          involved: members, visibleTo: null, sub: "เฟสของแผนงาน" });
      }
    }
  }
  if (want.has("oo")) {
    for (const r of rowsOf(OO_TAB)) {
      if (!r.oo_id || !r.meeting_date || !inRange(r.meeting_date, r.meeting_date, from, to)) continue;
      const u = lc(r.user_email);
      items.push({ id: r.oo_id, layer: "oo", title: `1:1 ${name(u)}`, start: r.meeting_date, end: "", all_day: true, href: `/people/${encodeURIComponent(u)}?tab=1on1&month=${r.month}`, done: r.status === "done", involved: [u], visibleTo: [u] });
    }
  }
  if (want.has("client")) {
    const leads = rowsOf("LEADS"), devs = rowsOf("DEVELOPERS");
    const owners = (staff: string, fallback?: string) => { const e = emailsOfStaff(users, staff); return e.length ? e : fallback ? [lc(fallback)] : []; };
    for (const l of leads) {
      const d = dayOf(l.next_follow_up_at ?? "");
      if (!l.lead_id || !d || d < from || d > to || !leadNeedsNext(l)) continue;
      const own = owners(l.staff, l.owner_email);
      const side = SELL_NEEDS.includes(l.need ?? "") ? "คนต้องการขาย" : "คนต้องการซื้อ";
      items.push({ id: `lead:${l.lead_id}`, layer: "client", title: l.customer_name || l.lead_code || "ลูกค้า", start: d, end: "", all_day: true, href: leadHref(l.lead_id), done: false, involved: own, visibleTo: own, sub: `${side}${l.staff ? ` · ${l.staff}` : ""}` });
    }
    for (const x of devs) {
      const d = dayOf(x.next_follow_up_at ?? "");
      if (!x.developer_id || !d || d < from || d > to || !devNeedsNext(x.status) || (x.kind && x.kind !== "home_builder" && x.kind !== "developer")) continue;
      const own = owners(x.staff);
      items.push({ id: `dev:${x.developer_id}`, layer: "client", title: x.company_name || x.project_main || x.dev_code, start: d, end: "", all_day: true, href: devHref(x.developer_id, x.kind), done: false, involved: own, visibleTo: own, sub: `${x.kind === "home_builder" ? "Sale home builder" : "Sale developer"}${x.staff ? ` · ${x.staff}` : ""}` });
    }
  }
  if (want.has("production")) {
    const board = await boardP;
    if (board) {
      for (const c of board.cards as unknown as (Row & { wait: { planned_eff: string }; members: { email: string }[] })[]) {
        const d = c.published_at ? dayOf(c.published_at) : c.wait?.planned_eff || c.planned_date || "";
        if (!d || d < from || d > to) continue;
        items.push({ id: `card:${c.card_id}`, layer: "production", title: c.title, start: d, end: "", all_day: true, href: cardHref(c.card_id), done: !!c.published_at,
          involved: [...new Set((c.members ?? []).map((m) => lc(m.email)))], visibleTo: null, sub: `${c.card_code} · ${c.stage}` });
      }
    }
  }
  const view = q.view === "mine" ? "mine" : "all";
  const shown = filterItems(items, { me, superAdmin: superA, view, as: q.as, layers });
  return {
    from, to, today: todayBkk(), me, canWrite: canWrite(viewer), superAdmin: superA, gcalEnabled: gcalEnabled(),
    // ตัวเลือก "ดูของ" เฉพาะ Super Admin · ผู้ใช้ที่แท็กได้ (ฟอร์มนัด) · ไม่ส่งข้อมูลภายในอื่น
    people: superA ? users.map((u) => ({ email: lc(u.email), name: staffNameOf(u) })).sort((a, b) => a.name.localeCompare(b.name, "th")) : [],
    taggable: taggable(t).map((e) => ({ email: e, name: name(e) })).sort((a, b) => a.name.localeCompare(b.name, "th")),
    items: shown.map(({ involved, visibleTo: _v, ...i }) => ({ ...i, mine: involved.includes(q.as && superA ? lc(q.as) : me) })),
  };
}

// ── นัดหมาย ──
export async function getEvent(viewer: V, id: string) {
  const t = await load(), ev = t[CAL_EVENTS_TAB].rows.find((x) => x.event_id === id);
  const att = ev ? attendeesOf(t, id) : [];
  if (!ev || !canSeeEvent(viewer, ev, att)) throw new CalendarError(404, "ไม่พบนัดนี้", "NOT_FOUND");
  const name = nameOf(t);
  return { event: { ...Object.fromEntries(CAL_EVENT_COLUMNS.map((c) => [c, ev[c] ?? ""])), all_day: yes(ev.all_day), creator_name: name(ev.created_by) },
    attendees: att.map((a) => ({ email: lc(a.user_email), name: name(a.user_email) })), canEdit: canEditEvent(viewer, ev) };
}

type Pending = NotifInput;
/** opts (เฟส 5C): eventId กำหนดเอง (จาก request_id ของ LILY) · link_type / link_id = ที่มาของนัด */
export async function saveEvent(viewer: V, input: Record<string, unknown>, idRaw?: string, opts?: { eventId?: string; linkType?: string; linkId?: string }) {
  if (!canWrite(viewer)) throw new CalendarError(403, "Observer สร้างหรือแก้นัดไม่ได้", "FORBIDDEN");
  const val = validateEvent(input);
  if (!val.ok) throw new CalendarError(422, "ข้อมูลไม่ครบหรือไม่ถูกต้อง กรุณาตรวจช่องที่ระบุ", "VALIDATION", val.errors);
  const v = val.v, t = await load(), id = String(idRaw ?? "");
  const prev = id ? t[CAL_EVENTS_TAB].rows.find((x) => x.event_id === id) : undefined;
  if (id && (!prev || !canSeeEvent(viewer, prev, attendeesOf(t, id)))) throw new CalendarError(404, "ไม่พบนัดนี้", "NOT_FOUND");
  if (prev && !canEditEvent(viewer, prev)) throw new CalendarError(403, "แก้นัดได้เฉพาะคนสร้างและผู้บริหาร", "FORBIDDEN");
  if (prev?.status === "cancelled") throw new CalendarError(409, "นัดนี้ถูกยกเลิกแล้ว", "CANCELLED");
  const useG = gcalEnabled();
  const members = taggable(t), memberSet = new Set(members);
  if (v.attendees.some((e) => !memberSet.has(e))) throw new CalendarError(422, "คนที่แท็กต้องเป็นผู้ใช้ในระบบ", "VALIDATION", { attendees: "มีคนที่ไม่อยู่ในระบบ" });
  const att = [...new Set([...v.attendees, ...expandGroups(v.groups, members, positionsMap(t))])];
  const now = new Date().toISOString(), actor = lc(viewer.email), eventId = prev?.event_id ?? (opts?.eventId && isEventId(opts.eventId) ? opts.eventId : newEventId());
  const rec: Row = { ...Object.fromEntries(CAL_EVENT_COLUMNS.map((c) => [c, ""])), ...(prev ?? {}), event_id: eventId, title: v.title, kind: v.kind, all_day: v.all_day ? "y" : "n", start_at: v.start_at, end_at: v.end_at,
    location: v.location, detail: v.detail, visibility: v.visibility, online: useG && v.online ? "y" : "n", meet_url: v.meet_url,
    // Google: ติ๊กส่งเชิญ = pending (ซิงก์ต่อด้านล่าง) · ไม่ติ๊ก = off · ไม่มี Secret = off เสมอ
    gcal_sync: useG && v.invite_google ? "pending" : "off", status: "active",
    created_by: prev?.created_by || actor, created_at: prev?.created_at || now, updated_by: actor, updated_at: now, remind_minutes: String(v.remind_minutes),
    ...(opts?.linkType ? { link_type: opts.linkType, link_id: opts.linkId ?? "" } : {}) };
  const before = prev ? attendeesOf(t, eventId) : [];
  const oldSet = new Map(before.map((a) => [lc(a.user_email), a]));
  const changed = prev ? changedFields(prev, rec) : [];
  const timeChanged = changed.includes("วันเวลา") || (prev?.remind_minutes ?? "") !== rec.remind_minutes;
  const attRows: Row[] = att.map((e) => {
    const o = oldSet.get(e);
    return { event_id: eventId, user_email: e, added_by: o?.added_by || actor, added_at: o?.added_at || now, notified_at: o?.notified_at || (e === actor ? "" : now),
      remind_morning_at: timeChanged ? "" : o?.remind_morning_at ?? "", remind_before_at: timeChanged ? "" : o?.remind_before_at ?? "" };
  });
  const H = t[CAL_EVENTS_TAB].headers, AH = t[CAL_ATTENDEES_TAB].headers;
  const ops: AtomicOp[] = [
    prev ? { update: CAL_EVENTS_TAB, idCol: "event_id", id: eventId, values: toRow(H, rec) } : { insert: CAL_EVENTS_TAB, rows: [toRow(H, rec)] },
    ...(prev ? [{ deleteWhere: CAL_ATTENDEES_TAB, col: "event_id", value: eventId } as AtomicOp] : []),
    ...(attRows.length ? [{ insert: CAL_ATTENDEES_TAB, rows: attRows.map((r) => toRow(AH, r)) } as AtomicOp] : []),
  ];
  await atomicWrite(ops);
  // Google Calendar (เฟส 5B): ส่งเชิญ/แก้/ยกเลิกในปฏิทินบริษัท ก่อนแจ้งเตือน (จะได้แนบลิงก์ Meet) · ล้มเหลว = นัดยังบันทึกปกติ gcal_sync=failed
  const prevMeet = rec.meet_url;
  if (useG && (rec.gcal_sync === "pending" || (prev && prev.gcal_sync && prev.gcal_sync !== "off"))) Object.assign(rec, await syncGoogle(t, rec, att, prev));
  if (rec.meet_url !== prevMeet && !changed.includes("ลิงก์ประชุม") && prev) changed.push("ลิงก์ประชุม");
  // แจ้งเตือน: ถูกแท็ก · นัดเปลี่ยนวันเวลา/สถานที่/ลิงก์ · ถูกเอาออก (แนบลิงก์ประชุมถ้ามี)
  const when = whenText(rec), meet = rec.meet_url ? ` · ${rec.meet_url}` : "", href = eventHref(eventId), items: Pending[] = [];
  const base = { kind: "calendar" as const, href, ref_type: "cal_event", ref_id: eventId };
  for (const e of att) if (!oldSet.has(e)) items.push({ ...base, to: e, title: `นัด: ${rec.title}`.slice(0, 300), body: `${when}${rec.location ? ` · ${rec.location}` : ""}${meet}`.slice(0, 500) });
  if (changed.length) for (const e of att) if (oldSet.has(e)) items.push({ ...base, to: e, title: `นัดเปลี่ยน${changed.join("/")}: ${rec.title}`.slice(0, 300), body: `${when}${rec.location ? ` · ${rec.location}` : ""}${meet}`.slice(0, 500), ref_type: "cal_event_change" });
  for (const e of oldSet.keys()) if (!att.includes(e)) items.push({ ...base, to: e, title: `คุณถูกเอาออกจากนัด: ${rec.title}`.slice(0, 300), body: when, ref_type: "cal_event_removed" });
  const notified = await notify(items, actor);
  await writeAudit(actor, prev ? "cal_event_update" : "cal_event_create", "cal_event", eventId,
    `${rec.title} · ${when}${prev ? ` · เปลี่ยน ${changed.join(", ") || "รายละเอียด"}` : ""} · ผู้เข้าร่วม ${oldSet.size} → ${att.length}`.slice(0, 900));
  return { event_id: eventId, notified, gcal_sync: rec.gcal_sync, meet_url: rec.meet_url };
}

// ── Google Calendar (เฟส 5B) ──
const gEventOf = (t: Record<string, Tab>, rec: Row, att: string[]): GEvent => ({
  id: rec.event_id, title: rec.title, allDay: yes(rec.all_day), start: rec.start_at, end: rec.end_at, location: rec.location,
  description: [rec.detail, rec.meet_url && rec.online !== "y" ? `ลิงก์ประชุม: ${rec.meet_url}` : ""].filter(Boolean).join("\n\n"),
  attendees: att.map((e) => ({ email: e, name: nameOf(t)(e) })), online: rec.online === "y",
});
/** ซิงก์นัดหนึ่งกับ Google แล้วบันทึกผล (gcal_event_id / meet_url / gcal_sync) · ไม่ throw */
async function syncGoogle(t: Record<string, Tab>, rec: Row, att: string[], prev?: Row): Promise<Partial<Row>> {
  let out: Partial<Row>;
  try {
    if (rec.status === "cancelled" || rec.gcal_sync === "off") {
      // ยกเลิกนัด หรือเลิกติ๊กส่งเชิญ → ยกเลิกใน Google ด้วย
      if (prev?.gcal_event_id || rec.gcal_event_id) await gcalCancel(rec.gcal_event_id || prev!.gcal_event_id);
      out = { gcal_sync: rec.status === "cancelled" ? "ok" : "off" };
    } else {
      const g = prev?.gcal_event_id || rec.gcal_event_id ? await gcalPatch(gEventOf(t, rec, att)) : await gcalInsert(gEventOf(t, rec, att));
      out = { gcal_event_id: g.id, gcal_sync: "ok", ...(rec.online === "y" && g.meetUrl ? { meet_url: g.meetUrl } : {}) };
    }
  } catch (e) {
    logError("calendar.gcal", e); // ข้อความไม่มี token (gcal.ts ตัดไว้แล้ว)
    out = { gcal_sync: "failed" };
  }
  await atomicWrite([{ update: CAL_EVENTS_TAB, idCol: "event_id", id: rec.event_id, values: toRow(t[CAL_EVENTS_TAB].headers, { ...rec, ...out }) }]);
  return out;
}
/** ปุ่ม "ลองส่งเชิญอีกครั้ง" (คนสร้าง / Super Admin) */
export async function retryGoogle(viewer: V, id: string) {
  if (!gcalEnabled()) throw new CalendarError(409, "ยังไม่ได้ตั้งค่า Google Calendar", "GCAL_OFF");
  const t = await load(), ev = t[CAL_EVENTS_TAB].rows.find((x) => x.event_id === id), att = ev ? attendeesOf(t, id) : [];
  if (!ev || !canSeeEvent(viewer, ev, att)) throw new CalendarError(404, "ไม่พบนัดนี้", "NOT_FOUND");
  if (!canEditEvent(viewer, ev)) throw new CalendarError(403, "เฉพาะคนสร้างและผู้บริหาร", "FORBIDDEN");
  if (ev.gcal_sync === "off") throw new CalendarError(409, "นัดนี้ไม่ได้ติ๊กส่งเชิญเข้า Google Calendar", "GCAL_OFF");
  const res = await syncGoogle(t, ev, att.map((a) => lc(a.user_email)), ev.gcal_event_id ? ev : undefined);
  return { event_id: id, gcal_sync: res.gcal_sync, meet_url: res.meet_url ?? ev.meet_url };
}
/** cron: ลองซ้ำนัดที่ส่ง Google ไม่สำเร็จ (ยังไม่จบเกิน 1 วัน) */
export async function retryFailedGoogle(now = Date.now()) {
  if (!gcalEnabled() || !(await getD1())) return { retried: 0, ok: 0 };
  const t = await load(), cutoff = todayBkk(now - 864e5);
  const due = t[CAL_EVENTS_TAB].rows.filter((e) => e.event_id && (e.gcal_sync === "failed" || (e.gcal_sync === "pending" && now - Date.parse(e.updated_at || "0") > 10 * 60e3)) && dayOf(e.end_at || e.start_at) >= cutoff).slice(0, 20);
  let ok = 0;
  for (const ev of due) { const r = await syncGoogle(t, ev, attendeesOf(t, ev.event_id).map((a) => lc(a.user_email)), ev.gcal_event_id ? ev : undefined); if (r.gcal_sync !== "failed") ok++; }
  return { retried: due.length, ok };
}

export async function cancelEvent(viewer: V, id: string) {
  if (!canWrite(viewer)) throw new CalendarError(403, "Observer แก้นัดไม่ได้", "FORBIDDEN");
  const t = await load(), ev = t[CAL_EVENTS_TAB].rows.find((x) => x.event_id === id), att = ev ? attendeesOf(t, id) : [];
  if (!ev || !canSeeEvent(viewer, ev, att)) throw new CalendarError(404, "ไม่พบนัดนี้", "NOT_FOUND");
  if (!canEditEvent(viewer, ev)) throw new CalendarError(403, "ยกเลิกนัดได้เฉพาะคนสร้างและผู้บริหาร", "FORBIDDEN");
  if (ev.status === "cancelled") return { event_id: id, status: "cancelled" };
  const now = new Date().toISOString(), actor = lc(viewer.email);
  // ยกเลิก = แสดงขีดฆ่า ไม่ลบทิ้ง (gcal_sync ใช้ในเฟส 5B)
  const cancelled = { ...ev, status: "cancelled", updated_by: actor, updated_at: now };
  await atomicWrite([{ update: CAL_EVENTS_TAB, idCol: "event_id", id, values: toRow(t[CAL_EVENTS_TAB].headers, cancelled) }]);
  // ยกเลิกใน Google ด้วย (ถ้าเคยส่งเชิญ) · ล้มเหลว = gcal_sync=failed ให้ cron ลองซ้ำ
  if (gcalEnabled() && ev.gcal_sync && ev.gcal_sync !== "off" && ev.gcal_event_id) await syncGoogle(t, cancelled, [], ev);
  await notify(att.map((a) => ({ to: lc(a.user_email), kind: "calendar" as const, title: `ยกเลิกนัด: ${ev.title}`.slice(0, 300), body: whenText(ev), href: eventHref(id), ref_type: "cal_event_cancel", ref_id: id })), actor);
  await writeAudit(actor, "cal_event_cancel", "cal_event", id, `ยกเลิกนัด ${ev.title} · ${whenText(ev)}`.slice(0, 900));
  return { event_id: id, status: "cancelled" };
}

// ── โน้ต (To-do) ──
const noteOut = (n: Row) => ({ note_id: n.note_id, owner_email: lc(n.owner_email), note_date: n.note_date, note_time: n.note_time, text: n.text, done: yes(n.done), done_at: n.done_at, remind_at: n.remind_at, source: n.source, visibility: n.visibility || "private", shared_with: n.visibility === "people" ? splitEmails(n.shared_with) : [] });
/** โน้ตของฉันในช่วงวันที่ (Production Calendar ใช้) — เห็นเฉพาะของตัวเองเสมอ */
export async function myNotes(viewer: V, from: string, to: string) {
  if (!isDay(from) || !isDay(to)) throw new CalendarError(422, "ช่วงวันที่ไม่ถูกต้อง", "VALIDATION");
  const t = await load(), me = lc(viewer.email);
  return { notes: t[CAL_NOTES_TAB].rows.filter((n) => n.note_id && lc(n.owner_email) === me && n.note_date >= from && n.note_date <= to).map(noteOut) }; // ของตัวเองเท่านั้น (โน้ตที่คนอื่นแชร์ให้ดูในปฏิทิน)
}
export async function saveNote(viewer: V, input: Record<string, unknown>, idRaw?: string, source: "calendar" | "production" = "calendar") {
  if (!canWrite(viewer)) throw new CalendarError(403, "Observer เพิ่มโน้ตไม่ได้", "FORBIDDEN");
  const val = validateNote(input);
  if (!val.ok) throw new CalendarError(422, "ข้อมูลไม่ครบหรือไม่ถูกต้อง", "VALIDATION", val.errors);
  const t = await load(), id = String(idRaw ?? ""), me = lc(viewer.email), now = new Date().toISOString();
  const prev = id ? t[CAL_NOTES_TAB].rows.find((n) => n.note_id === id) : undefined;
  // ของคนอื่น = ไม่บอกว่ามีอยู่ (Super Admin อ่านได้แต่แก้ไม่ได้ → 403)
  if (id && (!prev || (lc(prev.owner_email) !== me && !isSuper(viewer)))) throw new CalendarError(404, "ไม่พบโน้ตนี้", "NOT_FOUND");
  if (prev && lc(prev.owner_email) !== me) throw new CalendarError(403, "แก้ได้เฉพาะเจ้าของโน้ต (ผู้บริหารอ่านอย่างเดียว)", "FORBIDDEN");
  const v = val.v;
  // แชร์ได้เฉพาะผู้ใช้ที่ใช้งานอยู่ (ไม่ใช่ Observer) · ไม่นับตัวเอง
  const members = new Set(taggable(t)), unknown = v.shared_with.filter((e) => !members.has(e));
  if (unknown.length) throw new CalendarError(422, "มีคนที่แชร์ให้ไม่ได้", "VALIDATION", { shared_with: `ไม่พบผู้ใช้: ${unknown.join(", ")}` });
  const shared = v.shared_with.filter((e) => e !== me);
  const visibility = v.visibility === "people" && !shared.length ? "private" : v.visibility;
  const rec: Row = { ...Object.fromEntries(CAL_NOTE_COLUMNS.map((c) => [c, ""])), ...(prev ?? {}), note_id: prev?.note_id ?? crypto.randomUUID(), owner_email: me, note_date: v.note_date, note_time: v.note_time, text: v.text,
    remind_at: v.remind_at, reminded_at: prev && prev.remind_at === v.remind_at ? prev.reminded_at ?? "" : "", done: prev?.done || "n", done_at: prev?.done_at ?? "", source: prev?.source || source, created_at: prev?.created_at || now, updated_at: now,
    visibility, shared_with: visibility === "people" ? shared.join(",") : "" };
  const H = t[CAL_NOTES_TAB].headers;
  await atomicWrite([prev ? { update: CAL_NOTES_TAB, idCol: "note_id", id: rec.note_id, values: toRow(H, rec) } : { insert: CAL_NOTES_TAB, rows: [toRow(H, rec)] }]);
  // audit ไม่เก็บข้อความโน้ต — เก็บแค่ว่าใครเพิ่ม/แก้ วันไหน และแชร์ให้ใคร (11/12/2026)
  await writeAudit(me, prev ? "note_update" : "note_create", "cal_note", rec.note_id, `โน้ตวันที่ ${rec.note_date}${rec.remind_at ? " · ตั้งเวลาเตือน" : ""} · ใครเห็น: ${NOTE_VISIBILITY[visibility as keyof typeof NOTE_VISIBILITY]}${visibility === "people" ? ` (${shared.join(", ")})` : ""}`);
  // แจ้งเฉพาะคนที่เพิ่งถูกแชร์ให้ (ทั้งบริษัท = ไม่แจ้ง กันกระดิ่งรก)
  const before = new Set(prev && prev.visibility === "people" ? splitEmails(prev.shared_with) : []);
  const fresh = visibility === "people" ? shared.filter((e) => !before.has(e)) : [];
  if (fresh.length) {
    try {
      await notify(fresh.map((to) => ({ to, kind: "calendar" as const, title: `${nameOf(t)(me)} แชร์โน้ตให้คุณ: ${rec.text}`.slice(0, 300), body: rec.note_time ? `${rec.note_date} ${rec.note_time}` : rec.note_date, href: `/calendar?date=${rec.note_date}`, ref_type: "cal_note", ref_id: rec.note_id })), me);
    } catch (e) { logError("calendar.note_share_notify", e); }
  }
  return { note: noteOut(rec) };
}
export async function setNoteDone(viewer: V, id: string, done: boolean) {
  const t = await load(), me = lc(viewer.email), n = t[CAL_NOTES_TAB].rows.find((x) => x.note_id === id);
  if (!n || (lc(n.owner_email) !== me && !isSuper(viewer))) throw new CalendarError(404, "ไม่พบโน้ตนี้", "NOT_FOUND");
  if (lc(n.owner_email) !== me) throw new CalendarError(403, "ติ๊กได้เฉพาะเจ้าของโน้ต", "FORBIDDEN");
  const rec = { ...n, done: done ? "y" : "n", done_at: done ? new Date().toISOString() : "", updated_at: new Date().toISOString() };
  await atomicWrite([{ update: CAL_NOTES_TAB, idCol: "note_id", id, values: toRow(t[CAL_NOTES_TAB].headers, rec) }]);
  await writeAudit(me, done ? "note_done" : "note_undone", "cal_note", id, `โน้ตวันที่ ${n.note_date}`);
  return { note: noteOut(rec) };
}
export async function deleteNote(viewer: V, id: string) {
  const t = await load(), me = lc(viewer.email), n = t[CAL_NOTES_TAB].rows.find((x) => x.note_id === id);
  if (!n || (lc(n.owner_email) !== me && !isSuper(viewer))) throw new CalendarError(404, "ไม่พบโน้ตนี้", "NOT_FOUND");
  if (lc(n.owner_email) !== me) throw new CalendarError(403, "ลบได้เฉพาะเจ้าของโน้ต", "FORBIDDEN");
  await atomicWrite([{ deleteWhere: CAL_NOTES_TAB, col: "note_id", value: id }]);
  await writeAudit(me, "note_delete", "cal_note", id, `โน้ตวันที่ ${n.note_date}`);
  return { deleted: id };
}

// ── cron: เตือนก่อนนัด + โน้ตที่ตั้งเวลา (ทุก 15 นาที) ──
export async function runCalendarReminders(now = Date.now()) {
  if (!(await getD1())) return { skipped: "no D1" };
  const t = await load(), stamp = new Date(now).toISOString();
  // อ่านเฉพาะนัดที่ยังมาไม่ถึง/วันนี้ (กันโหลดทั้งประวัติไปคำนวณ)
  const today = todayBkk(now), soon = t[CAL_EVENTS_TAB].rows.filter((e) => e.start_at && e.start_at.slice(0, 10) >= today && e.start_at.slice(0, 10) <= addDays(today, 2));
  const rem = dueReminders(now, soon, t[CAL_ATTENDEES_TAB].rows.filter((a) => soon.some((e) => e.event_id === a.event_id)));
  const evBy = new Map(soon.map((e) => [e.event_id, e]));
  const items: NotifInput[] = rem.map((r) => {
    const ev = evBy.get(r.event_id)!;
    return { to: r.user_email, kind: "calendar", title: `${r.type === "morning" ? "วันนี้มีนัด" : `อีก ${minutesText(Number(ev.remind_minutes) || 60)}`}: ${ev.title}`.slice(0, 300), body: `${whenText(ev)}${ev.location ? ` · ${ev.location}` : ""}${ev.meet_url ? ` · ${ev.meet_url}` : ""}`.slice(0, 500), href: eventHref(ev.event_id), ref_type: `cal_remind_${r.type}`, ref_id: ev.event_id };
  });
  const notes = dueNotes(now, t[CAL_NOTES_TAB].rows);
  for (const n of notes) items.push({ to: lc(n.owner_email), kind: "calendar", title: `เตือนโน้ต: ${n.text}`.slice(0, 300), body: n.note_time ? `${n.note_date} ${n.note_time}` : n.note_date, href: `/calendar?date=${n.note_date}`, ref_type: "cal_note", ref_id: n.note_id });
  if (!items.length) return { reminders: 0, notes: 0 };
  // บันทึกว่าเตือนแล้วก่อนส่ง (กันส่งซ้ำถ้าการส่งช้า/คำขอซ้อน)
  const ops: AtomicOp[] = [];
  for (const id of new Set(rem.map((r) => r.event_id))) {
    const rows = attendeesOf(t, id).map((a) => { const mine = rem.filter((r) => r.event_id === id && r.user_email === lc(a.user_email)); return { ...a, remind_morning_at: mine.some((r) => r.type === "morning") ? stamp : a.remind_morning_at ?? "", remind_before_at: mine.some((r) => r.type === "before") ? stamp : a.remind_before_at ?? "" }; });
    ops.push({ deleteWhere: CAL_ATTENDEES_TAB, col: "event_id", value: id }, { insert: CAL_ATTENDEES_TAB, rows: rows.map((r) => toRow(t[CAL_ATTENDEES_TAB].headers, r)) });
  }
  for (const n of notes) ops.push({ update: CAL_NOTES_TAB, idCol: "note_id", id: n.note_id, values: toRow(t[CAL_NOTES_TAB].headers, { ...n, reminded_at: stamp }) });
  await atomicWrite(ops);
  const sent = await notify(items, "system");
  return { reminders: rem.length, notes: notes.length, sent };
}

export { isEventId };
