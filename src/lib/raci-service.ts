/**
 * หน้าที่ของทีม (RACI) (ระบบทีม เฟส 3, 10/12/2026) — บริการฝั่ง Server
 * - ทุก Role อ่านได้ · แก้รหัสได้เฉพาะ Super Admin (ตรวจที่นี่และที่ API)
 * - ทุกการเปลี่ยนเข้า RACI_LOG (มีวันที่มีผล) + AUDIT_LOG
 * - ผู้ใช้ที่ปิดการใช้งานไม่เป็นคอลัมน์ แต่รหัสและประวัติยังอยู่
 * - ตารางว่าง = ใส่ข้อมูลตั้งต้นจาก RACI_SEED_CSV ให้ครั้งแรก
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { logError } from "./log";
import { PeopleAccessError, requireSuperAdmin } from "./people-guard";
import { parsePositions, positionLabel, staffNameOf } from "./perf";
import { hasA, hasR, isCode, lc, parseSeed, RACI_SEED_LINKS, rowWarnings, type Row } from "./raci";
import { RACI_CELL_COLUMNS, RACI_CELLS_TAB, RACI_LOG_COLUMNS, RACI_LOG_TAB, RACI_TASK_COLUMNS, RACI_TASKS_TAB } from "./raci-schema";
import { normRole } from "./roles";
import { atomicWrite, readTabs, toRow, type AtomicOp } from "./sheets";
import { emailOfNick, nickOfEmail, TEAM_NICKNAMES } from "./team-nicknames";

export class RaciError extends Error {
  constructor(public status: number, message: string, public code: string) { super(message); }
}
type Tab = { headers: string[]; rows: Row[] };
type V = { email: string; role: string };
const isActive = (v: unknown) => ["TRUE", "1", "YES"].includes(String(v ?? "").toUpperCase());
const todayBkk = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z"));
const COLS: Record<string, string[]> = { [RACI_TASKS_TAB]: RACI_TASK_COLUMNS, [RACI_CELLS_TAB]: RACI_CELL_COLUMNS, [RACI_LOG_TAB]: RACI_LOG_COLUMNS };

async function readAll(): Promise<Record<string, Tab>> {
  const t = await readTabs([...Object.keys(COLS), "APP_USERS", "PERF_POSITIONS"]);
  for (const [n, h] of Object.entries(COLS)) if (!t[n].headers.length) t[n] = { headers: h, rows: [] };
  return t;
}
/** ใส่ข้อมูลตั้งต้นเมื่อยังไม่มีงานเลย (รหัสงานคงที่ raci-seed-01… · อ่านซ้ำตัดแถวซ้ำ) */
async function seedIfEmpty(t: Record<string, Tab>): Promise<boolean> {
  if (t[RACI_TASKS_TAB].rows.some((r) => r.task_id)) return false;
  const now = new Date().toISOString(), tasks: Row[] = [], cells: Row[] = [], missing = new Set<string>();
  parseSeed().forEach((s, i) => {
    const id = `raci-seed-${String(i + 1).padStart(2, "0")}`;
    tasks.push({ task_id: id, group: s.group, name: s.name, sort_order: String(i + 1), link_path: RACI_SEED_LINKS[s.name] ?? "", metric_key: "", note: "", active: "y", updated_by: "seed", updated_at: now });
    for (const c of s.cells) { const e = emailOfNick(c.nick); if (e) cells.push({ task_id: id, user_email: e, code: c.code, updated_by: "seed", updated_at: now }); else missing.add(c.nick); }
  });
  // ลบรหัสตั้งต้นเดิมก่อนใส่ ในทรานแซกชันเดียวกัน: 2 คำขอที่ใส่พร้อมกันจึงจบที่ชุดเดียว (11/12/2026 — เคยได้ 2 ชุด)
  const clear: AtomicOp[] = tasks.flatMap((r) => [{ deleteWhere: RACI_TASKS_TAB, col: "task_id", value: r.task_id }, { deleteWhere: RACI_CELLS_TAB, col: "task_id", value: r.task_id }]);
  await atomicWrite([...clear, { insert: RACI_TASKS_TAB, rows: tasks.map((r) => toRow(t[RACI_TASKS_TAB].headers, r)) }, { insert: RACI_CELLS_TAB, rows: cells.map((r) => toRow(t[RACI_CELLS_TAB].headers, r)) }]);
  await writeAudit("system", "raci_seed", "raci", "seed", `ข้อมูลตั้งต้น RACI: ${tasks.length} งาน · ${cells.length} ช่อง${missing.size ? ` · ไม่พบ ${[...missing].join(", ")}` : ""}`);
  return true;
}
async function load(): Promise<Record<string, Tab>> {
  if (!(await getD1())) throw new RaciError(409, "หน้าที่ของทีมต้องใช้ฐานข้อมูล D1 — ผูก D1 (binding DB) แล้ว Deploy ใหม่", "NO_D1");
  let t = await readAll();
  try { if (await seedIfEmpty(t)) t = await readAll(); } catch (e) { logError("raci.seed", e); }
  // กันแถวซ้ำ (ใส่ข้อมูลตั้งต้นพร้อมกัน 2 คำขอ): งานซ้ำรหัสใช้แถวแรก · ช่องซ้ำใช้แถวที่แก้ล่าสุด
  const seen = new Set<string>(), dupTasks = new Set<string>();
  const tasks = t[RACI_TASKS_TAB].rows.filter((r) => { if (!r.task_id) return false; if (seen.has(r.task_id)) { dupTasks.add(r.task_id); return false; } seen.add(r.task_id); return true; });
  const cell = new Map<string, Row>(), dupCells = new Set<string>();
  for (const c of t[RACI_CELLS_TAB].rows) {
    const k = `${c.task_id}|${lc(c.user_email)}`;
    if (!c.task_id) continue;
    if (cell.has(k)) dupCells.add(c.task_id);
    if (!cell.has(k) || (cell.get(k)!.updated_at ?? "") <= (c.updated_at ?? "")) cell.set(k, c);
  }
  const cells = [...cell.values()];
  // ซ่อมข้อมูลซ้ำในฐานข้อมูล (ครั้งเดียว): ลบแล้วใส่แถวที่ถูกต้องคืนในทรานแซกชันเดียว · ซ่อมไม่ได้ก็ยังแสดงผลถูก
  const fix = [...new Set([...dupTasks, ...dupCells])];
  if (fix.length) {
    try {
      const ops: AtomicOp[] = [];
      for (const id of fix) {
        ops.push({ deleteWhere: RACI_TASKS_TAB, col: "task_id", value: id }, { deleteWhere: RACI_CELLS_TAB, col: "task_id", value: id });
        const tr = tasks.filter((r) => r.task_id === id), cr = cells.filter((c) => c.task_id === id);
        if (tr.length) ops.push({ insert: RACI_TASKS_TAB, rows: tr.map((r) => toRow(t[RACI_TASKS_TAB].headers, r)) });
        if (cr.length) ops.push({ insert: RACI_CELLS_TAB, rows: cr.map((r) => toRow(t[RACI_CELLS_TAB].headers, r)) });
      }
      await atomicWrite(ops);
      await writeAudit("system", "raci_dedupe", "raci", "dedupe", `ลบแถวซ้ำของหน้าที่ของทีม ${fix.length} งาน`);
    } catch (e) { logError("raci.dedupe", e); }
  }
  t[RACI_TASKS_TAB].rows = tasks;
  t[RACI_CELLS_TAB].rows = cells;
  return t;
}

type Column = { email: string; nick: string; name: string; positions: string[] };
/** คอลัมน์ = ผู้ใช้ที่ใช้งานอยู่ (ไม่รวม Observer ที่ไม่มีรหัส) เรียงตามตารางชื่อเล่น แล้วตามชื่อ */
function columnsOf(t: Record<string, Tab>): Column[] {
  const pos = new Map(t.PERF_POSITIONS.rows.filter((r) => r.user_email).map((r) => [lc(r.user_email), parsePositions(r.positions)]));
  const withCode = new Set(t[RACI_CELLS_TAB].rows.filter((c) => c.code).map((c) => lc(c.user_email)));
  const order = new Map(TEAM_NICKNAMES.map((n, i) => [n.email, i]));
  return t.APP_USERS.rows.filter((u) => u.email && isActive(u.active) && (normRole(u.role) !== "observer" || withCode.has(lc(u.email))))
    .map((u) => { const e = lc(u.email); return { email: e, nick: nickOfEmail(e) ?? staffNameOf(u), name: staffNameOf(u), positions: (pos.get(e) ?? []).map(positionLabel) }; })
    .sort((a, b) => (order.get(a.email) ?? 999) - (order.get(b.email) ?? 999) || a.nick.localeCompare(b.nick, "th"));
}
const nameAll = (t: Record<string, Tab>) => (e: string) => nickOfEmail(e) ?? (t.APP_USERS.rows.find((u) => lc(u.email) === lc(e)) ? staffNameOf(t.APP_USERS.rows.find((u) => lc(u.email) === lc(e))!) : e);

function tasksOf(t: Record<string, Tab>, cols: Column[]) {
  const colSet = new Set(cols.map((c) => c.email));
  return t[RACI_TASKS_TAB].rows.filter((r) => r.active !== "n").sort((a, b) => Number(a.sort_order) - Number(b.sort_order)).map((r) => {
    const all = t[RACI_CELLS_TAB].rows.filter((c) => c.task_id === r.task_id && c.code);
    const cells = Object.fromEntries(all.filter((c) => colSet.has(lc(c.user_email))).map((c) => [lc(c.user_email), c.code]));
    return { task_id: r.task_id, group: r.group, name: r.name, link_path: r.link_path, note: r.note, cells, warnings: rowWarnings(all.map((c) => c.code)) };
  });
}

export async function getRaci(viewer: V) {
  const t = await load(), cols = columnsOf(t), name = nameAll(t);
  const taskName = new Map(t[RACI_TASKS_TAB].rows.map((r) => [r.task_id, r.name]));
  const log = t[RACI_LOG_TAB].rows.filter((l) => l.log_id).sort((a, b) => b.changed_at.localeCompare(a.changed_at)).slice(0, 500)
    .map((l) => ({ log_id: l.log_id, task: taskName.get(l.task_id) ?? l.task_id, person: name(l.user_email), from_code: l.from_code, to_code: l.to_code, effective_date: l.effective_date, changed_by: name(l.changed_by), changed_at: l.changed_at }));
  return { canEdit: normRole(viewer.role) === "super_admin", me: lc(viewer.email), today: todayBkk(), columns: cols, tasks: tasksOf(t, cols), log };
}

/** แท็บหน้าที่ในหน้าบุคคล + กล่องในหน้าประสิทธิภาพรายคน: งานที่คนนี้เป็น R หรือ A */
export async function dutiesOf(emailRaw: string) {
  const email = lc(emailRaw);
  try {
    if (!(await getD1())) return [];
    const t = await load();
    return t[RACI_TASKS_TAB].rows.filter((r) => r.active !== "n").sort((a, b) => Number(a.sort_order) - Number(b.sort_order)).flatMap((r) => {
      const c = t[RACI_CELLS_TAB].rows.find((x) => x.task_id === r.task_id && lc(x.user_email) === email)?.code ?? "";
      return hasR(c) || hasA(c) ? [{ task_id: r.task_id, group: r.group, name: r.name, link_path: r.link_path, code: c }] : [];
    });
  } catch (e) { logError("raci.duties", e); return []; }
}

/** เปลี่ยนรหัสช่องเดียว (Super Admin) · code ว่าง = ลบรหัส · บันทึก RACI_LOG พร้อมวันที่มีผล */
export async function setCell(viewer: V, taskId: string, userRaw: string, codeRaw: string, effectiveRaw?: string) {
  try { requireSuperAdmin(viewer); } catch (e) { if (e instanceof PeopleAccessError) throw new RaciError(e.status, "แก้หน้าที่ของทีมได้เฉพาะ Super Admin", e.code); throw e; }
  const code = String(codeRaw ?? "").trim().toUpperCase(), user = lc(userRaw), eff = String(effectiveRaw ?? "").trim() || todayBkk();
  if (!isCode(code)) throw new RaciError(422, "รหัสต้องเป็น R / A / C / I / R/A หรือว่าง", "VALIDATION");
  if (!isDay(eff)) throw new RaciError(422, "วันที่มีผลไม่ถูกต้อง", "VALIDATION");
  const t = await load();
  const task = t[RACI_TASKS_TAB].rows.find((r) => r.task_id === taskId && r.active !== "n");
  if (!task) throw new RaciError(404, "ไม่พบงานนี้", "NOT_FOUND");
  if (!columnsOf(t).some((c) => c.email === user)) throw new RaciError(404, "ไม่พบผู้ใช้นี้ (หรือถูกปิดการใช้งาน)", "NOT_FOUND");
  const prev = t[RACI_CELLS_TAB].rows.find((c) => c.task_id === taskId && lc(c.user_email) === user)?.code ?? "";
  if (prev === code) return { task_id: taskId, user_email: user, code };
  const now = new Date().toISOString(), actor = lc(viewer.email);
  // ช่องของงานนี้ทั้งแถว: ลบแล้วใส่ใหม่ (คีย์ไม่ซ้ำ task_id + user_email) ในทรานแซกชันเดียวกับ log
  const keep = t[RACI_CELLS_TAB].rows.filter((c) => c.task_id === taskId && lc(c.user_email) !== user && c.code);
  const rows = [...keep, ...(code ? [{ task_id: taskId, user_email: user, code, updated_by: actor, updated_at: now }] : [])];
  const ops: AtomicOp[] = [
    { deleteWhere: RACI_CELLS_TAB, col: "task_id", value: taskId },
    ...(rows.length ? [{ insert: RACI_CELLS_TAB, rows: rows.map((r) => toRow(t[RACI_CELLS_TAB].headers, r)) }] : []),
    { insert: RACI_LOG_TAB, rows: [toRow(t[RACI_LOG_TAB].headers, { log_id: crypto.randomUUID(), task_id: taskId, user_email: user, from_code: prev, to_code: code, effective_date: eff, changed_by: actor, changed_at: now })] },
  ];
  await atomicWrite(ops);
  await writeAudit(actor, "raci_cell", "raci_task", taskId, `${task.name} · ${nickOfEmail(user) ?? user}: ${prev || "ว่าง"} → ${code || "ว่าง"} (มีผล ${eff})`.slice(0, 900));
  const all = rows.map((r) => r.code);
  return { task_id: taskId, user_email: user, code, warnings: rowWarnings(all) };
}

// ── ปรับ RACI ให้ตรงกับ JD (12/12/2026) · รายการอยู่ที่ jd-seed.ts ──
export type RaciAlignRow = { kind: "new_task" | "cell"; task: string; who: string; change: string; action: "apply" | "done" | "skipped"; reason: string };
export async function alignRaciWithJd(viewer: V, opts: { dryRun?: boolean } = {}) {
  try { requireSuperAdmin(viewer); } catch (e) { if (e instanceof PeopleAccessError) throw new RaciError(e.status, "แก้หน้าที่ของทีมได้เฉพาะ Super Admin", e.code); throw e; }
  const { RACI_JD_NEW_TASKS, RACI_JD_CELL_CHANGES } = await import("./jd-seed");
  const t = await load(), now = new Date().toISOString(), actor = lc(viewer.email), eff = todayBkk();
  const H = { task: t[RACI_TASKS_TAB].headers, cell: t[RACI_CELLS_TAB].headers, log: t[RACI_LOG_TAB].headers };
  const out: RaciAlignRow[] = [], audits: [string, string][] = [];
  const cells = new Map<string, Row[]>(); // task_id → แถวช่องหลังเปลี่ยน
  const cellsOf = (id: string) => { if (!cells.has(id)) cells.set(id, t[RACI_CELLS_TAB].rows.filter((c) => c.task_id === id && c.code).map((c) => ({ ...c }))); return cells.get(id)!; };
  const logs: Row[] = [], newTasks: Row[] = [];
  const emailOf = (nick: string) => { const e = emailOfNick(nick); if (!e || !t.APP_USERS.rows.some((u) => lc(u.email) === e && isActive(u.active))) throw new RaciError(409, `ไม่พบผู้ใช้ ${nick} — ยังไม่ได้เขียนอะไร`, "USER_MATCH"); return e; };
  for (const n of RACI_JD_NEW_TASKS) {
    const who = Object.entries(n.cells).map(([k, v]) => `${k} ${v}`).join(" · ");
    if (t[RACI_TASKS_TAB].rows.some((r) => r.task_id === n.task_id || (r.active !== "n" && r.name.trim() === n.name))) { out.push({ kind: "new_task", task: n.name, who, change: "เพิ่มงาน", action: "done", reason: "มีงานนี้แล้ว" }); continue; }
    newTasks.push({ task_id: n.task_id, group: n.group, name: n.name, sort_order: n.sort_order, link_path: "", metric_key: "", note: "", active: "y", updated_by: actor, updated_at: now });
    const list = cellsOf(n.task_id);
    for (const [nick, code] of Object.entries(n.cells)) {
      const e = emailOf(nick);
      list.push({ task_id: n.task_id, user_email: e, code, updated_by: actor, updated_at: now });
      logs.push({ log_id: crypto.randomUUID(), task_id: n.task_id, user_email: e, from_code: "", to_code: code, effective_date: eff, changed_by: actor, changed_at: now });
    }
    out.push({ kind: "new_task", task: n.name, who, change: `เพิ่มงานในกลุ่ม ${n.group}`, action: "apply", reason: "" });
    audits.push([n.task_id, `เพิ่มงาน ${n.name} (${n.group}) · ${who} (มีผล ${eff}) — ปรับให้ตรงกับ JD`]);
  }
  for (const c of RACI_JD_CELL_CHANGES) {
    const task = t[RACI_TASKS_TAB].rows.find((r) => r.active !== "n" && r.name.trim() === c.task), e = emailOf(c.nick);
    const row: RaciAlignRow = { kind: "cell", task: c.task, who: c.nick, change: `${c.from} → ${c.to}`, action: "skipped", reason: c.why };
    if (!task) { row.reason = "ไม่พบงานนี้"; out.push(row); continue; }
    const list = cellsOf(task.task_id), cur = list.find((x) => lc(x.user_email) === e)?.code ?? "";
    if (cur === c.to) { row.action = "done"; row.reason = "เปลี่ยนแล้ว"; out.push(row); continue; }
    if (t[RACI_LOG_TAB].rows.some((l) => l.task_id === task.task_id && lc(l.user_email) === e && l.from_code === c.from && l.to_code === c.to)) { row.action = "done"; row.reason = `เคยเปลี่ยนแล้ว ตอนนี้เป็น ${cur || "ว่าง"} (มีคนแก้ภายหลัง) — ไม่ทับ`; out.push(row); continue; }
    if (cur !== c.from) { row.reason = `ตอนนี้เป็น ${cur || "ว่าง"} (มีคนแก้แล้ว) — ไม่ทับ`; out.push(row); continue; }
    const i = list.findIndex((x) => lc(x.user_email) === e);
    list.splice(i, 1, { task_id: task.task_id, user_email: e, code: c.to, updated_by: actor, updated_at: now });
    logs.push({ log_id: crypto.randomUUID(), task_id: task.task_id, user_email: e, from_code: cur, to_code: c.to, effective_date: eff, changed_by: actor, changed_at: now });
    row.action = "apply"; out.push(row);
    audits.push([task.task_id, `${task.name} · ${c.nick}: ${cur} → ${c.to} (มีผล ${eff}) — ${c.why}`]);
  }
  const changes = out.filter((r) => r.action === "apply").length;
  if (opts.dryRun || !changes) return { dryRun: !!opts.dryRun, rows: out, changes };
  const touched = [...new Set([...newTasks.map((r) => r.task_id), ...logs.map((l) => l.task_id)])];
  const ops: AtomicOp[] = [];
  if (newTasks.length) ops.push({ insert: RACI_TASKS_TAB, rows: newTasks.map((r) => toRow(H.task, r)) });
  for (const id of touched) {
    ops.push({ deleteWhere: RACI_CELLS_TAB, col: "task_id", value: id });
    const rows = cellsOf(id); if (rows.length) ops.push({ insert: RACI_CELLS_TAB, rows: rows.map((r) => toRow(H.cell, r)) });
  }
  ops.push({ insert: RACI_LOG_TAB, rows: logs.map((r) => toRow(H.log, r)) });
  await atomicWrite(ops);
  for (const [id, text] of audits) await writeAudit(actor, id.startsWith("raci-jd-") && text.startsWith("เพิ่มงาน") ? "raci_task_create" : "raci_cell", "raci_task", id, text.slice(0, 900));
  return { dryRun: false, rows: out, changes };
}
