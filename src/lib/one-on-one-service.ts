/**
 * 1:1 รายเดือน (ระบบทีม เฟส 1, 10/12/2026) — บริการฝั่ง Server
 * สิทธิ์ (ตรวจที่นี่ทุกฟังก์ชัน ไม่พึ่งเมนู):
 * - Super Admin: อ่าน/เขียนทุกคน
 * - เจ้าตัว: อ่านบันทึกของตัวเอง (เนื้อหาเฉพาะฉบับที่ done) · เพิ่มหัวข้อ · ติ๊กข้อตกลงของตัวเองว่าเสร็จ / ยกเลิกติ๊ก
 * - Admin, ตำแหน่ง admin_office และคนอื่น: ไม่เห็นของคนอื่นเลย (people-guard)
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { notify } from "./notify-service";
import { logError } from "./log";
import { MEETING_TASKS_TAB, MEETINGS_TAB } from "./meetings-schema";
import { OO_AGREEMENT_COLUMNS, OO_AGREEMENTS_TAB, OO_COLUMNS, OO_TAB, OO_TOPIC_COLUMNS, OO_TOPICS_TAB } from "./one-on-one-schema";
import {
  dailyPlan, isMonth, isTeamMember, kpiSnapshotOf, lc, monthBkk, ooIdOf, openAgreementsBefore, openMeetingTasks, personHref, prevMonth, todayBkk,
  validateOneOnOne, validateTopic, viewOf, yes, type KpiSnapshot, type OpenTask, type Row,
} from "./one-on-one";
import { isSelf, isSuperAdmin, PeopleAccessError, requireSuperAdmin, requireViewPerson, type Viewer } from "./people-guard";
import { parsePositions, positionLabel, staffNameOf } from "./perf";
import { normRole } from "./roles";
import { atomicWrite, readTabs, toRow } from "./sheets";
import type { NotifInput } from "./notify";

export class OneOnOneError extends Error {
  constructor(public status: number, message: string, public code: string, public fields?: Record<string, string>) { super(message); }
}
type Tab = { headers: string[]; rows: Row[] };
type V = { email: string; role: string };
const isActive = (v: unknown) => ["TRUE", "1", "YES"].includes(String(v ?? "").toUpperCase());

/** แปลง PeopleAccessError → OneOnOneError (route ใช้ตัวเดียว) */
function guard(fn: () => void) {
  try { fn(); } catch (e) { if (e instanceof PeopleAccessError) throw new OneOnOneError(e.status, e.message, e.code); throw e; }
}

async function load(): Promise<Record<string, Tab>> {
  if (!(await getD1())) throw new OneOnOneError(409, "1:1 ต้องใช้ฐานข้อมูล D1 — ผูก D1 (binding DB) แล้ว Deploy ใหม่", "NO_D1");
  const t = await readTabs([OO_TAB, OO_TOPICS_TAB, OO_AGREEMENTS_TAB, "APP_USERS", "PERF_POSITIONS"]);
  if (!t[OO_TAB].headers.length) t[OO_TAB] = { headers: OO_COLUMNS, rows: [] };
  if (!t[OO_TOPICS_TAB].headers.length) t[OO_TOPICS_TAB] = { headers: OO_TOPIC_COLUMNS, rows: [] };
  if (!t[OO_AGREEMENTS_TAB].headers.length) t[OO_AGREEMENTS_TAB] = { headers: OO_AGREEMENT_COLUMNS, rows: [] };
  return t;
}
async function opt(name: string): Promise<Row[]> { try { return (await readTabs([name]))[name]?.rows ?? []; } catch { return []; } }

type Person = { email: string; name: string; role: string; positions: string[] };
function peopleOf(t: Record<string, Tab>): Person[] {
  const pos = new Map(t.PERF_POSITIONS.rows.filter((r) => r.user_email).map((r) => [lc(r.user_email), parsePositions(r.positions)]));
  return t.APP_USERS.rows.filter((u) => u.email && isActive(u.active)).map((u) => ({ email: lc(u.email), name: staffNameOf(u), role: normRole(u.role) ?? "", positions: pos.get(lc(u.email)) ?? [] }))
    .sort((a, b) => a.name.localeCompare(b.name, "th"));
}
const recordOf = (t: Record<string, Tab>, email: string, month: string) => t[OO_TAB].rows.find((r) => lc(r.user_email) === lc(email) && r.month === month && r.oo_id);
const agreementOut = (a: Row) => ({ agreement_id: a.agreement_id, oo_id: a.oo_id, what: a.what, due_date: a.due_date, share_to_team: yes(a.share_to_team), status: a.status, done_at: a.done_at });

// ── ข้อมูลประกอบ (ดึงสด) ──
/** KPI เดือนก่อนของคนนี้ ใช้ตัวคำนวณเดียวกับหน้าประสิทธิภาพรายคน · พังแล้วไม่ทำให้ 1:1 ใช้ไม่ได้ */
export async function kpiFor(email: string, month: string): Promise<KpiSnapshot> {
  const km = prevMonth(month);
  try {
    const { getPerfReport } = await import("./perf-service");
    const r = await getPerfReport(km, { email, role: "super_admin" });
    return kpiSnapshotOf(km, r.people.find((p) => lc(p.email) === lc(email)) ?? null);
  } catch (e) { logError("one-on-one.kpi", e); return kpiSnapshotOf(km, null, "คำนวณ KPI ไม่ได้ในตอนนี้"); }
}
/** งานค้าง: งานจากประชุมที่ยังไม่เสร็จ + งานต้องตามที่เลยกำหนด */
export async function openTasksFor(email: string): Promise<OpenTask[]> {
  const [tasks, meetings] = await Promise.all([opt(MEETING_TASKS_TAB), opt(MEETINGS_TAB)]);
  const out = openMeetingTasks(email, tasks, meetings);
  try {
    const { teamFollowOf } = await import("./admin-follow-service");
    for (const f of await teamFollowOf(email)) out.push({ source: "follow", text: `${f.code} ${f.title}`.trim(), due: f.since, href: f.href });
  } catch (e) { logError("one-on-one.follow", e); }
  return out;
}

/** ข้อ JD ที่ยังไม่ผ่าน (เฟส 2) — ผู้บริหารประเมินระหว่าง 1:1 ได้เลย */
type JdPending = Awaited<ReturnType<typeof import("./jd-service").pendingJdItems>>;
async function jdPendingFor(email: string): Promise<JdPending> {
  try { const { pendingJdItems } = await import("./jd-service"); return await pendingJdItems(email); } catch (e) { logError("one-on-one.jd", e); return []; }
}

// ── อ่าน ──
/** หน้า /people (Super Admin): สรุปรายคน */
export async function teamOverview(viewer: V) {
  guard(() => requireSuperAdmin(viewer));
  const t = await load(), month = monthBkk();
  const people = peopleOf(t).filter((p) => isTeamMember(p.role));
  const { jdPctAll } = await import("./jd-service");
  const jd = await jdPctAll();
  return {
    month,
    people: people.map((p) => {
      const rec = recordOf(t, p.email, month);
      const open = t[OO_AGREEMENTS_TAB].rows.filter((a) => a.agreement_id && lc(a.user_email) === p.email && a.status === "open").length;
      return { email: p.email, name: p.name, positions: p.positions.map(positionLabel), oo_status: rec?.status === "done" ? "done" : rec ? "draft" : "none", open_agreements: open, jd_pct: jd.get(p.email) ?? null };
    }),
  };
}

/** ไทม์ไลน์ 1:1 ของคนหนึ่ง (ใหม่สุดอยู่บน) + หัวข้อที่เพิ่มไว้ + ข้อตกลงที่ยังเปิด */
export async function personTimeline(viewer: V, targetRaw: string) {
  const target = lc(targetRaw);
  guard(() => requireViewPerson(viewer, target));
  const t = await load();
  const person = peopleOf(t).find((p) => p.email === target);
  if (!person) throw new OneOnOneError(404, "ไม่พบผู้ใช้นี้ (หรือถูกปิดการใช้งาน)", "NOT_FOUND");
  const canEdit = isSuperAdmin(viewer);
  const records = t[OO_TAB].rows.filter((r) => r.oo_id && lc(r.user_email) === target).sort((a, b) => b.month.localeCompare(a.month));
  const topics = t[OO_TOPICS_TAB].rows.filter((x) => x.topic_id && lc(x.user_email) === target).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const agreements = t[OO_AGREEMENTS_TAB].rows.filter((a) => a.agreement_id && lc(a.user_email) === target);
  return {
    person: { email: person.email, name: person.name, positions: person.positions.map(positionLabel) },
    month: monthBkk(), canEdit, isSelf: isSelf(viewer, target),
    records: records.map((r) => ({ month: r.month, status: r.status, meeting_date: r.meeting_date, visible: canEdit || r.status === "done", agreements: agreements.filter((a) => a.oo_id === r.oo_id).length })),
    topics: topics.map((x) => ({ topic_id: x.topic_id, month: x.month, text: x.text, discussed: yes(x.discussed), created_at: x.created_at, mine: lc(x.added_by) === target })),
    openAgreements: agreements.filter((a) => a.status === "open").sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9")).map(agreementOut),
  };
}

/** บันทึกเดือนหนึ่ง · ยังไม่ done → แนบข้อมูลสด (KPI เดือนก่อน / งานค้าง / ข้อตกลงค้าง / หัวข้อ) ให้ผู้บริหาร */
export async function getOneOnOne(viewer: V, targetRaw: string, month: string) {
  const target = lc(targetRaw);
  guard(() => requireViewPerson(viewer, target));
  if (!isMonth(month)) throw new OneOnOneError(422, "เดือนไม่ถูกต้อง (YYYY-MM)", "VALIDATION");
  const t = await load(), canEdit = isSuperAdmin(viewer);
  const rec = recordOf(t, target, month);
  const ooId = rec?.oo_id ?? ooIdOf(target, month);
  const agreements = t[OO_AGREEMENTS_TAB].rows.filter((a) => a.agreement_id && a.oo_id === ooId).map(agreementOut);
  const topics = t[OO_TOPICS_TAB].rows.filter((x) => x.topic_id && lc(x.user_email) === target && x.month === month).map((x) => ({ topic_id: x.topic_id, text: x.text, discussed: yes(x.discussed), mine: lc(x.added_by) === target }));
  const view = rec ? viewOf(rec, canEdit) : null;
  const hidden = !!view && "hidden" in view;
  const out = { month, record: view, agreements: hidden ? [] : agreements, topics, canEdit, live: null as null | { kpi: KpiSnapshot; openTasks: OpenTask[]; previousAgreements: ReturnType<typeof agreementOut>[]; jdPending: JdPending } };
  if (canEdit && rec?.status !== "done") {
    const [kpi, openTasks, jdPending] = await Promise.all([kpiFor(target, month), openTasksFor(target), jdPendingFor(target)]);
    out.live = { kpi, openTasks, previousAgreements: openAgreementsBefore(target, t[OO_AGREEMENTS_TAB].rows, ooId).map(agreementOut), jdPending };
  }
  return out;
}

// ── เขียน (Super Admin) ──
/** สร้างบันทึกเดือนใหม่ (ฉบับ draft) — เดือนเดิมมีแล้ว = 409 */
export async function createOneOnOne(viewer: V, targetRaw: string, month: string) {
  guard(() => requireSuperAdmin(viewer));
  const target = lc(targetRaw);
  if (!isMonth(month)) throw new OneOnOneError(422, "เดือนไม่ถูกต้อง (YYYY-MM)", "VALIDATION");
  const t = await load();
  const person = peopleOf(t).find((p) => p.email === target);
  if (!person || !isTeamMember(person.role)) throw new OneOnOneError(404, "ไม่พบพนักงานนี้", "NOT_FOUND");
  if (recordOf(t, target, month) || t[OO_TAB].rows.some((r) => r.oo_id === ooIdOf(target, month))) throw new OneOnOneError(409, `มีบันทึก 1:1 ของเดือน ${month} แล้ว (เดือนละ 1 ฉบับ)`, "DUPLICATE");
  const now = new Date().toISOString(), actor = lc(viewer.email);
  const rec: Row = { ...Object.fromEntries(OO_COLUMNS.map((c) => [c, ""])), oo_id: ooIdOf(target, month), user_email: target, month, status: "draft", created_by: actor, created_at: now, updated_by: actor, updated_at: now };
  await atomicWrite([{ insert: OO_TAB, rows: [toRow(t[OO_TAB].headers, rec)] }]);
  await writeAudit(actor, "one_on_one_create", "one_on_one", rec.oo_id, `เปิดบันทึก 1:1 ${person.name} เดือน ${month}`);
  return { oo_id: rec.oo_id, month };
}

/** บันทึกเนื้อหา (draft อัตโนมัติระหว่างพิมพ์ หรือ finish = บันทึกเป็น done + snapshot + แจ้งเจ้าตัว) */
export async function saveOneOnOne(viewer: V, targetRaw: string, month: string, input: Record<string, unknown>, finish: boolean) {
  guard(() => requireSuperAdmin(viewer));
  const target = lc(targetRaw);
  if (!isMonth(month)) throw new OneOnOneError(422, "เดือนไม่ถูกต้อง (YYYY-MM)", "VALIDATION");
  const t = await load(), prev = recordOf(t, target, month);
  if (!prev) throw new OneOnOneError(404, "ยังไม่ได้เปิดบันทึกเดือนนี้", "NOT_FOUND");
  const val = validateOneOnOne(input, finish);
  if (!val.ok) throw new OneOnOneError(422, "ข้อมูลไม่ครบหรือไม่ถูกต้อง กรุณาตรวจช่องที่ระบุ", "VALIDATION", val.errors);
  const v = val.v, now = new Date().toISOString(), actor = lc(viewer.email);
  // ข้อตกลงเดิมของบันทึกนี้: เก็บสถานะ (เจ้าตัวอาจติ๊กเสร็จไปแล้ว) · ข้อที่ไม่อยู่ในฟอร์มแล้ว = ลบ
  const AH = t[OO_AGREEMENTS_TAB].headers, old = new Map(t[OO_AGREEMENTS_TAB].rows.filter((a) => a.oo_id === prev.oo_id).map((a) => [a.agreement_id, a]));
  const agreements: Row[] = v.agreements.map((a) => {
    const o = a.agreement_id ? old.get(a.agreement_id) : undefined;
    return { agreement_id: o?.agreement_id ?? crypto.randomUUID(), oo_id: prev.oo_id, user_email: target, what: a.what, due_date: a.due_date, share_to_team: a.share_to_team ? "y" : "n", status: o?.status || "open", done_at: o?.done_at ?? "", updated_by: actor, updated_at: now };
  });
  const rec: Row = { ...prev, meeting_date: v.meeting_date, mood: v.mood, went_well: v.went_well, to_improve: v.to_improve, blockers: v.blockers, ideas: v.ideas, updated_by: actor, updated_at: now };
  const wasDone = prev.status === "done";
  if (finish && !wasDone) {
    const [kpi, tasks] = await Promise.all([kpiFor(target, month), openTasksFor(target)]);
    const prevAgr = openAgreementsBefore(target, t[OO_AGREEMENTS_TAB].rows, prev.oo_id).map((a) => ({ source: "agreement" as const, text: a.what, due: a.due_date, href: personHref(target) }));
    rec.kpi_snapshot = JSON.stringify(kpi); rec.open_tasks_snapshot = JSON.stringify([...tasks, ...prevAgr]); rec.status = "done";
  }
  await atomicWrite([
    { update: OO_TAB, idCol: "oo_id", id: prev.oo_id, values: toRow(t[OO_TAB].headers, rec) },
    { deleteWhere: OO_AGREEMENTS_TAB, col: "oo_id", value: prev.oo_id },
    ...(agreements.length ? [{ insert: OO_AGREEMENTS_TAB, rows: agreements.map((a) => toRow(AH, a)) }] : []),
  ]);
  if (finish || wasDone) {
    const changed = OO_COLUMNS.filter((c) => !["updated_by", "updated_at", "kpi_snapshot", "open_tasks_snapshot"].includes(c) && (prev[c] ?? "") !== (rec[c] ?? ""));
    await writeAudit(actor, finish && !wasDone ? "one_on_one_done" : "one_on_one_update", "one_on_one", prev.oo_id, `1:1 ${target} ${month}: ${changed.join(", ") || "ไม่เปลี่ยนเนื้อหา"} · ข้อตกลง ${old.size} → ${agreements.length}`.slice(0, 900));
  }
  if (finish && !wasDone) await notify([{ to: target, kind: "one_on_one", title: `บันทึก 1:1 เดือน ${month} พร้อมให้ดูแล้ว`, body: agreements.length ? `ข้อตกลง ${agreements.length} ข้อ` : "", href: personHref(target, month), ref_type: "one_on_one", ref_id: prev.oo_id }], actor);
  return { record: viewOf(rec, true), agreements: agreements.map(agreementOut) };
}

/**
 * ยกเลิกร่าง 1:1 (12/12/2026) — ลบบันทึกเดือนนั้นและข้อตกลงในร่าง · เฉพาะฉบับที่ยังเป็นร่าง (ฉบับเสร็จแล้วลบไม่ได้)
 * หัวข้ออยากคุยผูกกับเดือน ไม่ใช่กับบันทึก จึงยังอยู่ · เปิดบันทึกเดือนเดิมใหม่ได้
 */
export async function cancelOneOnOneDraft(viewer: V, targetRaw: string, month: string) {
  guard(() => requireSuperAdmin(viewer));
  const target = lc(targetRaw);
  if (!isMonth(month)) throw new OneOnOneError(422, "เดือนไม่ถูกต้อง (YYYY-MM)", "VALIDATION");
  const t = await load(), prev = recordOf(t, target, month);
  if (!prev) throw new OneOnOneError(404, "ไม่พบบันทึกเดือนนี้", "NOT_FOUND");
  if (prev.status === "done") throw new OneOnOneError(409, "บันทึกนี้เสร็จแล้ว ยกเลิกไม่ได้ (ยกเลิกได้เฉพาะร่าง)", "DONE");
  const agr = t[OO_AGREEMENTS_TAB].rows.filter((a) => a.oo_id === prev.oo_id).length;
  await atomicWrite([{ deleteWhere: OO_AGREEMENTS_TAB, col: "oo_id", value: prev.oo_id }, { deleteWhere: OO_TAB, col: "oo_id", value: prev.oo_id }]);
  const filled = ["meeting_date", "mood", "went_well", "to_improve", "blockers", "ideas"].filter((c) => (prev[c] ?? "").trim());
  await writeAudit(lc(viewer.email), "one_on_one_cancel", "one_on_one", prev.oo_id, `ยกเลิกร่าง 1:1 ${target} ${month} · ช่องที่กรอกไว้: ${filled.join(", ") || "ไม่มี"} · ข้อตกลง ${agr} ข้อ`.slice(0, 900));
  return { cancelled: prev.oo_id, month };
}

/** เปลี่ยนสถานะข้อตกลง · เจ้าตัว: open ↔ done เท่านั้น · Super Admin: open / done / dropped */
export async function setAgreementStatus(viewer: V, agreementId: string, status: string) {
  const t = await load();
  const a = t[OO_AGREEMENTS_TAB].rows.find((x) => x.agreement_id === agreementId);
  // ไม่บอกว่ามีอยู่ ถ้าไม่ใช่ของตัวเอง (กันเดารหัส)
  if (!a || !(isSuperAdmin(viewer) || isSelf(viewer, a.user_email))) throw new OneOnOneError(404, "ไม่พบข้อตกลงนี้", "NOT_FOUND");
  const allowed = isSuperAdmin(viewer) ? ["open", "done", "dropped"] : ["open", "done"];
  if (!allowed.includes(status)) throw new OneOnOneError(isSuperAdmin(viewer) ? 422 : 403, isSuperAdmin(viewer) ? "สถานะไม่ถูกต้อง" : "ติ๊กได้แค่ ทำเสร็จ / ยังไม่เสร็จ", isSuperAdmin(viewer) ? "VALIDATION" : "FORBIDDEN");
  if (a.status === "dropped" && !isSuperAdmin(viewer)) throw new OneOnOneError(403, "ข้อตกลงนี้ยกเลิกแล้ว", "FORBIDDEN");
  if (a.status === status) return { agreement: agreementOut(a) };
  const now = new Date().toISOString();
  const rec = { ...a, status, done_at: status === "done" ? now : "", updated_by: lc(viewer.email), updated_at: now };
  await atomicWrite([{ update: OO_AGREEMENTS_TAB, idCol: "agreement_id", id: a.agreement_id, values: toRow(t[OO_AGREEMENTS_TAB].headers, rec) }]);
  await writeAudit(viewer.email, "one_on_one_agreement", "one_on_one_agreement", a.agreement_id, `${a.what}: ${a.status} → ${status}`.slice(0, 900));
  return { agreement: agreementOut(rec) };
}

/** เพิ่มหัวข้ออยากคุย · เจ้าตัว หรือ Super Admin · เดือนนี้หรือเดือนถัดไป */
export async function addTopic(viewer: V, targetRaw: string, text: unknown, monthRaw?: string) {
  const target = lc(targetRaw);
  guard(() => requireViewPerson(viewer, target));
  const month = monthRaw && isMonth(monthRaw) ? monthRaw : monthBkk();
  let clean: string;
  try { clean = validateTopic(text); } catch (e) { throw new OneOnOneError(422, (e as Error).message, "VALIDATION", { text: (e as Error).message }); }
  const t = await load();
  if (!peopleOf(t).some((p) => p.email === target)) throw new OneOnOneError(404, "ไม่พบผู้ใช้นี้", "NOT_FOUND");
  const rec = { topic_id: crypto.randomUUID(), user_email: target, month, text: clean, added_by: lc(viewer.email), created_at: new Date().toISOString(), discussed: "n" };
  await atomicWrite([{ insert: OO_TOPICS_TAB, rows: [toRow(t[OO_TOPICS_TAB].headers, rec)] }]);
  await writeAudit(viewer.email, "one_on_one_topic", "one_on_one_topic", rec.topic_id, `หัวข้อ 1:1 ${target} ${month}: ${clean}`.slice(0, 900));
  return { topic: { topic_id: rec.topic_id, month, text: clean, discussed: false, mine: lc(viewer.email) === target } };
}

/** ติ๊กว่าคุยหัวข้อนี้แล้ว (Super Admin) */
export async function setTopicDiscussed(viewer: V, topicId: string, discussed: boolean) {
  guard(() => requireSuperAdmin(viewer));
  const t = await load(), x = t[OO_TOPICS_TAB].rows.find((r) => r.topic_id === topicId);
  if (!x) throw new OneOnOneError(404, "ไม่พบหัวข้อนี้", "NOT_FOUND");
  const rec = { ...x, discussed: discussed ? "y" : "n" };
  await atomicWrite([{ update: OO_TOPICS_TAB, idCol: "topic_id", id: topicId, values: toRow(t[OO_TOPICS_TAB].headers, rec) }]);
  await writeAudit(lc(viewer.email), "oo_topic_discussed", "one_on_one_topic", topicId, `หัวข้อ 1:1 ของ ${lc(x.user_email)} · ${discussed ? "คุยแล้ว" : "ยังไม่คุย"}`);
  return { topic_id: topicId, discussed };
}

// ── cron รายวัน 08:00 ──
export async function runOneOnOneDaily(today = todayBkk()) {
  if (!(await getD1())) return { skipped: "no D1" };
  const t = await load(), people = peopleOf(t);
  const members = people.filter((p) => isTeamMember(p.role)), supers = people.filter((p) => p.role === "super_admin").map((p) => p.email);
  const plan = dailyPlan(today, members, supers, t[OO_TAB].rows, t[OO_AGREEMENTS_TAB].rows);
  const month = today.slice(0, 7), items: NotifInput[] = [];
  for (const to of plan.topicInvite) items.push({ to, kind: "one_on_one", title: `เพิ่มหัวข้อที่อยากคุยใน 1:1 เดือน ${month} ได้แล้ว`, body: "เรื่องงาน ปัญหา หรือไอเดีย — เห็นเฉพาะคุณและผู้บริหาร", href: personHref(to), ref_type: "one_on_one_invite", ref_id: `${month}:${to}` });
  if (plan.superReminder) for (const to of plan.superReminder.to) items.push({ to, kind: "one_on_one", title: `1:1 เดือน ${month}: ยังไม่ได้คุย ${plan.superReminder.pending.length} คน`, body: plan.superReminder.pending.join(", ").slice(0, 500), href: "/people", ref_type: "one_on_one_pending", ref_id: month });
  for (const d of plan.dueSoon) items.push({ to: d.to, kind: "one_on_one", title: `ข้อตกลงครบกำหนดอีก 3 วัน: ${d.what}`.slice(0, 300), body: `กำหนดเสร็จ ${d.due_date}`, href: personHref(d.to), ref_type: "one_on_one_agreement", ref_id: `${d.agreement_id}:${d.due_date}` });
  const sent = await notify(items, "system");
  return { today, invite: plan.topicInvite.length, pending: plan.superReminder?.pending.length ?? 0, dueSoon: plan.dueSoon.length, sent };
}

export type { Viewer };
