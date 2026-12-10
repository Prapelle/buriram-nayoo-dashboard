/**
 * 1:1 รายเดือน (ระบบทีม เฟส 1, 10/12/2026) — ค่าคงที่ + ตรวจข้อมูล + คำนวณ (ฟังก์ชันล้วน ๆ ไม่แตะฐานข้อมูล)
 * - หนึ่งคนมีบันทึกได้เดือนละ 1 ฉบับ (user_email + month)
 * - ตอนบันทึกเป็น done เก็บ KPI เดือนก่อน + งานค้าง เป็น snapshot (ตัวเลขย้อนหลังไม่เปลี่ยนแม้คำนวณ KPI ใหม่)
 * - ข้อตกลง share_to_team = ขึ้นหน้างานต้องตาม (แสดงแค่เนื้องานและวันเสร็จ ไม่บอกว่ามาจาก 1:1)
 */
export type Row = Record<string, string>;
export const OO_STATUS = ["draft", "done"] as const;
export const AGREEMENT_STATUS = ["open", "done", "dropped"] as const;
export type AgreementStatus = (typeof AGREEMENT_STATUS)[number];
export const MAX_AGREEMENTS = 20;
export const MAX_TEXT = 3000;
export const MAX_TOPIC = 500;
/** แจ้งเตือนเจ้าตัวก่อนข้อตกลงครบกำหนดกี่วัน */
export const AGREEMENT_REMIND_DAYS = 3;
/** วันที่ของเดือนที่แจ้ง Super Admin ว่ายังไม่ได้คุยกับใคร */
export const REMIND_SUPER_DAY = 7;

export const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
const clean = (v: unknown) => String(v ?? "").replace(/\r\n?/g, "\n").trim();
export const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z")) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
export const todayBkk = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
export const monthBkk = (now = Date.now()) => todayBkk(now).slice(0, 7);
export const prevMonth = (m: string) => { const [y, mo] = m.split("-").map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`; };
export const addDays = (d: string, n: number) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const yes = (v: unknown) => ["y", "yes", "true", "1"].includes(lc(v));
/** รหัสบันทึก: ผูกกับคน + เดือน (ช่วยกันสร้างซ้ำ) */
export const ooIdOf = (email: string, month: string) => `oo:${month}:${lc(email)}`;
export const personHref = (email: string, month?: string) => `/people/${encodeURIComponent(lc(email))}${month ? `?tab=1on1&month=${month}` : ""}`;

/** คนที่มี 1:1 = ผู้ใช้ที่ใช้งานอยู่ ไม่ใช่ Super Admin (ผู้บริหารเป็นคนคุย) และไม่ใช่ Observer (คนนอกทีม) */
export const isTeamMember = (role: string | null | undefined) => !!role && role !== "super_admin" && role !== "observer";

export type AgreementInput = { agreement_id: string; what: string; due_date: string; share_to_team: boolean };
export type OoInput = { meeting_date: string; mood: string; went_well: string; to_improve: string; blockers: string; ideas: string; agreements: AgreementInput[] };

/** ตรวจฟอร์ม 1:1 · strict = ตอนกด "บันทึกเสร็จ" (ต้องมีวันที่คุย) · draft ยอมช่องว่าง */
export function validateOneOnOne(input: Record<string, unknown>, strict: boolean): { ok: true; v: OoInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const v: OoInput = { meeting_date: clean(input.meeting_date), mood: clean(input.mood), went_well: clean(input.went_well), to_improve: clean(input.to_improve), blockers: clean(input.blockers), ideas: clean(input.ideas), agreements: [] };
  if (v.meeting_date && !isDay(v.meeting_date)) errors.meeting_date = "วันที่ไม่ถูกต้อง";
  if (strict && !v.meeting_date) errors.meeting_date = "ใส่วันที่คุย";
  if (v.mood && !/^[1-5]$/.test(v.mood)) errors.mood = "เลือก 1–5";
  for (const k of ["went_well", "to_improve", "blockers", "ideas"] as const) if (v[k].length > MAX_TEXT) errors[k] = `ยาวเกิน ${MAX_TEXT.toLocaleString()} ตัวอักษร`;
  const raw = Array.isArray(input.agreements) ? (input.agreements as Record<string, unknown>[]) : [];
  if (raw.length > MAX_AGREEMENTS) errors.agreements = `ข้อตกลงได้ไม่เกิน ${MAX_AGREEMENTS} ข้อ`;
  raw.slice(0, MAX_AGREEMENTS).forEach((r, i) => {
    const a: AgreementInput = { agreement_id: clean(r.agreement_id), what: clean(r.what).replace(/\s+/g, " "), due_date: clean(r.due_date), share_to_team: r.share_to_team === true || yes(r.share_to_team) };
    if (!a.what && !a.due_date) return; // แถวว่าง (ระหว่างพิมพ์) ข้าม
    if (!a.what) errors[`agreements.${i}.what`] = "ใส่ว่าจะทำอะไร"; else if (a.what.length > 500) errors[`agreements.${i}.what`] = "ยาวเกิน 500 ตัวอักษร";
    if (a.due_date && !isDay(a.due_date)) errors[`agreements.${i}.due_date`] = "วันที่ไม่ถูกต้อง";
    if (strict && !a.due_date) errors[`agreements.${i}.due_date`] = "ใส่วันที่ต้องเสร็จ";
    v.agreements.push(a);
  });
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, v };
}

export function validateTopic(text: unknown): string {
  const t = clean(text).replace(/\s+/g, " ");
  if (!t) throw Object.assign(new Error("ใส่หัวข้อที่อยากคุย"), { field: "text" });
  if (t.length > MAX_TOPIC) throw Object.assign(new Error(`หัวข้อยาวเกิน ${MAX_TOPIC} ตัวอักษร`), { field: "text" });
  return t;
}

// ── snapshot ──
export type KpiLine = { key: string; label: string; unit: string; actual: number | null; target: number | null; pct: number | null; missed: boolean };
export type KpiSnapshot = { month: string; positions: { key: string; label: string; score: number | null; metrics: KpiLine[] }[]; overall: number | null; error?: string };
type ReportLike = { positions: { key: string; label: string; score?: number | null; metrics: { key: string; label: string; unit: string; actual: number | null; target: number | null; pct: number | null }[] }[]; overall: number | null };
/** หลุดเป้า = มีเป้าและคะแนนไม่ถึง 100 (pct = คะแนนจาก scoreOf: ตัวชี้วัดแบบยิ่งน้อยยิ่งดีก็ใช้ได้) · ไม่มีเป้า/ไม่มีข้อมูล ไม่ไฮไลต์ */
export const isMissed = (m: { target: number | null; pct: number | null }) => m.target !== null && m.pct !== null && m.pct < 100;
export function kpiSnapshotOf(month: string, report: ReportLike | null | undefined, error?: string): KpiSnapshot {
  if (!report) return { month, positions: [], overall: null, ...(error ? { error } : {}) };
  return { month, overall: report.overall, positions: report.positions.map((p) => ({ key: p.key, label: p.label, score: p.score ?? null,
    metrics: p.metrics.map((m) => ({ key: m.key, label: m.label, unit: m.unit, actual: m.actual, target: m.target, pct: m.pct, missed: isMissed(m) })) })) };
}
export type OpenTask = { source: "meeting" | "follow" | "agreement"; text: string; due: string; href: string };

/** งานจากประชุมของคนนี้ที่ยังไม่เสร็จ (ไม่สนว่าเลยกำหนดหรือยัง) */
export function openMeetingTasks(email: string, tasks: Row[], meetings: Row[]): OpenTask[] {
  const mBy = new Map(meetings.filter((m) => m.meeting_id).map((m) => [m.meeting_id, m]));
  return tasks.filter((t) => t.task_id && lc(t.assignee) === lc(email) && t.status !== "เสร็จ" && mBy.has(t.meeting_id))
    .map((t) => ({ source: "meeting" as const, text: `${t.what} (${mBy.get(t.meeting_id)!.title})`, due: t.due_date ?? "", href: `/meetings?id=${encodeURIComponent(t.meeting_id)}` }))
    .sort((a, b) => a.due.localeCompare(b.due));
}

/** ข้อตกลงที่ยัง open ของคนนี้ จาก 1:1 ฉบับอื่น (ไม่รวมฉบับเดือนนี้) */
export const openAgreementsBefore = (email: string, agreements: Row[], ooId: string) =>
  agreements.filter((a) => a.agreement_id && lc(a.user_email) === lc(email) && a.status === "open" && a.oo_id !== ooId).sort((a, b) => (a.due_date || "9").localeCompare(b.due_date || "9"));

// ── งานต้องตาม: ข้อตกลงที่แชร์ให้ทีม ──
/** แถวสำหรับ perf-admin teamItems (kind agreement) — เฉพาะ share_to_team = y · ไม่มีข้อมูลว่ามาจาก 1:1 */
export function sharedAgreementRows(agreements: Row[], users: Row[]): Row[] {
  const nameOf = (e: string) => { const u = users.find((x) => lc(x.email) === lc(e)); return (u?.display_name || e.split("@")[0] || "").trim(); };
  return agreements.filter((a) => a.agreement_id && yes(a.share_to_team) && a.status !== "dropped")
    .map((a) => ({ agreement_id: a.agreement_id, what: a.what, due_date: a.due_date, status: a.status, done_day: a.done_at ? todayBkk(Date.parse(a.done_at)) : "", assignee: lc(a.user_email), assignee_name: nameOf(a.user_email) }));
}

// ── แจ้งเตือนตามเวลา (cron รายวัน 08:00) ──
export type DailyPlan = { topicInvite: string[]; superReminder: { to: string[]; pending: string[] } | null; dueSoon: { to: string; agreement_id: string; what: string; due_date: string }[] };
/**
 * today = วันที่ไทย · members = คนที่มี 1:1 ({email,name}) · supers = อีเมล Super Admin
 * - วันที่ 1: แจ้งทุกคนว่าเพิ่มหัวข้อ 1:1 ได้
 * - วันที่ 7: แจ้ง Super Admin ชื่อคนที่ยังไม่ได้คุยเดือนนี้ (ยังไม่มีบันทึก done)
 * - ทุกวัน: ข้อตกลง open ที่ครบกำหนดอีก 3 วัน → แจ้งเจ้าตัว
 */
export function dailyPlan(today: string, members: { email: string; name: string }[], supers: string[], records: Row[], agreements: Row[]): DailyPlan {
  const day = Number(today.slice(8, 10)), month = today.slice(0, 7);
  const doneSet = new Set(records.filter((r) => r.month === month && r.status === "done").map((r) => lc(r.user_email)));
  const memberSet = new Set(members.map((m) => lc(m.email)));
  const pending = members.filter((m) => !doneSet.has(lc(m.email))).map((m) => m.name);
  const remindDay = addDays(today, AGREEMENT_REMIND_DAYS);
  return {
    topicInvite: day === 1 ? members.map((m) => lc(m.email)) : [],
    superReminder: day === REMIND_SUPER_DAY && pending.length && supers.length ? { to: supers.map(lc), pending } : null,
    dueSoon: agreements.filter((a) => a.agreement_id && a.status === "open" && a.due_date === remindDay && memberSet.has(lc(a.user_email)))
      .map((a) => ({ to: lc(a.user_email), agreement_id: a.agreement_id, what: a.what, due_date: a.due_date })),
  };
}

/** รูปบันทึกสำหรับส่งออก API: เจ้าตัวเห็นเนื้อหาเฉพาะฉบับที่ done (draft = ผู้บริหารยังเขียนอยู่) */
export function viewOf(rec: Row, canEdit: boolean) {
  const parse = <T,>(s: string, d: T): T => { try { return s ? (JSON.parse(s) as T) : d; } catch { return d; } };
  const base = { oo_id: rec.oo_id, user_email: rec.user_email, month: rec.month, status: rec.status, meeting_date: rec.meeting_date, updated_at: rec.updated_at };
  if (!canEdit && rec.status !== "done") return { ...base, hidden: true as const };
  return { ...base, mood: rec.mood, went_well: rec.went_well, to_improve: rec.to_improve, blockers: rec.blockers, ideas: rec.ideas,
    kpi_snapshot: parse<KpiSnapshot | null>(rec.kpi_snapshot, null), open_tasks_snapshot: parse<OpenTask[] | null>(rec.open_tasks_snapshot, null) };
}
