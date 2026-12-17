/**
 * แผนงาน (ระบบทีม, 17/12/2026) — ค่าคงที่และฟังก์ชันล้วน (ใช้ได้ทั้ง server และหน้าเว็บ)
 * - แผนงาน = ชื่อ · ช่วงวันที่ · เฟส (ไทม์ไลน์) · สมาชิก · เป้า · งานย่อย
 * - งานย่อยใช้กติกาเดียวกับงานจากประชุม: คนรับผิดชอบ · วันกำหนด · สถานะ (รอทำ / กำลังทำ / เสร็จ) · ขึ้นปฏิทินบริษัท · เลยกำหนด = งานต้องตาม
 * - เป้าตั้งได้หลายข้อ (17/12/2026) แต่ละข้อเลือกชนิดเอง: % งานย่อยที่เสร็จ · การ์ด Production ที่เผยแพร่ · ตัวเลขที่ใส่เอง · อีเวนต์ (จำนวนโครงการ / ยอดขาย) — ความคืบหน้ารวม = ค่าเฉลี่ยของทุกข้อ
 *   แผนเก่าที่เก็บแบบเลือกชนิดเดียว (goal_type) ถูกแปลงเป็นรายการเป้าตอนอ่าน (normalizeGoals)
 * - สิทธิ์: Super Admin / Admin สร้าง-แก้-ลบ · คนรับผิดชอบเปลี่ยนสถานะงานของตัวเอง · ทุก Role ดูได้ · คอมเมนต์ได้ทุก Role ยกเว้น Observer
 */
export type Row = Record<string, string>;
export const PLAN_STATUS = ["ยังไม่เริ่ม", "กำลังทำ", "เสร็จ", "ยกเลิก"] as const;
export const TASK_STATUS = ["รอทำ", "กำลังทำ", "เสร็จ"] as const;
export const TASK_DONE = "เสร็จ";
/** ชนิดเป้าแบบเดิม (คอลัมน์ goal_type ของแผนเก่า) · แผนที่บันทึกหลัง 17/12/2026 = "multi" */
export const GOAL_TYPES = ["tasks", "cards", "manual", "event", "multi"] as const;
export type GoalType = (typeof GOAL_TYPES)[number];
/** ชนิดของเป้าแต่ละข้อ */
export const GOAL_KINDS = ["tasks", "cards", "manual", "event_projects", "event_sales"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];
export const GOAL_KIND_LABEL: Record<GoalKind, string> = { tasks: "% งานย่อยที่เสร็จ", cards: "การ์ด Production ที่เผยแพร่", manual: "ตัวเลขที่ใส่เอง", event_projects: "อีเวนต์: จำนวนโครงการ/ลูกค้า", event_sales: "อีเวนต์: ยอดขาย (ก่อน VAT)" };
export const MAX_TASKS = 100, MAX_PHASES = 10, MAX_GOALS = 8, MAX_COMMENT = 1000;
export const planHref = (id: string) => `/plans?id=${encodeURIComponent(id)}`;
export const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z")) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;

export type Phase = { name: string; start: string; end: string };
/** เป้าหนึ่งข้อ: tasks ไม่มีตัวเลขเป้า · cards / event_* ใช้ target · manual ใช้ target + current ที่ใส่เอง · event_* ต้องมีชื่ออีเวนต์ */
export type Goal = { key: string; type: GoalKind; label: string; target: number | null; current: number | null; unit: string; event: string };
export const defaultGoalLabel = (type: GoalKind, event = "") =>
  type === "tasks" ? "งานย่อยที่เสร็จ" : type === "cards" ? "การ์ดที่เผยแพร่ (PUBLISHED)" : type === "event_projects" ? `โครงการ/ลูกค้าที่เข้าร่วม ${event}`.trim() : type === "event_sales" ? `ยอดขาย ${event} (รับเงินแล้ว ก่อน VAT)`.replace("  ", " ") : "";
const goalUnit = (type: GoalKind, unit: string) => (type === "tasks" ? "งาน" : type === "cards" ? "ใบ" : type === "event_projects" ? "ราย" : type === "event_sales" ? "บาท" : unit);
/** แปลงเป้าของแผนเก่า (เลือกชนิดเดียว) เป็นรายการเป้าแบบใหม่ — แผนใหม่ (multi) คืนตามที่เก็บ */
export function normalizeGoals(goal_type: string, raw: unknown, event_name = ""): Goal[] {
  const list = Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
  const n = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const mk = (i: number, type: GoalKind, o: Record<string, unknown>, event = ""): Goal => ({ key: String(o.key || `g${i + 1}`), type, label: String(o.label || defaultGoalLabel(type, event)), target: n(o.target), current: type === "manual" ? n(o.current) : null, unit: goalUnit(type, String(o.unit ?? "")), event });
  if (goal_type === "multi") return list.filter((o) => (GOAL_KINDS as readonly string[]).includes(String(o.type))).map((o, i) => mk(i, o.type as GoalKind, o, String(o.event ?? "")));
  if (goal_type === "cards") return [mk(0, "cards", { ...(list[0] ?? {}), key: "cards", label: "" })];
  if (goal_type === "manual") return list.map((o, i) => mk(i, "manual", o));
  if (goal_type === "event") return list.map((o, i) => (o.key === "sales" ? mk(i, "event_sales", { ...o, label: "" }, event_name) : mk(i, "event_projects", { ...o, label: "" }, event_name)));
  return [mk(0, "tasks", { key: "tasks" })];
}
export type TaskInput = { task_id: string; title: string; assignee: string; due_date: string; status: string; note: string };
export type PlanInput = { name: string; start_date: string; end_date: string; status: string; owner: string; members: string[]; phases: Phase[]; goal_type: "multi"; goals: Goal[]; event_name: string; detail: string; tasks: TaskInput[] };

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
  // เป้าหลายข้อ (17/12/2026): แต่ละข้อมีชนิดของตัวเอง · งานย่อย/การ์ด ใส่ได้อย่างละ 1 ข้อ · อีเวนต์ซ้ำชนิดเดียวกันไม่ได้
  const goals: Goal[] = [];
  const gs = Array.isArray(raw.goals) ? raw.goals : [];
  const goalNum = (v: unknown, k: string, int = false) => { const x = num(v); if (x === null) return null; if (Number.isNaN(x) || x < 0 || x > 1e10 || (int && !Number.isInteger(x))) { e[k] = "ต้องเป็นตัวเลข 0 ขึ้นไป"; return null; } return x; };
  if (!gs.length) e.goals = "ใส่เป้าอย่างน้อย 1 ข้อ";
  if (gs.length > MAX_GOALS) e.goals = `เป้าได้ไม่เกิน ${MAX_GOALS} ข้อ`;
  const seen = new Set<string>();
  gs.slice(0, MAX_GOALS).forEach((x, i) => {
    const o = (x ?? {}) as Record<string, unknown>, k = `goals.${i}`;
    const type = String(o.type ?? "") as GoalKind;
    if (!(GOAL_KINDS as readonly string[]).includes(type)) { e[k] = "เลือกชนิดเป้า"; return; }
    const event = type.startsWith("event_") ? str(o.event, 80) : "";
    if (type.startsWith("event_") && !event) e[k] = "เลือกอีเวนต์";
    const dup = `${type}|${event}`;
    if (type !== "manual") {
      if (seen.has(dup)) e[k] = type === "tasks" || type === "cards" ? "เป้าชนิดนี้ใส่ได้ข้อเดียว" : "อีเวนต์นี้มีเป้าชนิดนี้แล้ว";
      seen.add(dup);
    }
    let label = str(o.label, 80);
    if (label.length > 80) e[k] = "ชื่อเป้ายาวเกิน 80 ตัวอักษร";
    if (type === "manual" && !label) e[k] = "ใส่ชื่อเป้า";
    if (!label) label = defaultGoalLabel(type, event);
    const target = type === "tasks" ? null : goalNum(o.target, k, type === "cards" || type === "event_projects");
    if (type !== "tasks" && !target && !e[k]) e[k] = "ใส่เป้าที่มากกว่า 0";
    const current = type === "manual" ? goalNum(o.current, k) : null;
    goals.push({ key: `g${i + 1}`, type, label, target, current, unit: goalUnit(type, str(o.unit, 20).slice(0, 20)), event });
  });
  const event_name = goals.find((g) => g.event)?.event ?? "";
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
  return { ok: true, p: { name, start_date, end_date, status, owner, members: allMembers, phases, goal_type: "multi", goals, event_name, detail, tasks } };
}

export const parseJson = <T>(s: string | undefined, fallback: T): T => { try { const v = JSON.parse(s || ""); return (v ?? fallback) as T; } catch { return fallback; } };

/** ตัวเลขจริงของเป้า (คำนวณที่ service) · events = ยอดของแต่ละอีเวนต์ที่เป้าอ้างถึง */
export type Measures = { tasksTotal: number; tasksDone: number; cardsPublished: number; cardsTotal: number; events: Record<string, { projects: number; sales: number }> };
export type GoalView = Goal & { pct: number | null };
export function planProgress(goals: Goal[], m: Measures): { goals: GoalView[]; pct: number } {
  const pct = (cur: number, target: number | null) => (target && target > 0 ? Math.min(100, Math.round((cur / target) * 100)) : null);
  const out: GoalView[] = goals.map((g) => {
    if (g.type === "tasks") return { ...g, target: m.tasksTotal, current: m.tasksDone, pct: m.tasksTotal ? Math.round((m.tasksDone / m.tasksTotal) * 100) : 0 };
    const ev = m.events[g.event] ?? { projects: 0, sales: 0 };
    const cur = g.type === "cards" ? m.cardsPublished : g.type === "event_projects" ? ev.projects : g.type === "event_sales" ? ev.sales : g.current ?? 0;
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
