// เช็กลิสต์ JD (ระบบทีม เฟส 2, 10/12/2026): นำเข้าจากข้อความ · version · ส่งหลักฐาน/ประเมิน · สิทธิ์ · ข้อมูลตั้งต้น · 1:1 — รัน: npx tsx tests/jd.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com" });
install("SHEET");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const S = await import("../src/lib/sheets");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const { savePositions } = await import("../src/lib/perf-service");
const J = await import("../src/lib/jd-service");
const L = await import("../src/lib/jd");
const O = await import("../src/lib/one-on-one-service");
const OO = await import("../src/lib/one-on-one");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };

const SUPER = "admin@example.com", OFFICE = "office@example.com", A = "a@example.com", B = "b@example.com";
const sup = { email: SUPER, role: "super_admin" }, office = { email: OFFICE, role: "admin" }, va = { email: A, role: "production" }, vb = { email: B, role: "ae" };
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
for (const [email, name, role] of [[OFFICE, "บุ๋ม", "admin"], [A, "เอ", "production"], [B, "บี", "ae"]]) await saveUser({ email, display_name: name, role, active: true } as never, SUPER);
await savePositions(OFFICE, ["admin_office"], SUPER);
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;

const DOC = `# A. พื้นฐาน (ต้องผ่านก่อนเลื่อนตำแหน่ง)
- [ ] วางแผน Content รายเดือนได้เอง
- [x] ตรวจงานทีมก่อนส่งลูกค้า
  * สอนงานน้องใหม่ได้

# B. ขั้นถัดไป
1. คุมงบ Production รายเดือน
- [ ]   นำเสนองานกับลูกค้าได้
Art direction ของแคมเปญใหญ่`;

await t("parseImport: แยก section จาก #, รองรับ - [ ] / - [x] / * / 1. / ข้อความเปล่า · ค่าเริ่มต้น baseline = กลุ่ม A", () => {
  const p = L.parseImport(DOC);
  assert.deepEqual(p.map((s) => [s.section, s.items.length, s.baseline]), [["A. พื้นฐาน (ต้องผ่านก่อนเลื่อนตำแหน่ง)", 3, true], ["B. ขั้นถัดไป", 3, false]]);
  assert.deepEqual(p[0].items, ["วางแผน Content รายเดือนได้เอง", "ตรวจงานทีมก่อนส่งลูกค้า", "สอนงานน้องใหม่ได้"]);
  assert.deepEqual(p[1].items, ["คุมงบ Production รายเดือน", "นำเสนองานกับลูกค้าได้", "Art direction ของแคมเปญใหญ่"]);
  assert.equal(L.defaultBaseline("กลุ่ม A"), true); assert.equal(L.defaultBaseline("Art"), false); assert.equal(L.defaultBaseline("Baseline"), true);
  assert.deepEqual(L.parseImport("ข้อหนึ่ง\n\nข้อสอง").map((s) => [s.section, s.items]), [["", ["ข้อหนึ่ง", "ข้อสอง"]]]);
});
await t("monthsLeft: เดือนเดียวกัน = 0 · ข้ามปี · ไม่มีเป้า = null", () => {
  assert.equal(L.monthsLeft("2027-06", "2026-12"), 6); assert.equal(L.monthsLeft("2027-02", "2027-02"), 0); assert.equal(L.monthsLeft("", "2026-12"), null);
});
await t("สิทธิ์: ตั้งค่า JD / ผูกคน / ประเมิน = Super Admin เท่านั้น · Admin (admin_office) และพนักงานไม่ได้", async () => {
  for (const v of [office, va, vb]) {
    await fails(J.getJdAdmin(v), "FORBIDDEN"); await fails(J.saveTemplate(v, { title: "x", kind: "current" }), "FORBIDDEN");
    await fails(J.seedDefaults(v), "FORBIDDEN"); await fails(J.assess(v, "x", "y", "passed", ""), "FORBIDDEN");
  }
});
let jdId = "", assignA = "";
await t("สร้าง JD + นำเข้าจากข้อความ: ครบทุกข้อ แยก section ถูก · baseline ตามที่เลือก · ชื่อซ้ำ 409", async () => {
  jdId = (await J.saveTemplate(sup, { title: "หัวหน้าทีม Production", kind: "promotion", position_key: "production" })).jd_id;
  await fails(J.saveTemplate(sup, { title: "หัวหน้าทีม production", kind: "current" }), "DUPLICATE");
  await fails(J.saveTemplate(sup, { title: "", kind: "x" }), "VALIDATION");
  const r = await J.importItems(sup, jdId, DOC, ["A. พื้นฐาน (ต้องผ่านก่อนเลื่อนตำแหน่ง)"]);
  assert.equal(r.added, 6);
  const tpl = (await J.getJdAdmin(sup)).templates.find((x) => x.jd_id === jdId)!;
  assert.equal(tpl.items.length, 6); assert.equal(tpl.items.filter((i) => i.baseline).length, 3);
  assert.deepEqual([...new Set(tpl.items.map((i) => i.section))], ["A. พื้นฐาน (ต้องผ่านก่อนเลื่อนตำแหน่ง)", "B. ขั้นถัดไป"]);
  assert.equal(tpl.version, 1, "ยังไม่มีการประเมิน = ไม่ขึ้น version");
  await fails(J.importItems(sup, jdId, "\n # หัวข้อเปล่า \n", []), "VALIDATION");
});
await t("ผูก JD กับคน (คนเดียวหลาย JD) · ผูกซ้ำ 409 · เดือนผิด 422", async () => {
  assignA = (await J.assign(sup, A, jdId, "2027-06")).assign_id;
  await fails(J.assign(sup, A, jdId, "2027-06"), "DUPLICATE");
  const g = (await J.saveTemplate(sup, { title: "Graphic designer", kind: "current" })).jd_id;
  await J.assign(sup, A, g, "");
  await fails(J.assign(sup, B, g, "2027-13"), "VALIDATION");
  assert.equal((await J.personJd(va, A)).assignments.length, 2);
});
await t("อ่านรายคน: เจ้าตัว + Super Admin เท่านั้น · Admin (admin_office) / คนอื่น FORBIDDEN", async () => {
  await fails(J.personJd(office, A), "FORBIDDEN"); await fails(J.personJd(vb, A), "FORBIDDEN");
  const mine = await J.personJd(va, A);
  assert.equal(mine.canAssess, false); assert.equal(mine.isSelf, true);
  const a = mine.assignments.find((x) => x.assign_id === assignA)!;
  assert.equal(a.total, 6); assert.equal(a.passed, 0); assert.equal(a.baselineOk, false); assert.equal(a.target_month, "2027-06");
});
await t("พนักงานส่งหลักฐานได้ → submitted + แจ้ง Super Admin · ติ๊กผ่านเองไม่ได้ · คนอื่นส่งแทนไม่ได้", async () => {
  const items = (await J.personJd(va, A)).assignments.find((x) => x.assign_id === assignA)!.items;
  const before = (await notifs()).length;
  await J.submitEvidence(va, assignA, items[0].item_id, "https://drive.google.com/plan-jan");
  const n = (await notifs()).slice(before);
  assert.deepEqual(n.map((x) => `${x.kind}:${x.user_email}`), [`jd:${SUPER}`]);
  await fails(J.assess(va, assignA, items[0].item_id, "passed", ""), "FORBIDDEN");
  await fails(J.submitEvidence(vb, assignA, items[0].item_id, "แอบส่ง"), "NOT_FOUND");
  await fails(J.submitEvidence(office, assignA, items[0].item_id, "แอบส่ง"), "NOT_FOUND");
  await fails(J.submitEvidence(sup, assignA, items[0].item_id, "ผู้บริหารส่งแทน"), "FORBIDDEN");
  await fails(J.submitEvidence(va, assignA, items[0].item_id, "  "), "VALIDATION");
  const p = (await J.personJd(va, A)).assignments.find((x) => x.assign_id === assignA)!.items[0];
  assert.equal(p.status, "submitted"); assert.equal(p.evidence, "https://drive.google.com/plan-jan");
});
await t("Super Admin ประเมิน ผ่าน / ยังไม่ผ่าน + หมายเหตุ (ไม่ต้องรอส่ง) → แจ้งพนักงาน · ผ่าน baseline ครบ = baselineOk", async () => {
  const items = (await J.personJd(sup, A)).assignments.find((x) => x.assign_id === assignA)!.items;
  const before = (await notifs()).length;
  await J.assess(sup, assignA, items[0].item_id, "passed", "แผนดีมาก");
  await J.assess(sup, assignA, items[1].item_id, "not_yet", "ยังต้องตรวจละเอียดขึ้น");
  assert.deepEqual((await notifs()).slice(before).map((x) => `${x.kind}:${x.user_email}`), [`jd:${A}`, `jd:${A}`]);
  let a = (await J.personJd(va, A)).assignments.find((x) => x.assign_id === assignA)!;
  assert.equal(a.passed, 1); assert.equal(a.baselinePassed, 1); assert.equal(a.baselineOk, false); assert.equal(a.items[1].note, "ยังต้องตรวจละเอียดขึ้น");
  await J.assess(sup, assignA, items[1].item_id, "passed", ""); await J.assess(sup, assignA, items[2].item_id, "passed", "");
  a = (await J.personJd(va, A)).assignments.find((x) => x.assign_id === assignA)!;
  assert.equal(a.baselineOk, true); assert.equal(a.pct, 50);
  await fails(J.submitEvidence(va, assignA, items[0].item_id, "ส่งซ้ำ"), "ALREADY_PASSED");
});
await t("แก้ข้อที่ประเมินแล้ว = ข้อใหม่ + ขึ้น version · ข้อเดิมที่ผ่านยังอยู่และยังนับผ่าน (รู้ว่าผ่านข้อความไหน)", async () => {
  const before = (await J.getJdAdmin(sup)).templates.find((x) => x.jd_id === jdId)!;
  const old = before.items[0];
  assert.equal(old.touched, true);
  const r = await J.saveItem(sup, { item_id: old.item_id, text: "วางแผน Content รายเดือน และงบประมาณได้เอง" });
  assert.equal(r.versioned, true); assert.notEqual(r.item_id, old.item_id);
  const after = (await J.getJdAdmin(sup)).templates.find((x) => x.jd_id === jdId)!;
  assert.equal(after.version, 2); assert.equal(after.items.length, 6);
  const raw = (await S.readTabs(["JD_ITEMS"])).JD_ITEMS.rows.find((x) => x.item_id === old.item_id)!;
  assert.equal(raw.active, "n"); assert.equal(raw.text, "วางแผน Content รายเดือนได้เอง", "ข้อเดิมไม่ถูกแก้");
  const a = (await J.personJd(va, A)).assignments.find((x) => x.assign_id === assignA)!;
  const it = a.items.find((x) => x.item_id === r.item_id)!;
  assert.equal(it.status, "passed"); assert.equal(it.from_text, "วางแผน Content รายเดือนได้เอง");
  assert.equal(a.baselineOk, true);
  // ข้อที่ยังไม่มีใครประเมิน แก้ในที่เดิม ไม่ขึ้น version
  const untouched = after.items.find((x) => !x.touched)!;
  const r2 = await J.saveItem(sup, { item_id: untouched.item_id, text: untouched.text + " (แก้คำ)" });
  assert.equal(r2.versioned, false); assert.equal(r2.item_id, untouched.item_id);
  assert.equal((await J.getJdAdmin(sup)).templates.find((x) => x.jd_id === jdId)!.version, 2);
  // เอาข้อที่ประเมินแล้วออก = ปิดใช้ + ขึ้น version (ไม่ลบแถว)
  await J.removeItem(sup, after.items[1].item_id);
  const t3 = (await J.getJdAdmin(sup)).templates.find((x) => x.jd_id === jdId)!;
  assert.equal(t3.items.length, 5); assert.equal(t3.version, 3);
  assert.ok((await S.readTabs(["JD_ITEMS"])).JD_ITEMS.rows.some((x) => x.item_id === after.items[1].item_id));
});
await t("ปิดการผูก JD แล้วส่งหลักฐานไม่ได้", async () => {
  const g = (await J.personJd(sup, A)).assignments.find((x) => x.title === "Graphic designer")!;
  await J.importItems(sup, g.jd_id, "- ออกแบบโพสต์", []);
  await J.updateAssignment(sup, g.assign_id, { status: "closed" });
  const item = (await J.personJd(va, A)).assignments.find((x) => x.assign_id === g.assign_id)!.items[0];
  await fails(J.submitEvidence(va, g.assign_id, item.item_id, "ลิงก์"), "CLOSED");
});
await t("1:1: ข้อ JD ที่ยังไม่ผ่านขึ้นในบันทึกเดือนนี้ · /people แสดง % JD", async () => {
  const m = OO.monthBkk();
  await O.createOneOnOne(sup, A, m);
  const g = await O.getOneOnOne(sup, A, m);
  const p = g.live!.jdPending;
  assert.equal(p.length, 1, "เฉพาะ JD ที่กำลังประเมิน");
  assert.equal(p[0].items.length, p[0].total - p[0].passed);
  assert.ok(p[0].items.every((i) => i.status !== "passed"));
  assert.equal((await O.teamOverview(sup)).people.find((x) => x.email === A)!.jd_pct, 40);
  assert.equal((await O.teamOverview(sup)).people.find((x) => x.email === B)!.jd_pct, null);
});
await t("มีทั้ง JD ตำแหน่งปัจจุบันและตำแหน่งที่รอขึ้น: ภาพรวมทีมแยก % สองตัว (12/12/2026)", async () => {
  let row = (await O.teamOverview(sup)).people.find((x) => x.email === A)!;
  assert.equal(row.jd_current, null, "JD ปัจจุบันที่ปิดแล้วไม่นับ"); assert.equal(row.jd_promotion, 40);
  const cur = (await J.saveTemplate(sup, { title: "ผู้ช่วยตัดต่อ (ทดสอบ)", kind: "current" })).jd_id;
  await J.importItems(sup, cur, "- ตัดต่อคลิปสั้น\n- ถ่ายวิดีโอรีวิวบ้าน", []);
  const as = await J.assign(sup, A, cur, "");
  const it = (await J.personJd(sup, A)).assignments.find((x) => x.assign_id === as.assign_id)!.items[0];
  await J.assess(sup, as.assign_id, it.item_id, "passed", "");
  row = (await O.teamOverview(sup)).people.find((x) => x.email === A)!;
  assert.equal(row.jd_current, 50); assert.equal(row.jd_promotion, 40);
  const b = (await O.teamOverview(sup)).people.find((x) => x.email === B)!;
  assert.equal(b.jd_current, null); assert.equal(b.jd_promotion, null);
});
// 11/12/2026: ชื่อตำแหน่ง AE เติมวงเล็บ — JD ที่สร้างไว้ด้วยชื่อเก่ายังจับคู่ได้ (ไม่สร้างซ้ำ ไม่แก้ชื่อในข้อมูลเดิม)
let oldAeBuyId = "";
await t("ชื่อ JD เก่า/ใหม่ของ AE ถือเป็น JD เดียวกัน (jdTitleKeys)", async () => {
  assert.deepEqual(L.jdTitleKeys("AE คนต้องการซื้อ (Sales)"), ["ae คนต้องการซื้อ (sales)", "ae คนต้องการซื้อ"]);
  assert.deepEqual(L.jdTitleKeys("AE คนต้องการขาย (AE Listing)"), ["ae คนต้องการขาย (ae listing)", "ae คนต้องการขาย"]);
  assert.deepEqual(L.jdTitleKeys("Art director"), ["art director"]);
  assert.ok(L.SEED_TEMPLATES.some((x) => x.title === "AE คนต้องการซื้อ (Sales)" && x.position_key === "ae_buy"));
  assert.ok(L.SEED_TEMPLATES.some((x) => x.title === "AE คนต้องการขาย (AE Listing)" && x.position_key === "ae_sell"));
  oldAeBuyId = (await J.saveTemplate(sup, { title: "AE คนต้องการซื้อ", kind: "current", position_key: "ae_buy" })).jd_id; // JD ที่สร้างไว้ก่อนเปลี่ยนชื่อ
});
await t("ข้อมูลตั้งต้น: สร้าง JD ตามชื่อ (ข้ามที่มีแล้ว) + ผูกคนตามตาราง · ทำซ้ำไม่เกิดซ้ำ · คนที่ไม่มีในระบบข้าม", async () => {
  const r1 = await J.seedDefaults(sup);
  assert.equal(r1.templates, 7, "10 ชื่อ − 2 ที่สร้างไว้แล้ว − AE คนต้องการซื้อ (ชื่อเก่า)");
  const tpls = (await J.getJdAdmin(sup)).templates;
  assert.equal(tpls.find((x) => x.jd_id === oldAeBuyId)?.title, "AE คนต้องการซื้อ", "ไม่แก้ชื่อ JD เดิม");
  assert.ok(!tpls.some((x) => x.title === "AE คนต้องการซื้อ (Sales)"), "ไม่สร้าง JD ชื่อใหม่ซ้ำกับของเดิม");
  assert.ok(tpls.some((x) => x.title === "AE คนต้องการขาย (AE Listing)"), "ยังไม่มีของเดิม → สร้างด้วยชื่อใหม่");
  assert.equal(r1.assignments, 0); assert.equal(r1.skipped.length, 12, "ในเทสต์ไม่มีผู้ใช้ทีมจริง");
  const r2 = await J.seedDefaults(sup);
  assert.equal(r2.templates, 0);
  assert.equal((await J.getJdAdmin(sup)).templates.length, 11, "10 ชื่อตั้งต้น + JD ทดสอบ ผู้ช่วยตัดต่อ");
  assert.equal(L.SEED_ASSIGNMENTS.length, 12); assert.equal(new Set(L.SEED_TEMPLATES.map((x) => x.title)).size, 10);
  const { emailOfNick } = await import("../src/lib/team-nicknames");
  assert.ok(L.SEED_ASSIGNMENTS.every((s) => emailOfNick(s.nick)), "ทุกชื่อเล่นในข้อมูลตั้งต้นจับคู่อีเมลได้");
  assert.ok(L.SEED_ASSIGNMENTS.every((s) => L.SEED_TEMPLATES.some((x) => x.title === s.title)));
});
console.log("jd: ผ่านทั้งหมด");
