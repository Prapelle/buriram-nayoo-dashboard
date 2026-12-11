// Potential Lead + ชื่อตำแหน่ง AE + Listing ฝั่งขาย (11/12/2026) — ข้อมูลจำลอง ไม่ต้องมีไฟล์ตัวอย่าง
// รัน: npx tsx tests/potential.test.ts
import assert from "node:assert/strict";
import {
  CALL_STATUS, CONTACTED_CALL, isPotentialCall, isPotentialLead, isQualifiedCall, isQualifiedLead, POTENTIAL_CALL, POTENTIAL_TARGET_PCT, QUALIFIED_CALL, SELL_QUALIFIED,
} from "../src/lib/lead-options";
import { computeDashboard, DEFAULT_EXCLUDED_PAGES, type DashData, type Row } from "../src/lib/dashboard";
import { staffPerformance, staffRow } from "../src/lib/lead-insights";
import { buildSummary } from "../src/lib/export/service";
import { SUMMARY_COLUMNS } from "../src/lib/export/datasets";
import { listingMonthly, monthsBetween, thMonthOf } from "../src/lib/listing";
import { LISTING_DEFAULTS, listingTargets, toTarget, validateTarget } from "../src/lib/targets";
import { POSITIONS, POSITION_KEYS, positionLabel } from "../src/lib/perf";
import { KIND_LABEL } from "../src/lib/commission";

const t = (name: string, fn: () => void) => { fn(); console.log("  ✓", name); };

// ── B. Potential Lead ──
const COUNTED = ["ติดต่อได้แล้ว", "รอเข้าชม", "เข้าชมแล้ว", "จอง", "ซื้อสำเร็จ", "กู้ไม่ผ่าน"];
const NOT_COUNTED = ["รอติดต่อ", "ติดต่อไม่ได้", "ไม่สนใจ", "", "สถานะแปลก"];

t("POTENTIAL_CALL = ชุดเดียวกับ CONTACTED_CALL (6 สถานะ)", () => {
  assert.deepEqual(POTENTIAL_CALL, CONTACTED_CALL);
  assert.deepEqual([...POTENTIAL_CALL].sort(), [...COUNTED].sort());
  assert.notEqual(POTENTIAL_CALL, CONTACTED_CALL, "เป็น const ใหม่ ไม่ใช่ตัวเดียวกัน");
});
t("สถานะที่นับ: ติดต่อได้แล้ว / รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน", () => {
  for (const s of COUNTED) { assert.ok(isPotentialCall(s), s); assert.ok(isPotentialLead({ need: "ซื้อ", call_status: s }), s); }
});
t("สถานะที่ไม่นับ: รอติดต่อ / ติดต่อไม่ได้ / ไม่สนใจ / ว่าง / ค่าที่ไม่รู้จัก", () => {
  for (const s of NOT_COUNTED) { assert.ok(!isPotentialCall(s), s); assert.ok(!isPotentialLead({ need: "ซื้อ", call_status: s }), s); }
  assert.ok(CALL_STATUS.every((s) => COUNTED.includes(s) || NOT_COUNTED.includes(s)), "ครอบคลุมทุก Call Status");
});
t("ชื่อสถานะเก่า: เข้าชมโครงการแล้ว นับ · ยังไม่ได้โทร ไม่นับ", () => {
  assert.ok(isPotentialCall("เข้าชมโครงการแล้ว")); assert.ok(!isPotentialCall("ยังไม่ได้โทร")); assert.ok(isPotentialCall("  จอง "));
});
t("เฉพาะคนต้องการซื้อ / เช่า / สร้าง (และยังไม่ระบุ Need) · คนต้องการขายไม่นับเสมอ", () => {
  for (const need of ["ซื้อ", "เช่า", "สร้าง", ""]) assert.ok(isPotentialLead({ need, call_status: "ติดต่อได้แล้ว" }), need || "(ไม่ระบุ)");
  for (const s of COUNTED) assert.ok(!isPotentialLead({ need: "ขาย", call_status: s, sell_status: "เซ็นสัญญา" }), s);
});
t("นิยาม Qualified เดิมไม่เปลี่ยน: ติดต่อได้แล้ว ไม่เป็น Qualified · ฝั่งขายยังใช้ SELL_QUALIFIED", () => {
  assert.deepEqual(QUALIFIED_CALL, ["รอเข้าชม", "เข้าชมแล้ว", "จอง", "ซื้อสำเร็จ", "กู้ไม่ผ่าน"]);
  assert.deepEqual(SELL_QUALIFIED, ["เซ็นสัญญา", "สัญญาเปิด", "ขายแล้ว"]);
  assert.ok(!isQualifiedCall("ติดต่อได้แล้ว")); assert.ok(isPotentialCall("ติดต่อได้แล้ว"));
  assert.ok(isQualifiedLead({ need: "ขาย", sell_status: "สัญญาเปิด" }));
});

// ── Dashboard ──
const span = { report_start: "2026-09-01", report_end: "2026-09-30" };
const L = (id: string, call_status: string, extra: Row = {}): Row => ({ lead_id: id, received_at: "2026-09-10", source_channel: "Facebook Ads", status: "New", service_category: "Product", area: "", campaign_name: "", qualified_at: "", need: "ซื้อ", call_status, ...extra });
const calls = ["รอติดต่อ", "ติดต่อได้แล้ว", "รอเข้าชม", "เข้าชมแล้ว", "จอง", "ซื้อสำเร็จ", "กู้ไม่ผ่าน", "ติดต่อไม่ได้", "ไม่สนใจ", "รอติดต่อ"];
// 10 Lead ซื้อ: Potential 6 · Lead โฆษณา (เลขคู่) ที่เป็น Potential = รอเข้าชม, จอง, กู้ไม่ผ่าน = 3 · บวก Lead ขาย 2 ราย (Call Status ติดต่อได้แล้ว ก็ไม่นับ)
const leads = [...calls.map((c, i) => L("B" + i, c, { source_channel: i % 2 ? "Referral" : "Facebook Ads" })),
  L("S1", "ติดต่อได้แล้ว", { need: "ขาย", sell_status: "สัญญาเปิด" }), L("S2", "จอง", { need: "ขาย", sell_status: "รอติดต่อ" })];
const data: DashData = { meta: [{ ...span, amount_spent_thb: "6000", campaign_name: "M" }], google: [{ ...span, cost_thb: "3000", campaign_name: "G" }], gtime: [], posts: [], line: [], leads, sales: [], excludedPages: DEFAULT_EXCLUDED_PAGES, lastImport: "" };
const kOf = (d: DashData) => Object.fromEntries(computeDashboard(d, {}, "admin").groups.flatMap((g) => g.items).map((x) => [x.key, x]));
const k = kOf(data);

t("Dashboard: Potential Leads = 6 (ไม่นับ Lead ขาย)", () => { assert.equal(k.potential.value, 6); assert.equal(k.leads_buy.value, 10); });
t("Dashboard: % Potential = 6 ÷ 10 × 100 = 60% · แสดงเป้า 50%", () => {
  assert.equal(k.potential_pct.value, 60); assert.equal(k.potential_pct.fmt, "pct"); assert.equal(POTENTIAL_TARGET_PCT, 50); assert.match(k.potential_pct.note!, /เป้า 50%/);
});
t("Dashboard: Cost per Potential Lead = 9,000 ÷ 3 (Lead โฆษณาที่เป็น Potential) = 3,000", () => { assert.equal(k.cppl.value, 3000); });
t("Dashboard: Qualified เดิมไม่เปลี่ยน (ซื้อ 5 · ขาย 1)", () => { assert.equal(k.qualified_buy.value, 5); assert.equal(k.qualified_sell.value, 1); assert.equal(k.cplq.value, 3000); });
t("Dashboard: ไม่มี Lead โฆษณาที่เป็น Potential → Cost per Potential Lead = N/A ไม่ใช่ 0", () => {
  const k2 = kOf({ ...data, leads: [L("X1", "รอติดต่อ"), L("X2", "ติดต่อได้แล้ว", { source_channel: "Referral" })] });
  assert.equal(k2.cppl.state, "na"); assert.equal(k2.cppl.value, null); assert.equal(k2.potential.value, 1); assert.equal(k2.potential_pct.value, 50);
});
t("Dashboard: มีแต่ Lead ขาย → % Potential = N/A (หารด้วย 0 ไม่ได้)", () => {
  const k3 = kOf({ ...data, leads: [L("S9", "ติดต่อได้แล้ว", { need: "ขาย" })] });
  assert.equal(k3.potential.value, 0); assert.equal(k3.potential_pct.value, null); assert.equal(k3.potential_pct.state, "na");
});

// ── รายงาน Lead รายคน ──
t("รายงาน Lead: Potential / % Potential รายคน (ฝั่งซื้อ) · ฝั่งขายเป็น 0 / —", () => {
  const rows = [L("A1", "ติดต่อได้แล้ว", { staff: "จ๋า" }), L("A2", "รอติดต่อ", { staff: "จ๋า" }), L("A3", "ไม่สนใจ", { staff: "จ๋า" }), L("A4", "จอง", { staff: "บี" }), L("S1", "ติดต่อได้แล้ว", { need: "ขาย", staff: "นุ๊กนิก" })];
  const s = Object.fromEntries(staffPerformance(rows, "buyer").map((x) => [x.staff, x]));
  assert.equal(s["จ๋า"].potential, 1); assert.equal(s["จ๋า"].potentialPct, 33.3); assert.equal(s["บี"].potentialPct, 100);
  const seller = staffRow("รวม", rows.filter((r) => r.need === "ขาย"), "seller"); assert.equal(seller.potential, 0); assert.equal(seller.potentialPct, null);
  assert.equal(staffRow("ว่าง", [], "buyer").potentialPct, null);
});

// ── Export ──
t("Export สรุปรายเดือน: มีคอลัมน์ potential_leads ต่อท้าย (คอลัมน์เดิมไม่เปลี่ยนลำดับ) · ค่า = 6", () => {
  assert.equal(SUMMARY_COLUMNS.at(-1), "potential_leads"); assert.ok(SUMMARY_COLUMNS.indexOf("leads_qualified") < SUMMARY_COLUMNS.indexOf("potential_leads"));
  const { columns, rows } = buildSummary({ meta: [], google: [], posts: [], line: [], leads, sales: [], excluded: [] }, {}, "admin");
  const sep = Object.fromEntries(columns.map((c, i) => [c, rows[0][i]]));
  assert.equal(sep.month, "2026-09"); assert.equal(Number(sep.potential_leads), 6); assert.equal(Number(sep.leads_qualified), 6, "Qualified ซื้อ 5 + ขาย 1");
});

// ── A. ชื่อตำแหน่ง (เปลี่ยนแค่ข้อความ key เดิม) ──
t("ชื่อตำแหน่ง AE เติมวงเล็บ · position_key / kind key ไม่เปลี่ยน", () => {
  assert.equal(positionLabel("ae_buy"), "AE คนต้องการซื้อ (Sales)"); assert.equal(positionLabel("ae_sell"), "AE คนต้องการขาย (AE Listing)");
  assert.ok(POSITION_KEYS.includes("ae_buy") && POSITION_KEYS.includes("ae_sell")); assert.equal(POSITIONS.length, 6);
  assert.equal(KIND_LABEL.ae_buy, "AE ซื้อ (Sales)"); assert.equal(KIND_LABEL.ae_sell, "AE ขาย (AE Listing)");
});

// ── C. Listing ฝั่งขาย ──
const log = (lead_id: string, to_status: string, changed_at: string, from_status = "สนใจขาย", field = "sell_status") => ({ log_id: Math.random().toString(36), lead_id, field, from_status, to_status, changed_at });
t("Listing: นับการย้ายเข้า สัญญาเปิด / เซ็นสัญญา รายเดือน (เวลาไทย) · ลากไปมาในเดือนเดียวนับครั้งเดียว", () => {
  const logs = [
    log("A", "สัญญาเปิด", "2026-11-03T03:00:00Z"), log("A", "สนใจขาย", "2026-11-04T03:00:00Z", "สัญญาเปิด"), log("A", "สัญญาเปิด", "2026-11-05T03:00:00Z"), // ซ้ำในเดือน → 1
    log("B", "สัญญาเปิด", "2026-11-30T18:00:00Z"), // = 1 ธ.ค. เวลาไทย
    log("C", "เซ็นสัญญา", "2026-11-10T03:00:00Z"), log("D", "เซ็นสัญญา", "2026-12-02T03:00:00Z"),
    log("E", "ขายแล้ว", "2026-11-10T03:00:00Z"), log("F", "สัญญาเปิด", "2026-11-10T03:00:00Z", "รอติดต่อ", "call_status"), // ไม่นับ
    log("G", "สัญญาเปิด", "2026-11-12T03:00:00Z", "สัญญาเปิด"), // from = to ไม่ใช่การย้ายเข้า
  ];
  const leadsS = [{ lead_id: "S1", need: "ขาย", received_at: "2026-11-02" }, { lead_id: "S2", need: "ขาย", received_at: "2026-11-20" }, { lead_id: "S2", need: "ขาย", received_at: "2026-11-20" }, { lead_id: "B1", need: "ซื้อ", received_at: "2026-11-02" }];
  const r = Object.fromEntries(listingMonthly(logs, leadsS, ["2026-10", "2026-11", "2026-12"]).map((x) => [x.month, x]));
  assert.deepEqual(r["2026-11"], { month: "2026-11", open: 1, exclusive: 1, sellLeads: 2 });
  assert.deepEqual(r["2026-12"], { month: "2026-12", open: 1, exclusive: 1, sellLeads: 0 });
  assert.deepEqual(r["2026-10"], { month: "2026-10", open: 0, exclusive: 0, sellLeads: 0 });
  assert.equal(thMonthOf("2026-11-30T18:00:00Z"), "2026-12"); assert.deepEqual(monthsBetween("2026-11", "2027-02"), ["2026-11", "2026-12", "2027-01", "2027-02"]);
});
t("เป้า Listing: ค่าตั้งต้น Open 12 / Exclusive 3 / ลีดขาย 20 · กรอกแล้วใช้ค่าที่กรอก · 0 คือ 0 ไม่ใช่ค่าตั้งต้น", () => {
  assert.deepEqual(LISTING_DEFAULTS, { open_listing_target: 12, exclusive_listing_target: 3, sell_lead_target: 20 });
  const d = listingTargets(undefined); assert.equal(d.open_listing_target.value, 12); assert.ok(d.open_listing_target.isDefault); assert.equal(d.exclusive_listing_target.value, 3); assert.equal(d.sell_lead_target.value, 20);
  const old = toTarget({ month: "2026-11", ad_budget_thb: "60000", lead_target: "100" }); // แถวเดิมที่ยังไม่มีคอลัมน์ใหม่
  assert.equal(old.open_listing_target, null); assert.equal(listingTargets(old).open_listing_target.value, 12);
  const set = listingTargets(toTarget({ month: "2026-12", open_listing_target: "15", exclusive_listing_target: "0", sell_lead_target: "" }));
  assert.deepEqual([set.open_listing_target.value, set.open_listing_target.isDefault, set.exclusive_listing_target.value, set.exclusive_listing_target.isDefault, set.sell_lead_target.isDefault], [15, false, 0, false, true]);
});
t("ตรวจค่าเป้า Listing: จำนวนเต็ม 0 ขึ้นไป · ว่างได้", () => {
  assert.deepEqual(validateTarget({ month: "2026-12", open_listing_target: "10", exclusive_listing_target: "", sell_lead_target: "25" }).listing, { open_listing_target: 10, exclusive_listing_target: null, sell_lead_target: 25 });
  for (const bad of ["-1", "2.5", "abc"]) assert.throws(() => validateTarget({ month: "2026-12", open_listing_target: bad }), (e: { fields?: Record<string, string> }) => !!e.fields?.open_listing_target);
});
console.log("potential: ผ่านทั้งหมด");
