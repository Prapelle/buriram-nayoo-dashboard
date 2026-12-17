/**
 * แผนงาน (ระบบทีม, 17/12/2026) — ดูกติกาใน plans.ts
 * แจ้งเตือน (กระดิ่ง + Web Push · ไม่ส่ง LINE): ถูกเพิ่มเป็นสมาชิก · ได้รับงานย่อย · คอมเมนต์ในงาน · งานครบกำหนดพรุ่งนี้ · งานเลยกำหนด (วันแรก)
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { notify } from "./notify-service";
import type { NotifInput } from "./notify";
import { normRole, seesFinance } from "./roles";
import { atomicWrite, readTabs, readWhere, toRow, appendRows } from "./sheets";
import { PLAN_COLUMNS, PLAN_COMMENT_COLUMNS, PLAN_COMMENTS_TAB, PLAN_TASK_COLUMNS, PLAN_TASKS_TAB, PLANS_TAB } from "./plans-schema";
import { MAX_COMMENT, PLAN_STATUS, TASK_DONE, TASK_STATUS, eventMeasures, lc, normalizeGoals, parseJson, planHref, planProgress, validatePlan, type Phase, type Row } from "./plans";

export class PlanError extends Error {
  constructor(public status: number, message: string, public code: string, public fields?: Record<string, string>) { super(message); }
}
type Tab = { headers: string[]; rows: Row[] };
type Viewer = { email: string; role: string };
const todayBkk = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const isActive = (v: unknown) => ["TRUE", "1", "YES"].includes(String(v ?? "").toUpperCase());
const nameOfU = (u: Row) => (u.display_name || u.email.split("@")[0] || "").trim();
export const canManagePlans = (v: Viewer) => { const r = normRole(v.role); return r === "super_admin" || r === "admin"; };

async function opt(names: string[]): Promise<Record<string, Tab>> {
  const out: Record<string, Tab> = {};
  await Promise.all(names.map(async (n) => { try { out[n] = (await readTabs([n]))[n]; } catch { out[n] = { headers: [], rows: [] }; } }));
  return out;
}
async function load(extra: string[] = []): Promise<Record<string, Tab>> {
  if (!(await getD1())) throw new PlanError(409, "แผนงานต้องใช้ฐานข้อมูล D1", "NO_D1");
  const t = await opt([PLANS_TAB, PLAN_TASKS_TAB, PLAN_COMMENTS_TAB, "APP_USERS", ...extra]);
  for (const [n, h] of [[PLANS_TAB, PLAN_COLUMNS], [PLAN_TASKS_TAB, PLAN_TASK_COLUMNS], [PLAN_COMMENTS_TAB, PLAN_COMMENT_COLUMNS]] as const) if (!t[n].headers.length) t[n] = { headers: [...h], rows: [] };
  return t;
}
const usersOf = (t: Record<string, Tab>) => t.APP_USERS.rows.filter((u) => u.email && isActive(u.active)).map((u) => ({ email: lc(u.email), name: nameOfU(u) })).sort((a, b) => a.name.localeCompare(b.name, "th"));
async function eventNames(): Promise<string[]> {
  try { return (await import("./account-service").then((m) => m.listEvents())).events.map((e) => e.name); } catch { return []; }
}

const goalsOf = (p: Row) => normalizeGoals(p.goal_type, parseJson<unknown>(p.goals, []), p.event_name);
function shapePlan(p: Row, t: Record<string, Tab>, finance: boolean, cardsBy: Map<string, Row[]>, cmtCount: Map<string, number>, acc: { docs: Row[]; payments: Row[] } | null) {
  const tasks = t[PLAN_TASKS_TAB].rows.filter((x) => x.plan_id === p.plan_id).sort((a, b) => Number(a.task_no) - Number(b.task_no))
    .map((x): Record<string, string | number> => ({ ...(Object.fromEntries(PLAN_TASK_COLUMNS.map((c) => [c, x[c] ?? ""])) as Row), comments: cmtCount.get(x.task_id) ?? 0 }));
  const cards = cardsBy.get(p.plan_id) ?? [];
  const goals = goalsOf(p);
  const events: Record<string, { projects: number; sales: number }> = {};
  for (const name of new Set(goals.filter((g) => g.event).map((g) => g.event))) events[name] = acc ? eventMeasures(name, acc.docs, acc.payments) : { projects: 0, sales: 0 };
  const prog = planProgress(goals, { tasksTotal: tasks.length, tasksDone: tasks.filter((x) => x.status === TASK_DONE).length,
    cardsPublished: cards.filter((c) => c.published_at).length, cardsTotal: cards.length, events });
  // ยอดขายเป็นตัวเลขการเงิน: Role ที่ไม่เห็นการเงินเห็นแค่ %
  const goalsOut = prog.goals.map((g) => (!finance && g.type === "event_sales" ? { ...g, current: null, target: null } : g));
  return {
    ...Object.fromEntries(PLAN_COLUMNS.map((c) => [c, p[c] ?? ""])),
    members: parseJson<string[]>(p.members, []), phases: parseJson<Phase[]>(p.phases, []), goal_type: "multi", goals: goalsOut, pct: prog.pct,
    tasks, cards: cards.map((c) => ({ card_id: c.card_id, card_code: c.card_code, title: c.title, stage: c.stage, published_at: c.published_at, who: c.who ?? "" })),
  };
}

export async function listPlans(viewer: Viewer) {
  const evP = eventNames(); // อ่านพร้อมกับตารางแผน (17/12/2026)
  const t = await load(["CONTENT_CARDS", "CONTENT_MEMBERS"]);
  const finance = seesFinance(normRole(viewer.role) ?? "observer");
  const plans = t[PLANS_TAB].rows.filter((p) => p.plan_id);
  const needAcc = plans.some((p) => goalsOf(p).some((g) => g.event));
  const acc = needAcc ? await opt(["ACC_DOCS", "ACC_PAYMENTS"]).then((a) => ({ docs: a.ACC_DOCS.rows, payments: a.ACC_PAYMENTS.rows })) : null;
  const users = usersOf(t), nameOf = (e: string) => users.find((u) => u.email === lc(e))?.name ?? e.split("@")[0];
  const whoBy = new Map<string, string[]>(); for (const m of t.CONTENT_MEMBERS.rows) if (m.card_id) (whoBy.get(m.card_id) ?? whoBy.set(m.card_id, []).get(m.card_id)!).push(nameOf(m.email));
  const cardsBy = new Map<string, Row[]>();
  for (const c of t.CONTENT_CARDS.rows) if (c.card_id && c.plan_id && !c.archived_at) (cardsBy.get(c.plan_id) ?? cardsBy.set(c.plan_id, []).get(c.plan_id)!).push({ ...c, who: [...new Set(whoBy.get(c.card_id) ?? [])].join(", ") });
  const cmt = new Map<string, number>(); for (const c of t[PLAN_COMMENTS_TAB].rows) if (c.task_id) cmt.set(c.task_id, (cmt.get(c.task_id) ?? 0) + 1);
  const order = (p: Row) => (p.status === "เสร็จ" || p.status === "ยกเลิก" ? "1" : "0") + p.start_date;
  return {
    plans: plans.sort((a, b) => order(a).localeCompare(order(b))).map((p) => shapePlan(p, t, finance, cardsBy, cmt, acc)),
    users, statuses: [...PLAN_STATUS], taskStatuses: [...TASK_STATUS], events: await evP,
    canManage: canManagePlans(viewer), canComment: normRole(viewer.role) !== "observer", me: lc(viewer.email), today: todayBkk(),
  };
}

export async function savePlan(input: Record<string, unknown>, viewer: Viewer) {
  if (!canManagePlans(viewer)) throw new PlanError(403, "สร้าง/แก้แผนงานได้เฉพาะ Super Admin และ Admin", "FORBIDDEN");
  const t = await load(), users = usersOf(t);
  const v = validatePlan(input, users.map((u) => u.email));
  if (!v.ok) throw new PlanError(422, "ข้อมูลไม่ครบหรือไม่ถูกต้อง กรุณาตรวจช่องที่ระบุ", "VALIDATION", v.errors);
  if (v.p.goals.some((g) => g.event)) {
    const known = await eventNames(), bad: Record<string, string> = {};
    v.p.goals.forEach((g, i) => { if (g.event && !known.includes(g.event)) bad[`goals.${i}`] = "ไม่พบอีเวนต์นี้"; });
    if (Object.keys(bad).length) throw new PlanError(422, "ไม่พบอีเวนต์นี้ในรายการอีเวนต์ของบัญชี", "VALIDATION", bad);
  }
  const id = String(input.plan_id ?? ""), now = new Date().toISOString(), actor = lc(viewer.email), today = todayBkk();
  const prev = id ? t[PLANS_TAB].rows.find((p) => p.plan_id === id) : undefined;
  if (id && !prev) throw new PlanError(404, "ไม่พบแผนงานนี้ (อาจถูกลบ) กรุณาโหลดใหม่", "NOT_FOUND");
  if (prev && String(input.updated_at_seen ?? "") !== prev.updated_at) throw new PlanError(409, "แผนงานนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่", "STALE");
  const planId = prev?.plan_id ?? crypto.randomUUID();
  const oldTasks = new Map(t[PLAN_TASKS_TAB].rows.filter((x) => x.plan_id === planId).map((x) => [x.task_id, x]));
  const rec: Row = { ...Object.fromEntries(PLAN_COLUMNS.map((c) => [c, ""])), ...(prev ?? {}), plan_id: planId, name: v.p.name, start_date: v.p.start_date, end_date: v.p.end_date, status: v.p.status, owner: v.p.owner,
    members: JSON.stringify(v.p.members), phases: JSON.stringify(v.p.phases), goal_type: v.p.goal_type, goals: JSON.stringify(v.p.goals), event_name: v.p.event_name, detail: v.p.detail,
    created_by: prev?.created_by || actor, created_at: prev?.created_at || now, updated_by: actor, updated_at: now };
  const tasks: Row[] = v.p.tasks.map((x, i) => {
    const old = x.task_id ? oldTasks.get(x.task_id) : undefined;
    const done_day = x.status === TASK_DONE ? (old?.status === TASK_DONE && old.done_day ? old.done_day : today) : "";
    return { task_id: old?.task_id ?? crypto.randomUUID(), plan_id: planId, task_no: String(i + 1), title: x.title, assignee: x.assignee, due_date: x.due_date, status: x.status, done_day, note: x.note, created_at: old?.created_at || now, updated_by: actor, updated_at: now };
  });
  const PH = t[PLANS_TAB].headers, TH = t[PLAN_TASKS_TAB].headers;
  const keep = new Set(tasks.map((x) => x.task_id));
  const dropped = [...oldTasks.keys()].filter((k) => !keep.has(k));
  await atomicWrite([
    ...(prev ? [{ update: PLANS_TAB, idCol: "plan_id", id: planId, values: toRow(PH, rec) }] : [{ insert: PLANS_TAB, rows: [toRow(PH, rec)] }]),
    { deleteWhere: PLAN_TASKS_TAB, col: "plan_id", value: planId },
    ...(tasks.length ? [{ insert: PLAN_TASKS_TAB, rows: tasks.map((x) => toRow(TH, x)) }] : []),
    ...dropped.map((k) => ({ deleteWhere: PLAN_COMMENTS_TAB, col: "task_id", value: k })),
  ]);
  // แจ้งเตือน: สมาชิกใหม่ · งานใหม่ / เปลี่ยนคนรับผิดชอบ (ไม่แจ้งตัวเอง — notify กรองให้)
  const href = planHref(planId), before = new Set(prev ? parseJson<string[]>(prev.members, []) : []), items: NotifInput[] = [];
  for (const e of v.p.members) if (!before.has(e)) items.push({ to: e, kind: "plan", title: `คุณอยู่ในแผนงาน: ${rec.name}`.slice(0, 300), body: `${rec.start_date} → ${rec.end_date}`, href, ref_type: "plan", ref_id: planId });
  for (const x of tasks) { const old = oldTasks.get(x.task_id); if (!old || old.assignee !== x.assignee) items.push({ to: x.assignee, kind: "assign", title: `งานในแผนงาน: ${x.title}`.slice(0, 300), body: `${rec.name} · กำหนด ${x.due_date}`, href, ref_type: "plan_task", ref_id: x.task_id }); }
  await notify(items, actor);
  await writeAudit(actor, prev ? "plan_update" : "plan_create", "plan", planId, `${rec.name} · ${rec.start_date}→${rec.end_date} · สมาชิก ${v.p.members.length} · งาน ${tasks.length}`);
  return { plan_id: planId, updated_at: now, notified: items.length };
}

export async function deletePlan(id: string, viewer: Viewer) {
  if (!canManagePlans(viewer)) throw new PlanError(403, "ลบแผนงานได้เฉพาะ Super Admin และ Admin", "FORBIDDEN");
  const t = await load(), p = t[PLANS_TAB].rows.find((x) => x.plan_id === id);
  if (!p) throw new PlanError(404, "ไม่พบแผนงานนี้", "NOT_FOUND");
  await atomicWrite([{ deleteWhere: PLAN_COMMENTS_TAB, col: "plan_id", value: id }, { deleteWhere: PLAN_TASKS_TAB, col: "plan_id", value: id }, { deleteWhere: PLANS_TAB, col: "plan_id", value: id }]);
  await writeAudit(viewer.email, "plan_delete", "plan", id, p.name);
  return { deleted: id };
}

/** เปลี่ยนสถานะงานย่อย — คนรับผิดชอบ หรือ Super Admin / Admin */
export async function setPlanTaskStatus(taskId: string, status: string, viewer: Viewer) {
  if (!(TASK_STATUS as readonly string[]).includes(status)) throw new PlanError(422, "สถานะไม่ถูกต้อง", "VALIDATION");
  const t = await load();
  const task = t[PLAN_TASKS_TAB].rows.find((x) => x.task_id === taskId);
  if (!task) throw new PlanError(404, "ไม่พบงานนี้ (อาจถูกแก้ไข) กรุณาโหลดใหม่", "NOT_FOUND");
  if (lc(task.assignee) !== lc(viewer.email) && !canManagePlans(viewer)) throw new PlanError(403, "เปลี่ยนสถานะได้เฉพาะคนรับผิดชอบงานนี้", "FORBIDDEN");
  if (task.status === status) return { task };
  const now = new Date().toISOString();
  const rec = { ...task, status, done_day: status === TASK_DONE ? todayBkk() : "", updated_by: lc(viewer.email), updated_at: now };
  await atomicWrite([{ update: PLAN_TASKS_TAB, idCol: "task_id", id: taskId, values: toRow(t[PLAN_TASKS_TAB].headers, rec) }]);
  await writeAudit(viewer.email, "plan_task_status", "plan_task", taskId, `${task.title}: ${task.status} → ${status}`);
  return { task: rec };
}

export async function listTaskComments(taskId: string) {
  const t = await load(), users = usersOf(t), nameOf = (e: string) => users.find((u) => u.email === lc(e))?.name ?? e.split("@")[0];
  return { comments: t[PLAN_COMMENTS_TAB].rows.filter((c) => c.task_id === taskId).sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((c) => ({ comment_id: c.comment_id, author: lc(c.author), author_name: nameOf(c.author), body: c.body, created_at: c.created_at })) };
}

/** คอมเมนต์ในงานย่อย (นับเป็นความเคลื่อนไหวของงาน) — ทุก Role ยกเว้น Observer · แจ้งคนรับผิดชอบ + เจ้าของแผน */
export async function addTaskComment(taskId: string, bodyRaw: unknown, viewer: Viewer) {
  if (normRole(viewer.role) === "observer") throw new PlanError(403, "Observer คอมเมนต์ไม่ได้", "FORBIDDEN");
  const body = String(bodyRaw ?? "").trim();
  if (!body || body.length > MAX_COMMENT) throw new PlanError(422, `พิมพ์ข้อความ 1–${MAX_COMMENT} ตัวอักษร`, "VALIDATION", { body: "ความยาวไม่ถูกต้อง" });
  const t = await load();
  const task = t[PLAN_TASKS_TAB].rows.find((x) => x.task_id === taskId), plan = task ? t[PLANS_TAB].rows.find((p) => p.plan_id === task.plan_id) : undefined;
  if (!task || !plan) throw new PlanError(404, "ไม่พบงานนี้ (อาจถูกลบ) กรุณาโหลดใหม่", "NOT_FOUND");
  const now = new Date().toISOString(), me = lc(viewer.email);
  const row = { comment_id: crypto.randomUUID(), plan_id: plan.plan_id, task_id: taskId, author: me, body, created_at: now };
  await appendRows(PLAN_COMMENTS_TAB, [toRow(t[PLAN_COMMENTS_TAB].headers, row)]);
  // แก้เวลาแก้ไขล่าสุดของงาน (ใช้นับว่า "มีความเคลื่อนไหว")
  await atomicWrite([{ update: PLAN_TASKS_TAB, idCol: "task_id", id: taskId, values: toRow(t[PLAN_TASKS_TAB].headers, { ...task, updated_by: me, updated_at: now }) }]);
  const to = [...new Set([lc(task.assignee), lc(plan.owner)])].filter((e) => e && e !== me);
  await notify(to.map((e) => ({ to: e, kind: "comment" as const, title: `ความคิดเห็นในงาน: ${task.title}`.slice(0, 300), body: body.slice(0, 300), href: planHref(plan.plan_id), ref_type: "plan_comment", ref_id: row.comment_id })), me);
  return { comment: { ...row, author_name: usersOf(t).find((u) => u.email === me)?.name ?? me } };
}

/** แจ้งเตือนรายวัน (Cron 08:00): งานที่ครบกำหนดพรุ่งนี้ · งานที่เพิ่งเลยกำหนดเมื่อวาน (วันแรก) — ไม่นับแผนที่ยกเลิก/เสร็จ */
export async function runPlansDaily(today = todayBkk()) {
  if (!(await getD1())) return { skipped: "no D1" };
  const t = await load(), tomorrow = addDays(today, 1), yesterday = addDays(today, -1);
  const live = new Map(t[PLANS_TAB].rows.filter((p) => p.plan_id && p.status !== "ยกเลิก" && p.status !== "เสร็จ").map((p) => [p.plan_id, p]));
  const items: NotifInput[] = [];
  for (const x of t[PLAN_TASKS_TAB].rows) {
    const p = live.get(x.plan_id); if (!p || !x.task_id || x.status === TASK_DONE || !x.assignee) continue;
    if (x.due_date === tomorrow) items.push({ to: lc(x.assignee), kind: "plan", title: `ครบกำหนดพรุ่งนี้: ${x.title}`.slice(0, 300), body: p.name, href: planHref(p.plan_id), ref_type: "plan_due", ref_id: `${x.task_id}:${x.due_date}` });
    if (x.due_date === yesterday) items.push({ to: lc(x.assignee), kind: "plan", title: `เลยกำหนดแล้ว: ${x.title}`.slice(0, 300), body: `${p.name} · กำหนด ${x.due_date}`, href: planHref(p.plan_id), ref_type: "plan_overdue", ref_id: `${x.task_id}:${x.due_date}` });
  }
  // Cron ถูกเรียกซ้ำในวันเดียวกันได้ (retry) → ข้ามรายการที่เคยส่งแล้ว
  const sentBefore = new Set<string>();
  for (const rt of ["plan_due", "plan_overdue"]) for (const n of (await readWhere("NOTIFICATIONS", { ref_type: rt }).catch(() => ({ rows: [] as Row[] }))).rows) sentBefore.add(`${lc(n.user_email)}|${rt}|${n.ref_id}`);
  const fresh = items.filter((i) => !sentBefore.has(`${i.to}|${i.ref_type}|${i.ref_id}`));
  const sent = await notify(fresh, "system");
  return { today, dueTomorrow: items.filter((i) => i.ref_type === "plan_due").length, overdue: items.filter((i) => i.ref_type === "plan_overdue").length, sent };
}

/** งานย่อยของฉัน (สำหรับงานที่ต้องทำ) */
export async function myPlanTaskRows(email: string): Promise<Row[]> {
  try {
    const me = lc(email);
    const ts = (await readWhere(PLAN_TASKS_TAB, { assignee: me })).rows; if (!ts.length) return [];
    const ps = (await readTabs([PLANS_TAB]))[PLANS_TAB].rows, by = new Map(ps.filter((p) => p.status !== "ยกเลิก").map((p) => [p.plan_id, p.name]));
    return ts.filter((x) => by.has(x.plan_id)).map((x) => ({ ...x, what: x.title, meeting_id: x.plan_id, meeting_title: by.get(x.plan_id) ?? "", href: planHref(x.plan_id), group: "งานจากแผนงาน", ref_kind: "plan" }));
  } catch { return []; }
}
