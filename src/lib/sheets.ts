/**
 * ชั้นเข้าถึงข้อมูลกลาง — โมดูลอื่นทั้งหมดเรียกไฟล์นี้ไฟล์เดียว (หน้าตาเหมือน Google Sheets เดิมทุกอย่าง)
 * แท็บที่อยู่ในกลุ่มที่ "สลับมาใช้ D1 แล้ว" (ดู d1-groups.ts / หน้า ตั้งค่า → ฐานข้อมูล D1) จะอ่าน/เขียนที่ D1
 * แท็บอื่นยังใช้ Google Sheets ตามเดิม (sheets-google.ts) — คำขอเดียวอ่านผสมสองฐานได้ ผลลัพธ์เรียงตามที่ขอ
 */
import * as G from "./sheets-google";
import * as D from "./d1";
import { assertWritable, d1Routing } from "./d1-state";
import { NATIVE_DEFS } from "./content";
import { d1SheetId, d1TabOfSheetId, GROUP_TABS } from "./d1-groups";

export type { TabMeta } from "./sheets-google";
export { colLetter, toRow, firstRowOf } from "./sheets-google";
import { colLetter } from "./sheets-google";

const tabOf = (range: string) => (/^'((?:[^']|'')+)'/.exec(range)?.[1] ?? "").replace(/''/g, "'");

// ตารางใหญ่ที่เปลี่ยนเฉพาะตอนนำเข้า → เก็บผลอ่านไว้ในเครื่อง (ดู d1.ts setCachedTabs) (20/11/2026)
// + ตารางที่ทุกหน้าอ่านบ่อย (1/12/2026): Lead / Developer / ผู้ใช้ / ค่าตั้งระบบ — อ่านซ้ำจากเครื่องถ้าไม่มีใครแก้
//   (ทุกการเขียนผ่านไฟล์นี้เปลี่ยนเลขเวอร์ชันให้อัตโนมัติ · เครื่องอื่นเห็นข้อมูลใหม่ภายใน ~3 วินาที · การบันทึกยังตรวจชนกันที่ฐานข้อมูลเหมือนเดิม)
D.setCachedTabs([...GROUP_TABS.marketing, ...GROUP_TABS.fbposts, "SALES_TRANSACTIONS"], [
  "LEADS", "LEAD_PROPERTIES", "DEVELOPERS", "DEVELOPER_PRODUCTS", "DEVELOPER_CONTACTS", "APP_USERS", "APP_CONFIG", "PERF_POSITIONS", "PERF_HOLIDAYS", "PRODUCT_SETTINGS"]);
const ensured = new WeakSet<object>();
// ลายนิ้วมือของโครงสร้างตารางที่เกิดบน D1 — ตรงกับค่าใน _meta = สร้างครบแล้ว ไม่ต้องตรวจซ้ำ (20/11/2026)
// เดิมทุกเครื่องที่เพิ่งเริ่ม (cold start) ตรวจทุกตาราง ~20 คำสั่ง ก่อนตอบคำขอแรก → ตอนนี้ 0 คำสั่งเมื่อโครงสร้างไม่เปลี่ยน
const NATIVE_KEY = "native_schema";
const NATIVE_SIG = NATIVE_DEFS.map((d) => `${d.name}:${d.headers.join(",")}`).join("|");
// ดัชนีของคำค้นที่ใช้บ่อย (1/12/2026) — สร้างครั้งเดียวเมื่อรายการเปลี่ยน (เก็บลายนิ้วมือใน _meta)
const INDEXES: [string, string[]][] = [
  ["NOTIFICATIONS", ["user_email", "created_at"]], ["NOTIFICATIONS", ["ref_id"]],
  ["CONTENT_CARDS", ["archived_at"]], ["CONTENT_CARDS", ["card_id"]], ["CONTENT_MEMBERS", ["card_id"]], ["CONTENT_WAITS", ["card_id"]], ["CONTENT_HISTORY", ["card_id"]],
  ["CONTENT_COMMENTS", ["card_id"]], ["CONTENT_COMMENT_FILES", ["card_id"]], ["CONTENT_COMMENT_FILES", ["comment_id"]],
  ["LEADS", ["lead_id"]], ["LEADS", ["staff"]], ["LEAD_PROPERTIES", ["lead_id"]], ["DEVELOPERS", ["developer_id"]], ["DEVELOPERS", ["staff"]],
];
const INDEX_KEY = "index_sig", INDEX_SIG = INDEXES.map(([t, c]) => `${t}(${c.join(",")})`).join("|");
async function route() {
  const r = await d1Routing();
  // ตารางที่เกิดบน D1 (Content ฯลฯ) — สร้างให้อัตโนมัติเมื่อโครงสร้างในโค้ดเปลี่ยน (CREATE IF NOT EXISTS ไม่แตะข้อมูลเดิม)
  if (r.db && !ensured.has(r.db)) {
    if (r.meta[NATIVE_KEY] !== NATIVE_SIG) { await D.ensureSchema(r.db, NATIVE_DEFS); await D.metaSet(r.db, NATIVE_KEY, NATIVE_SIG); }
    const isig = `${INDEX_SIG}#${r.meta.active_groups ?? ""}`; // ย้ายกลุ่มมา D1 เพิ่ม → สร้างดัชนีของตารางใหม่
    if (r.meta[INDEX_KEY] !== isig) { try { await D.ensureIndexes(r.db, INDEXES); await D.metaSet(r.db, INDEX_KEY, isig); } catch (e) { console.error("ensureIndexes", e); } }
    ensured.add(r.db);
  }
  if (r.tabs.size && !r.db) throw new Error("ฐานข้อมูล D1 (binding DB) ไม่พร้อมใช้งาน");
  return r;
}

export async function listTabs(): Promise<G.TabMeta[]> {
  const { tabs } = await route();
  const g = await G.listTabs();
  if (!tabs.size) return g;
  const out = g.filter((m) => !tabs.has(m.title));
  for (const t of tabs) out.push({ title: t, sheetId: d1SheetId(t), columnCount: 1000 });
  return out;
}

/**
 * แท็บไหนมีอยู่บ้าง (20/11/2026) — แท็บที่อยู่บน D1 ตรวจจากรายชื่อคอลัมน์ใน cache (ไม่ต้องถาม Google)
 * ถาม Google Sheets เฉพาะแท็บที่ยังอยู่บน Sheets (เดิม listTabs() ถาม Google ทุกครั้ง ~0.5–3 วินาที)
 */
export async function existingTabs(names: string[]): Promise<Set<string>> {
  const { db, tabs } = await route();
  const out = new Set<string>(), onD1 = names.filter((n) => tabs.has(n)), rest = names.filter((n) => !tabs.has(n));
  if (onD1.length) { const hs = await D.headersMany(db!, onD1); onD1.forEach((n, i) => { if (hs[i].length) out.add(n); }); }
  if (rest.length) { const g = new Set((await G.listTabs()).map((m) => m.title)); for (const n of rest) if (g.has(n)) out.add(n); }
  return out;
}

export const addTabs = G.addTabs;
export const expandColumns = G.expandColumns;

export async function deleteRow(sheetId: number, rowNumber: number) {
  const tab = d1TabOfSheetId(sheetId);
  if (!tab) return G.deleteRow(sheetId, rowNumber);
  const { db, state } = await route();
  assertWritable(state, tab);
  await D.deleteRowAt(db!, tab, rowNumber);
}

export async function batchGet(ranges: string[]): Promise<string[][][]> {
  const { db, tabs, meta } = await route();
  if (!tabs.size) return G.batchGet(ranges);
  const out: string[][][] = new Array(ranges.length);
  const rest: number[] = [], mine: number[] = [];
  for (let i = 0; i < ranges.length; i++) (tabs.has(tabOf(ranges[i])) ? mine : rest).push(i);
  if (mine.length) (await D.getRanges(db!, mine.map((i) => ranges[i]), meta)).forEach((v, k) => { out[mine[k]] = v; });
  if (rest.length) (await G.batchGet(rest.map((i) => ranges[i]))).forEach((v, k) => { out[rest[k]] = v; });
  return out;
}

export async function batchUpdateValues(data: { range: string; values: (string | number)[][] }[]) {
  if (!data.length) return;
  const { db, tabs, state } = await route();
  const d1Part: typeof data = [], gPart: typeof data = [];
  for (const d of data) { const t = tabOf(d.range); assertWritable(state, t); (tabs.has(t) ? d1Part : gPart).push(d); }
  if (d1Part.length) await D.updateRanges(db!, d1Part);
  if (gPart.length) await G.batchUpdateValues(gPart);
}

/** เพิ่มแถวต่อท้ายตาราง คืนค่า range ที่เขียน เช่น 'TAB'!A5:T7 (ใช้หาเลขแถว) */
export async function appendRows(tab: string, rows: (string | number)[][]): Promise<string> {
  if (!rows.length) return "";
  const { db, tabs, state } = await route();
  assertWritable(state, tab);
  return tabs.has(tab) ? D.appendRows(db!, tab, rows) : G.appendRows(tab, rows);
}

/**
 * เพิ่มคอลัมน์ที่ขาดให้ตารางที่มีอยู่แล้ว (ต่อท้าย ไม่แตะข้อมูลเดิม) — ใช้เมื่อเพิ่มช่องใหม่ในตารางเดิมโดยไม่ต้องกด เตรียม Google Sheet (8/12/2026)
 * D1: ALTER TABLE ADD COLUMN · Google Sheets: เขียนหัวคอลัมน์ต่อท้ายแถวแรก · คืน true ถ้ามีการเพิ่ม
 */
export async function ensureTabColumns(tab: string, have: string[], wanted: string[]): Promise<boolean> {
  const add = wanted.filter((h) => h && !have.includes(h));
  if (!add.length || !have.length) return false;
  const { db, tabs, state } = await route();
  assertWritable(state, tab);
  if (tabs.has(tab)) { await D.ensureColumns(db!, tab, [...have, ...add]); return true; }
  const meta = (await G.listTabs()).find((m) => m.title === tab);
  if (meta && have.length + add.length > meta.columnCount) await G.expandColumns(meta.sheetId, have.length + add.length - meta.columnCount + 4);
  await G.batchUpdateValues([{ range: `'${tab}'!${colLetter(have.length)}1`, values: [add] }]);
  return true;
}

type Tab = { headers: string[]; rows: Record<string, string>[] };
const toTab = (values: string[][]): Tab => {
  const headers = values[0] ?? [];
  return { headers, rows: values.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""]))) };
};

/** อ่านทั้งแท็บ คืนค่าเป็น object ตามชื่อ header (ไม่พึ่งลำดับคอลัมน์) */
export async function readTab(tab: string): Promise<Tab> {
  const [values] = await batchGet([`'${tab}'`]);
  return toTab(values ?? []);
}

/** อ่านเฉพาะแถวที่ตรงเงื่อนไข (เท่ากับ) — บน D1 ค้นในฐานข้อมูล ไม่ดึงทั้งตาราง · บน Sheets อ่านแล้วกรอง (1/12/2026) */
export async function readWhere(tab: string, where: Record<string, string>): Promise<Tab> {
  const { db, tabs } = await route();
  if (tabs.has(tab)) {
    const hdr = await D.headersMany(db!, [tab]).then((h) => h[0]);
    if (!hdr.length) return { headers: [], rows: [] };
    return { headers: hdr, rows: await D.selectWhere(db!, tab, where) };
  }
  const t = await readTab(tab);
  return { headers: t.headers, rows: t.rows.filter((r) => Object.entries(where).every(([k, v]) => (r[k] ?? "") === v)) };
}

/** อ่านหลายแท็บในคำขอเดียว (ลดจำนวน API calls) */
export async function readTabs(tabs: string[]): Promise<Record<string, Tab>> {
  const all = await batchGet(tabs.map((t) => `'${t}'`));
  return Object.fromEntries(tabs.map((t, i) => [t, toTab(all[i] ?? [])]));
}

export type { AtomicOp } from "./d1";
import type { AtomicOp } from "./d1";
const opTab = (op: AtomicOp) => ("insert" in op ? op.insert : "deleteWhere" in op ? op.deleteWhere : op.update);

/**
 * แก้แถวตาม id เฉพาะเมื่อ updated_at ยังเท่าที่เห็น — คืน false ถ้ามีคนแก้ก่อน (ใช้กันกดพร้อมกัน เช่น ยืนยันชำระเงิน)
 * D1: คำสั่งเดียว (ปลอดภัยจริง) · Google Sheets: ตรวจแถวแล้วเขียน (ลดโอกาสชน แต่ไม่ล็อกจริง)
 */
export async function casRow(tab: string, headers: string[], idCol: string, id: string, expectUpdatedAt: string, values: (string | number)[]): Promise<boolean> {
  const { db, tabs, state } = await route();
  assertWritable(state, tab);
  if (tabs.has(tab)) return D.casUpdate(db!, tab, idCol, id, expectUpdatedAt, values);
  const col = colLetter(headers.indexOf(idCol)), last = colLetter(headers.length - 1);
  const [ids] = await G.batchGet([`'${tab}'!${col}:${col}`]);
  const k = ids.findIndex((r, i) => i > 0 && String(r?.[0] ?? "") === id);
  if (k < 0) return false;
  const [row] = await G.batchGet([`'${tab}'!A${k + 1}:${last}${k + 1}`]);
  if (String(row?.[0]?.[headers.indexOf("updated_at")] ?? "") !== expectUpdatedAt) return false;
  await G.batchUpdateValues([{ range: `'${tab}'!A${k + 1}:${last}${k + 1}`, values: [values] }]);
  return true;
}

/**
 * หลายคำสั่งพร้อมกัน: ทุกตารางอยู่บน D1 → ทรานแซกชันเดียว (สำเร็จทั้งหมดหรือไม่เขียนเลย)
 * มีตารางบน Google Sheets → ทำทีละคำสั่งตามลำดับ (เหมือนเดิม)
 */
export async function atomicWrite(ops: AtomicOp[]) {
  const live = ops.filter((op) => !("insert" in op) || op.rows.length);
  if (!live.length) return;
  const { db, tabs, state } = await route();
  for (const op of live) assertWritable(state, opTab(op));
  if (live.every((op) => tabs.has(opTab(op)))) return D.atomic(db!, live);
  for (const op of live) {
    const tab = opTab(op);
    if ("insert" in op) { await appendRows(tab, op.rows); continue; }
    const t = await readTab(tab), col = "deleteWhere" in op ? op.col : op.idCol, val = "deleteWhere" in op ? op.value : op.id;
    const hits = t.rows.map((r, i) => (r[col] === val ? i + 2 : 0)).filter(Boolean);
    if ("update" in op) { if (hits[0]) await batchUpdateValues([{ range: `'${tab}'!A${hits[0]}:${colLetter(t.headers.length - 1)}${hits[0]}`, values: [op.values] }]); continue; }
    const sid = (await listTabs()).find((m) => m.title === tab)?.sheetId;
    if (sid === undefined) continue;
    for (const r of hits.sort((a, b) => b - a)) await deleteRow(sid, r);
  }
}

/**
 * เขียน/ลบ "ตาม id" (10/11/2026) — ไม่พึ่งเลขแถวที่อ่านไว้ก่อนหน้า จึงไม่แก้/ลบผิดแถวเมื่อหลายคนใช้พร้อมกัน
 * D1: คำสั่งเดียวต่อแถว · Google Sheets (สำรอง/เทสต์): หาแถวจาก id ณ ตอนเขียน
 */
async function sheetRowsOf(tab: string, col: string, value: string) {
  const t = await readTab(tab);
  return { t, hits: t.rows.map((r, i) => (r[col] === value ? i + 2 : 0)).filter(Boolean) };
}
/** แก้ทั้งแถวตาม id · คืน false ถ้าไม่พบแถว (ถูกลบไปแล้ว) */
export async function updateById(tab: string, headers: string[], idCol: string, id: string, values: (string | number)[]): Promise<boolean> {
  const { db, tabs, state } = await route();
  assertWritable(state, tab);
  if (tabs.has(tab)) return (await D.updateById(db!, tab, idCol, id, values)) > 0;
  const { hits } = await sheetRowsOf(tab, idCol, id);
  if (!hits[0]) return false;
  await G.batchUpdateValues([{ range: `'${tab}'!A${hits[0]}:${colLetter(headers.length - 1)}${hits[0]}`, values: [values] }]);
  return true;
}
/** แก้บางช่องของทุกแถวที่ idCol = id · คืน false ถ้าไม่พบแถว */
export async function patchById(tab: string, idCol: string, id: string, patch: Record<string, string | number>): Promise<boolean> {
  const { db, tabs, state } = await route();
  assertWritable(state, tab);
  if (tabs.has(tab)) return (await D.patchById(db!, tab, idCol, id, patch)) > 0;
  const { t, hits } = await sheetRowsOf(tab, idCol, id);
  if (!hits[0]) return false;
  const data = hits.flatMap((row) => Object.entries(patch).map(([c, v]) => { const k = t.headers.indexOf(c); if (k < 0) throw new Error(`แท็บ ${tab} ไม่มีคอลัมน์ ${c}`); return { range: `'${tab}'!${colLetter(k)}${row}`, values: [[v]] }; }));
  await G.batchUpdateValues(data);
  return true;
}
/** ลบทุกแถวที่คอลัมน์ col = value · คืนจำนวนแถวที่ลบ */
export async function deleteWhere(tab: string, col: string, value: string): Promise<number> {
  const { db, tabs, state } = await route();
  assertWritable(state, tab);
  if (tabs.has(tab)) return D.deleteWhere(db!, tab, col, value);
  const { hits } = await sheetRowsOf(tab, col, value);
  if (!hits.length) return 0;
  const sid = (await G.listTabs()).find((m) => m.title === tab)?.sheetId;
  if (sid === undefined) return 0;
  for (const r of hits.sort((a, b) => b - a)) await G.deleteRow(sid, r);
  return hits.length;
}
