// ค่าคอมรายเดือน (ตัวคำนวณล้วน ๆ) — รัน: npx tsx tests/commission.test.mts
import assert from "node:assert/strict";
const C = await import("../src/lib/commission");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const M = "2026-11";
const users = [
  { email: "s@x.com", name: "เอส", positions: ["sale_developer"] }, { email: "h@x.com", name: "เอช", positions: ["sale_home_builder"] },
  { email: "p1@x.com", name: "พี1", positions: ["production"] }, { email: "p2@x.com", name: "พี2", positions: ["production"] },
  { email: "ab@x.com", name: "เอบี", positions: ["ae_buy"] }, { email: "as@x.com", name: "เอเอส", positions: ["ae_sell"] }, { email: "adm@x.com", name: "แอดมิน", positions: [] },
];
const doc = (doc_id: string, o: Record<string, string>) => ({ doc_id, root_id: doc_id, doc_type: "quotation", doc_no: doc_id.toUpperCase(), status: "paid", subtotal: "0", discount: "0", total: "0", wht: "0", customer_id: "", seller_name: "", created_at: "2026-11-01T00:00:00Z", ...o });
const line = (doc_id: string, product: string, amount: number, product_group: string, o: Record<string, string> = {}) => ({ doc_id, product, amount: String(amount), product_group, ...o });
const pay = (payment_id: string, doc_id: string, amount: number, paid_at = "2026-11-10") => ({ payment_id, doc_id, amount: String(amount), paid_at, receipt_doc_id: "" });
const base = {
  users, rates: C.DEFAULT_RATES,
  devs: [{ developer_id: "d1", staff: "เอส" }, { developer_id: "hb1", staff: "เอช" }],
  leads: [{ lead_id: "LB", staff: "เอบี" }, { lead_id: "LS", staff: "เอเอส" }],
  docs: [
    // q1: ลูกค้า d1 (Staff เอส) · Event 40,000 + Production 20,000 + Pure 10,000 · ส่วนลด 7,000 (10%) · VAT 7% → ยอดโอน 67,410
    doc("q1", { customer_id: "d1", subtotal: "70000", discount: "7000", total: "67410", seller_name: "แอดมิน" }),
    // q2: ผู้ขายในเอกสาร = เอช (ตำแหน่ง Sale) แม้ลูกค้าเป็นของเอส → ให้เอช
    doc("q2", { customer_id: "d1", subtotal: "10000", total: "10000", seller_name: "เอช" }),
    // q3: ค่าคอมมิชชัน 100,000 ผูก Lead ผู้ซื้อ/ผู้ขาย · ไม่มี VAT
    doc("q3", { customer_id: "d1", subtotal: "100000", total: "100000", seller_name: "แอดมิน" }),
    // q4: ค่าคอมไม่ผูก Lead → AE ซื้อ = ผู้ขายในเอกสาร
    doc("q4", { customer_id: "d1", subtotal: "20000", total: "20000", seller_name: "เอบี" }),
  ],
  lines: [
    line("q1", "บูธ", 40000, "Event"), line("q1", "ถ่ายวิดีโอ", 20000, "Production"), line("q1", "Top ads", 10000, "Pure Product"),
    line("q2", "ถ่ายรูป", 10000, "Production"),
    line("q3", "ค่าคอมมิชชัน", 100000, "Pure Product", { buyer_lead_id: "LB", seller_lead_id: "LS" }),
    line("q4", "ค่าคอมมิชชัน", 20000, "Pure Product"),
  ],
  payments: [pay("p1", "q1", 67410), pay("p2", "q2", 5000), pay("p3", "q3", 100000), pay("p4", "q4", 20000), pay("pOld", "q2", 5000, "2026-10-30")],
  costs: [{ cost_id: "c1", root_id: "q1", amount: "6000", created_at: "2026-11-05T03:00:00Z" }],
};
const r = C.computeCommission({ month: M, ...base });
const P = (e: string) => r.people.find((p) => p.email === e)!;

await t("Sales: ฐาน = หลังส่วนลดก่อน VAT · Production อัตราเดียวทั้งก้อนตามขั้น · Event ไม่คิดค่าคอม · Pure 3% แยก · ผู้ขายในเอกสาร (ตำแหน่ง Sale) ก่อน Staff ลูกค้า · ไม่รวมบรรทัดค่าคอม", () => {
  const s = P("s@x.com"); assert.equal(s.tier_base, 18000, "Production 20,000 × 0.9 (Event 40,000 ไม่นับ)"); assert.equal(s.tier_rate, 0.5); assert.equal(s.byKind.sales_tier, 90);
  assert.ok(!s.items.some((x) => x.note.includes("Event")) && s.items.filter((x) => x.kind === "sales_tier").every((x) => x.base === 18000));
  assert.equal(s.byKind.sales_pure, 270, "10,000 × 0.9 × 3%");
  const h = P("h@x.com"); assert.equal(h.tier_base, 5000, "รับบางส่วนในเดือนนี้ 5,000 (ส่วนเดือนก่อนไม่นับ)"); assert.equal(h.tier_rate, 0.5); assert.equal(h.byKind.sales_tier, 25);
  assert.ok(!s.items.some((x) => x.doc_id === "q3" || x.doc_id === "q4"), "บรรทัดค่าคอมไม่เข้าฐาน Sales");
});
await t("ขั้นบันได: 50,000 = 0.5% · 50,001 = 0.8% · 100,001 = 1%", () => {
  const T = C.DEFAULT_RATES.sales_tiers;
  assert.equal(C.tierRate(T, 50000), 0.5); assert.equal(C.tierRate(T, 50000.01), 0.8); assert.equal(C.tierRate(T, 100000), 0.8); assert.equal(C.tierRate(T, 100001), 1); assert.equal(C.tierRate(T, 0), 0);
});
await t("AE ซื้อ 1% (Staff Lead ผู้ซื้อ · ไม่เลือก = ผู้ขายในเอกสาร) · AE ขาย 0.5% เฉพาะที่ผูก Lead ผู้ขาย", () => {
  assert.equal(P("ab@x.com").byKind.ae_buy, 1200, "100,000 + 20,000 → 1%"); assert.equal(P("as@x.com").byKind.ae_sell, 500);
});
await t("Team Production: 1% ของ GP (เงินรับบรรทัด Production − ต้นทุนตามสัดส่วนเงินรับ) แบ่งเท่ากันทุกคนที่มีตำแหน่ง Production", () => {
  // q1 Production = 18,000 (รับครบ) → ต้นทุน 6,000 รับรู้ 100% · q2 รับเดือนนี้ 5,000
  assert.equal(r.production.received, 23000); assert.equal(r.production.cost, 6000); assert.equal(r.production.gp, 17000); assert.equal(r.production.pool, 170);
  assert.equal(P("p1@x.com").byKind.production, 85); assert.equal(P("p2@x.com").byKind.production, 85);
});
await t("ต้นทุนตามสัดส่วนเงินรับ: รับ 40% เดือนแรก → หักต้นทุน 40% · เดือนถัดไปรับครบ → หักส่วนที่เหลือ · ต้นทุนที่เพิ่มทีหลังหักเดือนที่บันทึก", () => {
  const b = { ...base, docs: [doc("j", { subtotal: "10000", total: "10000" })], lines: [line("j", "งาน", 10000, "Production")], costs: [{ cost_id: "c", root_id: "j", amount: "1000", created_at: "2026-11-02T00:00:00Z" }, { cost_id: "c2", root_id: "j", amount: "500", created_at: "2027-01-05T00:00:00Z" }],
    payments: [pay("a", "j", 4000, "2026-11-05"), pay("b", "j", 6000, "2026-12-05")] };
  const g = (m: string) => C.computeCommission({ month: m, ...b }).production;
  assert.equal(g("2026-11").cost, 400); assert.equal(g("2026-12").cost, 600); assert.equal(g("2027-01").cost, 500); assert.equal(g("2027-01").received, 0);
});
await t("GP ติดลบ → Team Production = 0 พร้อมหมายเหตุ · บรรทัดยังไม่ระบุกลุ่ม → แจ้งเตือน", () => {
  const b = { ...base, docs: [doc("j", { subtotal: "10000", total: "10000" })], lines: [line("j", "งาน", 5000, "Production"), line("j", "อื่น", 5000, "")], payments: [pay("a", "j", 10000)], costs: [{ cost_id: "c", root_id: "j", amount: "9000", created_at: "2026-11-02T00:00:00Z" }] };
  const x = C.computeCommission({ month: M, ...b });
  assert.ok(x.production.gp < 0); assert.ok(x.people.every((p) => !p.byKind.production)); assert.ok(x.notes.some((n) => n.includes("ติดลบ"))); assert.ok(x.notes.some((n) => n.includes("ยังไม่ระบุกลุ่ม")));
});
await t("ปรับปรุง: เงินของเดือนที่ล็อกแล้วหายไป (เอกสารถูกลบ / ยกเลิก) → หักในเดือนแรกที่ยังไม่ล็อกถัดไป ครั้งเดียว", () => {
  const nov = r.people.flatMap((p) => p.items);
  const gone = { ...base, payments: base.payments.filter((p) => p.payment_id !== "p3"), docs: base.docs.map((d) => (d.doc_id === "q4" ? { ...d, status: "cancelled" } : d)) };
  const dec = C.computeCommission({ month: "2026-12", ...gone, locked: nov, lockedMonths: ["2026-11"] });
  const adj = dec.people.flatMap((p) => p.items).filter((x) => x.kind === "adjust");
  assert.equal(adj.find((x) => x.email === "ab@x.com" && x.payment_id === "p3")!.amount, -1000); assert.equal(adj.find((x) => x.email === "as@x.com")!.amount, -500);
  assert.equal(adj.find((x) => x.payment_id === "p4")!.amount, -200); assert.ok(adj.find((x) => x.payment_id === "p4")!.note.includes("ยกเลิก"));
  const jan = C.computeCommission({ month: "2027-01", ...gone, locked: nov, lockedMonths: ["2026-11"] });
  assert.ok(!jan.people.flatMap((p) => p.items).some((x) => x.kind === "adjust"), "ธ.ค. ยังไม่ล็อก → หักที่ ธ.ค. เท่านั้น");
  const jan2 = C.computeCommission({ month: "2027-01", ...gone, locked: [...nov, ...adj.map((x) => ({ ...x, month: "2026-12" }))], lockedMonths: ["2026-11", "2026-12"] });
  assert.ok(!jan2.people.flatMap((p) => p.items).some((x) => x.kind === "adjust"), "หักไปแล้วไม่หักซ้ำ");
});
await t("รับเงินลงวันที่ย้อนไปในเดือนที่ล็อกแล้ว (ยังไม่เคยคิด) → คิดในเดือนแรกที่ยังไม่ล็อก ครั้งเดียว พร้อมหมายเหตุ", () => {
  const nov = r.people.flatMap((p) => p.items);
  const late = { ...base, payments: [...base.payments, pay("pLate", "q2", 5000, "2026-11-28")] };
  const dec = C.computeCommission({ month: "2026-12", ...late, locked: nov, lockedMonths: ["2026-11"] });
  const it = dec.people.find((p) => p.email === "h@x.com")!.items.find((x) => x.payment_id === "pLate")!;
  assert.equal(it.kind, "sales_tier"); assert.equal(it.base, 5000); assert.ok(it.note.includes("ล็อกแล้ว"));
  assert.ok(!dec.people.flatMap((p) => p.items).some((x) => x.payment_id === "p1" && x.kind !== "adjust"), "เงินที่คิดไปแล้วในเดือนที่ล็อก ไม่คิดซ้ำ");
  const jan = C.computeCommission({ month: "2027-01", ...late, locked: nov, lockedMonths: ["2026-11"] });
  assert.ok(!jan.people.flatMap((p) => p.items).some((x) => x.payment_id === "pLate"), "คิดที่ ธ.ค. เท่านั้น");
  const notLocked = C.computeCommission({ month: "2026-12", ...late });
  assert.ok(!notLocked.people.flatMap((p) => p.items).some((x) => x.payment_id === "pLate"), "พ.ย. ยังไม่ล็อก → อยู่ในเดือน พ.ย. ตามปกติ");
});
await t("อัตราตามเวอร์ชัน: ใช้เวอร์ชันล่าสุดที่เริ่มไม่เกินเดือนนั้น · ตรวจค่า", () => {
  const v = [{ ...C.DEFAULT_RATES, from: "2026-12", pure_rate: 5 }];
  assert.equal(C.ratesFor(v, "2026-11").pure_rate, 3); assert.equal(C.ratesFor(v, "2027-02").pure_rate, 5);
  assert.equal(C.validateRates({ ...C.DEFAULT_RATES, sales_tiers: [{ upto: 100, rate: 1 }, { upto: 50, rate: 2 }, { upto: null, rate: 3 }] }).ok, false);
  assert.equal(C.validateRates({ ...C.DEFAULT_RATES, pure_rate: 101 }).ok, false); assert.equal(C.validateRates(C.DEFAULT_RATES).ok, true);
});
await t("CSV: หัวคอลัมน์ไทย หนึ่งแถวต่อคน + แถวรวม", () => {
  const csv = C.commissionCsv(M, "locked", r.people); assert.ok(csv.startsWith("﻿เดือน,สถานะ")); assert.ok(csv.includes("ล็อกแล้ว")); assert.equal(csv.trim().split("\n").length, r.people.length + 2);
});
console.log("commission: ผ่านทั้งหมด");
