/** บันทึกประชุม (8/12/2026) — ค่าคงที่ + ตรวจข้อมูล (ฟังก์ชันล้วน ๆ) */
export type Row = Record<string, string>;
export const TASK_STATUS = ["รอทำ", "กำลังทำ", "เสร็จ"] as const;
export const TASK_DONE = "เสร็จ";
export const MAX_TASKS = 50;
export const meetingHref = (id: string) => `/meetings?id=${encodeURIComponent(id)}`;
const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z"));
const clean = (v: unknown) => String(v ?? "").replace(/\r\n?/g, "\n").trim();
const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();

export type TaskInput = { task_id: string; assignee: string; what: string; place: string; how: string; due_date: string; status: string };
export type MeetingInput = { title: string; meeting_date: string; attendees: string[]; decisions: string; tasks: TaskInput[] };
/** emails = อีเมลผู้ใช้ที่เลือกได้ (ผู้เข้าร่วม / คนรับผิดชอบ ต้องเป็นผู้ใช้ในระบบ) */
export function validateMeeting(input: Record<string, unknown>, emails: string[]): { ok: true; m: MeetingInput } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {}, ok = new Set(emails.map(lc));
  const attendees = [...new Set((Array.isArray(input.attendees) ? input.attendees : []).map(lc).filter(Boolean))];
  const m: MeetingInput = { title: clean(input.title).replace(/\s+/g, " "), meeting_date: clean(input.meeting_date), attendees, decisions: clean(input.decisions), tasks: [] };
  if (!m.title) errors.title = "ใส่หัวข้อประชุม"; else if (m.title.length > 200) errors.title = "ยาวเกิน 200 ตัวอักษร";
  if (!isDay(m.meeting_date)) errors.meeting_date = "เลือกวันที่ประชุม";
  if (!attendees.length) errors.attendees = "เลือกผู้เข้าร่วมอย่างน้อย 1 คน"; else if (attendees.some((e) => !ok.has(e))) errors.attendees = "ผู้เข้าร่วมต้องเป็นผู้ใช้ในระบบ";
  if (m.decisions.length > 5000) errors.decisions = "ยาวเกิน 5,000 ตัวอักษร";
  const raw = Array.isArray(input.tasks) ? (input.tasks as Record<string, unknown>[]) : [];
  if (raw.length > MAX_TASKS) errors.tasks = `รายการงานได้ไม่เกิน ${MAX_TASKS} รายการ`;
  raw.slice(0, MAX_TASKS).forEach((r, i) => {
    const t: TaskInput = { task_id: clean(r.task_id), assignee: lc(r.assignee), what: clean(r.what), place: clean(r.place), how: clean(r.how), due_date: clean(r.due_date), status: clean(r.status) || TASK_STATUS[0] };
    const e = (k: string, msg: string) => { errors[`tasks.${i}.${k}`] = msg; };
    if (!t.assignee) e("assignee", "เลือกคนรับผิดชอบ"); else if (!ok.has(t.assignee)) e("assignee", "ต้องเป็นผู้ใช้ในระบบ");
    if (!t.what) e("what", "ใส่ว่าทำอะไร"); else if (t.what.length > 500) e("what", "ยาวเกิน 500 ตัวอักษร");
    if (t.place.length > 300) e("place", "ยาวเกิน 300 ตัวอักษร");
    if (t.how.length > 1000) e("how", "ยาวเกิน 1,000 ตัวอักษร");
    if (!isDay(t.due_date)) e("due_date", "เลือกวันกำหนดเสร็จ");
    if (!(TASK_STATUS as readonly string[]).includes(t.status)) e("status", "สถานะไม่ถูกต้อง");
    m.tasks.push(t);
  });
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, m };
}

/** งานจากประชุม + ชื่อประชุม/คนรับผิดชอบ (ใช้ในหน้า งานต้องตาม และตัวชี้วัด admin_office.team_follow) */
export function meetingTaskRows(meetings: Row[], tasks: Row[], users: Row[]): Row[] {
  const mBy = new Map(meetings.filter((m) => m.meeting_id).map((m) => [m.meeting_id, m]));
  const nameOf = (e: string) => { const u = users.find((x) => lc(x.email) === lc(e)); return (u?.display_name || e.split("@")[0] || "").trim(); };
  return tasks.filter((t) => t.task_id && mBy.has(t.meeting_id)).map((t) => ({ ...t, meeting_title: mBy.get(t.meeting_id)!.title, assignee_name: nameOf(t.assignee) }));
}
