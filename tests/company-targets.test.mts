// เป้ารายได้บริษัททั้งปี (17/12/2026): ยอดรับจริงแยกที่มา · Top deal = Product · บันทึก/อ่านเป้า — รัน: npx tsx tests/company-targets.test.mts
import assert from "node:assert/strict";
import { makeD1 } from "./integration/fake-d1.mjs";

const C = await import("../src/lib/company-targets");
const D = await import("../src/lib/d1");

// เอกสาร: Q1 (Production + Pure Product, ส่วนลด 10%) จ่าย 2 งวด · Q2 Event Home expo · Q3 ป้าย Top deal (กลุ่ม Event) · Q4 ค่าคอม · Q5 ยกเลิก · Q6 ไม่ระบุกลุ่ม
const docs = [
  { doc_id: "Q1", total: "963", discount: "100", wht: "0", status: "paid", event: "" }, // ยอดบรรทัด 1000 − ส่วนลด 100 = 900 + VAT 7% = 963
  { doc_id: "Q2", total: "5000", discount: "0", wht: "0", status: "paid", event: "Home expo 2570" },
  { doc_id: "Q3", total: "3000", discount: "0", wht: "0", status: "paid", event: "NaYoo Top Deal บ้านพร้อมโอน" },
  { doc_id: "Q4", total: "20000", discount: "0", wht: "0", status: "paid", event: "" },
  { doc_id: "Q5", total: "999", discount: "0", wht: "0", status: "cancelled", event: "" },
  { doc_id: "Q6", total: "1000", discount: "0", wht: "0", status: "paid", event: "" },
  { doc_id: "R3", total: "3000", discount: "0", wht: "0", status: "paid", event: "", parent_doc_id: "Q3" }, // ใบถัดไปไม่มีป้าย แต่ใบแม่มี
];
const lines = [
  { doc_id: "Q1", product: "ถ่ายวิดีโอ", product_group: "Production", amount: "600" },
  { doc_id: "Q1", product: "Top ads", product_group: "Pure Product", amount: "400" },
  { doc_id: "Q2", product: "บูธ Home expo", product_group: "Event", amount: "5000" },
  { doc_id: "Q3", product: "แพ็กเกจ Top deal", product_group: "Event", amount: "3000" },
  { doc_id: "R3", product: "แพ็กเกจ Top deal", product_group: "Event", amount: "3000" },
  { doc_id: "Q4", product: "ค่าคอมมิชชั่นขายบ้าน", product_group: "", amount: "20000" },
  { doc_id: "Q5", product: "Top ads", product_group: "Pure Product", amount: "999" },
  { doc_id: "Q6", product: "ของใหม่", product_group: "", amount: "700" },
  { doc_id: "Q6", product: "ค่าส่ง", product_group: "อื่นๆ", amount: "300" }, // กลุ่ม อื่นๆ: ไม่นับที่มาใด และไม่เตือนว่ายังไม่ระบุ (21/12/2026)
];
const payments = [
  { payment_id: "P1", doc_id: "Q1", amount: "481.5", paid_at: "2027-01-10" }, // ครึ่งหนึ่ง
  { payment_id: "P2", doc_id: "Q1", amount: "481.5", paid_at: "2027-02-05" },
  { payment_id: "P3", doc_id: "Q2", amount: "5000", paid_at: "2027-10-06" },
  { payment_id: "P4", doc_id: "R3", amount: "3000", paid_at: "2027-03-01" },
  { payment_id: "P5", doc_id: "Q4", amount: "20000", paid_at: "2027-02-20" },
  { payment_id: "P6", doc_id: "Q5", amount: "999", paid_at: "2027-01-01" },
  { payment_id: "P7", doc_id: "Q6", amount: "1000", paid_at: "2027-01-15" },
  { payment_id: "P8", doc_id: "Q1", amount: "100", paid_at: "2026-12-31" }, // ปีอื่น
];
const r = C.computeCompanyRevenue("2027", docs, lines, payments);
// Q1: base ต่อบรรทัด = amount × 0.9 × (481.5/963 = 0.5) → Production 270 + 270 · Product 180 + 180
assert.deepEqual(r.total, { product: 360 + 3000, production: 540, event: 5000, commission: 20000 });
assert.equal(r.byMonth["2027-01"].production, 270);
assert.equal(r.byMonth["2027-03"].product, 3000, "Top deal ป้ายจากใบแม่ = Product");
assert.equal(r.byMonth["2027-10"].event, 5000);
assert.equal(r.unclassified, 700);
assert.equal(Object.keys(r.byMonth).length, 12);
assert.equal(C.isTopDeal("NaYoo top-deal"), true);
assert.equal(C.isTopDeal("Home expo"), false);

// ตรวจค่าที่กรอก
let p = C.parseYearInput({ product: "1,200,000", production: "", event: "฿500,000", commission: "-1" });
assert.deepEqual(p.values, { product: 1200000, production: null, event: 500000, commission: null });
assert.deepEqual(Object.keys(p.errors), ["commission"]);

// บันทึก/อ่านเป้า (D1)
const db = makeD1();
D.setD1ForTest(db as never);
db.raw.exec(`CREATE TABLE "AUDIT_LOG" (_id INTEGER PRIMARY KEY)`);
const S = await import("../src/lib/company-targets-service");
let t = await S.getYearTargets("2027");
assert.deepEqual([t.product, t.event, t.updated_at], [null, null, ""]);
t = await S.saveYearTargets("2027", { product: "1200000", production: "300000", event: "500000", commission: "720000" }, "park@x.com", "");
assert.deepEqual([t.product, t.production, t.event, t.commission, t.updated_by], [1200000, 300000, 500000, 720000, "park@x.com"]);
await assert.rejects(S.saveYearTargets("2027", { product: "1" }, "park@x.com", ""), /ถูกแก้ไขไปแล้ว/);
await assert.rejects(S.saveYearTargets("2027", { product: "abc" }, "park@x.com"), /ไม่ถูกต้อง/);
await assert.rejects(S.getYearTargets("27"), /ปีไม่ถูกต้อง/);
t = await S.saveYearTargets("2027", { product: "", production: "300000", event: "500000", commission: "720000" }, "park@x.com", t.updated_at);
assert.equal(t.product, null, "ลบตัวเลข = ไม่ตั้งเป้า");
D.setD1ForTest(null);
console.log("company-targets: ผ่าน ✓");
