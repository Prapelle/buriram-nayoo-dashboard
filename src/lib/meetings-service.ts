/**
 * บันทึกประชุม (8/12/2026) — ทุกคนดูได้ · สร้าง/แก้/ลบ = Super Admin หรือคนที่มีตำแหน่ง Admin office
 * สถานะงาน: คนรับผิดชอบ หรือคนที่สร้างได้ เปลี่ยนเองได้ · บันทึกแล้วแจ้งเตือนผู้เข้าร่วม + คนรับผิดชอบแต่ละงาน (กระดิ่ง + web push · ไม่ส่งไลน์)
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { notify } from "./notify-service";
import { parsePositions } from "./perf";
import { MEETING_COLUMNS, MEETING_TASK_COLUMNS, MEETING_TASKS_TAB, MEETINGS_TAB } from "./meetings-schema";
import { meetingHref, TASK_DONE, TASK_STATUS, validateMeeting, type Row } from "./meetings";
import { normRole } from "./roles";
import { atomicWrite, readTabs, readWhere, toRow } from "./sheets";
import type { NotifInput } from "./notify";

export class MeetingError extends Error {
  constructor(public status: number, message: string, public code: string, public fields?: Record<string, string>) { super(message); }
}
type Tab = { headers: string[]; rows: Row[] };
type Viewer = { email: string; role: string };
const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
const todayBkk = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const isActive = (v: unknown) => ["TRUE", "1", "YES"].includes(String(v ?? "").toUpperCase());
const nameOf = (u: Row) => (u.display_name || u.email.split("@")[0] || "").trim();

async function load(): Promise<Record<string, Tab>> {
  if (!(await getD1())) throw new MeetingError(409, "บันทึกประชุมต้องใช้ฐานข้อมูล D1 — ผูก D1 (binding DB) แล้ว Deploy ใหม่", "NO_D1");
  const t = await readTabs([MEETINGS_TAB, MEETING_TASKS_TAB, "APP_USERS"]);
  if (!t[MEETINGS_TAB].headers.length) t[MEETINGS_TAB] = { headers: MEETING_COLUMNS, rows: [] };
  if (!t[MEETING_TASKS_TAB].headers.length) t[MEETING_TASKS_TAB] = { headers: MEETING_TASK_COLUMNS, rows: [] };
  return t;
}
/** สร้าง/แก้บันทึกประชุมได้: Super Admin · ตำแหน่ง Admin office */
export async function canManage(v: Viewer): Promise<boolean> {
  if (normRole(v.role) === "super_admin") return true;
  try { return (await readTabs(["PERF_POSITIONS"])).PERF_POSITIONS.rows.some((r) => lc(r.user_email) === lc(v.email) && parsePositions(r.positions).includes("admin_office")); } catch { return false; }
}
const usersOf = (t: Record<string, Tab>) => t.APP_USERS.rows.filter((u) => u.email && isActive(u.active)).map((u) => ({ email: lc(u.email), name: nameOf(u) })).sort((a, b) => a.name.localeCompare(b.name, "th"));
const parseAtt = (s: string) => { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v.map(lc) : []; } catch { return []; } };
const shape = (m: Row, tasks: Row[]) => ({ ...Object.fromEntries(MEETING_COLUMNS.map((c) => [c, m[c] ?? ""])), attendees: parseAtt(m.attendees),
  tasks: tasks.filter((x) => x.meeting_id === m.meeting_id).sort((a, b) => Number(a.task_no) - Number(b.task_no)).map((x) => Object.fromEntries(MEETING_TASK_COLUMNS.map((c) => [c, x[c] ?? ""]))) });

export async function listMeetings(viewer: Viewer) {
  const t = await load();
  const meetings = t[MEETINGS_TAB].rows.filter((m) => m.meeting_id).sort((a, b) => (b.meeting_date + b.created_at).localeCompare(a.meeting_date + a.created_at)).map((m) => shape(m, t[MEETING_TASKS_TAB].rows));
  return { meetings, users: usersOf(t), statuses: [...TASK_STATUS], canManage: await canManage(viewer), me: lc(viewer.email), today: todayBkk() };
}

export async function saveMeeting(input: Record<string, unknown>, viewer: Viewer) {
  if (!(await canManage(viewer))) throw new MeetingError(403, "สร้าง/แก้บันทึกประชุมได้เฉพาะ Admin office และ Super Admin", "FORBIDDEN");
  const t = await load(), users = usersOf(t);
  const v = validateMeeting(input, users.map((u) => u.email));
  if (!v.ok) throw new MeetingError(422, "ข้อมูลไม่ครบหรือไม่ถูกต้อง กรุณาตรวจช่องที่ระบุ", "VALIDATION", v.errors);
  const id = String(input.meeting_id ?? ""), now = new Date().toISOString(), actor = lc(viewer.email), today = todayBkk();
  const prev = id ? t[MEETINGS_TAB].rows.find((m) => m.meeting_id === id) : undefined;
  if (id && !prev) throw new MeetingError(404, "ไม่พบบันทึกประชุมนี้ (อาจถูกลบ) กรุณาโหลดใหม่", "NOT_FOUND");
  if (prev && String(input.updated_at_seen ?? "") !== prev.updated_at) throw new MeetingError(409, "บันทึกนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่", "STALE");
  const meetingId = prev?.meeting_id ?? crypto.randomUUID();
  const oldTasks = new Map(t[MEETING_TASKS_TAB].rows.filter((x) => x.meeting_id === meetingId).map((x) => [x.task_id, x]));
  const rec: Row = { ...Object.fromEntries(MEETING_COLUMNS.map((c) => [c, ""])), ...(prev ?? {}), meeting_id: meetingId, title: v.m.title, meeting_date: v.m.meeting_date, attendees: JSON.stringify(v.m.attendees), decisions: v.m.decisions,
    created_by: prev?.created_by || actor, created_at: prev?.created_at || now, updated_by: actor, updated_at: now };
  const tasks: Row[] = v.m.tasks.map((x, i) => {
    const old = x.task_id ? oldTasks.get(x.task_id) : undefined;
    const done_day = x.status === TASK_DONE ? (old?.status === TASK_DONE && old.done_day ? old.done_day : today) : "";
    return { task_id: old?.task_id ?? crypto.randomUUID(), meeting_id: meetingId, task_no: String(i + 1), assignee: x.assignee, what: x.what, place: x.place, how: x.how, due_date: x.due_date, status: x.status, done_day, created_at: old?.created_at || now, updated_by: actor, updated_at: now };
  });
  const MH = t[MEETINGS_TAB].headers, TH = t[MEETING_TASKS_TAB].headers;
  await atomicWrite([
    ...(prev ? [{ update: MEETINGS_TAB, idCol: "meeting_id", id: meetingId, values: toRow(MH, rec) }] : [{ insert: MEETINGS_TAB, rows: [toRow(MH, rec)] }]),
    { deleteWhere: MEETING_TASKS_TAB, col: "meeting_id", value: meetingId },
    ...(tasks.length ? [{ insert: MEETING_TASKS_TAB, rows: tasks.map((x) => toRow(TH, x)) }] : []),
  ]);
  // แจ้งเตือน: สร้างใหม่ = ผู้เข้าร่วมทุกคน + คนรับผิดชอบทุกงาน · แก้ไข = ผู้เข้าร่วมที่เพิ่มใหม่ + งานใหม่/เปลี่ยนคนรับผิดชอบ
  const href = meetingHref(meetingId), before = new Set(prev ? parseAtt(prev.attendees) : []), items: NotifInput[] = [];
  for (const e of v.m.attendees) if (!before.has(e)) items.push({ to: e, kind: "meeting", title: `บันทึกประชุม: ${rec.title}`, body: `ประชุมวันที่ ${rec.meeting_date}${tasks.length ? ` · งาน ${tasks.length} รายการ` : ""}`, href, ref_type: "meeting", ref_id: meetingId });
  for (const x of tasks) { const old = oldTasks.get(x.task_id); if (!old || old.assignee !== x.assignee) items.push({ to: x.assignee, kind: "assign", title: `งานจากประชุม: ${x.what}`.slice(0, 300), body: `${rec.title} · กำหนดเสร็จ ${x.due_date}${x.place ? ` · ที่ ${x.place}` : ""}`, href, ref_type: "meeting_task", ref_id: x.task_id }); }
  await notify(items, actor);
  await writeAudit(actor, prev ? "meeting_update" : "meeting_create", "meeting", meetingId, `${rec.meeting_date} ${rec.title} · ผู้เข้าร่วม ${v.m.attendees.length} · งาน ${tasks.length}`);
  return { meeting: shape(rec, tasks), notified: items.length };
}

/** เปลี่ยนสถานะงาน — คนรับผิดชอบ หรือ Admin office / Super Admin */
export async function setTaskStatus(taskId: string, status: string, viewer: Viewer) {
  if (!(TASK_STATUS as readonly string[]).includes(status)) throw new MeetingError(422, "สถานะไม่ถูกต้อง", "VALIDATION");
  await load();
  const task = (await readWhere(MEETING_TASKS_TAB, { task_id: taskId })).rows[0];
  if (!task) throw new MeetingError(404, "ไม่พบงานนี้ (อาจถูกแก้ไข) กรุณาโหลดใหม่", "NOT_FOUND");
  if (lc(task.assignee) !== lc(viewer.email) && !(await canManage(viewer))) throw new MeetingError(403, "เปลี่ยนสถานะได้เฉพาะคนรับผิดชอบงานนี้", "FORBIDDEN");
  if (task.status === status) return { task };
  const now = new Date().toISOString(), H = (await readTabs([MEETING_TASKS_TAB]))[MEETING_TASKS_TAB].headers;
  const rec = { ...task, status, done_day: status === TASK_DONE ? todayBkk() : "", updated_by: lc(viewer.email), updated_at: now };
  await atomicWrite([{ update: MEETING_TASKS_TAB, idCol: "task_id", id: taskId, values: toRow(H, rec) }]);
  await writeAudit(viewer.email, "meeting_task_status", "meeting_task", taskId, `${task.what}: ${task.status} → ${status}`);
  return { task: rec };
}

export async function deleteMeeting(id: string, viewer: Viewer) {
  if (!(await canManage(viewer))) throw new MeetingError(403, "ลบบันทึกประชุมได้เฉพาะ Admin office และ Super Admin", "FORBIDDEN");
  const t = await load(), m = t[MEETINGS_TAB].rows.find((x) => x.meeting_id === id);
  if (!m) throw new MeetingError(404, "ไม่พบบันทึกประชุมนี้", "NOT_FOUND");
  await atomicWrite([{ deleteWhere: MEETING_TASKS_TAB, col: "meeting_id", value: id }, { deleteWhere: MEETINGS_TAB, col: "meeting_id", value: id }]);
  await writeAudit(viewer.email, "meeting_delete", "meeting", id, `${m.meeting_date} ${m.title}`);
  return { deleted: id };
}

/** งานจากประชุมของฉันที่ยังไม่เสร็จ (หน้าแรก) — เรียงตามกำหนดเสร็จ */
export async function myMeetingTasks(email: string) {
  if (!(await getD1())) return [];
  try {
    const me = lc(email);
    const [tasks, meetings] = await Promise.all([readWhere(MEETING_TASKS_TAB, { assignee: me }).then((x) => x.rows), readTabs([MEETINGS_TAB]).then((x) => x[MEETINGS_TAB].rows)]);
    const mBy = new Map(meetings.map((m) => [m.meeting_id, m]));
    return tasks.filter((x) => x.task_id && x.status !== TASK_DONE && mBy.has(x.meeting_id)).map((x) => ({ task_id: x.task_id, meeting_id: x.meeting_id, meeting_title: mBy.get(x.meeting_id)!.title, what: x.what, place: x.place, due_date: x.due_date, status: x.status }))
      .sort((a, b) => a.due_date.localeCompare(b.due_date));
  } catch { return []; }
}
