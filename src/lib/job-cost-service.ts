/**
 * ต้นทุนงาน + GP (8/12/2026) — บันทึกได้ Super Admin / Admin (ตรวจที่ API)
 * ต้นทุนผูกกับสายเอกสาร (root_id = ใบแรกของสาย ปกติคือใบเสนอราคา) · ไฟล์แนบเก็บใน Cloudflare KV (ACC_FILES) ที่เดียวกับไฟล์บัญชี
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { DOC_LABEL, FILE_TYPES, MAX_FILE_BYTES, type DocType } from "./account";
import { AccError, fileStore, type Upload } from "./account-service";
import { COST_COLUMNS, COSTS_TAB } from "./job-cost-schema";
import { jobMoney, validateCost, PROD_GROUP, type Row } from "./job-cost";
import { appendRows, deleteWhere, readTabs, toRow } from "./sheets";

type Tab = { headers: string[]; rows: Row[] };
const pick = (r: Row): Row => Object.fromEntries(COST_COLUMNS.map((c) => [c, r[c] ?? ""]));

async function load(): Promise<Record<string, Tab>> {
  if (!(await getD1())) throw new AccError(409, "ต้นทุนงานต้องใช้ฐานข้อมูล D1 — ผูก D1 (binding DB) แล้ว Deploy ใหม่", "NO_D1");
  let t: Record<string, Tab>;
  try { t = await readTabs(["ACC_DOCS", "ACC_LINES", "ACC_PAYMENTS", COSTS_TAB]); }
  catch { throw new AccError(409, "ยังไม่มีแท็บระบบบัญชี — ให้ Super Admin กด เตรียม Google Sheet", "SHEET_NOT_READY"); }
  if (!t[COSTS_TAB].headers.length) t[COSTS_TAB] = { headers: COST_COLUMNS, rows: [] };
  return t;
}

/** จัดกลุ่มตามสายเอกสาร แล้วคิดเงินต่องาน */
function jobsOf(t: Record<string, Tab>) {
  const rootOf = (d: Row) => d.root_id || d.doc_id;
  const docsBy = new Map<string, Row[]>(), linesBy = new Map<string, Row[]>(), paysBy = new Map<string, Row[]>(), costsBy = new Map<string, Row[]>();
  const push = <K,>(m: Map<K, Row[]>, k: K, r: Row) => { (m.get(k) ?? m.set(k, []).get(k)!).push(r); };
  for (const d of t.ACC_DOCS.rows) if (d.doc_id) push(docsBy, rootOf(d), d);
  for (const l of t.ACC_LINES.rows) if (l.doc_id) push(linesBy, l.doc_id, l);
  const docRoot = new Map(t.ACC_DOCS.rows.map((d) => [d.doc_id, rootOf(d)]));
  for (const p of t.ACC_PAYMENTS.rows) if (p.payment_id) push(paysBy, p.root_id || docRoot.get(p.doc_id) || p.doc_id, p);
  for (const c of t[COSTS_TAB].rows) if (c.cost_id) push(costsBy, c.root_id, c);
  const linesOf = (id: string) => linesBy.get(id) ?? [];
  return { docsBy, linesOf, paysBy, costsBy, summary: (root: Row) => {
    const docs = docsBy.get(root.doc_id) ?? [root];
    const hasProd = docs.some((d) => linesOf(d.doc_id).some((l) => l.product_group === PROD_GROUP));
    return { doc_id: root.doc_id, doc_no: root.doc_no, doc_type: root.doc_type, doc_date: root.doc_date, status: root.status, customer_name: root.customer_name, job_title: root.job_title, event: root.event ?? "",
      has_production: hasProd, cost_count: (costsBy.get(root.doc_id) ?? []).length, ...jobMoney(docs, linesOf, paysBy.get(root.doc_id) ?? [], costsBy.get(root.doc_id) ?? []) };
  } };
}
const roots = (t: Record<string, Tab>) => t.ACC_DOCS.rows.filter((d) => d.doc_id && (!d.root_id || d.root_id === d.doc_id) && d.doc_type !== "receipt");

/** ภาพรวม: งานที่มีบรรทัดกลุ่ม Production หรือมีต้นทุนแล้ว · options = ใบแรกของทุกสายที่ไม่ยกเลิก (ให้เลือกใส่ต้นทุน) */
export async function listCostJobs() {
  const t = await load(), j = jobsOf(t), rs = roots(t);
  const jobs = rs.map(j.summary).filter((x) => x.has_production || x.cost_count).sort((a, b) => (b.doc_date + b.doc_no).localeCompare(a.doc_date + a.doc_no));
  const options = rs.filter((d) => d.status !== "cancelled").map((d) => ({ doc_id: d.doc_id, doc_no: d.doc_no, doc_type: d.doc_type, customer_name: d.customer_name, job_title: d.job_title, doc_date: d.doc_date }))
    .sort((a, b) => (b.doc_date + b.doc_no).localeCompare(a.doc_date + a.doc_no));
  return { jobs, options };
}

export async function getCostJob(rootId: string) {
  const t = await load(), j = jobsOf(t);
  const root = roots(t).find((d) => d.doc_id === rootId);
  if (!root) throw new AccError(404, "ไม่พบเอกสาร (ต้องเป็นใบแรกของสายเอกสาร เช่น ใบเสนอราคา)", "NOT_FOUND");
  const docs = (j.docsBy.get(rootId) ?? []).map((d) => ({ doc_id: d.doc_id, doc_no: d.doc_no, doc_type: d.doc_type, label: DOC_LABEL[d.doc_type as DocType] ?? d.doc_type, status: d.status }));
  const prodLines = (j.docsBy.get(rootId) ?? []).filter((d) => d.doc_id === rootId).flatMap((d) => j.linesOf(d.doc_id)).map((l) => ({ product: l.product, group: l.product_group ?? "", amount: l.amount }));
  const costs = (j.costsBy.get(rootId) ?? []).map(pick).sort((a, b) => (a.cost_date + a.created_at).localeCompare(b.cost_date + b.created_at));
  return { job: j.summary(root), docs, lines: prodLines, costs };
}

export async function addCost(rootId: string, input: Record<string, unknown>, actor: string, file?: Upload) {
  const t = await load();
  const root = roots(t).find((d) => d.doc_id === rootId);
  if (!root) throw new AccError(404, "ไม่พบเอกสาร (ต้องเป็นใบแรกของสายเอกสาร เช่น ใบเสนอราคา)", "NOT_FOUND");
  if (root.status === "cancelled") throw new AccError(409, "เอกสารนี้ยกเลิกแล้ว ใส่ต้นทุนไม่ได้", "LOCKED");
  const v = validateCost(input);
  if (!v.ok) throw new AccError(422, "ข้อมูลต้นทุนไม่ถูกต้อง กรุณาตรวจช่องที่ระบุ", "VALIDATION", { fields: v.errors });
  const costId = crypto.randomUUID(), now = new Date().toISOString();
  const rec: Row = { ...Object.fromEntries(COST_COLUMNS.map((c) => [c, ""])), cost_id: costId, root_id: rootId, doc_no: root.doc_no, description: v.cost.description, payee_type: v.cost.payee_type, payee_name: v.cost.payee_name, amount: String(v.cost.amount), cost_date: v.cost.cost_date, created_by: actor, created_at: now };
  if (file && file.data.byteLength) {
    if (!FILE_TYPES.includes(file.type)) throw new AccError(422, "แนบได้เฉพาะ PDF / PNG / JPG", "VALIDATION", { fields: { file: "ชนิดไฟล์ต้องเป็น PDF / PNG / JPG" } });
    if (file.data.byteLength > MAX_FILE_BYTES) throw new AccError(422, "ไฟล์ใหญ่เกิน 10 MB", "VALIDATION", { fields: { file: "ไฟล์ใหญ่เกิน 10 MB" } });
    const store = await fileStore();
    if (!store) throw new AccError(409, "ยังไม่ได้เปิดที่เก็บไฟล์ (Cloudflare KV) — ดูขั้นตอนใน SETUP.md", "STORAGE_NOT_READY");
    const key = `cost/${rootId}/${costId}`;
    await store.put(key, file.data);
    Object.assign(rec, { file_name: file.name.replace(/[^\p{L}\p{M}\p{N}._\- ()]/gu, "_").slice(0, 120) || "file", file_mime: file.type, file_size: String(file.data.byteLength), file_key: key });
  }
  await appendRows(COSTS_TAB, [toRow(t[COSTS_TAB].headers, rec)]);
  await writeAudit(actor, "job_cost_add", "job_cost", costId, `${root.doc_no}: ${rec.description} ${rec.amount} บาท (${rec.payee_type}${rec.payee_name ? ` ${rec.payee_name}` : ""})${rec.file_key ? " +ไฟล์" : ""}`);
  return getCostJob(rootId);
}

export async function deleteCost(costId: string, actor: string) {
  const t = await load();
  const c = t[COSTS_TAB].rows.find((x) => x.cost_id === costId);
  if (!c) throw new AccError(404, "ไม่พบรายการต้นทุนนี้ (อาจถูกลบไปแล้ว) กรุณาโหลดใหม่", "NOT_FOUND");
  await deleteWhere(COSTS_TAB, "cost_id", costId);
  if (c.file_key) { try { const store = await fileStore(); await store?.delete?.(c.file_key); } catch { /* แถวถูกลบแล้ว ไฟล์ที่ค้างไม่มีใครเข้าถึงได้ */ } }
  await writeAudit(actor, "job_cost_delete", "job_cost", costId, `${c.doc_no}: ${c.description} ${c.amount} บาท`);
  return getCostJob(c.root_id);
}

export async function openCostFile(costId: string) {
  const t = await load();
  const c = t[COSTS_TAB].rows.find((x) => x.cost_id === costId);
  if (!c?.file_key) throw new AccError(404, "ไม่พบไฟล์", "NOT_FOUND");
  const store = await fileStore(); const body = store ? await store.get(c.file_key, "stream") : null;
  if (!body) throw new AccError(404, "ไม่พบไฟล์ในที่เก็บ", "NOT_FOUND");
  return { body, name: c.file_name, mime: c.file_mime };
}
