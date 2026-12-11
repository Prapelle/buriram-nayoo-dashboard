// ตัวชี้วัด Admin office + คะแนนถ่วงน้ำหนัก (2/12/2026) — รัน: npx tsx tests/perf-admin.test.mts
import assert from "node:assert/strict";
const A = await import("../src/lib/perf-admin");
const C = await import("../src/lib/perf-calc");
const P = await import("../src/lib/perf");

const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const hol = new Set<string>();
const at = (day: string) => `${day}T03:00:00.000Z`; // 10:00 เวลาไทย
const base = { month: "2026-12", today: "2026-12-20", holidays: hol, docs: [], payments: [], cards: [], waits: [], history: [], members: [], leads: [], devs: [], followups: [], logs: [] };
const log = (kind: string, ref: string, day: string) => ({ log_id: ref + day, kind, ref, done_by: "a@x.com", done_at: at(day), done_day: day });

await t("A1 ยืนยันชำระภายใน 1 วันทำการหลังวันโอน (ข้ามวันอาทิตย์)", () => {
  const payments = [
    { payment_id: "p1", paid_at: "2026-12-05", confirmed_at: at("2026-12-07"), receipt_doc_id: "r1" }, // โอนเสาร์ · ยืนยันจันทร์ = ทัน (อาทิตย์ไม่นับ)
    { payment_id: "p2", paid_at: "2026-12-01", confirmed_at: at("2026-12-03"), receipt_doc_id: "r2" }, // เกิน
    { payment_id: "p3", paid_at: "2026-12-08", confirmed_at: at("2026-12-08"), receipt_doc_id: "" },   // ไม่มีใบเสร็จ = ไม่ทัน
    { payment_id: "p4", paid_at: "2026-11-30", confirmed_at: at("2026-11-30"), receipt_doc_id: "r4" }, // เดือนอื่น
  ];
  const r = A.computeAdmin({ ...base, payments });
  assert.equal(r.actuals["admin_office.receipt"], 33.3);
  assert.equal(r.detail["admin_office.receipt"], "1/3 การชำระ");
});

await t("A2 ทวงถาม: ทวงทัน / ชำระทัน / ไม่ทัน / ยังไม่หมดเวลา / ใบเสนอราคาที่ลูกค้ายังไม่ตกลงไม่นับ", () => {
  const doc = (id: string, due: string, extra: Record<string, string> = {}) => ({ doc_id: id, root_id: id, doc_type: "invoice", doc_no: id, status: "sent", due_date: due, total: "1000", wht: "0", ...extra });
  const docs = [doc("d1", "2026-12-10"), doc("d2", "2026-12-10"), doc("d3", "2026-12-10"), doc("d4", "2026-12-19"), doc("q1", "2026-12-10", { doc_type: "quotation", status: "sent" }), doc("d5", "2026-12-10", { status: "draft" }), doc("d6", "2026-12-08")];
  const payments = [{ payment_id: "x", doc_id: "d2", root_id: "d2", amount: "1000", paid_at: "2026-12-11" }, { payment_id: "y", doc_id: "d6", root_id: "d6", amount: "1000", paid_at: "2026-12-01" }];
  const logs = [log("dunning", "d1|2026-12-10", "2026-12-11")];
  const r = A.computeAdmin({ ...base, docs, payments, logs });
  // d1 ทวงทัน · d2 ชำระภายในวันทำการถัดไป · d3 ไม่ทัน · d4 ครบ 19 หมดเวลา 21 (หลังวันนี้) ยังไม่นับ · q1/d5 ไม่เข้าเกณฑ์ · d6 ชำระก่อนครบกำหนด
  assert.equal(r.detail["admin_office.dunning"], "2/3 เอกสาร");
});

await t("B1/B2 รายงาน: ทันเวลาทั้งออฟฟิศ และนับฉบับค้าง ณ วันนี้", () => {
  const cards = [
    { card_id: "c1", stage: "ส่งให้ลูกค้าแล้ว", report_due_date: "2026-12-10", report_sent_at: "2026-12-10" },
    { card_id: "c2", stage: "ส่งให้ลูกค้าแล้ว", report_due_date: "2026-12-10", report_sent_at: "2026-12-12" },
    { card_id: "c3", stage: "กำลังทำรายงาน", report_due_date: "2026-12-15", report_sent_at: "" }, // ค้าง
    { card_id: "c4", stage: "รอครบเพื่อทำรายงาน", report_due_date: "2026-12-25", report_sent_at: "" }, // ยังไม่ถึง
  ];
  const r = A.computeAdmin({ ...base, cards });
  assert.equal(r.actuals["admin_office.report_ontime"], 50);
  assert.equal(r.actuals["admin_office.report_overdue"], 1);
  // เดือนที่ผ่านมาแล้ว = ณ วันสุดท้ายของเดือน: c2 ส่ง 12/12 ซึ่งเลยกำหนด 10/12 แต่ ณ 30/11 ยังไม่ถึงกำหนด
  assert.equal(A.computeAdmin({ ...base, month: "2026-11", cards }).actuals["admin_office.report_overdue"], 0);
});

await t("C1 ตามลูกค้า: ภายใน 3 วันทำการ (ลูกค้าตอบเอง = ผ่าน)", () => {
  const waits = [
    { wait_id: "w1", card_id: "c", started_at: at("2026-12-01"), ended_at: at("2026-12-02") }, // ลูกค้าตอบ
    { wait_id: "w2", card_id: "c", started_at: at("2026-12-01"), ended_at: "" },                // กดตาม 3/12
    { wait_id: "w3", card_id: "c", started_at: at("2026-12-01"), ended_at: "" },                // ไม่มีใครตาม
    { wait_id: "w4", card_id: "c", started_at: at("2026-12-18"), ended_at: "" },                // ยังไม่ครบ 3 วันทำการ
  ];
  const r = A.computeAdmin({ ...base, waits, logs: [log("customer", "w2", "2026-12-03")] });
  assert.equal(r.detail["admin_office.customer_follow"], "2/3 การรอลูกค้า");
});

await t("C2 ตามทีม: Lead เลยกำหนด / เจ้าของเคลียร์เองทัน = ไม่นับ / การ์ดค้างขั้น (ไม่นับ CONTENT PLANS)", () => {
  const leads = [
    { lead_id: "L1", lead_code: "LD-1", need: "ซื้อ", call_status: "ติดต่อได้แล้ว", next_follow_up_at: "2026-12-02", staff: "Jar" }, // ค้าง → ตามแล้ว
    { lead_id: "L2", lead_code: "LD-2", need: "ซื้อ", call_status: "ติดต่อได้แล้ว", next_follow_up_at: "2026-12-02", staff: "Jar" }, // ค้าง ไม่มีใครตาม
    { lead_id: "L3", lead_code: "LD-3", need: "ซื้อ", call_status: "ซื้อสำเร็จ", next_follow_up_at: "2026-12-02", staff: "Jar" },  // ปิดแล้ว ไม่นับ
  ];
  const followups = [
    { kind: "lead", item_id: "L4", due_day: "2026-12-02", done_day: "2026-12-03", staff: "Jar" }, // เคลียร์วันถัดไป = ไม่นับ
    { kind: "lead", item_id: "L5", due_day: "2026-12-02", done_day: "2026-12-08", staff: "Jar" }, // เคลียร์ช้า ไม่มีใครตาม
    { kind: "lead", item_id: "L6", due_day: "2026-12-02", done_day: "2026-12-04", staff: "Jar" }, // เคลียร์วันที่ 2 ที่เลยกำหนด (เกินวันแรก) ไม่มีใครตาม = นับ ✗
  ];
  const cards = [{ card_id: "k1", card_code: "CT-1", title: "โพสต์", stage: "ART WORK / VIDEO" }, { card_id: "k2", card_code: "CT-2", title: "แผน", stage: "CONTENT PLANS" }];
  const history = [{ card_id: "k1", to_stage: "ART WORK / VIDEO", at: at("2026-12-01") }, { card_id: "k2", to_stage: "CONTENT PLANS", at: at("2026-12-01") }];
  const items = A.teamItems({ ...base, leads, followups, cards, history });
  assert.deepEqual(items.map((i) => i.ref).sort(), ["content|k1|" + at("2026-12-01"), "lead|L1|2026-12-02", "lead|L2|2026-12-02", "lead|L4|2026-12-02", "lead|L5|2026-12-02", "lead|L6|2026-12-02"].sort());
  const k1 = items.find((i) => i.kind === "content")!;
  assert.equal(k1.overdueDay, "2026-12-05"); // เข้าขั้น อ. 1/12 → วันทำการที่ 4 = ศ. 4/12 → ค้างตั้งแต่ ส. 5/12
  const r = A.computeAdmin({ ...base, leads, followups, cards, history, logs: [log("team", "lead|L1|2026-12-02", "2026-12-03"), log("team", k1.ref, "2026-12-07")] });
  // L1 ✓ · L2 ✗ · L5 ✗ · L6 ✗ · k1 ✓ (ส. 5/12 → หมดเวลา จ. 7/12) · L4 ไม่นับ (เคลียร์วันแรกที่เลยกำหนด)
  assert.equal(r.detail["admin_office.team_follow"], "2/5 รายการ");
});

await t("ไม่มีรายการ = ไม่คิดคะแนน (null) แทนที่จะเป็น 0", () => {
  const r = A.computeAdmin(base);
  assert.equal(r.actuals["admin_office.receipt"], null);
  assert.equal(r.actuals["admin_office.report_overdue"], 0);
});

await t("คะแนนพิเศษ: penalty / improve", () => {
  const pen = { score: "penalty" as const }, imp = { score: "improve" as const };
  assert.equal(C.scoreOf(pen, 0, 0), 100);
  assert.equal(C.scoreOf(pen, 2, 0), 50);
  assert.equal(C.scoreOf(pen, 9, 0), 0);
  assert.equal(C.scoreOf(imp, 5, 10, 40), 50);
  assert.equal(C.scoreOf(imp, -3, 10, 40), 0);
  assert.equal(C.scoreOf(imp, null, 10, 85), 100); // ทีมถึง 80% แล้ว = เต็ม
  assert.equal(C.scoreOf(imp, null, 10, 40), null);
});

await t("ภาพรวมถ่วงน้ำหนักเฉพาะ Admin office · ตำแหน่งอื่นคิดแบบเดิม · ข้อที่ไม่มีข้อมูลกระจายน้ำหนัก", () => {
  const sum = P.metricsOf("admin_office").reduce((a, m) => a + (m.weight ?? 0), 0);
  assert.equal(sum, 100);
  const users = [{ email: "a@x.com", name: "แอดมิน", positions: ["admin_office"] }, { email: "b@x.com", name: "เซล", positions: ["ae_sell"] }];
  const actuals = {
    "a@x.com": { "admin_office.receipt": 100, "admin_office.dunning": 90, "admin_office.report_ontime": 70, "admin_office.report_overdue": 1, "admin_office.customer_follow": null, "admin_office.team_follow": 90, "admin_office.team_improve": null },
    "b@x.com": { "ae_sell.intake": 15, "ae_sell.contract": 0 },
  };
  const targets = [
    ...Object.entries(P.DEFAULT_TARGETS).filter(([k]) => k.startsWith("admin_office.")).map(([metric_key, value]) => ({ user_email: "a@x.com", metric_key, value })),
    { user_email: "b@x.com", metric_key: "ae_sell.intake", value: 15 }, { user_email: "b@x.com", metric_key: "ae_sell.contract", value: 3 },
  ];
  const [a, b] = C.buildReport(users, actuals, targets, { teamAvg: 40 });
  // receipt 100/95 → 100 ×30 · dunning 90/90 → 100 ×20 · report 70/90 → 77.8 ×20 · overdue 1 → 75 ×10 · team 100 ×10 · ข้อ null ไม่คิด (น้ำหนักรวม 90)
  const expect = Math.round(((30 * 100 + 20 * 100 + 20 * 77.8 + 10 * 75 + 10 * 100) / 90) * 10) / 10;
  assert.equal(a.overall, expect);
  assert.equal(a.positions[0].metrics.find((m) => m.key === "admin_office.receipt")!.weight, 30);
  assert.equal(b.overall, 50); // แบบเดิม: (100 + 0) / 2
});
await t("หน้างานต้องตาม: ทวงชำระ / การ์ดรอลูกค้า / งานทีม · ที่ตามแล้วเรียงไว้ท้าย", () => {
  const docs = [{ doc_id: "d1", root_id: "d1", doc_type: "invoice", doc_no: "INV-1", status: "sent", due_date: "2026-12-18", total: "1000", wht: "0", customer_name: "โครงการ A" }];
  const payments = [{ payment_id: "p", doc_id: "d1", root_id: "d1", amount: "400", paid_at: "2026-12-01" }];
  const cards = [{ card_id: "k1", card_code: "CT-1", title: "โพสต์", stage: "REVIEW" }];
  const waits = [{ wait_id: "w1", card_id: "k1", kind: "ตรวจบอร์ด", started_at: at("2026-12-15"), ended_at: "" }];
  const leads = [{ lead_id: "L1", lead_code: "LD-1", customer_name: "คุณ ก", need: "ขาย", sell_status: "สนใจขาย", next_follow_up_at: "2026-12-10", staff: "Nooknick" }];
  const list = A.followList({ ...base, docs, payments, cards, waits, leads, logs: [log("team", "lead|L1|2026-12-10", "2026-12-11")] });
  assert.deepEqual(list.map((i) => i.kind), ["customer", "dunning", "team"]); // ยังไม่ตาม เรียงตามวันที่ (รอ 15/12 ก่อนครบกำหนด 18/12) · ตามแล้วไว้ท้าย
  assert.equal(list[1].amount, 600);
  assert.equal(list[2].last?.day, "2026-12-11");
});

const W = await import("../src/lib/worklog");
await t("บันทึกงาน: ตรวจข้อมูล · ย้อนหลังไม่เกิน 3 วัน · แก้/ลบได้เฉพาะของตัวเองภายใน 3 วันนับจากวันที่บันทึก · Super Admin ลบได้ทุกรายการ", () => {
  const ok = W.validateWork({ category: "ประสานงาน", detail: "  ประสาน  ช่าง ", minutes: "30" }, "2026-12-10");
  assert.ok(ok.ok); if (ok.ok) assert.deepEqual(ok.value, { work_day: "2026-12-10", category: "ประสานงาน", detail: "ประสาน ช่าง", minutes: "30" });
  const bad = W.validateWork({ work_day: "2026-12-06", category: "เล่นเกม", detail: "", minutes: "0" }, "2026-12-10");
  assert.ok(!bad.ok); if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["category", "detail", "minutes", "work_day"]);
  assert.ok(W.validateWork({ work_day: "2026-12-07", category: "อื่น ๆ", detail: "x" }, "2026-12-10").ok);
  assert.ok(!W.validateWork({ work_day: "2026-12-11", category: "อื่น ๆ", detail: "x" }, "2026-12-10").ok); // อนาคต
  const r = { user_email: "a@x.com", created_at: "2026-12-09T20:00:00.000Z" }; // = 10/12 03:00 เวลาไทย
  assert.ok(W.canEditWork(r, "A@x.com", "2026-12-10"));
  assert.ok(!W.canEditWork(r, "b@x.com", "2026-12-10"));
  assert.ok(W.canEditWork(r, "a@x.com", "2026-12-11")); // 11/12/2026: ขยายเป็น 3 วัน
  assert.ok(W.canEditWork(r, "a@x.com", "2026-12-13")); // วันที่บันทึก + 3
  assert.ok(!W.canEditWork(r, "a@x.com", "2026-12-14")); // เกิน 3 วัน → ล็อก
  assert.ok(!W.canEditWork(r, "a@x.com", "2026-12-09")); // ก่อนวันที่บันทึก (นาฬิกาเพี้ยน) ไม่ได้
  assert.ok(!W.canEditWork({ user_email: "a@x.com", created_at: "" }, "a@x.com", "2026-12-10"));
  assert.equal(W.EDIT_DAYS, 3);
  // ลบ: Super Admin ลบของทุกคนได้ทุกเมื่อ · Admin / คนอื่น ลบของคนอื่นไม่ได้ · เจ้าของตามกติกา 3 วัน
  assert.ok(W.canDeleteWork(r, { email: "boss@x.com", role: "super_admin" }, "2027-03-01"));
  assert.ok(!W.canDeleteWork(r, { email: "office@x.com", role: "admin" }, "2026-12-10"));
  assert.ok(W.canDeleteWork(r, { email: "a@x.com", role: "ae" }, "2026-12-13"));
  assert.ok(!W.canDeleteWork(r, { email: "a@x.com", role: "ae" }, "2026-12-14"));
});
await t("Production บริหารข้อมูล: ช่อง CONTENT PLANS ไม่นับเวลา (2/12/2026)", () => {
  const dev = { devs: [], products: [], logs: [], contacts: [] };
  const run = (stage: string) => C.computeMonth({ month: "2026-12", today: "2026-12-20", users: [{ email: "p@x.com", name: "ป", positions: ["production"] }], leadLogs: [], developers: dev, homeBuilders: dev,
    cards: [{ card_id: "k", stage }], members: [{ card_id: "k", email: "p@x.com" }], history: [{ card_id: "k", to_stage: stage, at: at("2026-12-01") }] }).actuals["p@x.com"]["production.data_mgmt"];
  assert.equal(run("CONTENT PLANS"), null); // ค้าง 19 วันก็ไม่นับ
  assert.equal(run("REVIEW"), 0);
});
console.log("perf-admin: ผ่านทั้งหมด");
