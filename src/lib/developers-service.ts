import { splitDateTime } from "./follow-time";
/**
 * Developer (ลูกค้าโครงการหมู่บ้าน) — อ่าน/เขียน Google Sheets
 * แท็บ DEVELOPERS (หนึ่งแถวต่อบริษัท/โครงการ) · DEVELOPER_PRODUCTS (หนึ่งแถวต่อ Product ที่ขาย) · DEVELOPER_STATUS_LOG (ประวัติ Status สำหรับรายงาน)
 * - การเปลี่ยน Status อัตโนมัติ (สิ้นเดือน / ตาม Product) ทำตอนเปิดรายการ · log อัตโนมัติมีรหัสคงที่ → เปิดพร้อมกันหลายคนไม่บันทึกซ้ำ
 * - ไม่ลบ log · ตรวจข้อมูลเก่าก่อนแก้ (updated_at) · เตือนชื่อบริษัท/โครงการ/เบอร์/Line ซ้ำ (ไม่ merge อัตโนมัติ) · บันทึก Audit Log
 */
import { devNeedsNext, resolveNext } from "./next-contact";
import { notifyDev } from "./notify-service";
import { writeAudit } from "./audit";
import { PRODUCT_GROUPS } from "./account";
import { checkStaff, followupRow, mergeStaff, staffUserNames } from "./perf";
import { logFollowup } from "./perf-log";
import { normRole } from "./roles";
import {
  addDays, AUTO_PAYMENT, AUTO_STATUS, bkkDay, isClose, KIND_LABEL, kindOf, type DevKind, autoChanges, CONTACT_COLUMNS, CONTACT_METHODS, NEXT_CONTACT_DAYS, DEFAULT_PRODUCTS, DEV_COLUMNS, DEV_DEFAULT, DEV_EDITABLE, DEV_STATUS, findDevDuplicates, IMPORT_HEADERS, LOG_COLUMNS, nextDevCode, normLine, normName, normPhone,
  PRODUCT_COLUMNS, productDrivenStatus, productState, todayBkk, validateDev, validateProduct, type Dev, type DevDup, type DevProduct,
} from "./developers";
import { appendRows, atomicWrite, deleteWhere, existingTabs, readTabs, toRow, updateById, ensureTabColumns } from "./sheets";
import { casWrite, dedupeCode } from "./row-guard";

export class DevError extends Error {
  constructor(public status: number, message: string, public code: string, public extra: { fields?: Record<string, string>; matches?: DevDup[] } = {}) { super(message); }
}
type Tab = { headers: string[]; rows: Record<string, string>[] };
const TABS = ["DEVELOPERS", "DEVELOPER_PRODUCTS", "DEVELOPER_STATUS_LOG", "APP_CONFIG", "APP_USERS"];
const CONTACTS = "DEVELOPER_CONTACTS"; // เพิ่ม 31/10/2026 — ยังไม่ได้เตรียม Sheet ก็เปิดหน้าได้ (ไม่มีประวัติ) แต่บันทึกการติดต่อไม่ได้
const CONFIG_KEY = "developer_products";

async function load(): Promise<Record<string, Tab>> {
  let t: Record<string, Tab>;
  try {
    const have = await existingTabs([CONTACTS]); // ไม่ถาม Google เมื่อแท็บอยู่บน D1 (20/11/2026)
    t = await readTabs(have.has(CONTACTS) ? [...TABS, CONTACTS] : TABS);
    if (!t[CONTACTS]) t[CONTACTS] = { headers: [], rows: [] };
  } catch { throw new DevError(409, "ยังไม่มีแท็บ Developer — ให้ Admin กด ตั้งค่า → ตั้งค่าระบบ → เตรียม Google Sheet", "SHEET_NOT_READY"); }
  if (!t.DEVELOPERS.headers.includes("developer_id") || !t.DEVELOPER_PRODUCTS.headers.includes("product_id") || !t.DEVELOPER_STATUS_LOG.headers.includes("log_id"))
    throw new DevError(409, "แท็บ Developer ยังไม่พร้อม — ให้ Admin กด เตรียม Google Sheet", "SHEET_NOT_READY");
  // ช่องใหม่ (12/12/2026: เวลาติดต่อครั้งถัดไป) — เพิ่มคอลัมน์ให้เองครั้งแรก
  if (!t.DEVELOPERS.headers.includes("next_follow_up_time")) {
    try { if (await ensureTabColumns("DEVELOPERS", t.DEVELOPERS.headers, DEV_COLUMNS)) t = { ...t, ...(await readTabs(["DEVELOPERS"])) }; } catch (e) { console.error("ensureTabColumns DEVELOPERS", e); }
  }
  return t;
}
const pickDev = (r: Record<string, string>): Dev => Object.fromEntries(DEV_COLUMNS.map((c) => [c, r[c] ?? ""]));
const pickProd = (r: Record<string, string>): DevProduct => Object.fromEntries(PRODUCT_COLUMNS.map((c) => [c, r[c] ?? ""]));
export const productTypesOf = (config: Record<string, string>[]) => {
  const v = config.find((r) => r.config_key === CONFIG_KEY)?.config_value;
  return v ? v.split("|").map((x) => x.trim()).filter(Boolean) : DEFAULT_PRODUCTS;
};
/** เขียนแถวตาม id เฉพาะเมื่อยังไม่มีใครแก้ก่อน (ใช้พร้อมกันหลายคน): ถูกลบ → 404 · มีคนแก้ก่อน → 409 */
async function writeRow(tab: string, headers: string[], idCol: string, id: string, updatedAt: string, rec: Record<string, string>) {
  const r = await casWrite(tab, headers, idCol, id, updatedAt, toRow(headers, rec));
  if (r === "gone") throw new DevError(404, "ไม่พบรายการนี้แล้ว (อาจถูกผู้อื่นลบไป) กรุณาโหลดใหม่", "NOT_FOUND");
  if (r === "stale") throw new DevError(409, "รายการนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่", "STALE");
}

async function writeLogs(t: Record<string, Tab>, logs: Record<string, string>[]) {
  const have = new Set(t.DEVELOPER_STATUS_LOG.rows.map((r) => r.log_id));
  const fresh = logs.filter((l) => !have.has(l.log_id));
  if (fresh.length) { await appendRows("DEVELOPER_STATUS_LOG", fresh.map((l) => toRow(t.DEVELOPER_STATUS_LOG.headers, l))); fresh.forEach((l) => { t.DEVELOPER_STATUS_LOG.rows.push(l); have.add(l.log_id); }); }
}

/** ใช้การเปลี่ยน Status อัตโนมัติกับแถวใน Sheet (เฉพาะ developer ที่ระบุ หรือทั้งหมด) */
async function sync(t: Record<string, Tab>, onlyId?: string) {
  const today = todayBkk(), now = new Date().toISOString();
  const devs = t.DEVELOPERS.rows.filter((r) => r.developer_id && (!onlyId || r.developer_id === onlyId));
  const changes = autoChanges(devs, t.DEVELOPER_PRODUCTS.rows, today);
  if (!changes.length) return 0;
  const final = new Map<string, string>(); changes.forEach((c) => final.set(c.developer_id, c.to));
  for (const [id, to] of final) {
    const i = t.DEVELOPERS.rows.findIndex((r) => r.developer_id === id); if (i < 0) continue;
    const r = t.DEVELOPERS.rows[i];
    const next = { ...r, status: to, status_changed_at: now };
    if ((await casWrite("DEVELOPERS", t.DEVELOPERS.headers, "developer_id", id, r.updated_at ?? "", toRow(t.DEVELOPERS.headers, next))) !== "ok") { final.delete(id); continue; } // มีคนแก้/ลบพอดี → รอบหน้าค่อยเปลี่ยน
    r.status = to; r.status_changed_at = now;
  }
  const staffOf = new Map(t.DEVELOPERS.rows.map((r) => [r.developer_id, r.staff ?? ""]));
  await writeLogs(t, changes.map((c) => ({
    log_id: `auto:${c.developer_id}:${c.kind}:${c.from}>${c.to}:${c.kind === "auto_month_end" ? c.month : today}`, developer_id: c.developer_id, staff: staffOf.get(c.developer_id) ?? "",
    from_status: c.from, to_status: c.to, kind: c.kind, counts_as: c.counts_as, month: c.month, changed_by: "system", changed_at: now,
  })));
  return final.size;
}

/** Home Builder ต้องมีคอลัมน์ kind (เตรียม Google Sheet) — ไม่งั้นบันทึกแล้วจะกลายเป็น Developer */
function kindReady(t: Record<string, Tab>, kind: DevKind) {
  if (kind === "home_builder" && !t.DEVELOPERS.headers.includes("kind"))
    throw new DevError(409, "ยังไม่ได้เพิ่มคอลัมน์สำหรับ Home Builder — ให้ Admin กด ตั้งค่า → เตรียม Google Sheet ก่อน", "SHEET_NOT_READY");
}

export async function listDevelopers(kind: DevKind = "developer") {
  const t = await load();
  await sync(t);
  const devs = t.DEVELOPERS.rows.filter((r) => r.developer_id && kindOf(r) === kind).map(pickDev).sort((a, b) => (a.company_name || a.project_main).localeCompare(b.company_name || b.project_main, "th"));
  const ids = new Set(devs.map((d) => d.developer_id));
  const products = t.DEVELOPER_PRODUCTS.rows.filter((r) => r.product_id && ids.has(r.developer_id)).map(pickProd);
  const logs = t.DEVELOPER_STATUS_LOG.rows.filter((r) => r.log_id && ids.has(r.developer_id)).map((r) => Object.fromEntries(LOG_COLUMNS.map((c) => [c, r[c] ?? ""])));
  const staffUsers = staffUserNames(t.APP_USERS.rows, normRole);
  const staff = mergeStaff(staffUsers, devs.map((d) => d.staff));
  const contacts = t[CONTACTS].rows.filter((r) => r.contact_id && ids.has(r.developer_id)).map((r) => Object.fromEntries(CONTACT_COLUMNS.map((c) => [c, r[c] ?? ""])));
  return { devs, products, logs, contacts, staff, staffUsers, productTypes: productTypesOf(t.APP_CONFIG.rows), today: todayBkk() };
}

const followKind = (d: { kind?: string }) => (d.kind === "home_builder" ? "home_builder" : "developer") as "home_builder" | "developer";
const followLog = (prev: Dev, rec: Dev, actor: string, now: string) => logFollowup(followupRow(followKind(prev), { id: prev.developer_id, code: prev.dev_code, staff: rec.staff ?? "" }, prev.next_follow_up_at, actor, now));
function manualLog(dev: Dev, from: string, to: string, actor: string, now: string) {
  return { log_id: crypto.randomUUID(), developer_id: dev.developer_id, staff: dev.staff ?? "", from_status: from, to_status: to, kind: "manual", counts_as: "", month: todayBkk().slice(0, 7), changed_by: actor, changed_at: now };
}
/** ผลของการเปลี่ยน Status ด้วยมือ: เข้าพบแล้ว → ติดต่อล่าสุด = วันนี้ (+ ติดต่อครั้งถัดไป +30 วันถ้าว่าง/ผ่านไปแล้ว) · ปิดการขาย → won_at = วันนี้ */
function applyStatus(rec: Dev, to: string, now: string) {
  rec.status = to; rec.status_changed_at = now;
  if (to === "เข้าพบแล้ว") touchContact(rec, todayBkk());
  if (to === "ปิดการขาย") rec.won_at = todayBkk();
}
function touchContact(rec: Dev, date: string, method?: string) {
  rec.last_contacted_at = date;
  if (method) rec.last_contact_method = method;
  if (!rec.next_follow_up_at || rec.next_follow_up_at <= date) { rec.next_follow_up_at = addDays(date, NEXT_CONTACT_DAYS); rec.next_follow_up_time = ""; } // วันใหม่อัตโนมัติ → ไม่มีเวลา
}
/** ตรวจว่าพร้อมบันทึกการติดต่อ (มีแท็บประวัติ + คอลัมน์สถานะการเข้าพบ) */
function contactReady(t: Record<string, Tab>, method: string) {
  if (!CONTACT_METHODS.includes(method)) throw new DevError(422, "เลือกสถานะการเข้าพบ: โทร / Line / เจอหน้า", "VALIDATION", { fields: { last_contact_method: "เลือก โทร / Line / เจอหน้า" } });
  if (!t[CONTACTS].headers.includes("contact_id") || !t.DEVELOPERS.headers.includes("last_contact_method"))
    throw new DevError(409, "ยังไม่มีแท็บประวัติการติดต่อ — ให้ Admin กด ตั้งค่า → เตรียม Google Sheet ก่อน", "SHEET_NOT_READY");
}
async function writeContact(t: Record<string, Tab>, dev: Dev, method: string, date: string, source: "status" | "manual", note: string, actor: string, now: string) {
  const row = { contact_id: crypto.randomUUID(), developer_id: dev.developer_id, staff: dev.staff ?? "", method, contacted_at: date, source, note, created_by: actor, created_at: now };
  await appendRows(CONTACTS, [toRow(t[CONTACTS].headers, row)]); t[CONTACTS].rows.push(row);
}
function checkManualStatus(to: string, products: DevProduct[], developerId: string) {
  if (AUTO_STATUS.includes(to)) throw new DevError(422, `"${to}" ระบบตั้งให้เองจากวันของ Product — เพิ่ม Product ที่หน้า Developer แทน`, "AUTO_STATUS", { fields: { status: "สถานะนี้ตั้งเองไม่ได้" } });
  if (!(DEV_STATUS as readonly string[]).includes(to)) throw new DevError(422, "Status ไม่ถูกต้อง", "VALIDATION", { fields: { status: "Status ไม่ถูกต้อง" } });
  if (products.some((p) => p.developer_id === developerId && productState(p, todayBkk()) === "active"))
    throw new DevError(409, "โครงการนี้มี Product ที่ใช้อยู่ — Status เปลี่ยนเองตามวันหมดอายุของ Product", "HAS_ACTIVE_PRODUCT");
}

export async function saveDeveloper(input: Record<string, unknown>, actor: string, kind: DevKind = "developer", opts: { requireNext?: boolean } = {}) {
  const v = validateDev(input, kind);
  if (!v.ok) throw new DevError(422, "ข้อมูลไม่ถูกต้อง กรุณาตรวจช่องที่ระบุ", "VALIDATION", { fields: v.errors });
  const t = await load();
  kindReady(t, kind);
  const rows = t.DEVELOPERS.rows;
  const sameKind = (r: Record<string, string>) => kindOf(r) === kind;
  const id = String(input.developer_id ?? "");
  const now = new Date().toISOString();
  let prev: Dev | undefined;
  if (id) {
    const i = rows.findIndex((r) => r.developer_id === id);
    if (i < 0) throw new DevError(404, "ไม่พบรายการนี้ (อาจถูกลบออกจาก Sheet)", "NOT_FOUND");
    prev = pickDev(rows[i]);
    if (kindOf(prev) !== kind) throw new DevError(404, `ไม่พบรายการนี้ใน ${KIND_LABEL[kind]}`, "NOT_FOUND");
    if (String(input.updated_at_seen ?? "") !== prev.updated_at) throw new DevError(409, "รายการนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่ก่อนแก้ไข", "STALE");
  }
  // Staff ต้องเลือกจากรายชื่อผู้ใช้ (ค่าเดิมของรายการนี้ยังคงไว้ได้)
  const staffOk = checkStaff(v.rec.staff, prev?.staff, staffUserNames(t.APP_USERS?.rows ?? [], normRole));
  if (staffOk === null) throw new DevError(422, "Staff ต้องเลือกจากรายชื่อผู้ใช้", "VALIDATION", { fields: { staff: "เลือก Staff จากรายชื่อผู้ใช้" } });
  v.rec.staff = staffOk;
  const key = (d: Dev) => [normName(d.company_name), normName(d.project_main), normPhone(d.phone), normLine(d.line_id)].join("|");
  if ((!prev || key(prev) !== key(v.rec)) && input.confirmDuplicate !== true) {
    const m = findDevDuplicates(rows.filter((r) => r.developer_id && sameKind(r)).map(pickDev), v.rec, id || undefined);
    if (m.length) throw new DevError(409, "พบรายการที่ชื่อบริษัท / โครงการ / เบอร์ / Line ซ้ำ (ระบบไม่รวมข้อมูลให้อัตโนมัติ)", "DUPLICATE_WARNING", { matches: m });
  }
  // สถานะกลุ่มอัตโนมัติที่ฟอร์มส่งกลับมา (อาจเป็นค่าเก่าก่อนระบบเปลี่ยน) ไม่ถือว่าผู้ใช้เปลี่ยน
  const statusChanged = (prev?.status || "") !== v.rec.status && !(prev && AUTO_STATUS.includes(prev.status) && AUTO_STATUS.includes(v.rec.status));
  if (prev ? statusChanged : v.rec.status !== DEV_DEFAULT) checkManualStatus(v.rec.status, t.DEVELOPER_PRODUCTS.rows, id);
  if (prev && !statusChanged) v.rec.status = prev.status; // ไม่ทับ Status ที่ระบบเพิ่งเปลี่ยน
  // สร้างใหม่ / ย้าย Status (ยังไม่ปิดงาน) ต้องใส่วันติดต่อครั้งถัดไป (2/12/2026)
  if (opts.requireNext !== false && (prev ? statusChanged : true) && devNeedsNext(v.rec.status)) {
    const nx = resolveNext(v.rec.next_follow_up_at, todayBkk());
    if (!nx.ok) throw new DevError(422, nx.error, "VALIDATION", { fields: { next_follow_up_at: nx.error } });
    v.rec.next_follow_up_at = nx.value;
  }
  const met = v.rec.status === "เข้าพบแล้ว" && (prev ? statusChanged : true);
  if (met) contactReady(t, v.rec.last_contact_method); // ย้ายมา เข้าพบแล้ว ต้องเลือกวิธี (โทร / Line / เจอหน้า)
  if (!prev) {
    const rec: Dev = { ...Object.fromEntries(DEV_COLUMNS.map((c) => [c, ""])), ...v.rec, developer_id: crypto.randomUUID(), dev_code: nextDevCode(rows.map((r) => r.dev_code), kind), kind: kind === "home_builder" ? "home_builder" : "",
      created_by: actor, created_at: now, updated_by: actor, updated_at: now };
    applyStatus(rec, rec.status, now);
    if (v.rec.last_contacted_at && rec.status === "เข้าพบแล้ว") rec.last_contacted_at = v.rec.last_contacted_at;
    if (met) touchContact(rec, rec.last_contacted_at || todayBkk(), v.rec.last_contact_method);
    await appendRows("DEVELOPERS", [toRow(t.DEVELOPERS.headers, rec)]);
    rec.dev_code = await dedupeCode("DEVELOPERS", t.DEVELOPERS.headers, "dev_code", "developer_id", rec.developer_id, rec.dev_code, (codes) => nextDevCode(codes, kind));
    if (rec.status !== DEV_DEFAULT) await writeLogs(t, [manualLog(rec, "", rec.status, actor, now)]);
    if (met) await writeContact(t, rec, v.rec.last_contact_method, rec.last_contacted_at, "status", "", actor, now);
    await notifyDev(null, rec, actor);
    await writeAudit(actor, "developer_create", "developer", rec.developer_id, `${rec.dev_code} ${rec.company_name || rec.project_main}`);
    return { created: true, dev: rec };
  }
  const rec: Dev = { ...prev, ...Object.fromEntries(DEV_EDITABLE.map((k) => [k, v.rec[k]])), updated_by: actor, updated_at: now };
  if (statusChanged) { applyStatus(rec, v.rec.status, now); if (v.rec.last_contacted_at !== prev.last_contacted_at && v.rec.last_contacted_at) rec.last_contacted_at = v.rec.last_contacted_at; }
  if (met) touchContact(rec, rec.last_contacted_at || todayBkk(), v.rec.last_contact_method);
  await writeRow("DEVELOPERS", t.DEVELOPERS.headers, "developer_id", prev.developer_id, prev.updated_at, rec);
  if (statusChanged) await writeLogs(t, [manualLog(rec, prev.status, rec.status, actor, now)]);
  if (met) await writeContact(t, rec, v.rec.last_contact_method, rec.last_contacted_at, "status", "", actor, now);
  if (statusChanged || met || (prev.last_contacted_at || "") !== (rec.last_contacted_at || "")) await followLog(prev, rec, actor, now);
  const changed = DEV_EDITABLE.filter((k) => (prev![k] ?? "") !== (rec[k] ?? "")).map((k) => k === "status" ? `Status ${prev!.status} → ${rec.status}` : k);
  await notifyDev(prev, rec, actor);
  await writeAudit(actor, "developer_update", "developer", rec.developer_id, `${rec.dev_code}: ${changed.join(", ") || "ไม่มีการเปลี่ยนแปลง"}`);
  return { created: false, dev: rec };
}

/** เปลี่ยน Status จากบอร์ด Sale developer (ลากการ์ด / เมนู) */
export async function changeDevStatus(id: string, to: string, updatedAtSeen: string, actor: string, method?: string, nextFollowUp?: string) {
  if (!id) throw new DevError(400, "ไม่ระบุรายการ", "BAD_REQUEST");
  const t = await load();
  const i = t.DEVELOPERS.rows.findIndex((r) => r.developer_id === id);
  if (i < 0) throw new DevError(404, "ไม่พบรายการนี้", "NOT_FOUND");
  const prev = pickDev(t.DEVELOPERS.rows[i]);
  if (updatedAtSeen !== prev.updated_at) throw new DevError(409, "รายการนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่", "STALE");
  if ((prev.status || DEV_DEFAULT) === to) return { changed: false, dev: prev };
  checkManualStatus(to, t.DEVELOPER_PRODUCTS.rows, id);
  if (to === "เข้าพบแล้ว") contactReady(t, String(method ?? ""));
  // ย้าย Status (ยังไม่ปิดงาน) ต้องใส่วันติดต่อครั้งถัดไป (2/12/2026)
  const needNext = devNeedsNext(to);
  const pickd = nextFollowUp === undefined ? null : splitDateTime(nextFollowUp); // "วัน" หรือ "วัน เวลา" (เวลาไม่บังคับ 12/12/2026)
  const nx = needNext ? resolveNext(pickd ? pickd.date : (prev.next_follow_up_at && prev.next_follow_up_at >= todayBkk() ? prev.next_follow_up_at : ""), todayBkk()) : null;
  if (nx && !nx.ok) throw new DevError(422, nx.error, "VALIDATION", { fields: { next_follow_up_at: nx.error } });
  const now = new Date().toISOString();
  const rec: Dev = { ...prev, updated_by: actor, updated_at: now };
  applyStatus(rec, to, now);
  if (nx?.ok) { rec.next_follow_up_at = nx.value; rec.next_follow_up_time = pickd ? pickd.time : nx.value === prev.next_follow_up_at ? prev.next_follow_up_time ?? "" : ""; } // ใช้วันที่ผู้ใช้เลือก (ไม่ใช้ค่าอัตโนมัติ +30 วัน)
  else if (rec.next_follow_up_at !== prev.next_follow_up_at) rec.next_follow_up_time = "";
  if (to === "เข้าพบแล้ว") rec.last_contact_method = String(method);
  await writeRow("DEVELOPERS", t.DEVELOPERS.headers, "developer_id", id, prev.updated_at, rec);
  await writeLogs(t, [manualLog(rec, prev.status || DEV_DEFAULT, to, actor, now)]);
  if (to === "เข้าพบแล้ว") await writeContact(t, rec, String(method), rec.last_contacted_at, "status", "", actor, now);
  await followLog(prev, rec, actor, now);
  await notifyDev(prev, rec, actor);
  await writeAudit(actor, "developer_status", "developer", id, `${rec.dev_code}: ${prev.status || DEV_DEFAULT} → ${to}`);
  return { changed: true, dev: rec };
}

/** บันทึกการติดต่อ (ไม่เปลี่ยน Status): อัปเดตติดต่อล่าสุด + สถานะการเข้าพบ · นับในยอด โทร / Line / เจอหน้า แต่ไม่นับเป็น "เข้าพบ" */
export async function recordContact(id: string, method: string, date: string, note: string, updatedAtSeen: string, actor: string) {
  const t = await load();
  const i = t.DEVELOPERS.rows.findIndex((r) => r.developer_id === id);
  if (i < 0) throw new DevError(404, "ไม่พบรายการนี้", "NOT_FOUND");
  const prev = pickDev(t.DEVELOPERS.rows[i]);
  if (updatedAtSeen !== prev.updated_at) throw new DevError(409, "รายการนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่", "STALE");
  contactReady(t, method);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= todayBkk() ? date : todayBkk();
  if (String(note ?? "").length > 500) throw new DevError(422, "หมายเหตุยาวเกิน 500 ตัวอักษร", "VALIDATION", { fields: { note: "ยาวเกิน 500 ตัวอักษร" } });
  const now = new Date().toISOString();
  const rec: Dev = { ...prev, updated_by: actor, updated_at: now };
  if (!prev.last_contacted_at || d >= prev.last_contacted_at) touchContact(rec, d, method);
  await writeRow("DEVELOPERS", t.DEVELOPERS.headers, "developer_id", id, prev.updated_at, rec);
  await writeContact(t, rec, method, d, "manual", String(note ?? "").trim(), actor, now);
  await followLog(prev, rec, actor, now);
  await writeAudit(actor, "developer_contact", "developer", id, `${rec.dev_code}: ติดต่อ (${method}) ${d}`);
  return { dev: rec };
}

export async function deleteDeveloper(id: string, updatedAtSeen: string, actor: string) {
  const t = await load();
  const i = t.DEVELOPERS.rows.findIndex((r) => r.developer_id === id);
  if (i < 0) throw new DevError(404, "ไม่พบรายการนี้", "NOT_FOUND");
  const prev = t.DEVELOPERS.rows[i];
  if (updatedAtSeen !== (prev.updated_at ?? "")) throw new DevError(409, "รายการนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่", "STALE");
  // ลบตาม id: ตัวรายการก่อน (ต้องยังไม่มีใครแก้ — ตรวจด้วย updated_at ในคำสั่งเดียว) แล้วลบ Product ของรายการนี้ · ประวัติ Status เก็บไว้สำหรับรายงาน
  const prodRows = t.DEVELOPER_PRODUCTS.rows.filter((r) => r.developer_id === id);
  const claim = { ...prev, updated_at: new Date().toISOString() };
  const w = await casWrite("DEVELOPERS", t.DEVELOPERS.headers, "developer_id", id, prev.updated_at ?? "", toRow(t.DEVELOPERS.headers, claim));
  if (w === "gone") throw new DevError(404, "ไม่พบรายการนี้แล้ว (อาจถูกผู้อื่นลบไป) กรุณาโหลดใหม่", "NOT_FOUND");
  if (w === "stale") throw new DevError(409, "รายการนี้ถูกแก้ไขโดยผู้อื่นไปแล้ว กรุณาโหลดใหม่", "STALE");
  await atomicWrite([{ deleteWhere: "DEVELOPER_PRODUCTS", col: "developer_id", value: id }, { deleteWhere: "DEVELOPERS", col: "developer_id", value: id }]);
  await writeAudit(actor, "developer_delete", "developer", id, `ลบ ${prev.dev_code} ${prev.company_name || prev.project_main} (+ Product ${prodRows.length} รายการ)`);
  return { deleted: true, dev_code: prev.dev_code };
}

export async function saveProduct(input: Record<string, unknown>, actor: string) {
  const t = await load();
  const types = productTypesOf(t.APP_CONFIG.rows);
  const v = validateProduct(input, types);
  if (!v.ok) throw new DevError(422, "ข้อมูล Product ไม่ถูกต้อง", "VALIDATION", { fields: v.errors });
  const devId = String(input.developer_id ?? "");
  if (!t.DEVELOPERS.rows.some((r) => r.developer_id === devId)) throw new DevError(404, "ไม่พบ Developer", "NOT_FOUND");
  const now = new Date().toISOString();
  const pid = String(input.product_id ?? "");
  let rec: DevProduct;
  if (pid) {
    const i = t.DEVELOPER_PRODUCTS.rows.findIndex((r) => r.product_id === pid && r.developer_id === devId);
    if (i < 0) throw new DevError(404, "ไม่พบ Product นี้", "NOT_FOUND");
    const prev = t.DEVELOPER_PRODUCTS.rows[i];
    if (String(input.updated_at_seen ?? "") !== (prev.updated_at ?? "")) throw new DevError(409, "Product นี้ถูกแก้ไขไปแล้ว กรุณาโหลดใหม่", "STALE");
    rec = { ...pickProd(prev), ...v.rec, updated_by: actor, updated_at: now };
    await writeRow("DEVELOPER_PRODUCTS", t.DEVELOPER_PRODUCTS.headers, "product_id", pid, prev.updated_at ?? "", rec);
    t.DEVELOPER_PRODUCTS.rows[i] = rec;
  } else {
    rec = { ...v.rec, product_id: crypto.randomUUID(), developer_id: devId, created_by: actor, created_at: now, updated_by: actor, updated_at: now };
    await appendRows("DEVELOPER_PRODUCTS", [toRow(t.DEVELOPER_PRODUCTS.headers, rec)]);
    t.DEVELOPER_PRODUCTS.rows.push(rec);
  }
  await sync(t, devId); // Status เปลี่ยนทันทีตามวันของ Product
  await writeAudit(actor, pid ? "developer_product_update" : "developer_product_create", "developer", devId, `${rec.product} ${rec.start_date}–${rec.end_date}${rec.price_thb ? ` ฿${rec.price_thb}` : ""}`);
  const dev = pickDev(t.DEVELOPERS.rows.find((r) => r.developer_id === devId)!);
  return { product: rec, dev, statusHint: productDrivenStatus(dev.status, t.DEVELOPER_PRODUCTS.rows.filter((r) => r.developer_id === devId), todayBkk()) };
}

/**
 * ยืนยันชำระเงิน / เริ่มงาน = ปิดการขาย (ผู้ใช้กำหนด 10/11/2026): บันทึกประวัติ "ปิดการขาย" ให้ Staff ของลูกค้ารายนั้น
 * - เดือนนี้มีการปิดการขายของลูกค้ารายนี้อยู่แล้ว (ลากเอง หรือระบบบันทึก) → ไม่บันทึกซ้ำ
 * - การ์ดที่ยังไม่อยู่ ปิดการขาย / สถานะตาม Product → ย้ายเป็น ปิดการขาย (แล้วระบบเปลี่ยนต่อตามวันของ Product เอง)
 * เรียกก่อนเพิ่ม Product เพื่อให้ยอดขายนับเข้าเดือนและ Staff เดียวกับการปิดการขาย · คืน true ถ้าบันทึก
 */
export async function recordPaidClose(developerId: string, actor: string): Promise<boolean> {
  const t = await load();
  const row = t.DEVELOPERS.rows.find((r) => r.developer_id === developerId);
  if (!row) return false;
  const dev = pickDev(row), month = todayBkk().slice(0, 7), now = new Date().toISOString();
  const from = dev.status || DEV_DEFAULT;
  // ปิดการขายไว้แล้ว (การ์ดยังอยู่ ปิดการขาย รอ Product เริ่ม) หรือเดือนนี้นับไปแล้ว → ไม่นับซ้ำ
  if (from === "ปิดการขาย" || t.DEVELOPER_STATUS_LOG.rows.some((l) => l.developer_id === developerId && isClose(l) && bkkDay(l.changed_at).slice(0, 7) === month)) return false;
  if (!AUTO_STATUS.includes(from)) {
    const rec: Dev = { ...dev, status: "ปิดการขาย", status_changed_at: now, won_at: todayBkk(), updated_by: actor, updated_at: now };
    await casWrite("DEVELOPERS", t.DEVELOPERS.headers, "developer_id", developerId, dev.updated_at ?? "", toRow(t.DEVELOPERS.headers, rec)); // มีคนแก้พอดี = ข้ามการย้ายการ์ด แต่ยังบันทึกประวัติ
  }
  await writeLogs(t, [{ log_id: crypto.randomUUID(), developer_id: developerId, staff: dev.staff ?? "", from_status: from, to_status: "ปิดการขาย", kind: AUTO_PAYMENT, counts_as: "", month, changed_by: actor, changed_at: now }]);
  await writeAudit(actor, "developer_status", "developer", developerId, `${dev.dev_code}: ${from} → ปิดการขาย (ระบบบันทึกจากการยืนยันชำระเงิน)`);
  return true;
}

export async function deleteProduct(productId: string, actor: string) {
  const t = await load();
  const i = t.DEVELOPER_PRODUCTS.rows.findIndex((r) => r.product_id === productId);
  if (i < 0) throw new DevError(404, "ไม่พบ Product นี้", "NOT_FOUND");
  const p = t.DEVELOPER_PRODUCTS.rows[i];
  if (!(await deleteWhere("DEVELOPER_PRODUCTS", "product_id", productId))) throw new DevError(404, "ไม่พบ Product นี้ (อาจถูกลบไปแล้ว)", "NOT_FOUND");
  t.DEVELOPER_PRODUCTS.rows.splice(i, 1);
  await sync(t, p.developer_id);
  await writeAudit(actor, "developer_product_delete", "developer", p.developer_id, `ลบ ${p.product} ${p.start_date}–${p.end_date}`);
  return { deleted: true };
}

/** เพิ่มชนิด Product (เก็บใน APP_CONFIG: developer_products คั่นด้วย |) */
/** group = กลุ่ม Product (บังคับ 8/12/2026: Event / Pure Product / Production) — เก็บใน APP_CONFIG "product_groups" ชุดเดียวกับหน้า Product */
export async function addProductType(name: string, actor: string, group?: string) {
  const n = String(name ?? "").trim().replace(/\s+/g, " ");
  if (!n || n.length > 60 || n.includes("|")) throw new DevError(422, "ชื่อ Product ต้องมี 1–60 ตัวอักษร และไม่มีเครื่องหมาย |", "VALIDATION", { fields: { name: "ชื่อไม่ถูกต้อง" } });
  const t = await load();
  const types = productTypesOf(t.APP_CONFIG.rows);
  if (types.some((x) => x.toLowerCase() === n.toLowerCase())) return { types, added: false };
  const g = String(group ?? "").trim();
  if (!(PRODUCT_GROUPS as readonly string[]).includes(g)) throw new DevError(422, `เลือกกลุ่ม Product (${PRODUCT_GROUPS.join(" / ")})`, "VALIDATION", { fields: { group: "เลือกกลุ่ม" } });
  const next = [...types, n];
  const i = t.APP_CONFIG.rows.findIndex((r) => r.config_key === "developer_products");
  const row = { config_key: "developer_products", config_value: next.join("|"), description: "ชนิด Product ที่ขายให้ Developer (คั่นด้วย |)", updated_at: new Date().toISOString() };
  if (!(i >= 0 && (await updateById("APP_CONFIG", t.APP_CONFIG.headers, "config_key", row.config_key, toRow(t.APP_CONFIG.headers, { ...t.APP_CONFIG.rows[i], ...row }))))) await appendRows("APP_CONFIG", [toRow(t.APP_CONFIG.headers, row)]);
  { // กลุ่มของ Product ใหม่
    const gi = t.APP_CONFIG.rows.findIndex((r) => r.config_key === "product_groups");
    let groups: Record<string, string> = {}; try { const v = JSON.parse(gi >= 0 ? t.APP_CONFIG.rows[gi].config_value || "{}" : "{}"); if (v && typeof v === "object" && !Array.isArray(v)) groups = v; } catch { /* เริ่มใหม่ */ }
    groups[n] = g;
    const grow = { config_key: "product_groups", config_value: JSON.stringify(groups), description: "กลุ่มของแต่ละ Product (JSON) — Event / Pure Product / Production", updated_at: new Date().toISOString() };
    if (!(gi >= 0 && (await updateById("APP_CONFIG", t.APP_CONFIG.headers, "config_key", grow.config_key, toRow(t.APP_CONFIG.headers, { ...t.APP_CONFIG.rows[gi], ...grow }))))) await appendRows("APP_CONFIG", [toRow(t.APP_CONFIG.headers, grow)]);
  }
  await writeAudit(actor, "developer_product_type", "config", "developer_products", `เพิ่ม ${n} (กลุ่ม ${g})`);
  return { types: next, added: true };
}

/** นำเข้ารายชื่อ Developer จากไฟล์ (หัวคอลัมน์ภาษาไทยตามฟอร์ม) — plan = ตรวจอย่างเดียว · commit = เพิ่มเฉพาะแถวที่ถูกต้องและไม่ซ้ำ */
export type ImportRowResult = { n: number; status: "insert" | "duplicate" | "invalid"; name: string; errors?: Record<string, string>; matches?: string[] };
export async function importDevelopers(grid: unknown, commit: boolean, actor: string, kind: DevKind = "developer") {
  if (!Array.isArray(grid) || grid.length < 2 || grid.length > 2001) throw new DevError(422, "ไฟล์ต้องมีหัวคอลัมน์และข้อมูล 1–2,000 แถว", "VALIDATION");
  const head = (grid[0] as unknown[]).map((h) => normName(h));
  const map = head.map((h) => IMPORT_HEADERS[h]);
  if (kind === "home_builder" ? !map.includes("company_name") : !map.includes("company_name") && !map.includes("project_main")) throw new DevError(422, "ไม่พบคอลัมน์ ชื่อบริษัท หรือ โครงการหลัก — ใช้ไฟล์ตัวอย่างจากปุ่ม ดาวน์โหลดไฟล์ตัวอย่าง", "MISSING_HEADERS");
  const t = await load();
  kindReady(t, kind);
  const existing = t.DEVELOPERS.rows.filter((r) => r.developer_id && kindOf(r) === kind).map(pickDev);
  const allCodes = t.DEVELOPERS.rows.map((r) => r.dev_code);
  const seen: Dev[] = [];
  const results: ImportRowResult[] = []; const toAdd: Dev[] = [];
  (grid as unknown[][]).slice(1).forEach((cells, k) => {
    if (!Array.isArray(cells) || cells.every((c) => String(c ?? "").trim() === "")) return;
    const input: Record<string, string> = {};
    map.forEach((f, j) => { if (f) input[f] = String(cells[j] ?? "").trim(); });
    if (AUTO_STATUS.includes(input.status ?? "")) input.status = "ปิดการขาย"; // สถานะที่มาจาก Product: เพิ่ม Product ภายหลัง
    const v = validateDev(input, kind);
    const name = input.company_name || input.project_main || "";
    if (!v.ok) { results.push({ n: k + 2, status: "invalid", name, errors: v.errors }); return; }
    const m = findDevDuplicates([...existing, ...seen], v.rec);
    if (m.length) { results.push({ n: k + 2, status: "duplicate", name, matches: m.map((x) => x.dev_code || "(แถวก่อนหน้าในไฟล์)") }); return; }
    seen.push({ ...v.rec, developer_id: `new${k}`, dev_code: "" });
    results.push({ n: k + 2, status: "insert", name }); toAdd.push(v.rec);
  });
  const counts = { insert: toAdd.length, duplicate: results.filter((r) => r.status === "duplicate").length, invalid: results.filter((r) => r.status === "invalid").length };
  if (!commit || !toAdd.length) return { counts, results: results.slice(0, 200), committed: false };
  const now = new Date().toISOString();
  const codes = [...allCodes];
  const recs = toAdd.map((r) => {
    const code = nextDevCode(codes, kind); codes.push(code);
    const rec: Dev = { ...Object.fromEntries(DEV_COLUMNS.map((c) => [c, ""])), ...r, developer_id: crypto.randomUUID(), dev_code: code, kind: kind === "home_builder" ? "home_builder" : "", status_changed_at: now, won_at: r.status === "ปิดการขาย" ? now.slice(0, 10) : "", created_by: actor, created_at: now, updated_by: actor, updated_at: now };
    return rec;
  });
  for (let i = 0; i < recs.length; i += 500) await appendRows("DEVELOPERS", recs.slice(i, i + 500).map((r) => toRow(t.DEVELOPERS.headers, r)));
  await writeAudit(actor, "developer_import", "developer", "-", `นำเข้า ${recs.length} รายการ · ซ้ำ ${counts.duplicate} · ไม่ถูกต้อง ${counts.invalid}`);
  return { counts, results: results.slice(0, 200), committed: true };
}
