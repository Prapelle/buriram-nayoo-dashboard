/**
 * แผนงาน (ระบบทีม, 17/12/2026) — ค่าคงที่และฟังก์ชันล้วน (ใช้ได้ทั้ง server และหน้าเว็บ)
 * - แผนงาน = ชื่อ · ช่วงวันที่ · เฟส (ไทม์ไลน์) · สมาชิก · เป้า · งานย่อย
 * - งานย่อยใช้กติกาเดียวกับงานจากประชุม: คนรับผิดชอบ · วันกำหนด · สถานะ (รอทำ / กำลังทำ / เสร็จ) · ขึ้นปฏิทินบริษัท · เลยกำหนด = งานต้องตาม
 * - เป้าเลือกได้ 4 แบบ: % งานย่อยที่เสร็จ · จำนวนการ์ด Production ที่เผยแพร่ · ตัวเลขที่ใส่เอง · ผูกอีเวนต์ในเอกสารบัญชี (จำนวนโครงการ + ยอดขาย)
 * - สิทธิ์: Super Admin / Admin สร้าง-แก้-ลบ · คนรับผิดชอบเปลี่ยนสถานะงานของตัวเอง · ทุก Role ดูได้ · คอมเมนต์ได้ทุก Role ยกเว้น Observer
 */
export type Row = Record<string, string>;
export const PLAN_STATUS = ["ยังไม่เริ่ม", "กำลังทำ", "เสร็จ", "ยกเลิก"] as const;
export const TASK_STATUS = ["รอทำ", "กำลังทำ", "เสร็จ"] as const;
export const TASK_DONE = "เสร็จ";
export const GOAL_TYPES = ["tasks", "cards", "manual", "event"] as const;
export type GoalType = (typeof GOAL_TYPES)[number];
export const GOAL_TYPE_LABEL: Record<GoalType, string> = { tasks: "% งานย่อยที่เสร็จ", cards: "จำนวนการ์ด Production ที่เผยแพร่", manual: "ตัวเลขที่ใส่เอง", event: "ผูกอีเวนต์ในเอกสารบัญชี" };
export const MAX_TASKS = 100, MAX_PHASES = 10, MAX_GOALS = 5, MAX_COMMENT = 1000;
export const planHref = (id: string) => `/plans?id=${encodeURIComponent(id)}`;
export const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z")) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;

export type Phase = { name: string; start: string; end: string };
/** manual: label/target/current/unit · cards: target · event: projects_target / sales_target ใน target ของ key */
export type Goal = { key: string; label: string; target: number | null; current: number | null; unit: string };
export type TaskInput = { task_id: string; title: string; assignee: string; due_date: string; status: string; note: string };
export type PlanInput = { name: string; start_date: string; end_date: string; status: string; owner: string; members: string[]; phases: Phase[]; goal_type: GoalType; goals: Goal[]; event_name: string; detail: string; tasks: TaskInput[] };

const num = (v: unknown): number | null => { const s = String(v ?? "").replace(/[,\s฿]/g, ""); if (!s) return null; const x = Number(s); return Number.isFinite(x) ? x : NaN; };
const str = (v: unknown, n: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n + 1);

/** ตรวจแผนงานทั้งก้อน (ไม่ตรวจว่าอีเวนต์มีจริง — service ตรวจต่อ) · emails = ผู้ใช้ที่ active */
export function validatePlan(raw: Record<string, unknown>, emails: string[]): { ok: true; p: PlanInput } | { ok: false; errors: Record<string, string> } {
  const e: Record<string, string> = {}, known = new Set(emails.map(lc));
  const name = str(raw.name, 200);
  if (!name || name.length > 200) e.name = "ใส่ชื่อแผนงาน 1–200 ตัวอักษร";
  const start_date = String(raw.start_date ?? ""), end_date = String(raw.end_date ?? "");
  if (!isDay(start_date)) e.start_date = "เลือกวันเริ่ม";
  if (!isDay(end_date)) e.end_date = "เลือกวันสิ้นสุด";
  else if (isDay(start_date) && end_date < start_date) e.end_date = "วันสิ้นสุดต้องไม่ก่อนวันเริ่ม";
  const status = String(raw.status ?? PLAN_STATUS[0]);
  if (!(PLAN_STATUS as readonly string[]).includes(status)) e.status = "สถานะไม่ถูกต้อง";
  const owner = lc(raw.owner);
  if (!known.has(owner)) e.owner = "เลือกเจ้าของแผนงาน";
  const members = [...new Set((Array.isArray(raw.members) ? raw.members : []).map(lc).filter(Boolean))];
  if (members.some((m) => !known.has(m))) e.members = "มีสมาชิกที่ไม่อยู่ในระบบ";
  const phases: Phase[] = [];
  const ph = Array.isArray(raw.phases) ? raw.phases : [];
  if (ph.length > MAX_PHASES) e.phases = `เฟสได้ไม่เกิน ${MAX_PHASES}`;
  ph.slice(0, MAX_PHASES).forEach((x, i) => {
    const o = (x ?? {}) as Record<string, unknown>, p = { name: str(o.name, 80), start: String(o.start ?? ""), end: String(o.end ?? "") };
    if (!p.name || p.name.length > 80 || !isDay(p.start) || !isDay(p.end) || p.end < p.start) e[`phases.${i}`] = "เฟสต้องมีชื่อ (ไม่เกิน 80) และวันเริ่ม–สิ้นสุดที่ถูกต้อง";
    phases.push(p);
  });
  phases.sort((a, b) => a.start.localeCompare(b.start));
  const goal_type = String(raw.goal_type ?? "tasks") as GoalType;
  if (!GOAL_TYPES.includes(goal_type)) e.goal_type = "ชนิดเป้าไม่ถูกต้อง";
  const goals: Goal[] = [];
  const gs = Array.isArray(raw.goals) ? raw.goals : [];
  const goalNum = (v: unknown, k: string, int = false) => { const x = num(v); if (x === null) return null; if (Number.isNaN(x) || x < 0 || x > 1e10 || (int && !Number.isInteger(x))) { e[k] = "ต้องเป็นตัวเลข 0 ขึ้นไป"; return null; } return x; };
  if (goal_type === "manual") {
    if (!gs.length) e.goals = "ใส่เป้าอย่างน้อย 1 ข้อ";
    if (gs.length > MAX_GOALS) e.goals = `เป้าได้ไม่เกิน ${MAX_GOALS} ข้อ`;
    gs.slice(0, MAX_GOALS).forEach((x, i) => {
      const o = (x ?? {}) as Record<string, unknown>, label = str(o.label, 80);
      if (!label || label.length > 80) e[`goals.${i}`] = "ใส่ชื่อเป้า (ไม่เกิน 80)";
      const target = goalNum(o.target, `goals.${i}`);
      if (!target) e[`goals.${i}`] = "ใส่เป้าที่มากกว่า 0";
      goals.push({ key: `m${i + 1}`, label, target, current: goalNum(o.current, `goals.${i}`), unit: str(o.unit, 20).slice(0, 20) });
    });
  } else if (goal_type === "cards") {
    const o = (gs[0] ?? {}) as Record<string, unknown>, target = goalNum(o.target, "goals.0", true);
    if (!target) e["goals.0"] = "ใส่จำนวนการ์ดเป้าหมาย";
    goals.push({ key: "cards", label: "การ์ดที่เผยแพร่ (PUBLISHED)", target, current: null, unit: "ใบ" });
  } else if (goal_type === "event") {
    const by = new Map(gs.map((x) => [String(((x ?? {}) as Record<string, unknown>).key ?? ""), (x ?? {}) as Record<string, unknown>]));
    const projects = goalNum(by.get("projects")?.target, "goals.projects", true), sales = goalNum(by.get("sales")?.target, "goals.sales");
    if (!projects && !sales) e.goals = "ใส่เป้าจำนวนโครงการ หรือยอดขาย อย่างน้อย 1 ช่อง";
    if (projects) goals.push({ key: "projects", label: "โครงการ/ลูกค้าที่เข้าร่วม", target: projects, current: null, unit: "ราย" });
    if (sales) goals.push({ key: "sales", label: "ยอดขาย (รับเงินแล้ว ก่อน VAT)", target: sales, current: null, unit: "บาท" });
  }
  const event_name = goal_type === "event" ? str(raw.event_name, 80) : "";
  if (goal_type === "event" && !event_name) e.event_name = "เลือกอีเวนต์";
  const detail = String(raw.detail ?? "").trim();
  if (detail.length > 2000) e.detail = "รายละเอียดยาวเกิน 2000 ตัวอักษร";
  const tasks: TaskInput[] = [];
  const ts = Array.isArray(raw.tasks) ? raw.tasks : [];
  if (ts.length > MAX_TASKS) e.tasks = `งานย่อยได้ไม่เกิน ${MAX_TASKS}`;
  ts.slice(0, MAX_TASKS).forEach((x, i) => {
    const o = (x ?? {}) as Record<string, unknown>;
    const t = { task_id: String(o.task_id ?? ""), title: str(o.title, 200), assignee: lc(o.assignee), due_date: String(o.due_date ?? ""), status: String(o.status || TASK_STATUS[0]), note: String(o.note ?? "").trim() };
    if (!t.title || t.title.length > 200) e[`tasks.${i}.title`] = "ใส่ชื่องาน";
    if (!known.has(t.assignee)) e[`tasks.${i}.assignee`] = "เลือกคนรับผิดชอบ";
    if (!isDay(t.due_date)) e[`tasks.${i}.due_date`] = "เลือกวันกำหนด";
    if (!(TASK_STATUS as readonly string[]).includes(t.status)) e[`tasks.${i}.status`] = "สถานะไม่ถูกต้อง";
    if (t.note.length > 500) e[`tasks.${i}.note`] = "หมายเหตุยาวเกิน 500";
    tasks.push(t);
  });
  if (Object.keys(e).length) return { ok: false, errors: e };
  // เจ้าของ + คนรับผิดชอบงานทุกคน = สมาชิกอัตโนมัติ
  const allMembers = [...new Set([owner, ...members, ...tasks.map((t) => t.assignee)])];
  return { ok: true, p: { name, start_date, end_date, status, owner, members: allMembers, phases, goal_type, goals, event_name, detail, tasks } };
}

export const parseJson = <T>(s: string | undefined, fallback: T): T => { try { const v = JSON.parse(s || ""); return (v ?? fallback) as T; } catch { return fallback; } };

/** ตัวเลขจริงของเป้า (คำนวณที่ service) */
export type Measures = { tasksTotal: number; tasksDone: number; cardsPublished: number; cardsTotal: number; eventProjects: number; eventSales: number };
export type GoalView = Goal & { pct: number | null };
export function planProgress(goal_type: GoalType, goals: Goal[], m: Measures): { goals: GoalView[]; pct: number } {
  const pct = (cur: number, target: number | null) => (target && target > 0 ? Math.min(100, Math.round((cur / target) * 100)) : null);
  if (goal_type === "tasks") {
    const p = m.tasksTotal ? Math.round((m.tasksDone / m.tasksTotal) * 100) : 0;
    return { goals: [{ key: "tasks", label: "งานย่อยที่เสร็จ", target: m.tasksTotal, current: m.tasksDone, unit: "งาน", pct: p }], pct: p };
  }
  const out: GoalView[] = goals.map((g) => {
    const cur = goal_type === "cards" ? m.cardsPublished : goal_type === "event" ? (g.key === "projects" ? m.eventProjects : m.eventSales) : g.current ?? 0;
    return { ...g, current: cur, pct: pct(cur, g.target) };
  });
  const ps = out.map((g) => g.pct).filter((x): x is number => x !== null);
  return { goals: out, pct: ps.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length) : 0 };
}

/** ยอดของอีเวนต์จากเอกสารบัญชี: เงินที่รับแล้ว (ก่อน VAT) · จำนวนลูกค้าที่จ่ายแล้ว — ป้ายอีเวนต์ดูจากใบนั้น ใบแม่ หรือใบต้นสาย */
export function eventMeasures(event: string, docs: Row[], payments: Row[]): { projects: number; sales: number } {
  if (!event) return { projects: 0, sales: 0 };
  const byId = new Map(docs.filter((d) => d.doc_id).map((d) => [d.doc_id, d]));
  const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/,/g, "")); return Number.isFinite(x) ? x : 0; };
  const evOf = (d: Row) => d.event || byId.get(d.parent_doc_id ?? "")?.event || byId.get(d.root_id ?? "")?.event || "";
  const cust = new Set<string>(); let sales = 0;
  for (const p of payments) {
    const d = byId.get(p.doc_id ?? ""); if (!p.payment_id || !d || d.status === "cancelled" || evOf(d) !== event) continue;
    const payable = n(d.total) - n(d.wht); if (!(payable > 0)) continue;
    sales += n(p.amount) * ((n(d.total) - n(d.vat)) / payable);
    cust.add(d.customer_id || lc(d.customer_name));
  }
  return { projects: [...cust].filter(Boolean).length, sales: Math.round(sales * 100) / 100 };
}

/** งานย่อยในรูปแบบเดียวกับงานจากประชุม (ใช้ร่วมกับ งานต้องตาม / งานที่ต้องทำ) */
export function planTaskRows(plans: Row[], tasks: Row[], users: Row[]): Row[] {
  const pBy = new Map(plans.filter((p) => p.plan_id && p.status !== "ยกเลิก").map((p) => [p.plan_id, p]));
  const nameOf = (e: string) => { const u = users.find((x) => lc(x.email) === lc(e)); return (u?.display_name || e.split("@")[0] || "").trim(); };
  return tasks.filter((t) => t.task_id && pBy.has(t.plan_id)).map((t) => ({ ...t, what: t.title, meeting_id: t.plan_id, meeting_title: pBy.get(t.plan_id)!.name, assignee_name: nameOf(t.assignee),
    href: planHref(t.plan_id), code: "แผนงาน", group: "งานจากแผนงาน", ref_kind: "plan" }));
}
