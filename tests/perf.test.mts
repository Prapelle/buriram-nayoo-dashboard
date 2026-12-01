// ประสิทธิภาพรายคน (ชั้นข้อมูล): กติกาตรวจการเปลี่ยนสถานะ + บันทึกประวัติ Lead ลง D1 จำลอง
// รัน: npx tsx tests/perf.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com" });
install("SHEET");
const P = await import("../src/lib/perf");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveLead, changeLeadStatus, changeSellStatus } = await import("../src/lib/leads-service");

const t = async (name: string, fn: () => Promise<void>) => { await fn(); console.log("  ✓", name); };
const DEF = { sell_status: "รอติดต่อ", call_status: "รอติดต่อ" } as const;

// ── กติกาล้วน ──
await t("leadStatusChanges: สร้างใหม่ → บันทึก \"\" → ค่าเริ่มต้น (เฉพาะช่องตามประเภท)", async () => {
  assert.deepEqual(P.leadStatusChanges(null, { call_status: "รอติดต่อ", sell_status: "รอติดต่อ" }, DEF, "call_status"), [{ field: "call_status", from: "", to: "รอติดต่อ" }]);
  assert.deepEqual(P.leadStatusChanges(null, { call_status: "รอติดต่อ", sell_status: "รอติดต่อ" }, DEF, "sell_status"), [{ field: "sell_status", from: "", to: "รอติดต่อ" }]);
});
await t("leadStatusChanges: ยังไม่ระบุ Need (field ว่าง) → ไม่บันทึก", async () => {
  assert.deepEqual(P.leadStatusChanges(null, { call_status: "รอติดต่อ" }, DEF, ""), []);
});
await t("leadStatusChanges: ช่องเดิมว่าง + ใหม่เป็นค่าเริ่มต้น = ไม่เปลี่ยน", async () => {
  assert.deepEqual(P.leadStatusChanges({ call_status: "" }, { call_status: "รอติดต่อ" }, DEF, "call_status"), []);
});
await t("leadStatusChanges: เปลี่ยนจริง → from/to ถูก", async () => {
  assert.deepEqual(P.leadStatusChanges({ call_status: "รอติดต่อ" }, { call_status: "ติดต่อได้แล้ว" }, DEF, "call_status"), [{ field: "call_status", from: "รอติดต่อ", to: "ติดต่อได้แล้ว" }]);
});
await t("leadStatusChanges: ช่องที่ถูกล้างเป็นว่าง / ไม่เปลี่ยน → ไม่บันทึก", async () => {
  assert.deepEqual(P.leadStatusChanges({ sell_status: "สนใจขาย" }, { sell_status: "" }, DEF, "sell_status"), []);
  assert.deepEqual(P.leadStatusChanges({ call_status: "จอง" }, { call_status: "จอง" }, DEF, "call_status"), []);
});
await t("PERF_DEFS: ชื่อตารางไม่ซ้ำ และอยู่ในรายการตารางที่เกิดบน D1", async () => {
  assert.equal(new Set(P.PERF_TABS).size, P.PERF_TABS.length);
  const G = await import("../src/lib/d1-groups");
  for (const n of P.PERF_TABS) assert.ok(G.NATIVE_TABS.includes(n), n);
});

// ── รายชื่อ Staff ──
const U = (email: string, name: string, role: string, active = "TRUE") => ({ email, display_name: name, role, active });
const nr = (await import("../src/lib/roles")).normRole;
await t("staffUserNames: เฉพาะผู้ใช้ที่ใช้งานอยู่และเป็น Super Admin/Admin/AE · ใช้ชื่อที่แสดง (ไม่มี → อีเมล) · ไม่ซ้ำ", async () => {
  const names = P.staffUserNames([U("a@x.com", "สมชาย", "ae"), U("b@x.com", "", "admin"), U("c@x.com", "นักการตลาด", "marketing"), U("d@x.com", "ถูกระงับ", "ae", "FALSE"), U("e@x.com", "สมชาย", "sales"), U("f@x.com", "ผู้ผลิต", "production")], nr);
  assert.deepEqual(names, ["b@x.com", "สมชาย"].sort((a, b) => a.localeCompare(b, "th")));
});
await t("mergeStaff: ผู้ใช้มาก่อน แล้วตามด้วยชื่อเดิมที่ไม่ตรงผู้ใช้ (ไม่ซ้ำ ตัดช่องว่าง)", async () => {
  assert.deepEqual(P.mergeStaff(["สมชาย", "สมหญิง"], ["สมชาย", " เก่า ", "เก่า", "", "สมหญิง"]), ["สมชาย", "สมหญิง", "เก่า"]);
});

// ── บันทึกลง D1 ──
await initializeSpreadsheet("admin@example.com");
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
const log = () => db.rows("LEAD_STATUS_LOG") as Record<string, string>[];
// ช่อง Staff ต้องเป็นชื่อผู้ใช้ (ตรวจฝั่ง Server ตั้งแต่ 5/11/2026)
await (await import("../src/lib/users-service")).saveUser({ email: "somchai@example.com", display_name: "สมชาย", role: "ae" }, "admin@example.com");
await (await import("../src/lib/users-service")).saveUser({ email: "somying@example.com", display_name: "สมหญิง", role: "ae" }, "admin@example.com");
const base = { received_at: "2026-11-05", source_channel: "Referral", phone: "0811111111" };
let buyer: Awaited<ReturnType<typeof saveLead>>["lead"];

await t("สร้าง Lead ซื้อ → ตาราง LEAD_STATUS_LOG ถูกสร้างอัตโนมัติ + มีแถว \"\" → รอติดต่อ", async () => {
  buyer = (await saveLead({ ...base, customer_name: "ผู้ซื้อ", need: "ซื้อ", buy_status: "Hot", staff: "สมชาย" }, "ae1@example.com")).lead;
  const r = log().filter((x) => x.lead_id === buyer.lead_id);
  assert.equal(r.length, 1); assert.equal(r[0].field, "call_status"); assert.equal(r[0].from_status, ""); assert.equal(r[0].to_status, "รอติดต่อ");
  assert.equal(r[0].staff, "สมชาย"); assert.equal(r[0].changed_by, "ae1@example.com"); assert.equal(r[0].lead_code, buyer.lead_code); assert.ok(r[0].changed_at);
});
await t("ลากเปลี่ยน Call Status → บันทึก รอติดต่อ → ติดต่อได้แล้ว พร้อมคนกด", async () => {
  const r = await changeLeadStatus(buyer.lead_id, "call_status", "ติดต่อได้แล้ว", buyer.updated_at, "ae2@example.com"); assert.ok(r.changed); buyer = r.lead;
  const last = log().filter((x) => x.lead_id === buyer.lead_id).pop()!;
  assert.deepEqual([last.field, last.from_status, last.to_status, last.changed_by, last.staff], ["call_status", "รอติดต่อ", "ติดต่อได้แล้ว", "ae2@example.com", "สมชาย"]);
});
await t("วางซ้ำสถานะเดิม → ไม่บันทึกเพิ่ม", async () => {
  const n = log().length;
  const r = await changeLeadStatus(buyer.lead_id, "call_status", "ติดต่อได้แล้ว", buyer.updated_at, "ae2@example.com"); assert.equal(r.changed, false);
  assert.equal(log().length, n);
});
await t("แก้ผ่านฟอร์ม (saveLead) แล้วสถานะเปลี่ยน → บันทึก · แก้ช่องอื่นอย่างเดียว → ไม่บันทึก", async () => {
  const n = log().length;
  const r1 = await saveLead({ ...buyer, lead_id: buyer.lead_id, updated_at_seen: buyer.updated_at, notes: "แก้โน้ต" }, "ae2@example.com"); buyer = r1.lead;
  assert.equal(log().length, n);
  const r2 = await saveLead({ ...buyer, lead_id: buyer.lead_id, updated_at_seen: buyer.updated_at, call_status: "เข้าชมแล้ว" }, "ae2@example.com"); buyer = r2.lead;
  assert.equal(log().length, n + 1); const last = log().pop()!; assert.deepEqual([last.from_status, last.to_status], ["ติดต่อได้แล้ว", "เข้าชมแล้ว"]);
});
await t("ติดตามทันกำหนด: ย้ายสถานะ Lead ที่มีวันนัด → บันทึก FOLLOWUP_LOG (วันนัดเดิม · วันที่ลงมือ) · ไม่มีวันนัด → ไม่บันทึก", async () => {
  const rowsOf = () => (db.rows("FOLLOWUP_LOG") as Record<string, string>[]).filter((x) => x.item_id === buyer.lead_id);
  const n = rowsOf().length;
  const withDue = (await saveLead({ ...buyer, lead_id: buyer.lead_id, updated_at_seen: buyer.updated_at, next_follow_up_at: "2026-11-03" }, "ae2@example.com")).lead; buyer = withDue;
  const r = await changeLeadStatus(buyer.lead_id, "call_status", "จอง", buyer.updated_at, "ae2@example.com"); buyer = r.lead;
  const rows = rowsOf(); assert.equal(rows.length, n + 1);
  const last = rows[rows.length - 1]; assert.deepEqual([last.kind, last.due_day, last.staff, last.done_by], ["lead", "2026-11-03", "สมชาย", "ae2@example.com"]); assert.match(last.done_day, /^\d{4}-\d{2}-\d{2}$/);
});
await t("Lead ขาย: เปลี่ยน Sell Status → บันทึกช่อง sell_status", async () => {
  const s = (await saveLead({ ...base, phone: "0822222222", customer_name: "ผู้ขาย", need: "ขาย", staff: "สมหญิง" }, "ae1@example.com")).lead;
  const r = await changeSellStatus(s.lead_id, "สนใจขาย", s.updated_at, "ae1@example.com"); assert.ok(r.changed);
  const mine = log().filter((x) => x.lead_id === s.lead_id);
  assert.deepEqual(mine.map((x) => [x.field, x.from_status, x.to_status]), [["sell_status", "", "รอติดต่อ"], ["sell_status", "รอติดต่อ", "สนใจขาย"]]);
});
await t("เขียนประวัติไม่สำเร็จ (ไม่มี D1) → การบันทึก Lead ยังสำเร็จ ไม่ throw", async () => {
  D.setD1ForTest(null); ST.invalidateD1State();
  const r = await saveLead({ ...base, phone: "0833333333", customer_name: "ไม่มี D1", need: "ซื้อ", buy_status: "Cold" }, "ae1@example.com");
  assert.ok(r.created && r.lead.lead_id);
});
await t("listLeads / listDevelopers ส่ง staffUsers (ชื่อผู้ใช้) + staff (ผู้ใช้ + ชื่อเดิมในข้อมูล)", async () => {
  D.setD1ForTest(makeD1() as never); ST.invalidateD1State();
  const { saveUser } = await import("../src/lib/users-service");
  await saveUser({ email: "ae9@example.com", display_name: "เอไอ", role: "ae" }, "admin@example.com");
  const { listLeads } = await import("../src/lib/leads-service");
  // Staff ที่ไม่ใช่ชื่อผู้ใช้ → Server ปฏิเสธ (ชื่อเดิมในข้อมูลเก่ายังคงไว้ได้ ดู checkStaff)
  await assert.rejects(saveLead({ ...base, phone: "0844444444", customer_name: "ชื่อเก่า", need: "ซื้อ", buy_status: "Cold", staff: "คนเก่าที่ไม่มีบัญชี" }, "ae9@example.com"), (e: unknown) => (e as { code?: string }).code === "VALIDATION");
  const ok1 = (await saveLead({ ...base, phone: "0844444445", customer_name: "ชื่อใหม่", need: "ซื้อ", buy_status: "Cold", staff: "เอไอ" }, "ae9@example.com")).lead; assert.equal(ok1.staff, "เอไอ");
  const L = await listLeads(); assert.ok(L.staffUsers.includes("เอไอ")); assert.ok(L.staff.includes("เอไอ"));
  assert.equal(P.checkStaff("คนเก่า", "คนเก่า", ["เอไอ"]), "คนเก่า"); assert.equal(P.checkStaff("คนเก่า", "", ["เอไอ"]), null); assert.equal(P.checkStaff("เอไอ ", "", ["เอไอ"]), "เอไอ"); assert.equal(P.checkStaff("", "x", []), "");
  const { listDevelopers } = await import("../src/lib/developers-service");
  const Dv = await listDevelopers("developer"); assert.ok(Dv.staffUsers.includes("เอไอ"));
});
// ── รายการตัวชี้วัด + หน้าตั้งค่า ──
const OPT = await import("../src/lib/lead-options");
const DEVM = await import("../src/lib/developers");
await t("METRICS: คีย์ไม่ซ้ำ · ตำแหน่งมีจริง · สถานะที่อ้างตรงกับรายการสถานะจริง (กันพิมพ์ผิด)", async () => {
  assert.equal(new Set(P.METRICS.map((m) => m.key)).size, P.METRICS.length);
  for (const m of P.METRICS) {
    assert.ok(P.POSITION_KEYS.includes(m.position), m.key); assert.ok(m.key.startsWith(m.position + "."), m.key);
    const r = m.rule;
    if (r.kind === "lead_move") { const list = r.field === "sell_status" ? OPT.SELL_STATUS : OPT.CALL_STATUS; for (const x of [...r.to, ...(r.from ?? [])]) assert.ok(x === "" || list.includes(x), `${m.key}: ${x}`); } // "" = สร้างใหม่
    if (r.kind === "dev_status") assert.ok((DEVM.DEV_STATUS as readonly string[]).includes(r.to), `${m.key}: ${r.to}`);
  }
  for (const k of P.POSITION_KEYS) assert.ok(P.metricsOf(k).length > 0, k);
});
await t("สถานะเป็นบวก: ไม่รวม บ้านไม่พร้อมขาย / ยกเลิก / กู้ไม่ผ่าน / ติดต่อไม่ได้ / ไม่สนใจ", async () => {
  for (const bad of ["บ้านไม่พร้อมขาย", "ยกเลิก", "กู้ไม่ผ่าน", "ติดต่อไม่ได้", "ไม่สนใจ", "รอติดต่อ"]) assert.ok(![...P.SELL_POSITIVE, ...P.BUY_POSITIVE].includes(bad), bad);
  const contact = P.METRICS.find((m) => m.key === "ae_sell.contact")!; assert.ok(contact.rule.kind === "lead_move" && contact.rule.from?.join() === ",รอติดต่อ"); // "" = สร้าง Lead ที่สถานะบวกตั้งแต่แรก (10/11/2026)
  const buy = P.METRICS.find((m) => m.key === "ae_buy.contact")!; assert.ok(buy.rule.kind === "lead_move" && buy.rule.from?.join() === ",รอติดต่อ,ติดต่อไม่ได้"); // ผู้ซื้อ: กลับมาติดต่อได้หลังเคยติดต่อไม่ได้ก็นับ
});
const fail422 = (fn: () => unknown, code = "VALIDATION") => { try { fn(); } catch (e) { assert.equal((e as { code?: string }).code, code); return; } assert.fail("ควรผิดพลาด " + code); };
await t("validateTarget: ว่าง=ไม่ตั้ง · จำนวนต้องเป็นจำนวนเต็ม · % ไม่เกิน 100 · ติดลบ/ตัวอักษร/ตัวชี้วัดแปลก → ผิด", async () => {
  assert.equal(P.validateTarget({ user_email: "a", metric_key: "ae_buy.sold", value: "" }).value, null);
  assert.equal(P.validateTarget({ user_email: "a", metric_key: "ae_buy.sold", value: "12" }).value, 12);
  assert.equal(P.validateTarget({ user_email: "a", metric_key: "sale_developer.sales", value: "1,250,000.555" }).value, 1250000.56);
  assert.equal(P.validateTarget({ user_email: "a", metric_key: "production.ontime", value: 95 }).value, 95);
  fail422(() => P.validateTarget({ user_email: "a", metric_key: "ae_buy.sold", value: "2.5" }));
  fail422(() => P.validateTarget({ user_email: "a", metric_key: "production.ontime", value: "101" }));
  fail422(() => P.validateTarget({ user_email: "a", metric_key: "ae_buy.sold", value: "-1" }));
  fail422(() => P.validateTarget({ user_email: "a", metric_key: "ae_buy.sold", value: "abc" }));
  fail422(() => P.validateTarget({ user_email: "a", metric_key: "nope", value: "1" }));
});
await t("validateMonth / validateHoliday", async () => {
  assert.equal(P.validateMonth("2026-11"), "2026-11"); fail422(() => P.validateMonth("2026-13")); fail422(() => P.validateMonth("พ.ย."));
  assert.deepEqual(P.validateHoliday("2026-12-31", "  วันสิ้นปี  "), { date: "2026-12-31", name: "วันสิ้นปี" });
  fail422(() => P.validateHoliday("2026-02-30", "x")); fail422(() => P.validateHoliday("2026-12-31", " "));
});

const dbHandle = makeD1(); D.setD1ForTest(dbHandle as never); ST.invalidateD1State();
const PS = await import("../src/lib/perf-service");
const { saveUser: saveU } = await import("../src/lib/users-service");
const ADM = "admin@example.com";
await saveU({ email: "ae1@example.com", display_name: "สมชาย", role: "ae" }, ADM);
await saveU({ email: "ae2@example.com", display_name: "สมชาย", role: "ae" }, ADM);
const rej = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String((e as Error).message)); return; } assert.fail("ควรผิดพลาด " + code); };
const S = async (m = "2026-11") => PS.getPerfSettings(m);

await t("getPerfSettings: ผู้ใช้ที่ใช้งานอยู่ + รายการตำแหน่ง/ตัวชี้วัด · เตือนชื่อที่แสดงซ้ำ", async () => {
  const s = await S(); assert.ok(s.users.some((u) => u.email === "ae1@example.com")); assert.equal(s.positions.length, 6); // + Admin office (2/12/2026) assert.ok(s.metrics.length > 10);
  assert.deepEqual(s.duplicateNames, ["สมชาย"]);
});
await t("savePositions: ตำแหน่งแปลก → 422 · ผู้ใช้ไม่มี → 404 · บันทึกแล้วอ่านกลับได้ · บันทึกซ้ำ = แทนที่ (ไม่เพิ่มแถว)", async () => {
  await rej(PS.savePositions("ae1@example.com", ["boss"], ADM), "VALIDATION");
  await rej(PS.savePositions("nobody@example.com", ["ae_buy"], ADM), "NOT_FOUND");
  await PS.savePositions("ae1@example.com", ["ae_buy", "sale_developer", "ae_buy"], ADM);
  assert.deepEqual((await S()).users.find((u) => u.email === "ae1@example.com")!.positions, ["ae_buy", "sale_developer"]);
  await PS.savePositions("AE1@example.com", ["production"], ADM);
  assert.deepEqual((await S()).users.find((u) => u.email === "ae1@example.com")!.positions, ["production"]);
  assert.equal((db2().rows("PERF_POSITIONS") as unknown[]).length, 1);
});
function db2() { return dbHandle; }
await t("saveTargets: ผู้ใช้ไม่มีตำแหน่งนั้น → 422 และไม่บันทึกอะไรเลย (ทั้งชุด)", async () => {
  await PS.savePositions("ae1@example.com", ["ae_buy"], ADM);
  await rej(PS.saveTargets("2026-11", [{ user_email: "ae1@example.com", metric_key: "ae_buy.sold", value: "5" }, { user_email: "ae1@example.com", metric_key: "production.done", value: "3" }], ADM), "VALIDATION");
  assert.equal((await S()).targets.length, 0);
});
await t("saveTargets: บันทึก → อ่านกลับ · ซ้ำค่าเดิม changed=0 · แก้ค่า changed=1 ไม่เพิ่มแถว · เดือนอื่นไม่ปน", async () => {
  const r = await PS.saveTargets("2026-11", [{ user_email: "ae1@example.com", metric_key: "ae_buy.sold", value: "5" }, { user_email: "ae1@example.com", metric_key: "ae_buy.contact", value: "40" }], ADM);
  assert.equal(r.changed, 2);
  assert.deepEqual((await S()).targets.map((x) => [x.metric_key, x.value]).sort(), [["ae_buy.contact", 40], ["ae_buy.sold", 5]]);
  assert.equal((await PS.saveTargets("2026-11", [{ user_email: "ae1@example.com", metric_key: "ae_buy.sold", value: "5" }], ADM)).changed, 0);
  assert.equal((await PS.saveTargets("2026-11", [{ user_email: "ae1@example.com", metric_key: "ae_buy.sold", value: "8" }], ADM)).changed, 1);
  assert.equal((db2().rows("PERF_TARGETS") as unknown[]).length, 2);
  assert.equal((await S("2026-12")).targets.length, 0);
});
await t("saveTargets: ค่าว่าง = ยกเลิกเป้านั้น · ว่างที่ไม่เคยตั้ง = ไม่สร้างแถว", async () => {
  await PS.saveTargets("2026-11", [{ user_email: "ae1@example.com", metric_key: "ae_buy.contact", value: "" }, { user_email: "ae1@example.com", metric_key: "ae_buy.booked", value: "" }], ADM);
  assert.deepEqual((await S()).targets.map((x) => x.metric_key), ["ae_buy.sold"]);
  assert.equal((db2().rows("PERF_TARGETS") as unknown[]).length, 2);
});
await t("วันหยุดบริษัท: เพิ่ม · ซ้ำ 409 · วันที่ผิด 422 · ลบ · ลบที่ไม่มี 404", async () => {
  await PS.addHoliday("2026-12-31", "วันสิ้นปี", ADM); await PS.addHoliday("2026-12-05", "วันพ่อ", ADM);
  await rej(PS.addHoliday("2026-12-31", "ซ้ำ", ADM), "DUPLICATE"); await rej(PS.addHoliday("2026-02-30", "ผิด", ADM), "VALIDATION");
  assert.deepEqual((await S()).holidays.map((h) => h.date), ["2026-12-31", "2026-12-05"]);
  await PS.deleteHoliday("2026-12-31", ADM);
  assert.deepEqual((await S()).holidays.map((h) => h.date), ["2026-12-05"]);
  await rej(PS.deleteHoliday("2026-12-31", ADM), "NOT_FOUND");
});
await t("เป้าตั้งต้นต่อตำแหน่ง: ค่าเริ่มต้นตามที่กำหนด · Super Admin แก้/ยกเลิกได้ · เป้ารายคนทับเป้าตั้งต้น · ค่าผิด 422", async () => {
  assert.equal((await S()).defaults["sale_developer.sales"], 100000); assert.equal((await S()).defaults["ae_buy.commission"], 60000); assert.equal((await S()).defaults["production.sales_ontime"], 100);
  await rej(PS.saveDefaultTargets([{ metric_key: "ae_buy.follow", value: "120" }], ADM), "VALIDATION");
  await rej(PS.saveDefaultTargets([{ metric_key: "nope", value: "1" }], ADM), "VALIDATION");
  await PS.saveDefaultTargets([{ metric_key: "sale_developer.sales", value: "120000" }, { metric_key: "ae_sell.follow", value: "" }], ADM);
  const d = (await S()).defaults; assert.equal(d["sale_developer.sales"], 120000); assert.equal(d["ae_sell.follow"], undefined); assert.equal(d["ae_buy.visited"], 15);
  await PS.savePositions("ae1@example.com", ["sale_developer"], ADM);
  await PS.saveTargets("2026-11", [{ user_email: "ae1@example.com", metric_key: "sale_developer.met", value: "8" }], ADM);
  const rep = await PS.getPerfReport("2026-11", { email: ADM, role: "super_admin" });
  const me = rep.people.find((p) => p.email === "ae1@example.com")!.positions[0].metrics;
  assert.equal(me.find((m) => m.key === "sale_developer.sales")!.target, 120000, "ใช้เป้าตั้งต้น");
  assert.equal(me.find((m) => m.key === "sale_developer.met")!.target, 8, "เป้ารายคนทับเป้าตั้งต้น (15)");
});
await t("ไม่มี D1 → 409 DB_NOT_READY (ไม่ใช่ error ดิบ)", async () => {
  D.setD1ForTest(null); ST.invalidateD1State(); await rej(S(), "DB_NOT_READY");
});
// ── รายงานตั้งแต่ต้นจนจบ: ลากการ์ด → ประวัติ → ทำได้/เป้า ──
D.setD1ForTest(makeD1() as never); ST.invalidateD1State();
const { todayBkk: today } = await import("../src/lib/leads");
const thisMonth = today().slice(0, 7);
await saveU({ email: "rep@example.com", display_name: "คนทดสอบรายงาน", role: "ae" }, ADM);
await saveU({ email: "other@example.com", display_name: "อีกคน", role: "ae" }, ADM);
await PS.savePositions("rep@example.com", ["ae_buy"], ADM);
await PS.savePositions("other@example.com", ["ae_buy"], ADM);
await t("getPerfReport: ลาก Call Status จริง → ทำได้ตรงเป้า · คนทั่วไปเห็นเฉพาะของตัวเอง · Admin เห็นทุกคน + รายการที่นับให้ใครไม่ได้", async () => {
  const mk = async (n: string, staff: string, ph: string) => (await saveLead({ ...base, phone: ph, customer_name: n, need: "ซื้อ", buy_status: "Hot", staff }, ADM)).lead;
  // Lead ที่ Staff เป็นผู้ใช้ที่ภายหลังถูกระงับ = ชื่อเดิมที่ไม่ตรงกับผู้ใช้ปัจจุบัน (บันทึกชื่อนอกรายชื่อตรง ๆ ไม่ได้แล้ว)
  await saveU({ email: "gone@example.com", display_name: "ชื่อที่ไม่มีบัญชี", role: "ae" }, ADM);
  let a = await mk("ลูกค้า1", "คนทดสอบรายงาน", "0851111111"), b = await mk("ลูกค้า2", "คนทดสอบรายงาน", "0852222222"); const c = await mk("ลูกค้า3", "ชื่อที่ไม่มีบัญชี", "0853333333");
  await saveU({ email: "gone@example.com", display_name: "ชื่อที่ไม่มีบัญชี", role: "ae", active: false, ...(await (async () => { const g = (await (await import("../src/lib/users-service")).listUsers()).find((u: Record<string, string>) => u.email === "gone@example.com")!; return { user_id: g.user_id, updated_at_seen: g.updated_at }; })()) }, ADM);
  a = (await changeLeadStatus(a.lead_id, "call_status", "ติดต่อได้แล้ว", a.updated_at, ADM)).lead;
  b = (await changeLeadStatus(b.lead_id, "call_status", "ติดต่อไม่ได้", b.updated_at, ADM)).lead; // ลบ ไม่ได้คะแนน
  await changeLeadStatus(c.lead_id, "call_status", "ติดต่อได้แล้ว", c.updated_at, ADM);
  await PS.saveTargets(thisMonth, [{ user_email: "rep@example.com", metric_key: "ae_buy.contact", value: "4" }], ADM);

  const own = await PS.getPerfReport(thisMonth, { email: "rep@example.com", role: "ae" });
  assert.equal(own.canSeeAll, false); assert.deepEqual(own.people.map((p) => p.email), ["rep@example.com"]);
  const line = own.people[0].positions[0].metrics.find((m) => m.key === "ae_buy.contact")!;
  assert.deepEqual([line.actual, line.target, line.pct], [1, 4, 25]);
  assert.deepEqual(own.unmatched, []); assert.deepEqual(own.duplicateNames, []); // คนทั่วไปไม่เห็นรายการที่จับคู่ไม่ได้

  const adm = await PS.getPerfReport(thisMonth, { email: ADM, role: "super_admin" });
  assert.deepEqual(adm.people.map((p) => p.email).sort(), ["other@example.com", "rep@example.com"]);
  assert.equal(adm.people.find((p) => p.email === "other@example.com")!.positions[0].metrics[0].actual, 0);
  assert.ok(adm.unmatched.some((x) => x.name === "ชื่อที่ไม่มีบัญชี" && x.reason === "no_user"));
  const other = await PS.getPerfReport("2020-01", { email: "rep@example.com", role: "ae" }); // เดือนที่ไม่มีข้อมูล
  assert.equal(other.people[0].positions[0].metrics.find((m) => m.key === "ae_buy.contact")!.actual, 0);
});
await t("getPerfReport: เดือนผิดรูปแบบ → 422", async () => { await rej(PS.getPerfReport("2026-13", { email: ADM, role: "super_admin" }), "VALIDATION"); });
console.log("perf: ผ่านทั้งหมด");
