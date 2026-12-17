import * as D from "./d1";
import { getD1 } from "./d1";
import { existingTabs, readTab, readTabs, readWhere } from "./sheets";
import { MEETING_TASKS_TAB, MEETINGS_TAB } from "./meetings-schema";
import { logError } from "./log";
import { staffNameOf, parsePositions } from "./perf";
import { followUps } from "./lead-insights";
import { BUY_NEEDS, SELL_NEEDS } from "./lead-options";
import { todayBkk } from "./leads";
import { bkkDay, devFollowUps, kindOf, type Dev } from "./developers";
import { staleDayOf, TEAM_FREE_STAGES } from "./perf-admin";
import { pushLater } from "./push-service";
import { ART_DUTIES, ART_STAGE, cardHref, devHref, leadHref, NOTIF_COLUMNS, NOTIF_LIST_LIMIT, NOTIF_RETENTION_DAYS, NOTIF_TAB, recipients, type NotifInput, type NotifItem, type Todo } from "./notify";

/**
 * การแจ้งเตือนในเว็บ (20/11/2026) — ดูกติกาใน notify.ts
 * ทุกฟังก์ชันที่ "สร้าง" การแจ้งเตือนเป็นแบบ best-effort: ผิดพลาดแล้วไม่ทำให้การบันทึกงานหลักล้ม
 */
type Row = Record<string, string>;
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
const active = (u: Row) => !!u.email && String(u.active).toUpperCase() === "TRUE";
const nameOfEmail = (users: Row[], email: string) => { const u = users.find((x) => norm(x.email) === norm(email)); return u ? staffNameOf(u) : email.split("@")[0]; };
const day = (v: string | undefined) => String(v ?? "").slice(0, 10);
const addDays = (d: string, n: number) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a: string, b: string) => Math.round((new Date(b + "T00:00:00Z").getTime() - new Date(a + "T00:00:00Z").getTime()) / 864e5);

const hasD1 = async () => !!(await getD1());
async function users(): Promise<Row[]> { try { return (await readTab("APP_USERS")).rows.filter(active); } catch { return []; } }
/** อีเมลของผู้ใช้ที่ชื่อ Staff ตรงกัน (ชื่อแสดง หรืออีเมล) */
export const emailsOfStaff = (us: Row[], staff: string) => { const s = String(staff ?? "").trim(); return s ? us.filter((u) => staffNameOf(u).trim() === s || norm(u.email) === norm(s)).map((u) => norm(u.email)) : []; };

let lastPurge = 0;
/** ลบการแจ้งเตือนที่เก่ากว่า 90 วัน · ทำไม่เกินชั่วโมงละครั้งต่อเครื่อง (force = ทำทันที) */
export async function purgeOldNotifs(force = false) {
  if (!force && Date.now() - lastPurge < 3600_000) return 0;
  const db = await getD1(); if (!db) return 0;
  lastPurge = Date.now();
  return D.deleteBefore(db, NOTIF_TAB, "created_at", new Date(Date.now() - NOTIF_RETENTION_DAYS * 864e5).toISOString());
}
/** บันทึกการแจ้งเตือน (ต้องมี D1) · ตัดผู้ทำออก · ลบของเก่ากว่า 90 วันไม่เกินชั่วโมงละครั้ง */
export async function notify(items: NotifInput[], actor: string) {
  try {
    const list = recipients(items, actor);
    if (!list.length) return 0;
    const db = await getD1();
    if (!db) return 0;
    await existingTabs([NOTIF_TAB]); // ให้ตารางถูกสร้าง (ตารางเกิดบน D1) · ไม่อ่านทั้งตาราง
    const now = new Date().toISOString();
    const ids = list.map(() => crypto.randomUUID());
    await D.appendRows(db, NOTIF_TAB, list.map((n, i) => NOTIF_COLUMNS.map((c) => ({
      notif_id: ids[i], user_email: n.to, kind: n.kind, title: n.title.slice(0, 300), body: String(n.body ?? "").slice(0, 500), href: n.href,
      ref_type: n.ref_type, ref_id: n.ref_id, actor: norm(actor), created_at: now, read_at: "",
    } as Row)[c])));
    await purgeOldNotifs();
    // โนติบนมือถือ (5/12/2026): ส่งข้อความเดียวกับในกระดิ่ง ไปทุกเครื่องที่ผู้รับเปิดรับไว้ (เบื้องหลัง ไม่ทำให้การบันทึกช้า)
    await pushLater(list.map((n, i) => ({ to: n.to, title: n.title.slice(0, 300), body: String(n.body ?? "").slice(0, 500), href: n.href, id: ids[i] })));
    return list.length;
  } catch (e) { logError("notify", e); return 0; }
}

// ── เหตุการณ์ ──────────────────────────────────────────────

/** Lead: มอบให้ Staff ใหม่ → แจ้ง Staff · คนอื่นเปลี่ยนสถานะ Lead ของ Staff → แจ้ง Staff */
export async function notifyLeads(changes: { prev: Row | null; rec: Row }[], actor: string) {
  try {
    if (!changes.length) return; if (!(await hasD1())) return;
    const us = await users(), who = nameOfEmail(us, actor), out: NotifInput[] = [];
    for (const { prev, rec } of changes) {
      const label = `${rec.lead_code} ${rec.customer_name}`.trim(), href = leadHref(rec.lead_id);
      const st = (r: Row) => r.sell_status || r.call_status || "";
      if (rec.staff && (!prev || prev.staff !== rec.staff)) {
        for (const to of emailsOfStaff(us, rec.staff)) out.push({ to, kind: "assign", title: `${who} มอบ Lead ${label} ให้คุณ`, body: [rec.need, st(rec)].filter(Boolean).join(" · "), href, ref_type: "lead", ref_id: rec.lead_id });
      } else if (prev && rec.staff) {
        const parts = [prev.need !== rec.need ? `ความต้องการ ${prev.need || "(ว่าง)"} → ${rec.need}` : "", prev.call_status !== rec.call_status ? `Call ${prev.call_status || "(ว่าง)"} → ${rec.call_status}` : "",
          prev.sell_status !== rec.sell_status ? `สถานะ ${prev.sell_status || "(ว่าง)"} → ${rec.sell_status}` : "", prev.buy_status !== rec.buy_status ? `Buy ${prev.buy_status || "(ว่าง)"} → ${rec.buy_status}` : ""].filter(Boolean);
        if (parts.length) for (const to of emailsOfStaff(us, rec.staff)) out.push({ to, kind: "change", title: `${who} แก้ Lead ${label}`, body: parts.join(" · "), href, ref_type: "lead", ref_id: rec.lead_id });
      }
    }
    await notify(out, actor);
  } catch (e) { logError("notify.leads", e); }
}

/** Developer / Home Builder: มอบให้ Staff ใหม่ · คนอื่นเปลี่ยน Status */
export async function notifyDev(prev: Row | null, rec: Row, actor: string) {
  try {
    if (!rec.staff) return; if (!(await hasD1())) return;
    const us = await users(), who = nameOfEmail(us, actor), label = `${rec.dev_code} ${rec.company_name || rec.project_main}`.trim(), href = devHref(rec.developer_id, kindOf(rec));
    const L = kindOf(rec) === "home_builder" ? "Home Builder" : "Developer";
    const out: NotifInput[] = [];
    if (!prev || prev.staff !== rec.staff) for (const to of emailsOfStaff(us, rec.staff)) out.push({ to, kind: "assign", title: `${who} มอบ ${L} ${label} ให้คุณ`, body: rec.status || "", href, ref_type: "developer", ref_id: rec.developer_id });
    else if ((prev.status || "") !== (rec.status || "")) for (const to of emailsOfStaff(us, rec.staff)) out.push({ to, kind: "change", title: `${who} เปลี่ยน Status ${L} ${label}`, body: `${prev.status || "(ว่าง)"} → ${rec.status}`, href, ref_type: "developer", ref_id: rec.developer_id });
    await notify(out, actor);
  } catch (e) { logError("notify.dev", e); }
}

/** ผู้ใช้ที่มีตำแหน่ง Production (ทีม → ตั้งเป้าประสิทธิภาพรายคน → ตำแหน่ง) */
async function productionEmails(): Promise<string[]> {
  try {
    const t = await readTabs(["PERF_POSITIONS", "APP_USERS"]);
    const act = new Set(t.APP_USERS.rows.filter(active).map((u) => norm(u.email)));
    return t.PERF_POSITIONS.rows.filter((r) => r.user_email && parsePositions(r.positions).includes("production")).map((r) => norm(r.user_email)).filter((e) => act.has(e));
  } catch { return []; }
}
/** ตำแหน่งของผู้ใช้คนหนึ่ง (ประสิทธิภาพรายคน) */
async function positionsOf(email: string): Promise<string[]> {
  try { const r = (await readTabs(["PERF_POSITIONS"])).PERF_POSITIONS.rows.find((x) => norm(x.user_email) === norm(email)); return r ? parsePositions(r.positions) : []; }
  catch { return []; }
}

type CardEvt = { card: Row; members: string[]; actor: string };
/** การ์ด Content: เพิ่มคนในการ์ด → แจ้งคนที่ถูกเพิ่ม */
export async function notifyCardMembers(card: Row, before: string[], after: string[], actor: string) {
  try {
    if (!(await hasD1())) return;
    const us = await users(), who = nameOfEmail(us, actor), b = new Set(before.map(norm));
    await notify(after.map(norm).filter((e) => !b.has(e)).map((to) => ({ to, kind: "member", title: `${who} เพิ่มคุณในการ์ด ${card.card_code} ${card.title}`, body: card.stage, href: cardHref(card.card_id), ref_type: "card", ref_id: card.card_id })), actor);
  } catch (e) { logError("notify.cardMembers", e); }
}
/** การ์ด Content ย้ายช่อง: แจ้งผู้ร่วมงาน · เข้าช่อง ART WORK / VIDEO → แจ้งตำแหน่ง Production ที่ยังไม่มีชื่อในการ์ดให้เข้ามารับงาน */
export async function notifyCardMove({ card, members, actor }: CardEvt, from: string, to: string) {
  try {
    const us = await users(), who = nameOfEmail(us, actor), href = cardHref(card.card_id), label = `${card.card_code} ${card.title}`;
    const out: NotifInput[] = members.map((m) => ({ to: m, kind: "change", title: `${who} ย้ายการ์ด ${label}`, body: `${from} → ${to}`, href, ref_type: "card", ref_id: card.card_id }));
    if (to === ART_STAGE && from !== ART_STAGE) {
      const inCard = new Set(members.map(norm));
      for (const e of await productionEmails()) if (!inCard.has(e)) out.push({ to: e, kind: "claim", title: `การ์ด ${label} เข้า ${ART_STAGE} — เข้ามารับงาน`, body: [card.product, card.customer_name].filter(Boolean).join(" · "), href, ref_type: "card", ref_id: card.card_id });
    }
    await notify(out, actor);
  } catch (e) { logError("notify.cardMove", e); }
}
/** การ์ด Content เลื่อนวันลง: แจ้งผู้ร่วมงาน */
export async function notifyCardReschedule({ card, members, actor }: CardEvt, fromDay: string, toDay: string) {
  try {
    const us = await users(), who = nameOfEmail(us, actor);
    await notify(members.map((m) => ({ to: m, kind: "change", title: `${who} เลื่อนวันลงการ์ด ${card.card_code} ${card.title}`, body: `${fromDay || "(ยังไม่กำหนด)"} → ${toDay}`, href: cardHref(card.card_id), ref_type: "card", ref_id: card.card_id })), actor);
  } catch (e) { logError("notify.cardReschedule", e); }
}
/** การ์ด Content มีความคิดเห็นใหม่ (27/11/2026): แจ้งผู้ร่วมงานในการ์ด (ไม่แจ้งคนเขียน) */
export async function notifyCardComment(card: Row, members: string[], actor: string, text: string) {
  try {
    const us = await users(), who = nameOfEmail(us, actor), snippet = text.replace(/\s+/g, " ").slice(0, 120);
    await notify(members.map((m) => ({ to: m, kind: "comment", title: `${who} แสดงความคิดเห็นในการ์ด ${card.card_code} ${card.title}`, body: snippet, href: cardHref(card.card_id), ref_type: "card_comment", ref_id: card.card_id })), actor);
  } catch (e) { logError("notify.cardComment", e); }
}
/** มีคนรับงานการ์ดแล้ว → การแจ้งเตือน "เข้ามารับงาน" ของการ์ดนั้นที่ยังไม่อ่าน = อ่านแล้ว */
export async function resolveClaims(cardId: string) {
  try { const db = await getD1(); if (db) await D.patchWhere(db, NOTIF_TAB, { kind: "claim", ref_id: cardId }, { read_at: new Date().toISOString() }, "read_at"); } catch (e) { logError("notify.resolveClaims", e); }
}

// ── อ่าน / อ่านแล้ว ─────────────────────────────────────────

export async function listNotifs(email: string): Promise<{ items: NotifItem[]; unread: number; enabled: boolean }> {
  const db = await getD1();
  if (!db) return { items: [], unread: 0, enabled: false };
  await existingTabs([NOTIF_TAB]); // สร้างตารางถ้ายังไม่มี (เดิมอ่านทั้งตาราง ~0.8 วินาที ทุกนาที ทุกคน — 1/12/2026)
  const me = norm(email);
  const [rows, unread, us] = await Promise.all([ // พร้อมกัน (ลดรอบไป-กลับ D1)
    D.selectWhere(db, NOTIF_TAB, { user_email: me }, { orderBy: "created_at", desc: true, limit: NOTIF_LIST_LIMIT }),
    D.countWhere(db, NOTIF_TAB, { user_email: me, read_at: "" }), users()]);
  return { items: rows.map((r) => ({ notif_id: r.notif_id, kind: r.kind, title: r.title, body: r.body, href: r.href, actor: r.actor ? nameOfEmail(us, r.actor) : "", created_at: r.created_at, read_at: r.read_at })), unread, enabled: true };
}
export async function markRead(email: string, ids: unknown, all = false) {
  const db = await getD1();
  if (!db) return 0;
  const me = norm(email), now = new Date().toISOString();
  if (all) return D.patchWhere(db, NOTIF_TAB, { user_email: me }, { read_at: now }, "read_at");
  let n = 0;
  for (const id of (Array.isArray(ids) ? ids : []).slice(0, 100).map(String)) n += await D.patchWhere(db, NOTIF_TAB, { user_email: me, notif_id: id }, { read_at: now }, "read_at");
  return n;
}

// ── งานที่ต้องทำ (คำนวณสด · เฉพาะรายการของผู้ใช้) ──────────────

const DONE_REPORT = new Set(["รายงานเสร็จแล้ว", "ส่งให้ลูกค้าแล้ว"]);
type Card = Row & { wait?: { planned_eff?: string; report_due_eff?: string }; members?: { email: string; duty: string }[] };

/**
 * follows = ADMIN_FOLLOW_LOG (kind team) · waits = CONTENT_WAITS · holidays = วันหยุดบริษัท (2/12/2026)
 * Admin office กด "ตามทีมแล้ว" → ไม่ส่งการแจ้งเตือนแยก (กันนับซ้ำบนกระดิ่ง) แต่เติมป้าย "Admin ตามแล้ว" ท้ายรายการเดิม และเปลี่ยนเป็นสีแดง
 * การ์ดที่ฉันอยู่และค้างขั้นเกิน 3 วันทำการ (ไม่นับ IDEA / CONTENT PLANS / วันที่รอลูกค้า) ขึ้นเป็นงานที่ต้องทำด้วย
 */
export function todosOf(input: { me: string; myName: string; today: string; leads: Row[]; devs: Row[]; cards: Card[]; isProduction: boolean; follows?: Row[]; waits?: Row[]; holidays?: ReadonlySet<string>; positions?: string[]; meetingTasks?: Row[] }): Todo[] {
  const { me, myName, today, devs, cards, isProduction } = input, out: Todo[] = [];
  // Lead ที่ยังไม่มี Staff (2/12/2026): ซื้อ / เช่า / สร้าง → คนตำแหน่ง AE คนต้องการซื้อ · ขาย → AE คนต้องการขาย
  const pos = input.positions ?? [];
  const orphan = (r: Row) => !String(r.staff ?? "").trim() && ((pos.includes("ae_buy") && BUY_NEEDS.includes(r.need ?? "")) || (pos.includes("ae_sell") && SELL_NEEDS.includes(r.need ?? "")));
  const leads = input.leads.map((r) => (orphan(r) ? { ...r, staff: myName, _orphan: "1" } : r));
  const hol = input.holidays ?? new Set<string>();
  const lastFollow = new Map<string, Row>();
  for (const l of input.follows ?? []) if (l.kind === "team" && l.ref) { const x = lastFollow.get(l.ref); if (!x || String(l.done_at) > String(x.done_at)) lastFollow.set(l.ref, l); }
  const dm = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
  const tag = (l: Row | undefined) => (l ? ` · Admin ตามแล้ว ${dm(l.done_day)}` : "");
  const contentFollow = (cardId: string, since: string) => [...lastFollow.values()].filter((l) => l.ref.startsWith(`content|${cardId}|`) && String(l.done_at) >= since).sort((a, b) => String(b.done_at).localeCompare(String(a.done_at)))[0];
  const mine = (staff: string | undefined) => !!myName && String(staff ?? "").trim() === myName;
  const late = (d: string) => { const n = daysBetween(d, today); return n === 0 ? "วันนี้" : `เลยมา ${n} วัน`; };
  // Lead
  const f = followUps(leads.filter((r) => mine(r.staff)) as never, today);
  for (const r of [...f.overdue, ...f.today] as unknown as Row[]) { const fl = lastFollow.get(`lead|${r.lead_id}|${day(r.next_follow_up_at)}`); out.push({ key: `lead:${r.lead_id}`, group: "Lead ที่ต้องติดตาม", text: `${r.lead_code} ${r.customer_name}${r._orphan ? " (ยังไม่มี Staff)" : ""} — ติดตาม${late(day(r.next_follow_up_at))}${tag(fl)}`, href: leadHref(r.lead_id), tone: fl || day(r.next_follow_up_at) < today ? "red" : "amber" }); }
  // Developer / Home Builder
  const myDevs = devs.filter((d) => d.developer_id && mine(d.staff) && (!d.kind || d.kind === "developer" || d.kind === "home_builder")) as unknown as Dev[]; // ร้านค้า / บุคคล / อื่นๆ ไม่มีงานติดต่อขาย
  const df = devFollowUps(myDevs, today);
  for (const d of [...df.overdue, ...df.stale, ...df.today] as unknown as Row[]) { const fl = lastFollow.get(`${kindOf(d)}|${d.developer_id}|${day(d.next_follow_up_at)}`); out.push({ key: `dev:${d.developer_id}`, group: "Developer / Home Builder ที่ต้องติดต่อ", text: `${d.dev_code} ${d.company_name || d.project_main} — ติดต่อ${late(day(d.next_follow_up_at))}${tag(fl)}`, href: devHref(d.developer_id, kindOf(d)), tone: fl || day(d.next_follow_up_at) < today ? "red" : "amber" }); }
  for (const d of myDevs as unknown as Row[]) if (d.status === "ใกล้หมดสัญญา") out.push({ key: `devexp:${d.developer_id}`, group: "Developer / Home Builder ที่ต้องติดต่อ", text: `${d.dev_code} ${d.company_name || d.project_main} — ใกล้หมดสัญญา`, href: devHref(d.developer_id, kindOf(d)), tone: "amber" });
  // Content: การ์ดที่ฉันอยู่
  for (const c of cards) {
    const inCard = (c.members ?? []).some((m) => norm(m.email) === me);
    if (inCard && !c.published_at && STAGE_PROD.has(c.stage)) {
      const p = c.wait?.planned_eff || c.planned_date || "";
      if (p && p <= today) { const fl = contentFollow(c.card_id, c.stage_at ?? ""); out.push({ key: `card:${c.card_id}`, group: "Content", text: `${c.card_code} ${c.title} — วันลง${late(p)} (${c.stage})${tag(fl)}`, href: cardHref(c.card_id), tone: fl || p < today ? "red" : "amber" }); }
    }
    // การ์ดค้างขั้นเกิน 3 วันทำการ (ถ้ายังไม่ขึ้นเพราะเลยวันลง) — เกณฑ์เดียวกับหน้า งานต้องตาม
    if (inCard && !c.archived_at && c.stage_at && !TEAM_FREE_STAGES.has(c.stage) && !out.some((x) => x.key === `card:${c.card_id}`)) {
      const start = bkkDay(c.stage_at), waited = new Set<string>();
      for (const w of input.waits ?? []) if (w.card_id === c.card_id) { let d = bkkDay(w.started_at); const stop = w.ended_at ? bkkDay(w.ended_at) : today; for (let i = 0; d && d < stop && i < 400; i++) { waited.add(d); d = addDays(d, 1); } }
      const od = staleDayOf(start, waited, hol);
      if (od <= today) out.push({ key: `stale:${c.card_id}`, group: "Content", text: `${c.card_code} ${c.title} — ค้างขั้น ${c.stage} เกิน 3 วันทำการ${tag(contentFollow(c.card_id, c.stage_at))}`, href: cardHref(c.card_id), tone: "red" });
    }
    const r = c.wait?.report_due_eff || c.report_due_date || "";
    if (inCard && r && !c.report_sent_at && !DONE_REPORT.has(c.stage) && r <= addDays(today, 1)) out.push({ key: `report:${c.card_id}`, group: "Content", text: `${c.card_code} ${c.title} — ครบกำหนดรายงาน${r > today ? "พรุ่งนี้" : late(r)}`, href: cardHref(c.card_id), tone: r < today ? "red" : "amber" });
    // ตำแหน่ง Production: การ์ดในช่อง ART WORK / VIDEO ที่ยังไม่มีคนรับงานกราฟิก / วิดีโอ
    if (isProduction && c.stage === ART_STAGE && !inCard && !(c.members ?? []).some((m) => ART_DUTIES.includes(m.duty))) out.push({ key: `claim:${c.card_id}`, group: "รอคนรับงาน ART WORK / VIDEO", text: `${c.card_code} ${c.title}`, href: cardHref(c.card_id), tone: "sky" });
  }
  // งานจากประชุมของฉัน (8/12/2026): ยังไม่เสร็จ และถึงกำหนดวันนี้หรือเลยแล้ว
  for (const t of input.meetingTasks ?? []) {
    const due = String(t.due_date ?? "").slice(0, 10);
    if (!t.task_id || t.status === "เสร็จ" || norm(t.assignee) !== me || !due || due > today) continue;
    const kind = t.ref_kind || "meeting", fl = lastFollow.get(`${kind}|${t.task_id}|${due}`);
    out.push({ key: `${kind}:${t.task_id}`, group: t.group || "งานจากประชุม", text: `${t.what} — กำหนดเสร็จ${late(due)}${t.meeting_title ? ` (${t.meeting_title})` : ""}${tag(fl)}`, href: t.href || `/meetings?id=${encodeURIComponent(t.meeting_id ?? "")}`, tone: fl || due < today ? "red" : "amber" });
  }
  return out;
}
const STAGE_PROD = new Set(["IDEA", "CONTENT PLANS", "ART WORK / VIDEO", "เสร็จ ART / VIDEO", "REVIEW", "SCHEDULED"]);

export async function todosFor(email: string): Promise<Todo[]> {
  const me = norm(email), today = todayBkk();
  const d1 = await hasD1();
  const us = await users();
  const u = us.find((x) => norm(x.email) === me);
  const myName = u ? staffNameOf(u).trim() : "";
  // อ่านเฉพาะ Lead / Developer ที่ฉันเป็น Staff (เดิมอ่านทั้งตารางทุกนาทีทุกคน — 1/12/2026) · ทุกอย่างพร้อมกัน
  const opt = (p: Promise<{ rows: Row[] }>) => p.then((t) => t.rows).catch(() => [] as Row[]);
  const positions = await positionsOf(me);
  const wantsOrphans = positions.includes("ae_buy") || positions.includes("ae_sell");
  const [leads, orphans, devs, cards, prodEmails, follows, waits, hols, mTasks, pTasks] = await Promise.all([
    myName ? readWhere("LEADS", { staff: myName }).then((t) => t.rows) : Promise.resolve([] as Row[]),
    wantsOrphans ? readWhere("LEADS", { staff: "" }).then((t) => t.rows).catch(() => [] as Row[]) : Promise.resolve([] as Row[]),
    myName ? readWhere("DEVELOPERS", { staff: myName }).then((t) => t.rows) : Promise.resolve([] as Row[]),
    d1 ? import("./content-service").then((m) => m.getBoard()).then((b) => b.cards as unknown as Card[]).catch(() => [] as Card[]) : Promise.resolve([] as Card[]),
    d1 ? productionEmails() : Promise.resolve([] as string[]),
    d1 ? opt(readWhere("ADMIN_FOLLOW_LOG", { kind: "team" })) : Promise.resolve([] as Row[]),
    d1 ? opt(readTab("CONTENT_WAITS")) : Promise.resolve([] as Row[]),
    d1 ? opt(readTab("PERF_HOLIDAYS")) : Promise.resolve([] as Row[]),
    d1 ? opt(readWhere(MEETING_TASKS_TAB, { assignee: me })).then(async (ts) => { if (!ts.length) return ts; const ms = await opt(readTab(MEETINGS_TAB)); const by = new Map(ms.map((m) => [m.meeting_id, m.title])); return ts.filter((x) => by.has(x.meeting_id)).map((x) => ({ ...x, meeting_title: by.get(x.meeting_id) ?? "" })); }) : Promise.resolve([] as Row[]),
    d1 ? import("./plans-service").then((m) => m.myPlanTaskRows(me)).catch(() => [] as Row[]) : Promise.resolve([] as Row[]), // งานย่อยของแผนงาน (17/12/2026)
  ]);
  const isProduction = prodEmails.includes(me);
  return todosOf({ me, myName, today, leads: [...leads, ...orphans].filter((r) => r.lead_id), devs, cards, isProduction, follows, waits, holidays: new Set(hols.map((h) => h.holiday_date).filter(Boolean)), positions, meetingTasks: [...mTasks, ...pTasks] });
}
