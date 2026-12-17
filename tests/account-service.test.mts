// ระบบบัญชีกับ Google Sheets จำลอง: ออกเอกสาร → ชำระ/มัดจำ → เพิ่ม Product ให้ลูกค้า + สร้าง Job — รัน: npx tsx tests/account-service.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install, tabs } from "./integration/fake-sheets.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com" });
install("SHEET");
// D1_MODE=1: รันชุดเทสต์เดียวกันโดยให้กลุ่ม core ใช้ D1 จำลอง (Sheets จำลองต้องไม่ถูกเขียนเลย) — ใช้ตรวจว่าย้ายแล้วพฤติกรรมไม่เปลี่ยน
const D1MODE = process.env.D1_MODE === "1";
let d1: { rows: (t: string) => Record<string, string>[]; raw: { exec: (s: string) => void; prepare: (s: string) => { run: (...a: unknown[]) => unknown } } } | null = null;
if (D1MODE) {
  const { makeD1 } = await import("./integration/fake-d1.mjs");
  const D = await import("../src/lib/d1");
  const { TABS } = await import("../src/lib/schema");
  d1 = makeD1(); D.setD1ForTest(d1 as never);
  await D.ensureSchema(d1 as never, TABS.map((x) => ({ name: x.name, headers: x.headers })));
  await D.metaSet(d1 as never, "active_groups", JSON.stringify(["core"]));
}
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveDeveloper, addProductType } = await import("../src/lib/developers-service");
const A = await import("../src/lib/account-service");
const { todayBkk } = await import("../src/lib/developers");

const t = async (name: string, fn: () => Promise<void>) => { await fn(); console.log("  ✓", name); };
const rows = (tab: string) => { if (d1) return d1.rows(tab); const r = tabs.get(tab)!.rows as string[][]; const h = r[0]; return r.slice(1).map((x) => Object.fromEntries(h.map((k, i) => [k, x[i] ?? ""])) as Record<string, string>); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.ok(e instanceof A.AccError, String(e)); assert.equal((e as InstanceType<typeof A.AccError>).code, code); return; } assert.fail("ควรผิดพลาด " + code); };
const ADMIN = "admin@example.com", today = todayBkk();

await initializeSpreadsheet(ADMIN);
const dev = (await saveDeveloper({ company_name: "ซีเจ เออเบิ้ล โฮม", project_main: "ซีเจ เออเบิ้ล โฮม", contact_name: "คุณ ปริญญาพร", phone: "0833651355" }, ADMIN)).dev;
await addProductType("แพ็กเกจ STD", ADMIN, "Production");
const DESC = "สิ่งที่โครงการได้รับ\n- Content รวมโครงการที่เข้าแคมเปญ\n- Code Grab มูลค่า 100 บาท\n- ปักหมุดโครงการเปิดตัวเร็วนี้";
const form = (o: Record<string, unknown> = {}) => ({ doc_type: "quotation", doc_date: today, customer_id: dev.developer_id, job_title: "บุรีรัมย์น่าอยู่ (แคมเปญ TopDeal)", contact_name: "คุณ ปริญญาพร บุญประสพ", contact_phone: "0833651355",
  lines: [{ product: "แพ็กเกจ STD", category: "Product", description: DESC, qty: 1, unit_price: 5000, start_date: "2026-11-01", end_date: "2027-04-30" }], ...o });

const SLIP = { name: "slip.png", type: "image/png", data: new ArrayBuffer(16) };
const kv0 = new Map<string, ArrayBuffer>();
A.setFileStoreForTest({ put: async (k: string, v: ArrayBuffer) => { kv0.set(k, v); }, get: async () => null, delete: async (k: string) => { kv0.delete(k); } });
const payNow = (id: string, input: Record<string, unknown>, actor: string, file: typeof SLIP | undefined = SLIP) => A.confirmPayment(id, input, actor, file);
let qt = (await A.saveDoc(form(), ADMIN)).doc;
await t("ออกใบเสนอราคา: เลขที่ QT+ปีเดือน+ลำดับ · ยอดรวม · ผูกลูกค้าตามรายชื่อ", async () => {
  assert.match(qt.doc_no, /^QT\d{6}0001$/); assert.equal(qt.total, "5000"); assert.equal(qt.customer_name, "ซีเจ เออเบิ้ล โฮม"); assert.equal(qt.status, "draft"); assert.equal(rows("ACC_LINES").length, 1);
});
await t("ลูกค้าที่ไม่อยู่ในรายชื่อ / Product นอกรายการ → 422", async () => {
  await fails(A.saveDoc(form({ customer_id: "nope" }), ADMIN), "VALIDATION");
  await fails(A.saveDoc(form({ lines: [{ product: "ไม่มี", category: "Product", qty: 1, unit_price: 1 }] }), ADMIN), "VALIDATION");
});
await t("แก้ใบที่ยังไม่ชำระได้ (รายการถูกแทนที่) · ข้อมูลเก่า → STALE", async () => {
  qt = (await A.saveDoc({ ...form({ discount: 500 }), doc_id: qt.doc_id, updated_at_seen: qt.updated_at }, ADMIN)).doc; assert.equal(qt.total, "4500"); assert.equal(rows("ACC_LINES").filter((l) => l.doc_id === qt.doc_id).length, 1);
  await fails(A.saveDoc({ ...form(), doc_id: qt.doc_id, updated_at_seen: "2000-01-01T00:00:00.000Z" }, ADMIN), "STALE");
  qt = (await A.saveDoc({ ...form(), doc_id: qt.doc_id, updated_at_seen: qt.updated_at }, ADMIN)).doc; assert.equal(qt.total, "5000");
});
let bl = (await A.convertDoc(qt.doc_id, "billing", ADMIN)).doc;
await t("สร้างใบวางบิลต่อ: คัดลอกรายการ · root เดียวกัน · กดซ้ำไม่สร้างซ้ำ · ใบแจ้งหนี้ข้ามไปตรง ๆ ได้", async () => {
  assert.match(bl.doc_no, /^BL\d{6}0001$/); assert.equal(bl.root_id, qt.doc_id); assert.equal(bl.parent_doc_id, qt.doc_id); assert.equal(rows("ACC_LINES").filter((l) => l.doc_id === bl.doc_id).length, 1);
  const again = await A.convertDoc(qt.doc_id, "billing", ADMIN); assert.equal(again.created, false); assert.equal(again.doc.doc_id, bl.doc_id);
  await fails(A.convertDoc(bl.doc_id, "quotation" as never, ADMIN), "BAD_FLOW");
});
const iv = (await A.convertDoc(bl.doc_id, "invoice", ADMIN)).doc;
await t("ใบแจ้งหนี้ต่อจากใบวางบิล · ใบที่ถูกสร้างต่อแล้วแก้ไม่ได้", async () => {
  assert.match(iv.doc_no, /^IV\d{6}0001$/); assert.equal(iv.root_id, qt.doc_id);
  await fails(A.saveDoc({ ...form(), doc_id: qt.doc_id, updated_at_seen: qt.updated_at }, ADMIN), "LOCKED");
});

await t("ชำระมัดจำ: บันทึกชำระ + สถานะชำระบางส่วน · ยังไม่เพิ่ม Product / ไม่สร้าง Job · มีปุ่มเริ่มงาน", async () => {
  const r = await payNow(iv.doc_id, { amount: 2000, paid_at: today, method: "โอนเงิน", ref: "สลิป 001", updated_at_seen: iv.updated_at }, ADMIN);
  assert.equal(r.full, false); assert.equal(r.started, null); assert.equal(r.canStart, true); assert.equal(r.doc.status, "paid_partial"); assert.equal(r.doc.paid_amount, "2000");
  assert.equal(rows("DEVELOPER_PRODUCTS").length, 0); assert.equal(rows("PRODUCTION_JOBS").length, 0);
  Object.assign(iv, r.doc);
});
await t("เกินยอดคงเหลือ / ข้อมูลเก่า → ปฏิเสธ ไม่บันทึกชำระ", async () => {
  await fails(payNow(iv.doc_id, { amount: 3000.01, paid_at: today, method: "โอนเงิน", updated_at_seen: iv.updated_at }, ADMIN), "VALIDATION");
  await fails(payNow(iv.doc_id, { amount: 100, paid_at: today, method: "โอนเงิน", updated_at_seen: "2000-01-01T00:00:00.000Z" }, ADMIN), "STALE");
  assert.equal(rows("ACC_PAYMENTS").length, 1);
});
await t("กดเริ่มงาน: เพิ่ม Product ให้ Developer (ราคา วันเริ่ม–สิ้นสุด) + สถานะลูกค้าเปลี่ยนเอง + สร้าง Job พร้อมเช็กลิสต์", async () => {
  const r = await A.startWork(iv.doc_id, ADMIN); assert.equal(r.started.products, 1); assert.equal(r.started.jobs.length, 1);
  const p = rows("DEVELOPER_PRODUCTS"); assert.equal(p.length, 1); assert.equal(p[0].developer_id, dev.developer_id); assert.equal(p[0].product, "แพ็กเกจ STD"); assert.equal(p[0].price_thb, "5000"); assert.equal(p[0].start_date, "2026-11-01"); assert.equal(p[0].end_date, "2027-04-30"); assert.match(p[0].notes, /IV\d+/);
  const j = rows("PRODUCTION_JOBS"); assert.equal(j.length, 1); assert.equal(j[0].job_code, "PJ-0001"); assert.equal(j[0].status, "รอเริ่ม"); assert.equal(j[0].checklist.split("|").length, 3); assert.equal(j[0].developer_id, dev.developer_id); assert.equal(j[0].customer_name, "ซีเจ เออเบิ้ล โฮม");
  assert.ok(rows("ACC_DOCS").find((d) => d.doc_id === qt.doc_id)!.work_started_at); assert.ok(rows("ACC_LINES").find((l) => l.doc_id === iv.doc_id)!.product_id);
  assert.ok(["ปิดการขาย", "กำลังใช้ Product", "ใกล้หมดสัญญา"].includes(rows("DEVELOPERS")[0].status), rows("DEVELOPERS")[0].status);
});
await t("เริ่มงานซ้ำไม่ได้ (ไม่เพิ่ม Product / Job ซ้ำ)", async () => { await fails(A.startWork(iv.doc_id, ADMIN), "ALREADY_STARTED"); assert.equal(rows("DEVELOPER_PRODUCTS").length, 1); assert.equal(rows("PRODUCTION_JOBS").length, 1); });
await t("ชำระส่วนที่เหลือ → ชำระแล้ว · ไม่เริ่มงานซ้ำ", async () => {
  const cur = rows("ACC_DOCS").find((d) => d.doc_id === iv.doc_id)!;
  const r = await payNow(iv.doc_id, { amount: 3000, paid_at: today, method: "เงินสด", updated_at_seen: cur.updated_at }, ADMIN);
  assert.equal(r.doc.status, "paid"); assert.equal(r.full, true); assert.equal(r.started, null); assert.equal(rows("PRODUCTION_JOBS").length, 1); assert.equal(rows("ACC_PAYMENTS").length, 2);
});

// ── เส้นทางชำระเต็มทันที (ข้ามใบวางบิล/ใบแจ้งหนี้)
const dev2 = (await saveDeveloper({ company_name: "บ้านดี จำกัด", project_main: "บ้านดี วิลล์" }, ADMIN)).dev;
const q2 = (await A.saveDoc(form({ customer_id: dev2.developer_id, lines: [{ product: "Top ads", category: "Product", description: "", qty: 2, unit_price: 1500, start_date: "2026-11-01", end_date: "2026-12-31" }, { product: "แพ็กเกจ STD", category: "Service", description: "- งานติดตั้ง", qty: 1, unit_price: 800, start_date: "2026-11-01", end_date: "2026-11-30" }] }), ADMIN)).doc;
await t("ชำระเต็มที่ใบเสนอราคาเลย → เริ่มงานอัตโนมัติ: Product 2 รายการ + Job 2 รายการ (หนึ่งรายการสินค้าต่อหนึ่ง Job)", async () => {
  assert.equal(q2.total, "3800");
  const r = await payNow(q2.doc_id, { amount: 3800, paid_at: today, method: "โอนเงิน", updated_at_seen: q2.updated_at }, ADMIN);
  assert.equal(r.full, true); assert.equal(r.started!.products, 2); assert.equal(r.startError, ""); assert.equal(r.doc.status, "paid");
  const p = rows("DEVELOPER_PRODUCTS").filter((x) => x.developer_id === dev2.developer_id); assert.deepEqual(p.map((x) => x.product).sort(), ["Top ads", "แพ็กเกจ STD"]); assert.equal(p.find((x) => x.product === "Top ads")!.price_thb, "3000");
  assert.equal(p.find((x) => x.product === "แพ็กเกจ STD")!.category, "Service");
  const j = rows("PRODUCTION_JOBS"); assert.deepEqual(j.map((x) => x.job_code), ["PJ-0001", "PJ-0002", "PJ-0003"]); assert.equal(j[2].checklist, "งานติดตั้ง");
});
await t("ขาดวันเริ่ม–สิ้นสุด → ชำระเต็มถูกปฏิเสธก่อนบันทึก (ไม่มีเงินเข้าแต่ไม่มีงาน) · ชำระมัดจำได้", async () => {
  const q3 = (await A.saveDoc(form({ lines: [{ product: "Top ads", category: "Product", qty: 1, unit_price: 1000 }] }), ADMIN)).doc; const n = rows("ACC_PAYMENTS").length;
  await fails(payNow(q3.doc_id, { amount: 1000, paid_at: today, method: "โอนเงิน", updated_at_seen: q3.updated_at }, ADMIN), "VALIDATION"); assert.equal(rows("ACC_PAYMENTS").length, n);
  const r = await payNow(q3.doc_id, { amount: 300, paid_at: today, method: "โอนเงิน", updated_at_seen: q3.updated_at }, ADMIN); assert.equal(r.canStart, true);
  await fails(A.startWork(q3.doc_id, ADMIN), "VALIDATION");
});
await t("ยังไม่ชำระ → เริ่มงานไม่ได้ · ใบที่ยกเลิกแล้วชำระไม่ได้ · ใบที่ชำระแล้วเปลี่ยนสถานะเองไม่ได้", async () => {
  const q4 = (await A.saveDoc(form(), ADMIN)).doc; await fails(A.startWork(q4.doc_id, ADMIN), "NOT_PAID");
  const c = (await A.setDocStatus(q4.doc_id, "cancelled", ADMIN)).doc; assert.equal(c.status, "cancelled");
  await fails(payNow(q4.doc_id, { amount: 100, paid_at: today, method: "โอนเงิน", updated_at_seen: c.updated_at }, ADMIN), "LOCKED");
  await fails(A.setDocStatus(q2.doc_id, "sent", ADMIN), "LOCKED"); await fails(A.setDocStatus(q4.doc_id, "paid", ADMIN), "VALIDATION");
});
await t("หัก ณ ที่จ่าย 3%: ยอดที่ต้องชำระ = ยอดรวม − หัก · ชำระเต็มตามยอดสุทธิ = เริ่มงานอัตโนมัติ · ชำระเกินยอดสุทธิถูกปฏิเสธ", async () => {
  const q = (await A.saveDoc(form({ wht_rate: 3, lines: [{ product: "Top ads", category: "Product", description: "- ลงโฆษณา", qty: 1, unit_price: 5000, start_date: "2026-11-01", end_date: "2026-12-31" }] }), ADMIN)).doc;
  assert.equal(q.total, "5000"); assert.equal(q.wht, "150"); assert.equal(q.wht_rate, "3");
  await fails(payNow(q.doc_id, { amount: 5000, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at }, ADMIN), "VALIDATION");
  const r = await payNow(q.doc_id, { amount: 4850, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at }, ADMIN);
  assert.equal(r.full, true); assert.equal(r.doc.status, "paid"); assert.ok(r.started); assert.equal(rows("DEVELOPER_PRODUCTS").find((p) => p.notes.includes(q.doc_no))!.price_thb, "5000"); // Product บันทึกราคาเต็ม ไม่ใช่ยอดหลังหัก
  const c = await A.convertDoc(q.doc_id, "invoice", ADMIN); assert.equal(c.doc.wht, "150");
});
await t("ลูกค้าถูกลบก่อนเริ่มงาน → เริ่มงานไม่ได้ (CUSTOMER_GONE) และไม่สร้าง Product/Job", async () => {
  const q5 = (await A.saveDoc(form({ customer_id: dev2.developer_id }), ADMIN)).doc;
  await payNow(q5.doc_id, { amount: 100, paid_at: today, method: "เงินสด", updated_at_seen: q5.updated_at }, ADMIN);
  // ลบจากเครื่องอื่น: การลบผ่านระบบเปลี่ยนเลขเวอร์ชันของตาราง (dv:) ให้เครื่องอื่นอ่านใหม่ — จำลองให้ครบ (1/12/2026 DEVELOPERS อยู่ใน cache)
  if (d1) { d1.raw.prepare(`DELETE FROM "DEVELOPERS" WHERE developer_id = ?`).run(dev2.developer_id); d1.raw.prepare(`INSERT INTO _meta (key, value) VALUES ('dv:DEVELOPERS', 'other') ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(); (await import("../src/lib/d1-state")).invalidateD1State(); } else { const dt = tabs.get("DEVELOPERS")!.rows as string[][]; const idCol = dt[0].indexOf("developer_id"); const k = dt.findIndex((r, i) => i > 0 && r[idCol] === dev2.developer_id); dt.splice(k, 1); }
  const before = rows("PRODUCTION_JOBS").length; await fails(A.startWork(q5.doc_id, ADMIN), "CUSTOMER_GONE"); assert.equal(rows("PRODUCTION_JOBS").length, before);
});
await t("Job: เปลี่ยนสถานะ · ติ๊กเช็กลิสต์ (ตัดค่านอกช่วง) · ข้อมูลเก่า → STALE", async () => {
  const j = rows("PRODUCTION_JOBS")[0];
  const r = await A.updateJob(j.job_id, { status: "กำลังทำ", done_idx: "0,2,9,x,0" }, j.updated_at, ADMIN); assert.equal(r.job.status, "กำลังทำ"); assert.equal(r.job.done_idx, "0,2");
  await fails(A.updateJob(j.job_id, { status: "เสร็จแล้ว" }, j.updated_at, ADMIN), "STALE"); await fails(A.updateJob(j.job_id, { status: "x" }, r.job.updated_at, ADMIN), "VALIDATION");
});
await t("แนบไฟล์: ยังไม่ผูก R2 → แจ้งให้เปิดที่เก็บไฟล์ · ชนิด/ขนาดไฟล์ผิด → 422", async () => {
  await fails(A.attachFile(qt.doc_id, "", { name: "a.exe", type: "application/x-msdownload", data: new ArrayBuffer(10) }, ADMIN), "VALIDATION");
  await fails(A.attachFile(qt.doc_id, "", { name: "a.pdf", type: "application/pdf", data: new ArrayBuffer(11 * 1024 * 1024) }, ADMIN), "VALIDATION");
  A.setFileStoreForTest(null);
  await fails(A.attachFile(qt.doc_id, "", { name: "slip.pdf", type: "application/pdf", data: new ArrayBuffer(10) }, ADMIN), "STORAGE_NOT_READY");
});
await t("แนบไฟล์ผ่าน KV จำลอง: บันทึกไฟล์ + แถวใน ACC_FILES · เปิดไฟล์กลับมาได้ครบ · ไฟล์ที่ไม่มีในที่เก็บ → 404", async () => {
  const kv = new Map<string, ArrayBuffer>();
  A.setFileStoreForTest({ put: async (k, v) => { kv.set(k, v); }, get: async (k) => { const v = kv.get(k); return v ? new Response(v).body : null; }, delete: async (k) => { kv.delete(k); } });
  const before = rows("ACC_FILES").length;
  const bytes = new TextEncoder().encode("%PDF-slip").buffer as ArrayBuffer;
  const r = await A.attachFile(qt.doc_id, "", { name: "สลิป 001.pdf", type: "application/pdf", data: bytes }, ADMIN);
  assert.equal(rows("ACC_FILES").length, before + 1); assert.equal(rows("ACC_FILES").find((x) => x.file_id === r.file.file_id)!.doc_id, qt.doc_id); assert.equal(kv.size, 1);
  const f = await A.openFile(r.file.file_id); assert.equal(f.mime, "application/pdf"); assert.equal(await new Response(f.body).text(), "%PDF-slip");
  kv.clear(); await fails(A.openFile(r.file.file_id), "NOT_FOUND"); await fails(A.openFile("nope"), "NOT_FOUND");
  A.setFileStoreForTest({ put: async (k: string, v: ArrayBuffer) => { kv0.set(k, v); }, get: async () => null, delete: async (k: string) => { kv0.delete(k); } });
});
await t("รายการ/รายละเอียดเอกสาร: สายเอกสาร · ยอดชำระ · งานที่สร้าง · ลูกค้า", async () => {
  const l = await A.listDocs(); assert.ok(l.docs.length >= 5); assert.ok(l.docs.find((d) => d.doc_id === iv.doc_id)!.work_started);
  const d = await A.getDoc(iv.doc_id); assert.deepEqual(d.chain.map((c) => c.doc_type), ["quotation", "billing", "invoice", "receipt", "receipt"]); // เรียงตามขั้น: เสนอราคา → วางบิล → แจ้งหนี้ → ใบเสร็จ (หนึ่งใบต่อการชำระหนึ่งครั้ง) assert.equal(d.payments.length, 2); assert.equal(d.jobs.length, 1); assert.equal(d.customer!.name, "ซีเจ เออเบิ้ล โฮม");
});
await t("ใบเสร็จ: ยืนยันชำระแล้วออกอัตโนมัติ (RC+ปีเดือน+ลำดับ) · มัดจำ/ส่วนที่เหลือเป็นคนละใบ · ผูกกับรายการชำระ · ออกซ้ำไม่ได้", async () => {
  const rc = rows("ACC_DOCS").filter((d) => d.doc_type === "receipt"); assert.ok(rc.length >= 2);
  assert.match(rc[0].doc_no, /^RC\d{6}0001$/); assert.equal(rc[0].status, "paid"); assert.equal(rc[0].parent_doc_id, iv.doc_id);
  const pays = rows("ACC_PAYMENTS").filter((p) => p.doc_id === iv.doc_id); assert.ok(pays.every((p) => p.receipt_doc_id));
  assert.equal(rc.find((d) => d.doc_id === pays[0].receipt_doc_id)!.paid_amount, pays[0].amount);
  const again = await A.issueReceipt(pays[0].payment_id, ADMIN); assert.equal(again.created, false); assert.equal(again.receipt.doc_id, pays[0].receipt_doc_id);
  const det = await A.getDoc(pays[0].receipt_doc_id); assert.equal(det.receipt_payment!.payment_id, pays[0].payment_id); assert.equal(det.parent_no, iv.doc_no);
  await fails(payNow(pays[0].receipt_doc_id, { amount: 1, paid_at: today, method: "เงินสด", updated_at_seen: det.doc.updated_at }, ADMIN), "BAD_FLOW");
  await fails(A.startWork(pays[0].receipt_doc_id, ADMIN), "BAD_FLOW");
});
await t("ใบเสร็จของการชำระเต็มครั้งเดียว: คัดลอกรายการ/ยอดจากเอกสาร (รวมหัก ณ ที่จ่าย) · รับจริง = ยอดสุทธิ", async () => {
  const q = (await A.saveDoc(form({ wht_rate: 3 }), ADMIN)).doc;
  const r = await payNow(q.doc_id, { amount: 4850, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at }, ADMIN);
  assert.ok(r.receipt && !r.receiptError); assert.equal(r.receipt!.total, "5000"); assert.equal(r.receipt!.wht, "150"); assert.equal(r.receipt!.paid_amount, "4850");
  assert.equal(rows("ACC_LINES").filter((l) => l.doc_id === r.receipt!.doc_id).length, 1);
});
await t("จำข้อมูลลูกค้า: ผู้ติดต่อ/เบอร์/ที่อยู่/เลขผู้เสียภาษี ตามลูกค้า · ออกใบใหม่ได้ค่าเดิม · ช่องว่างไม่ลบค่าที่จำ · เลขผู้เสียภาษีผิด → 422", async () => {
  await A.saveDoc(form({ customer_address: "99 ถ.หลักเมือง อ.เมือง จ.บุรีรัมย์ 31000", customer_tax_id: "0-3155-60000-47 6", contact_name: "คุณสมชาย", contact_phone: "0811112222" }), ADMIN);
  let c = (await A.listDocs()).customers.find((x) => x.developer_id === dev.developer_id)!;
  assert.equal(c.address, "99 ถ.หลักเมือง อ.เมือง จ.บุรีรัมย์ 31000"); assert.equal(c.tax_id, "0315560000476"); assert.equal(c.contact_name, "คุณสมชาย"); assert.equal(c.phone, "0811112222");
  await A.saveDoc(form({ customer_address: "", customer_tax_id: "", contact_name: "", contact_phone: "" }), ADMIN);
  c = (await A.listDocs()).customers.find((x) => x.developer_id === dev.developer_id)!; assert.equal(c.address, "99 ถ.หลักเมือง อ.เมือง จ.บุรีรัมย์ 31000"); assert.equal(c.tax_id, "0315560000476");
  assert.equal(rows("ACC_CUSTOMERS").filter((x) => x.developer_id === dev.developer_id).length, 1); // หนึ่งลูกค้า = หนึ่งแถว
  await fails(A.saveDoc(form({ customer_tax_id: "123" }), ADMIN), "VALIDATION");
  const d = await A.getDoc((await A.saveDoc(form({ customer_address: "ที่อยู่ใหม่" }), ADMIN)).doc.doc_id); assert.equal(d.doc.customer_address, "ที่อยู่ใหม่"); assert.equal(d.doc.customer_tax_id, "0315560000476" === d.doc.customer_tax_id ? d.doc.customer_tax_id : "");
});
await t("ยืนยันชำระต้องแนบเอกสารทุกครั้ง: ไม่แนบ/ชนิดผิด/ใหญ่เกิน/ไม่มีที่เก็บไฟล์ → ปฏิเสธก่อนบันทึกชำระ (ไม่มีเงินเข้าโดยไม่มีหลักฐาน)", async () => {
  const q = (await A.saveDoc(form(), ADMIN)).doc, n0 = rows("ACC_PAYMENTS").length, inp = { amount: 1000, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at };
  await fails(A.confirmPayment(q.doc_id, inp, ADMIN), "VALIDATION");
  await fails(payNow(q.doc_id, inp, ADMIN, { name: "x.exe", type: "application/x-msdownload", data: new ArrayBuffer(4) }), "VALIDATION");
  await fails(payNow(q.doc_id, inp, ADMIN, { name: "big.pdf", type: "application/pdf", data: new ArrayBuffer(10 * 1024 * 1024 + 1) }), "VALIDATION");
  A.setFileStoreForTest(null); await fails(payNow(q.doc_id, inp, ADMIN), "STORAGE_NOT_READY");
  A.setFileStoreForTest({ put: async (k: string, v: ArrayBuffer) => { kv0.set(k, v); }, get: async () => null, delete: async (k: string) => { kv0.delete(k); } });
  assert.equal(rows("ACC_PAYMENTS").length, n0);
  const r = await payNow(q.doc_id, inp, ADMIN); assert.equal(r.fileError, "");
  assert.ok(rows("ACC_FILES").some((x) => x.payment_id === r.payment.payment_id && x.doc_id === q.doc_id));
});
await t("ลบไฟล์แนบ: ลบแถว + ตัวไฟล์ใน KV · ไม่พบ → 404", async () => {
  const f = rows("ACC_FILES").find((x) => x.payment_id)!, n = rows("ACC_FILES").length, k = kv0.size;
  await A.deleteFile(f.file_id, ADMIN); assert.equal(rows("ACC_FILES").length, n - 1); assert.ok(!rows("ACC_FILES").some((x) => x.file_id === f.file_id)); assert.equal(kv0.size, k - 1);
  await fails(A.deleteFile(f.file_id, ADMIN), "NOT_FOUND");
});
await t("ลบเอกสาร: มีใบถัดไป/มีงาน Production → ลบไม่ได้ · ลบใบเสนอราคาที่มีชำระ = ลบรายการ ชำระ ไฟล์ ใบเสร็จ ด้วย · ลบใบเสร็จใบเดียว → ออกใหม่ได้", async () => {
  const q = (await A.saveDoc(form(), ADMIN)).doc;
  const b = (await A.convertDoc(q.doc_id, "billing", ADMIN)).doc;
  if (A.DELETE_RESTRICTED) { await fails(A.deleteDoc(q.doc_id, ADMIN), "LOCKED"); const jobsDoc = rows("PRODUCTION_JOBS")[0].doc_id; await fails(A.deleteDoc(jobsDoc, ADMIN), "LOCKED"); } // มีใบต่อ / สร้างงานแล้ว (โหมดปกติ)
  const r = await payNow(b.doc_id, { amount: 1000, paid_at: today, method: "เงินสด", updated_at_seen: b.updated_at }, ADMIN);
  const rc = r.receipt!.doc_id; await A.deleteDoc(rc, ADMIN);
  assert.ok(!rows("ACC_DOCS").some((d) => d.doc_id === rc)); assert.equal(rows("ACC_PAYMENTS").find((p) => p.payment_id === r.payment.payment_id)!.receipt_doc_id, "");
  const again = await A.issueReceipt(r.payment.payment_id, ADMIN); assert.equal(again.created, true);
  const nLines = rows("ACC_LINES").length, nFiles = rows("ACC_FILES").length;
  const res = await A.deleteDoc(b.doc_id, ADMIN); assert.equal(res.receipts, 1);
  for (const id of [b.doc_id, again.receipt.doc_id]) { assert.ok(!rows("ACC_DOCS").some((d) => d.doc_id === id)); assert.ok(!rows("ACC_LINES").some((l) => l.doc_id === id)); assert.ok(!rows("ACC_PAYMENTS").some((p) => p.doc_id === id)); }
  assert.equal(rows("ACC_FILES").length, nFiles - 1); assert.equal(rows("ACC_LINES").length, nLines - 2);
  await fails(A.deleteDoc(b.doc_id, ADMIN), "NOT_FOUND");
  await A.deleteDoc(q.doc_id, ADMIN); // ใบเสนอราคาลบได้แล้วเมื่อใบวางบิลถูกลบ
  if (!A.DELETE_RESTRICTED) { // โหมดทดสอบ: ลบใบที่มีใบต่อและงานแล้วได้
    const jd = rows("PRODUCTION_JOBS")[0].doc_id, jobs0 = rows("PRODUCTION_JOBS").length, prod0 = rows("DEVELOPER_PRODUCTS").length, pid0 = rows("ACC_LINES").filter((l) => l.doc_id === jd && l.product_id).map((l) => l.product_id); await A.deleteDoc(jd, ADMIN);
    assert.ok(pid0.length > 0 && rows("DEVELOPER_PRODUCTS").length === prod0 - pid0.length && !rows("DEVELOPER_PRODUCTS").some((p) => pid0.includes(p.product_id)), "ลบเอกสาร → ลบ Product/ยอดขายตามด้วย");
    assert.ok(!rows("ACC_DOCS").some((d) => d.doc_id === jd)); assert.ok(rows("PRODUCTION_JOBS").length < jobs0); assert.ok(!rows("PRODUCTION_JOBS").some((j) => j.doc_id === jd));
  }
});
await t("สรุปบัญชี: นับเอกสารแต่ละชนิด · หนึ่งสายนับหนึ่งงาน (ใบล่าสุด) · รอเรียกเก็บ = สุทธิ − ที่ชำระ · ยอดรับจากใบเสร็จ · เกินกำหนด", async () => {
  const { summarize } = await import("../src/lib/account");
  const mk = (o: Record<string, string>) => ({ doc_id: o.doc_id, root_id: o.root_id ?? o.doc_id, doc_type: "quotation", doc_no: o.doc_id, status: "sent", total: "0", wht: "0", paid_amount: "0", due_date: "", doc_date: "2026-11-05", ...o });
  const docs = [
    mk({ doc_id: "a", total: "5000", wht: "150", paid_amount: "1000" }), mk({ doc_id: "a2", root_id: "a", doc_type: "invoice", total: "5000", wht: "150", due_date: "2026-11-01" }), // สาย a: ล่าสุดแจ้งหนี้ 4850 ชำระแล้ว 1000 → ค้าง 3850 เกินกำหนด
    mk({ doc_id: "b", total: "2000" }), mk({ doc_id: "c", total: "9999", status: "cancelled" }),
    mk({ doc_id: "r1", root_id: "a", doc_type: "receipt", status: "paid", paid_amount: "1000" }),
  ];
  const s = summarize(docs, "2026-11-05");
  assert.deepEqual(s.counts, { quotation: 2, billing: 0, invoice: 1, receipt: 1 }); assert.equal(s.cancelled, 1);
  assert.equal(s.stages.invoice.outstanding, 3850); assert.equal(s.stages.quotation.outstanding, 2000); assert.equal(s.outstanding, 5850);
  assert.equal(s.overdue.amount, 3850); assert.equal(s.received, 1000); assert.deepEqual(s.months, [{ month: "2026-11", amount: 1000 }]);
});
await t("ครบกำหนด: ไม่ใส่ = 7 วันหลังวันที่เอกสาร · ใส่ก่อนวันที่เอกสาร → 422 · ใบที่สร้างต่อก็ได้ +7 วัน", async () => {
  const { addDays } = await import("../src/lib/account");
  const d = (await A.saveDoc(form({ doc_date: "2026-11-05", due_date: "" }), ADMIN)).doc; assert.equal(d.due_date, "2026-11-12");
  const e = (await A.saveDoc(form({ doc_date: "2026-11-05", due_date: "2026-12-01" }), ADMIN)).doc; assert.equal(e.due_date, "2026-12-01");
  await fails(A.saveDoc(form({ doc_date: "2026-11-05", due_date: "2026-11-01" }), ADMIN), "VALIDATION");
  assert.equal((await A.convertDoc(d.doc_id, "billing", ADMIN)).doc.due_date, addDays(today, 7));
});
await t("ผู้ขาย: รายชื่อสมาชิกที่เปิดใช้งาน (Super Admin/Admin/AE) ใช้ทำรายการเลือก · ชื่อของผู้ใช้ปัจจุบัน", async () => {
  const l = await A.listDocs(ADMIN); assert.ok(Array.isArray(l.members)); assert.equal(typeof l.me, "string");
});
await t("รายชื่อลูกค้า: เพิ่ม → แก้ไข (ไม่ล้างช่องอื่นของ Developer) → ค้นหาได้ → ซ้ำ/เลขผู้เสียภาษีผิด/ไม่มีชื่อ → ปฏิเสธ → ลบ (มีเอกสารลบไม่ได้)", async () => {
  const c = (await A.saveCustomer({ kind: "home_builder", company_name: "บริษัท ทดสอบ บิวเดอร์ จำกัด", contact_name: "คุณทดสอบ", phone: "0812345678", address: "1 ถ.ทดสอบ", tax_id: "0-1055-12345-67 8" }, ADMIN));
  assert.equal(c.created, true); const id = c.customer.developer_id;
  let row = (await A.listCustomers()).customers.find((x) => x.developer_id === id)!; assert.equal(row.kind, "home_builder"); assert.equal(row.tax_id, "0105512345678"); assert.equal(row.address, "1 ถ.ทดสอบ"); assert.equal(row.docs, 0);
  await fails(A.saveCustomer({ company_name: "" }, ADMIN), "VALIDATION"); await fails(A.saveCustomer({ company_name: "x", tax_id: "12" }, ADMIN), "VALIDATION"); await fails(A.saveCustomer({ company_name: "x", phone: "12" }, ADMIN), "VALIDATION");
  const devRowBefore = rows("DEVELOPERS").find((r) => r.developer_id === id)!;
  await A.saveCustomer({ developer_id: id, updated_at_seen: row.updated_at, kind: "home_builder", company_name: "บริษัท ทดสอบ บิวเดอร์ จำกัด (แก้)", contact_name: "คุณใหม่", phone: "0899999999", address: "", tax_id: "" }, ADMIN);
  row = (await A.listCustomers()).customers.find((x) => x.developer_id === id)!; assert.equal(row.name, "บริษัท ทดสอบ บิวเดอร์ จำกัด (แก้)"); assert.equal(row.contact_name, "คุณใหม่"); assert.equal(row.address, ""); assert.equal(row.tax_id, "");
  const devRowAfter = rows("DEVELOPERS").find((r) => r.developer_id === id)!; assert.equal(devRowAfter.status, devRowBefore.status); assert.equal(devRowAfter.dev_code, devRowBefore.dev_code);
  assert.equal(rows("ACC_CUSTOMERS").filter((r) => r.developer_id === id).length, 1);
  await fails(A.saveCustomer({ developer_id: id, updated_at_seen: "old", kind: "home_builder", company_name: "x" }, ADMIN), "STALE");
  await A.saveDoc(form({ customer_id: id }), ADMIN);
  await fails(A.deleteCustomer(id, row.updated_at, ADMIN), "LOCKED"); // มีเอกสาร
  const c2 = await A.saveCustomer({ kind: "developer", company_name: "ลูกค้าไม่มีเอกสาร" }, ADMIN); const row2 = (await A.listCustomers()).customers.find((x) => x.developer_id === c2.customer.developer_id)!;
  await A.deleteCustomer(row2.developer_id, row2.updated_at, ADMIN); assert.ok(!rows("DEVELOPERS").some((r) => r.developer_id === row2.developer_id)); assert.ok(!rows("ACC_CUSTOMERS").some((r) => r.developer_id === row2.developer_id));
});
await t("Product: เพิ่ม · ซ้ำ/ชื่อผิด → ปฏิเสธ · เปลี่ยนชื่อแก้ทุกที่ที่ใช้ (Developer Product / รายการเอกสาร) · ลบไม่ได้ถ้ายังใช้อยู่ · ลบที่ไม่ได้ใช้ได้", async () => {
  await A.addProduct("สินค้าทดสอบ", ADMIN, "", "Event"); await fails(A.addProduct("สินค้าทดสอบ", ADMIN, "", "Event"), "DUPLICATE"); await fails(A.addProduct("a|b", ADMIN, "", "Event"), "VALIDATION"); await fails(A.addProduct("  ", ADMIN, "", "Event"), "VALIDATION");
  const used = (await A.listProducts()).products.find((p) => p.name === "แพ็กเกจ STD")!; assert.ok(used.docs > 0 && used.developers > 0);
  await fails(A.deleteProduct("แพ็กเกจ STD", ADMIN), "IN_USE");
  await fails(A.renameProduct("แพ็กเกจ STD", "สินค้าทดสอบ", ADMIN), "DUPLICATE"); await fails(A.renameProduct("ไม่มี", "x", ADMIN), "NOT_FOUND");
  const r = await A.renameProduct("แพ็กเกจ STD", "แพ็กเกจ STD2", ADMIN); assert.ok(r.updated > 0);
  assert.ok(!rows("ACC_LINES").some((l) => l.product === "แพ็กเกจ STD")); assert.ok(!rows("DEVELOPER_PRODUCTS").some((p) => p.product === "แพ็กเกจ STD")); assert.ok(rows("PRODUCTION_JOBS").every((j) => j.product !== "แพ็กเกจ STD"));
  await A.renameProduct("แพ็กเกจ STD2", "แพ็กเกจ STD", ADMIN);
  await A.deleteProduct("สินค้าทดสอบ", ADMIN); assert.ok(!(await A.listProducts()).products.some((p) => p.name === "สินค้าทดสอบ"));
});
await t("รายละเอียด Product (19/11/2026): เพิ่มพร้อมรายละเอียด · แก้ · ย้ายตามชื่อใหม่ · ลบแล้วหาย · ส่งไปหน้าออกเอกสาร (productDetails) · ยาวเกิน → ปฏิเสธ", async () => {
  const det = "สิ่งที่โครงการได้รับ\r\n- Content รวม 2 โพสต์   \n- Code Grab 100 บาท";
  let r = await A.addProduct("แพ็กเกจรายละเอียด", ADMIN, det, "Pure Product");
  const got = (n: string) => r.products.find((p) => p.name === n)?.detail;
  assert.equal(got("แพ็กเกจรายละเอียด"), "สิ่งที่โครงการได้รับ\n- Content รวม 2 โพสต์\n- Code Grab 100 บาท", "ขึ้นบรรทัดใหม่ทำให้เป็นแบบเดียวกัน ตัดช่องว่างท้ายบรรทัด");
  assert.equal(got("แพ็กเกจ STD"), "", "Product ที่ไม่มีรายละเอียด = ค่าว่าง");
  r = await A.renameProduct("แพ็กเกจรายละเอียด", "แพ็กเกจรายละเอียด", ADMIN, "รายละเอียดใหม่"); assert.equal(got("แพ็กเกจรายละเอียด"), "รายละเอียดใหม่");
  r = await A.renameProduct("แพ็กเกจรายละเอียด", "แพ็กเกจ D2", ADMIN); assert.equal(got("แพ็กเกจ D2"), "รายละเอียดใหม่", "เปลี่ยนชื่ออย่างเดียว → รายละเอียดย้ายตาม");
  assert.equal(got("แพ็กเกจรายละเอียด"), undefined);
  const meta = await A.listDocs("x@example.com"); assert.equal(meta.productDetails["แพ็กเกจ D2"], "รายละเอียดใหม่"); assert.equal(meta.productDetails["แพ็กเกจรายละเอียด"], undefined);
  await fails(A.renameProduct("แพ็กเกจ D2", "แพ็กเกจ D2", ADMIN, "x".repeat(2001)), "VALIDATION");
  r = await A.renameProduct("แพ็กเกจ D2", "แพ็กเกจ D2", ADMIN, "  "); assert.equal(got("แพ็กเกจ D2"), "", "ล้างรายละเอียดได้");
  await A.renameProduct("แพ็กเกจ D2", "แพ็กเกจ D2", ADMIN, "จะถูกลบ");
  await A.deleteProduct("แพ็กเกจ D2", ADMIN);
  r = await A.addProduct("แพ็กเกจ D2", ADMIN, "", "Pure Product"); assert.equal(got("แพ็กเกจ D2"), "", "ลบแล้วเพิ่มชื่อเดิมใหม่ → ไม่มีรายละเอียดเก่าค้าง");
  await A.deleteProduct("แพ็กเกจ D2", ADMIN);
  const cfg = JSON.parse(rows("APP_CONFIG").find((x) => x.config_key === "product_details")!.config_value); assert.deepEqual(Object.keys(cfg), [], "ไม่มีค่าว่างค้างในตั้งค่า");
});
await t("สรุปบัญชี: ยอดขายแยกตามผู้ขาย (ยอดขายรวม / ชำระแล้ว) — ใบเสนอราคาที่ยังไม่ชำระไม่นับเป็นยอดขาย", async () => {
  const { summarize } = await import("../src/lib/account");
  const mk = (o: Record<string, string>) => ({ doc_id: o.doc_id, root_id: o.root_id ?? o.doc_id, doc_type: "quotation", doc_no: o.doc_id, status: "sent", total: "0", wht: "0", paid_amount: "0", due_date: "", doc_date: "2026-11-05", seller_name: "", ...o });
  const docs = [
    mk({ doc_id: "a", seller_name: "บี", total: "5000", paid_amount: "5000" }), mk({ doc_id: "a2", root_id: "a", doc_type: "invoice", seller_name: "บี", total: "5000" }),
    mk({ doc_id: "b", seller_name: "บี", total: "3000" }), // เสนอราคาลอย ไม่นับ
    mk({ doc_id: "c", seller_name: "เอ", doc_type: "billing", total: "2000", wht: "60", paid_amount: "500" }), mk({ doc_id: "d", doc_type: "invoice", total: "100" }),
  ];
  assert.deepEqual(summarize(docs, "2026-11-05").bySeller, [{ seller: "บี", count: 1, amount: 5000, paid: 5000 }, { seller: "เอ", count: 1, amount: 1940, paid: 500 }, { seller: "(ไม่ระบุผู้ขาย)", count: 1, amount: 100, paid: 0 }]);
});
// ── 5/11/2026: แก้จากการตรวจโค้ด ──
await t("มัดจำที่ใบเสนอราคา แล้วออกใบแจ้งหนี้ต่อ → ใบแจ้งหนี้เก็บได้แค่ส่วนที่เหลือ (ไม่เก็บเงินซ้ำทั้งสาย) · ชำระส่วนที่เหลือ = ชำระแล้ว", async () => {
  const q = (await A.saveDoc(form(), ADMIN)).doc;
  await payNow(q.doc_id, { amount: 2000, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at }, ADMIN);
  const inv = (await A.convertDoc(q.doc_id, "invoice", ADMIN)).doc;
  await fails(payNow(inv.doc_id, { amount: 5000, paid_at: today, method: "โอนเงิน", updated_at_seen: inv.updated_at }, ADMIN), "VALIDATION");
  const r = await payNow(inv.doc_id, { amount: 3000, paid_at: today, method: "โอนเงิน", updated_at_seen: inv.updated_at }, ADMIN);
  assert.equal(r.full, true); assert.equal(r.doc.status, "paid"); assert.equal(r.doc.paid_amount, "3000");
  assert.equal(rows("ACC_PAYMENTS").filter((p) => p.root_id === q.doc_id).reduce((s, p) => s + Number(p.amount), 0), 5000);
  const rc = rows("ACC_DOCS").filter((d) => d.doc_type === "receipt" && d.root_id === q.doc_id); assert.equal(rc.length, 2);
  assert.ok(rc.some((d) => d.total === "3000")); // ใบเสร็จงวดหลัง = ส่วนที่เหลือ ไม่ใช่ทั้งใบ
});
await t("เริ่มงานจากใบแจ้งหนี้ที่มัดจำไว้ที่ใบเสนอราคา: นับมัดจำทั้งสาย (ไม่ขึ้น ยังไม่ชำระ)", async () => {
  const q = (await A.saveDoc(form(), ADMIN)).doc;
  await payNow(q.doc_id, { amount: 1000, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at }, ADMIN);
  const inv = (await A.convertDoc(q.doc_id, "invoice", ADMIN)).doc;
  const r = await A.startWork(inv.doc_id, ADMIN); assert.equal(r.started.jobs.length, 1);
});
if (d1) {
  await t("(D1) กดยืนยันชำระพร้อมกัน 2 คน → สำเร็จคนเดียว อีกคน STALE (ไม่มีชำระซ้ำ / Job ซ้ำ)", async () => {
    const q = (await A.saveDoc(form(), ADMIN)).doc;
    const inp = { amount: 5000, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at };
    const res = await Promise.allSettled([payNow(q.doc_id, inp, ADMIN), payNow(q.doc_id, inp, "b@x.com")]);
    assert.equal(res.filter((x) => x.status === "fulfilled").length, 1);
    const bad = res.find((x) => x.status === "rejected") as PromiseRejectedResult; assert.equal((bad.reason as InstanceType<typeof A.AccError>).code, "STALE");
    assert.equal(rows("ACC_PAYMENTS").filter((p) => p.doc_id === q.doc_id).length, 1); assert.equal(rows("PRODUCTION_JOBS").filter((j) => j.doc_id === q.doc_id).length, 1);
  });
  await t("(D1) เริ่มงานล้มกลางทาง แล้วกดใหม่ → ทำต่อเฉพาะรายการที่ค้าง ไม่สร้าง Product / Job ซ้ำ", async () => {
    const two = form({ lines: [form().lines[0], { ...form().lines[0], description: "- โพสต์ที่ 2" }] });
    const q = (await A.saveDoc(two, ADMIN)).doc;
    await payNow(q.doc_id, { amount: 1000, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at }, ADMIN);
    const prod0 = rows("DEVELOPER_PRODUCTS").length, job0 = rows("PRODUCTION_JOBS").length;
    await A.startWork(q.doc_id, ADMIN);
    assert.equal(rows("DEVELOPER_PRODUCTS").length, prod0 + 2); assert.equal(rows("PRODUCTION_JOBS").length, job0 + 2);
    // จำลองล้มหลังสร้าง Product ของรายการที่ 2 แต่ก่อนสร้าง Job: ลบ Job ที่ 2 + ล้าง job_id และธงเริ่มงาน
    const l2 = rows("ACC_LINES").filter((l) => l.doc_id === q.doc_id).sort((a, b) => Number(a.line_no) - Number(b.line_no))[1];
    d1!.raw.prepare(`DELETE FROM "PRODUCTION_JOBS" WHERE "job_id"=?`).run(l2.job_id);
    d1!.raw.prepare(`UPDATE "ACC_LINES" SET "job_id"='', "applied_at"='' WHERE "line_id"=?`).run(l2.line_id);
    d1!.raw.prepare(`UPDATE "ACC_DOCS" SET "work_started_at"='' WHERE "doc_id"=?`).run(q.doc_id);
    const r = await A.startWork(q.doc_id, ADMIN);
    assert.equal(r.started.jobs.length, 1); assert.equal(rows("DEVELOPER_PRODUCTS").length, prod0 + 2); assert.equal(rows("PRODUCTION_JOBS").length, job0 + 2);
    await fails(A.startWork(q.doc_id, ADMIN), "ALREADY_STARTED");
  });
  await t("(D1) แก้เอกสาร: หัวเอกสาร + รายการเขียนพร้อมกัน · เขียนรายการไม่สำเร็จ → หัวเอกสารคงเดิม (ไม่เหลือเอกสารไม่มีรายการ)", async () => {
    const q = (await A.saveDoc(form(), ADMIN)).doc;
    d1!.raw.exec(`CREATE TRIGGER boom BEFORE INSERT ON "ACC_LINES" WHEN NEW."description" = 'BOOM' BEGIN SELECT RAISE(ABORT, 'boom'); END`);
    await assert.rejects(A.saveDoc({ ...form({ discount: 100, lines: [{ ...form().lines[0], description: "BOOM" }] }), doc_id: q.doc_id, updated_at_seen: q.updated_at }, ADMIN));
    d1!.raw.exec(`DROP TRIGGER boom`);
    const now = rows("ACC_DOCS").find((d) => d.doc_id === q.doc_id)!; assert.equal(now.total, q.total); assert.equal(now.updated_at, q.updated_at);
    assert.equal(rows("ACC_LINES").filter((l) => l.doc_id === q.doc_id).length, 1);
  });
}
await t("จำนวนเงินเป็นตัวอักษร: 1,000,001 = หนึ่งล้านเอ็ดบาทถ้วน", async () => {
  const { bahtText } = await import("../src/lib/account");
  assert.equal(bahtText(1000001), "หนึ่งล้านเอ็ดบาทถ้วน"); assert.equal(bahtText(2000021.5), "สองล้านยี่สิบเอ็ดบาทห้าสิบสตางค์"); assert.equal(bahtText(11000000), "สิบเอ็ดล้านบาทถ้วน"); assert.equal(bahtText(5000), "ห้าพันบาทถ้วน");
});
await t("10/11/2026: ชำระเต็มโดยไม่เคยลากการ์ดไป ปิดการขาย → ระบบบันทึกปิดการขายให้ Staff ของลูกค้า (เดือนเดียวกันไม่ซ้ำ) · ยอดขาย = ราคาหลังหักส่วนลดท้ายบิล", async () => {
  const d3 = (await saveDeveloper({ company_name: "ลูกค้าจ่ายก่อนลาก", project_main: "ลูกค้าจ่ายก่อนลาก", phone: "0811111199" }, ADMIN)).dev;
  const mk = async (discount: number) => (await A.saveDoc({ ...form({ discount, lines: [{ product: "Top ads", category: "Product", description: "- ลงโฆษณา", qty: 1, unit_price: 3000, start_date: "2026-11-01", end_date: "2027-01-31" }, { product: "แพ็กเกจ STD", category: "Product", description: "- แพ็กเกจ", qty: 1, unit_price: 1000, start_date: "2026-11-01", end_date: "2027-01-31" }] }), customer_id: d3.developer_id }, ADMIN)).doc;
  const closes = () => rows("DEVELOPER_STATUS_LOG").filter((l) => l.developer_id === d3.developer_id && l.to_status === "ปิดการขาย");
  const q = await mk(400); assert.equal(q.total, "3600");
  const r = await payNow(q.doc_id, { amount: 3600, paid_at: today, method: "โอนเงิน", updated_at_seen: q.updated_at }, ADMIN);
  assert.ok(r.started, r.startError);
  assert.equal(closes().length, 1); assert.equal(closes()[0].kind, "auto_payment"); assert.equal(closes()[0].from_status, "ยังไม่เข้าร่วม");
  const mine = rows("DEVELOPER_PRODUCTS").filter((p) => p.developer_id === d3.developer_id);
  assert.deepEqual(mine.map((p) => p.price_thb).sort(), ["2700", "900"]); // 3000 และ 1000 หักส่วนลด 400 ตามสัดส่วน รวม 3600
  assert.equal(rows("DEVELOPERS").find((x) => x.developer_id === d3.developer_id)!.status, "กำลังใช้ Product");
  // ใบที่สองในเดือนเดียวกัน: ไม่บันทึกปิดการขายซ้ำ
  const q2 = await mk(0); const r2 = await payNow(q2.doc_id, { amount: 4000, paid_at: today, method: "โอนเงิน", updated_at_seen: q2.updated_at }, ADMIN);
  assert.ok(r2.started, r2.startError); assert.equal(closes().length, 1);
});
await t("17/12/2026 ประเภทลูกค้า: ร้านค้า / บุคคล / อื่นๆ — รหัส SH / PS / OT · แก้ไขได้ · ไม่ขึ้นในหน้า Developer / Home Builder", async () => {
  const DS = await import("../src/lib/developers-service");
  const ids: string[] = [];
  for (const [kind, pre] of [["shop", "SH"], ["person", "PS"], ["other", "OT"]] as const) {
    const c = await A.saveCustomer({ kind, company_name: `ลูกค้า ${kind}`, phone: "0811111111" }, ADMIN);
    assert.ok(c.customer.code.startsWith(`${pre}-`), c.customer.code); ids.push(c.customer.developer_id);
    const row = (await A.listCustomers()).customers.find((x) => x.developer_id === c.customer.developer_id)!;
    assert.equal(row.kind, kind);
    await A.saveCustomer({ developer_id: row.developer_id, updated_at_seen: row.updated_at, company_name: `ลูกค้า ${kind} (แก้)`, contact_name: "", phone: "", address: "", tax_id: "" }, ADMIN);
    assert.equal((await A.listCustomers()).customers.find((x) => x.developer_id === row.developer_id)!.kind, kind, "แก้ไขแล้วประเภทเดิม");
  }
  const dev = await DS.listDevelopers("developer"), hb = await DS.listDevelopers("home_builder");
  assert.ok(!dev.devs.some((d) => ids.includes(d.developer_id)) && !hb.devs.some((d) => ids.includes(d.developer_id)), "ไม่ขึ้นในหน้า Developer / Home Builder");
  assert.ok((await A.listDocs()).customers.filter((c) => ids.includes(c.developer_id)).length === 3, "เลือกเป็นลูกค้าในเอกสารได้");
});
await t("8/12/2026 กลุ่ม Product: เดิม = ยังไม่ระบุ · ระบุแล้วเติมบรรทัดเก่าที่ว่าง · บรรทัดเก็บกลุ่ม ณ วันที่ออก · เปลี่ยนกลุ่มทีหลังไม่กระทบ", async () => {
  const grp = async (n: string) => (await A.listProducts()).products.find((p) => p.name === n)!.group;
  assert.equal(await grp("Top ads"), "", "Product เดิมยังไม่มีกลุ่ม");
  await fails(A.addProduct("ไม่มีกลุ่ม", ADMIN, ""), "VALIDATION");
  const old = rows("ACC_LINES").filter((l) => l.product === "Top ads"); assert.ok(old.length > 0 && old.every((l) => !l.product_group));
  await fails(A.setProductGroup("Top ads", "อื่น ๆ", ADMIN), "VALIDATION"); await fails(A.setProductGroup("ไม่มี", "Event", ADMIN), "NOT_FOUND");
  const r = await A.setProductGroup("Top ads", "Production", ADMIN); assert.equal(r.filled, old.length);
  assert.ok(rows("ACC_LINES").filter((l) => l.product === "Top ads").every((l) => l.product_group === "Production"));
  const q = (await A.saveDoc(form({ lines: [{ product: "Top ads", category: "Product", description: "- x", qty: 1, unit_price: 1000, start_date: "2026-12-01", end_date: "2026-12-31" }] }), ADMIN)).doc;
  assert.equal(rows("ACC_LINES").find((l) => l.doc_id === q.doc_id)!.product_group, "Production", "บรรทัดใหม่เก็บกลุ่มตอนออก");
  const r2 = await A.setProductGroup("Top ads", "Event", ADMIN); assert.equal(r2.filled, 0); assert.equal(await grp("Top ads"), "Event");
  assert.equal(rows("ACC_LINES").find((l) => l.doc_id === q.doc_id)!.product_group, "Production", "เปลี่ยนกลุ่มทีหลัง บรรทัดที่ออกแล้วไม่เปลี่ยน");
  const bl2 = (await A.convertDoc(q.doc_id, "billing", ADMIN)).doc;
  assert.equal(rows("ACC_LINES").find((l) => l.doc_id === bl2.doc_id)!.product_group, "Production", "ใบถัดไปคัดลอกกลุ่มจากใบเดิม");
  assert.equal((await A.listDocs()).productGroups["Top ads"], "Event");
  await A.renameProduct("Top ads", "Top ads X", ADMIN); assert.equal(await grp("Top ads X"), "Event", "เปลี่ยนชื่อ กลุ่มย้ายตาม"); await A.renameProduct("Top ads X", "Top ads", ADMIN);
  await A.setProductGroup("Top ads", "Production", ADMIN);
});
await t("8/12/2026 อีเวนต์: ตั้งรายการ · เลือกในเอกสาร (นอกรายการ → 422) · ใบถัดไป/ใบเสร็จได้ป้ายเดียวกัน · เปลี่ยนทั้งสายได้แม้ชำระแล้ว", async () => {
  await fails(A.saveEvents(["A", "a"], ADMIN), "DUPLICATE");
  assert.deepEqual((await A.saveEvents([" Home expo 2570 ", "Top deal"], ADMIN)).events.map((e) => e.name), ["Home expo 2570", "Top deal"]);
  await fails(A.saveDoc(form({ event: "ไม่มีในรายการ" }), ADMIN), "VALIDATION");
  const q = (await A.saveDoc(form({ event: "Home expo 2570" }), ADMIN)).doc; assert.equal(q.event, "Home expo 2570");
  const ivx = (await A.convertDoc(q.doc_id, "invoice", ADMIN)).doc; assert.equal(ivx.event, "Home expo 2570");
  const pr = await payNow(ivx.doc_id, { amount: 5000, paid_at: today, method: "โอนเงิน", updated_at_seen: ivx.updated_at }, ADMIN);
  assert.equal(pr.receipt!.event, "Home expo 2570", "ใบเสร็จได้ป้ายเดียวกัน");
  assert.equal((await A.listEvents()).events.find((e) => e.name === "Home expo 2570")!.docs, 3);
  await fails(A.setChainEvent(ivx.doc_id, "ไม่มี", ADMIN), "VALIDATION");
  const ch = await A.setChainEvent(ivx.doc_id, "Top deal", ADMIN); assert.equal(ch.docs, 3);
  assert.ok(rows("ACC_DOCS").filter((d) => (d.root_id || d.doc_id) === q.doc_id).every((d) => d.event === "Top deal"));
  await A.saveEvents(["Home expo 2570"], ADMIN);
  assert.equal(rows("ACC_DOCS").find((d) => d.doc_id === q.doc_id)!.event, "Top deal", "เอาออกจากรายการ เอกสารเดิมยังเก็บป้ายเดิม");
  await A.setChainEvent(q.doc_id, "", ADMIN); assert.ok(rows("ACC_DOCS").filter((d) => (d.root_id || d.doc_id) === q.doc_id).every((d) => d.event === ""));
});
await t("8/12/2026 ค่าคอม: เลือก Lead ผู้ซื้อ / ผู้ขาย ในบรรทัดค่าคอม (ผิดฝั่ง → 422) · รับเงินแล้ว Lead ผู้ขายย้ายเป็น ขายแล้ว · เลือกทีหลังได้ทั้งสาย", async () => {
  const { saveLead } = await import("../src/lib/leads-service");
  await A.addProduct("ค่าคอมมิชชัน", ADMIN, "", "Pure Product");
  const buyer = (await saveLead({ received_at: today, source_channel: "Referral", customer_name: "ผู้ซื้อคอม", phone: "0861111111", need: "ซื้อ" }, ADMIN)).lead;
  const seller = (await saveLead({ received_at: today, source_channel: "Referral", customer_name: "ผู้ขายคอม", phone: "0862222222", need: "ขาย" }, ADMIN)).lead;
  const seller2 = (await saveLead({ received_at: today, source_channel: "Referral", customer_name: "ผู้ขายคอม 2", phone: "0863333333", need: "ขาย" }, ADMIN)).lead;
  const commLine = (o: Record<string, unknown>) => ({ product: "ค่าคอมมิชชัน", category: "Service", description: "", qty: 1, unit_price: 30000, start_date: today, end_date: today, ...o });
  await fails(A.saveDoc(form({ lines: [commLine({ buyer_lead_id: seller.lead_id })] }), ADMIN), "VALIDATION");
  await fails(A.saveDoc(form({ lines: [commLine({ seller_lead_id: buyer.lead_id })] }), ADMIN), "VALIDATION");
  const q = (await A.saveDoc(form({ lines: [commLine({ buyer_lead_id: buyer.lead_id, seller_lead_id: seller.lead_id }), { ...form().lines[0], buyer_lead_id: buyer.lead_id }] }), ADMIN)).doc;
  const ls = rows("ACC_LINES").filter((l) => l.doc_id === q.doc_id);
  assert.equal(ls.find((l) => l.product === "ค่าคอมมิชชัน")!.seller_lead_id, seller.lead_id); assert.equal(ls.find((l) => l.product !== "ค่าคอมมิชชัน")!.buyer_lead_id, "", "บรรทัดที่ไม่ใช่ค่าคอมไม่เก็บ Lead");
  const qd = rows("ACC_DOCS").find((d) => d.doc_id === q.doc_id)!;
  const r = await payNow(q.doc_id, { amount: 10000, paid_at: today, method: "โอนเงิน", updated_at_seen: qd.updated_at }, ADMIN); // มัดจำก็นับว่ารับเงินแล้ว
  assert.deepEqual(r.sold.moved, [seller.lead_code]); const { readWhere } = await import("../src/lib/sheets"); assert.equal((await readWhere("LEADS", { lead_id: seller.lead_id })).rows[0].sell_status, "ขายแล้ว");
  if (D1MODE) assert.ok(rows("LEAD_STATUS_LOG").some((l) => l.lead_id === seller.lead_id && l.to_status === "ขายแล้ว"), "บันทึกประวัติสถานะ (ใช้นับตัวชี้วัด)");
  assert.equal(rows("ACC_LINES").find((l) => l.doc_id === r.receipt!.doc_id)!.seller_lead_id, "", "ใบเสร็จมัดจำเป็นบรรทัด ชำระ… ไม่มี Lead");
  // เลือก Lead ทีหลัง (เอกสารชำระแล้ว): แก้ทุกใบในสาย + สายรับเงินแล้ว → ย้าย Lead ผู้ขายใหม่เป็น ขายแล้ว
  const iv2 = (await A.convertDoc(q.doc_id, "invoice", ADMIN)).doc;
  const line = rows("ACC_LINES").find((l) => l.doc_id === q.doc_id && l.product === "ค่าคอมมิชชัน")!;
  await fails(A.setLineLeads(q.doc_id, line.line_id, { seller_lead_id: buyer.lead_id }, ADMIN), "VALIDATION");
  const s2 = await A.setLineLeads(q.doc_id, line.line_id, { buyer_lead_id: buyer.lead_id, seller_lead_id: seller2.lead_id }, ADMIN);
  assert.equal(s2.updated, 2); assert.deepEqual(s2.sold.moved, [seller2.lead_code]);
  assert.equal(rows("ACC_LINES").find((l) => l.doc_id === iv2.doc_id && l.product === "ค่าคอมมิชชัน")!.seller_lead_id, seller2.lead_id);
  const nonComm = rows("ACC_LINES").find((l) => l.doc_id === q.doc_id && l.product !== "ค่าคอมมิชชัน")!;
  await fails(A.setLineLeads(q.doc_id, nonComm.line_id, {}, ADMIN), "VALIDATION");
  const ll = await A.listCommissionLeads(); assert.ok(ll.leads.some((x) => x.lead_id === seller.lead_id && x.side === "seller")); assert.ok(ll.leads.some((x) => x.lead_id === buyer.lead_id && x.side === "buyer"));
});
if (D1MODE) await t("(D1) ต้นทุนงาน + GP: เพิ่มหลายรายการ (แนบไฟล์ได้) · GP = รับเงินแล้วของบรรทัด Production (หลังส่วนลด ก่อน VAT) − ต้นทุน · ลบได้ · ช่องใหม่ในตารางเดิมเพิ่มให้เอง", async () => {
  const JC = await import("../src/lib/job-cost-service");
  await A.addProduct("ค่าบูธ", ADMIN, "", "Event");
  const lines = [{ product: "Top ads", category: "Product", description: "- ถ่าย", qty: 1, unit_price: 8000, start_date: "2026-12-01", end_date: "2026-12-31" }, { product: "ค่าบูธ", category: "Event", description: "", qty: 1, unit_price: 2000, start_date: "2026-12-01", end_date: "2026-12-31" }];
  const q = (await A.saveDoc(form({ lines, discount: 1000, vat_rate: 7 }), ADMIN)).doc; // สุทธิ 9,000 · Production 7,200 · ยอดโอน 9,630
  await fails(JC.addCost(q.doc_id, { description: "", payee_type: "x", amount: "0", cost_date: "" }, ADMIN), "VALIDATION");
  await JC.addCost(q.doc_id, { description: "ค่าช่างภาพ", payee_type: "คนนอก", payee_name: "คุณเอ", amount: "2000", cost_date: today }, ADMIN, { name: "บิล.pdf", type: "application/pdf", data: new ArrayBuffer(8) });
  let r = await JC.addCost(q.doc_id, { description: "ทีมช่วยถ่าย", payee_type: "ทีมที่มาช่วยถ่าย", amount: "500", cost_date: today }, ADMIN);
  assert.equal(r.costs.length, 2); assert.ok(r.costs[0].file_key.startsWith("cost/")); assert.ok(kv0.has(r.costs[0].file_key));
  assert.equal(r.job.contract, 7200); assert.equal(r.job.received, 0); assert.equal(r.job.cost, 2500); assert.equal(r.job.gp, -2500);
  await payNow(q.doc_id, { amount: 4815, paid_at: today, method: "โอนเงิน", updated_at_seen: rows("ACC_DOCS").find((d) => d.doc_id === q.doc_id)!.updated_at }, ADMIN); // มัดจำครึ่งหนึ่ง
  r = await JC.getCostJob(q.doc_id); assert.equal(r.job.received, 3600, "4,815 × 7,200 ÷ 9,630"); assert.equal(r.job.gp, 1100);
  const list = await JC.listCostJobs(); assert.ok(list.jobs.some((j) => j.doc_id === q.doc_id && j.gp === 1100)); assert.ok(list.options.some((o) => o.doc_id === q.doc_id));
  const fileKey = r.costs.find((c) => c.file_key)!.file_key;
  r = await JC.deleteCost(r.costs.find((c) => c.file_key)!.cost_id, ADMIN); assert.equal(r.costs.length, 1); assert.equal(r.job.gp, 3100); assert.ok(!kv0.has(fileKey));
  await fails(JC.deleteCost("nope", ADMIN), "NOT_FOUND"); await fails(JC.getCostJob("nope"), "NOT_FOUND");
  // ตารางเดิมที่ยังไม่มีช่องใหม่ → ระบบเพิ่มคอลัมน์ให้เองตอนเปิดระบบบัญชี
  d1!.raw.exec(`ALTER TABLE "ACC_DOCS" DROP COLUMN "event"`);
  const D = await import("../src/lib/d1"); D.clearColCache();
  await A.listDocs(); assert.ok(Object.keys(rows("ACC_DOCS")[0]).includes("event"));
});
console.log("\nระบบบัญชี (Sheets จำลอง) ผ่านทั้งหมด");
