/**
 * ค่าคอมรายเดือน (8/12/2026) — สถานะเดือน: ร่าง → อนุมัติ (Admin / Super Admin) → ล็อก (Super Admin)
 * เดือนที่ล็อกแล้วอ่านจากรายการที่บันทึกไว้ (COMM_ITEMS) ไม่คำนวณใหม่ · อัตราเก็บใน APP_CONFIG "commission_rates" (เวอร์ชันตามเดือนที่เริ่มใช้)
 * สิทธิ์: พนักงานเห็นเฉพาะของตัวเอง · Super Admin / Admin เห็นทุกคน + export CSV
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { validateMonth } from "./perf";
import { getPerfSettings } from "./perf-service";
import { COMM_ITEM_COLUMNS, COMM_ITEMS_TAB, COMM_MONTH_COLUMNS, COMM_MONTHS_TAB } from "./commission-schema";
import { COSTS_TAB } from "./job-cost-schema";
import { commissionCsv, computeCommission, DEFAULT_RATES, ratesFor, summarize, validateRates, type Item, type RateVersion } from "./commission";
import { appendRows, atomicWrite, deleteWhere, readTabs, toRow, updateById } from "./sheets";

export class CommError extends Error {
  constructor(public status: number, message: string, public code: string) { super(message); }
}
type Row = Record<string, string>;
type Tab = { headers: string[]; rows: Row[] };
type Viewer = { email: string; role: string };
const RATES_KEY = "commission_rates";
const nowMonth = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
const canAll = (role: string) => role === "super_admin" || role === "admin";
const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();

async function opt(names: string[]): Promise<Record<string, Tab>> {
  const out: Record<string, Tab> = {};
  await Promise.all(names.map(async (n) => { try { out[n] = (await readTabs([n]))[n]; } catch { out[n] = { headers: [], rows: [] }; } }));
  return out;
}
async function ready() { if (!(await getD1())) throw new CommError(409, "หน้าค่าคอมต้องใช้ฐานข้อมูล D1 — ผูก D1 (binding DB) แล้ว Deploy ใหม่", "NO_D1"); }
function versionsOf(cfg: Row[]): RateVersion[] {
  try { const v = JSON.parse(cfg.find((r) => r.config_key === RATES_KEY)?.config_value || "[]"); return Array.isArray(v) ? v.filter((x) => x && typeof x.from === "string") : []; } catch { return []; }
}
const toItem = (r: Row): Item => ({ id: r.item_id, month: r.month, email: r.email, kind: r.kind, base: Number(r.base) || 0, rate: Number(r.rate) || 0, amount: Number(r.amount) || 0, note: r.note, payment_id: r.payment_id, doc_id: r.doc_id, doc_no: r.doc_no, receipt_id: r.receipt_id, receipt_no: r.receipt_no, root_id: r.root_id, root_no: r.root_no, adj_of: r.adj_of, adj_month: r.adj_month });
const monthRow = (t: Record<string, Tab>, month: string) => t[COMM_MONTHS_TAB].rows.find((r) => r.month === month);
const pointsOf = (r?: Row): Record<string, number> => { try { const o = JSON.parse(r?.points || "{}"); return o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [lc(k), Number(v)])) : {}; } catch { return {}; } };

/** คำนวณ (หรืออ่านรายการที่ล็อกไว้) ของเดือนหนึ่ง — ทุกคน */
async function build(month: string) {
  await ready();
  const settings = await getPerfSettings(month);
  const users = settings.users.map((u) => ({ email: lc(u.email), name: u.name, positions: u.positions }));
  const t = await opt(["ACC_DOCS", "ACC_LINES", "ACC_PAYMENTS", COSTS_TAB, "DEVELOPERS", "LEADS", "APP_CONFIG", COMM_MONTHS_TAB, COMM_ITEMS_TAB]);
  const versions = versionsOf(t.APP_CONFIG.rows), rates = ratesFor(versions, month);
  const mr = monthRow(t, month), status = mr?.status || "draft";
  const lockedMonths = t[COMM_MONTHS_TAB].rows.filter((r) => r.status === "locked").map((r) => r.month);
  if (status === "locked") {
    const items = t[COMM_ITEMS_TAB].rows.filter((r) => r.month === month).map(toItem);
    return { month, status, monthRow: mr, versions, rates, users, ...summarize(month, users, items), unmatched: [], notes: [`ล็อกเมื่อ ${mr?.locked_at?.slice(0, 10) ?? ""} โดย ${mr?.locked_by ?? ""} — แสดงตามที่บันทึกไว้ ไม่คำนวณใหม่`], production: null };
  }
  const r = computeCommission({ month, rates, users, docs: t.ACC_DOCS.rows, lines: t.ACC_LINES.rows, payments: t.ACC_PAYMENTS.rows, costs: t[COSTS_TAB].rows, devs: t.DEVELOPERS.rows, leads: t.LEADS.rows,
    points: pointsOf(mr), locked: t[COMM_ITEMS_TAB].rows.map(toItem), lockedMonths });
  return { status, monthRow: mr, versions, ...r, users };
}

export async function getCommission(monthRaw: string | undefined, viewer: Viewer) {
  const month = monthRaw ? validateMonth(monthRaw) : nowMonth();
  const b = await build(month);
  const all = canAll(viewer.role), me = lc(viewer.email);
  const people = b.people.filter((p) => all || p.email === me);
  const mr = b.monthRow;
  return {
    month, status: b.status, canSeeAll: all, canApprove: all, canLock: viewer.role === "super_admin", canEditRates: viewer.role === "super_admin",
    approved_by: mr?.approved_by ?? "", approved_at: mr?.approved_at ?? "", locked_by: mr?.locked_by ?? "", locked_at: mr?.locked_at ?? "",
    rates: b.rates, versions: viewer.role === "super_admin" ? b.versions : [], defaults: DEFAULT_RATES,
    people, notes: all ? b.notes : [], unmatched: all ? b.unmatched : [],
    production: all ? b.production : null, points: all ? pointsOf(mr) : {},
    productionMembers: all ? b.users.filter((u) => u.positions.includes("production")).map((u) => ({ email: u.email, name: u.name })) : [],
  };
}

async function writeMonth(t: Record<string, Tab>, month: string, patch: Row) {
  const H = t[COMM_MONTHS_TAB].headers.length ? t[COMM_MONTHS_TAB].headers : COMM_MONTH_COLUMNS;
  const prev = monthRow(t, month);
  const rec = { ...Object.fromEntries(COMM_MONTH_COLUMNS.map((c) => [c, ""])), month, status: "draft", ...(prev ?? {}), ...patch, updated_at: new Date().toISOString() };
  if (!(prev && (await updateById(COMM_MONTHS_TAB, H, "month", month, toRow(H, rec))))) await appendRows(COMM_MONTHS_TAB, [toRow(H, rec)]);
  return rec;
}

/** approve / unapprove (Admin+) · lock / unlock (Super Admin) */
export async function setStatus(monthRaw: string, action: string, viewer: Viewer) {
  await ready();
  const month = validateMonth(monthRaw);
  if (!canAll(viewer.role)) throw new CommError(403, "ไม่มีสิทธิ์", "FORBIDDEN");
  const t = await opt([COMM_MONTHS_TAB, COMM_ITEMS_TAB]);
  const status = monthRow(t, month)?.status || "draft", now = new Date().toISOString();
  if (action === "approve") {
    if (status !== "draft") throw new CommError(409, "อนุมัติได้เฉพาะเดือนที่เป็นร่าง", "BAD_STATE");
    if (month > nowMonth()) throw new CommError(409, "ยังไม่ถึงเดือนนี้", "BAD_STATE");
    await writeMonth(t, month, { status: "approved", approved_by: viewer.email, approved_at: now, updated_by: viewer.email });
  } else if (action === "unapprove") {
    if (status !== "approved") throw new CommError(409, "เดือนนี้ไม่ได้อยู่ในสถานะอนุมัติ", "BAD_STATE");
    await writeMonth(t, month, { status: "draft", approved_by: "", approved_at: "", updated_by: viewer.email });
  } else if (action === "lock") {
    if (viewer.role !== "super_admin") throw new CommError(403, "ล็อกเดือนได้เฉพาะ Super Admin", "FORBIDDEN");
    if (status !== "approved") throw new CommError(409, "ต้องอนุมัติก่อนจึงล็อกได้", "BAD_STATE");
    const b = await build(month);
    const items = b.people.flatMap((p) => p.items);
    const H = t[COMM_ITEMS_TAB].headers.length ? t[COMM_ITEMS_TAB].headers : COMM_ITEM_COLUMNS;
    const rows = items.map((x) => toRow(H, { item_id: x.id, month, email: x.email, kind: x.kind, base: String(x.base), rate: String(x.rate), amount: String(x.amount), note: x.note, payment_id: x.payment_id, doc_id: x.doc_id, doc_no: x.doc_no, receipt_id: x.receipt_id, receipt_no: x.receipt_no, root_id: x.root_id, root_no: x.root_no, adj_of: x.adj_of, adj_month: x.adj_month, locked_at: now }));
    await atomicWrite([{ deleteWhere: COMM_ITEMS_TAB, col: "month", value: month }, ...(rows.length ? [{ insert: COMM_ITEMS_TAB, rows }] : [])]);
    await writeMonth(t, month, { status: "locked", locked_by: viewer.email, locked_at: now, updated_by: viewer.email });
    await writeAudit(viewer.email, "commission_lock", "commission", month, `ล็อกค่าคอม ${month}: ${b.people.length} คน รวม ${b.people.reduce((a, p) => a + p.total, 0).toFixed(2)} บาท (${items.length} รายการ)`);
    return getCommission(month, viewer);
  } else if (action === "unlock") {
    if (viewer.role !== "super_admin") throw new CommError(403, "ปลดล็อกได้เฉพาะ Super Admin", "FORBIDDEN");
    if (status !== "locked") throw new CommError(409, "เดือนนี้ยังไม่ได้ล็อก", "BAD_STATE");
    if (t[COMM_MONTHS_TAB].rows.some((r) => r.month > month && r.status === "locked")) throw new CommError(409, "มีเดือนหลังจากนี้ล็อกแล้ว — ปลดล็อกเดือนล่าสุดก่อน", "BAD_STATE");
    await deleteWhere(COMM_ITEMS_TAB, "month", month);
    await writeMonth(t, month, { status: "approved", locked_by: "", locked_at: "", updated_by: viewer.email });
  } else throw new CommError(422, "คำสั่งไม่ถูกต้อง", "VALIDATION");
  await writeAudit(viewer.email, "commission_status", "commission", month, `${month}: ${status} → ${action}`);
  return getCommission(month, viewer);
}

/** แต้มแบ่งค่าคอม Team Production ของเดือน (Admin+) — เดือนที่ล็อกแล้วแก้ไม่ได้ · ไม่ใส่ = 1 แต้ม */
export async function savePoints(monthRaw: string, raw: unknown, viewer: Viewer) {
  await ready();
  const month = validateMonth(monthRaw);
  if (!canAll(viewer.role)) throw new CommError(403, "ไม่มีสิทธิ์", "FORBIDDEN");
  const t = await opt([COMM_MONTHS_TAB]);
  if ((monthRow(t, month)?.status || "draft") === "locked") throw new CommError(409, "เดือนที่ล็อกแล้วแก้แต้มไม่ได้", "BAD_STATE");
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const pts: Record<string, number> = {};
  for (const [k, v] of Object.entries(o)) { if (v === "" || v === null || v === undefined) continue; const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > 1000) throw new CommError(422, "แต้มต้องเป็นตัวเลข 0–1000", "VALIDATION"); pts[lc(k)] = n; }
  await writeMonth(t, month, { points: JSON.stringify(pts), updated_by: viewer.email });
  await writeAudit(viewer.email, "commission_points", "commission", month, `แต้ม Team Production ${month}: ${Object.entries(pts).map(([k, v]) => `${k}=${v}`).join(", ") || "เท่ากันทุกคน"}`);
  return getCommission(month, viewer);
}

/** อัตราค่าคอม (Super Admin) — บันทึกเป็นเวอร์ชันที่เริ่มใช้เดือนนี้ (เดือนก่อนหน้าใช้อัตราเดิม) */
export async function saveRates(raw: unknown, viewer: Viewer) {
  if (viewer.role !== "super_admin") throw new CommError(403, "แก้อัตราได้เฉพาะ Super Admin", "FORBIDDEN");
  const v = validateRates(raw);
  if (!v.ok) throw new CommError(422, v.error, "VALIDATION");
  const t = await readTabs(["APP_CONFIG"]), from = nowMonth();
  const versions = versionsOf(t.APP_CONFIG.rows).filter((x) => x.from !== from);
  versions.push({ ...v.rates, from, by: viewer.email, at: new Date().toISOString() });
  versions.sort((a, b) => a.from.localeCompare(b.from));
  const H = t.APP_CONFIG.headers, i = t.APP_CONFIG.rows.findIndex((r) => r.config_key === RATES_KEY);
  const row = { config_key: RATES_KEY, config_value: JSON.stringify(versions), description: "อัตราค่าคอมรายเดือน (JSON เวอร์ชันตามเดือนที่เริ่มใช้)", updated_at: new Date().toISOString() };
  if (!(i >= 0 && (await updateById("APP_CONFIG", H, "config_key", RATES_KEY, toRow(H, { ...t.APP_CONFIG.rows[i], ...row }))))) await appendRows("APP_CONFIG", [toRow(H, row)]);
  await writeAudit(viewer.email, "commission_rates", "config", RATES_KEY, `อัตราค่าคอมตั้งแต่ ${from}: ${JSON.stringify(v.rates).slice(0, 400)}`);
  return getCommission(from, viewer);
}

export async function exportCsv(monthRaw: string, viewer: Viewer) {
  if (!canAll(viewer.role)) throw new CommError(403, "ไม่มีสิทธิ์", "FORBIDDEN");
  const month = validateMonth(monthRaw);
  const b = await build(month);
  await writeAudit(viewer.email, "commission_export", "commission", month, `ส่งออกค่าคอม ${month} (${b.status}) ${b.people.length} คน`);
  return { name: `commission-${month}.csv`, body: commissionCsv(month, b.status, b.people) };
}
