// คะแนนพิชชิ่ง (ระบบทีม เฟส 4, 10/12/2026): เกณฑ์ 100% · ถ่วงน้ำหนัก (คำนวณมือ) · ล็อกหลังปิดรอบ · ผู้เสนอเห็นหลังปิดเฉพาะของตัวเอง · สรุปตัดสิน — รัน: npx tsx tests/pitch.test.mts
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
const P = await import("../src/lib/pitch-service");
const L = await import("../src/lib/pitch");
const J = await import("../src/lib/jd-service");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };

const SUPER = "admin@example.com", OFFICE = "office@example.com", TON = "ton@example.com", SHANE = "shane@example.com", X = "x@example.com";
const sup = { email: SUPER, role: "super_admin" }, office = { email: OFFICE, role: "admin" }, vt = { email: TON, role: "production" }, vs = { email: SHANE, role: "production" }, vx = { email: X, role: "ae" };
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
for (const [email, name, role] of [[OFFICE, "บุ๋ม", "admin"], [TON, "ต้นสัก", "production"], [SHANE, "คเชน", "production"], [X, "เอ็กซ์", "ae"]]) await saveUser({ email, display_name: name, role, active: true } as never, SUPER);
await savePositions(OFFICE, ["admin_office"], SUPER);
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;
const C = L.DEFAULT_CRITERIA;
const S1 = { brief: 4, creative: 5, feasible: 3, measurable: 4, presentation: 5 }, S2 = { brief: 3, creative: 4, feasible: 4, measurable: 2, presentation: 3 };

await t("คำนวณมือ: (4/5×25)+(5/5×25)+(3/5×20)+(4/5×20)+(5/5×10) = 20+25+12+16+10 = 83 · ชุดที่ 2 = 15+20+16+8+6 = 65 · ไม่ครบเกณฑ์ = null", () => {
  assert.equal(L.weightedScore(C, S1), 83); assert.equal(L.weightedScore(C, S2), 65);
  assert.equal(L.weightedScore(C, { ...S1, presentation: null }), null);
  assert.equal(L.weightedScore(C, { brief: 5, creative: 5, feasible: 5, measurable: 5, presentation: 5 }), 100);
  assert.equal(L.weightedScore(C, { brief: 1, creative: 1, feasible: 1, measurable: 1, presentation: 1 }), 20);
});
await t("คะแนนรวมตัดสิน = พิชชิ่ง 30% + ผลงาน 70%: 83 กับ 70 → 24.9 + 49 = 73.9 · baseline ไม่ผ่าน/ไม่ผูก JD/ขาดข้อมูล = ไม่คำนวณ", () => {
  assert.deepEqual(L.decisionTotal(true, 83, 70), { total: 73.9, reason: "" });
  assert.equal(L.decisionTotal(false, 83, 70).total, null); assert.equal(L.decisionTotal(false, 83, 70).reason, "ยังไม่ผ่าน baseline JD");
  assert.equal(L.decisionTotal(null, 83, 70).total, null);
  assert.equal(L.decisionTotal(true, null, 70).total, null); assert.equal(L.decisionTotal(true, 83, null).total, null);
  assert.equal(L.decisionTotal(true, 80, 120).total, 94, "ผลงานเกิน 100 ตัดที่ 100");
});
await t("เกณฑ์: น้ำหนักรวมไม่เท่า 100% บันทึกรอบไม่ได้ · เกณฑ์ตั้งต้นรวม 100", async () => {
  assert.equal(C.reduce((n, c) => n + c.weight, 0), 100);
  const bad = C.map((c, i) => (i === 0 ? { ...c, weight: 30 } : c));
  assert.deepEqual(L.validateCriteria(bad), { ok: false, error: "น้ำหนักเกณฑ์รวมต้องเท่ากับ 100% (ตอนนี้ 105%)" });
  await fails(P.saveRound(sup, { title: "รอบทดสอบ", criteria: bad, presenters: [TON] }), "VALIDATION");
  await fails(P.saveRound(sup, { title: "รอบทดสอบ", criteria: [{ label: "x", weight: 50.5 }, { label: "y", weight: 49.5 }], presenters: [TON] }), "VALIDATION");
  assert.equal((await S.readTabs(["PITCH_ROUNDS"])).PITCH_ROUNDS.rows.length, 0);
});
await t("สิทธิ์: จัดการรอบ / ให้คะแนน / สรุปตัดสิน = Super Admin เท่านั้น", async () => {
  for (const v of [office, vt, vx]) {
    await fails(P.listRounds(v), "FORBIDDEN"); await fails(P.saveRound(v, { title: "x", criteria: C, presenters: [TON] }), "FORBIDDEN");
    await fails(P.saveScores(v, "e", { scores: S1 }), "FORBIDDEN"); await fails(P.closeRound(v, "r"), "FORBIDDEN"); await fails(P.decision(v, {}), "FORBIDDEN");
  }
});
let roundId = "";
await t("สร้างรอบ + เลือกผู้เสนอ → แจ้งผู้เสนอ · ให้คะแนนทีละคน · ปิดรอบไม่ได้ถ้าให้คะแนนไม่ครบ", async () => {
  const before = (await notifs()).length;
  roundId = (await P.saveRound(sup, { title: "แคมเปญปีใหม่ NAYOO", brief: "หาไอเดียเพิ่ม lead คนต้องการขาย", pitch_date: "2027-01-20", criteria: C, presenters: [TON, SHANE] })).round_id;
  assert.deepEqual((await notifs()).slice(before).map((n) => n.user_email).sort(), [SHANE, TON]);
  const r = await P.getRound(sup, roundId);
  const ton = r.entries.find((e) => e.presenter_email === TON)!, shane = r.entries.find((e) => e.presenter_email === SHANE)!;
  await P.saveEntry(sup, ton.entry_id, { idea_title: "ไลฟ์ขายบ้านมือสอง", file_link: "https://drive.google.com/x" });
  await fails(P.saveScores(sup, ton.entry_id, { scores: { ...S1, brief: 6 } }), "VALIDATION");
  const r1 = await P.saveScores(sup, ton.entry_id, { scores: S1, comments: { creative: "ไอเดียสดมาก" }, comment: "นำเสนอดี ต้องคิดงบให้ละเอียดขึ้น" });
  assert.deepEqual([r1.weighted, r1.complete], [83, true]);
  await P.saveScores(sup, shane.entry_id, { scores: { ...S2, presentation: null } });
  await fails(P.closeRound(sup, roundId), "INCOMPLETE");
  assert.equal((await P.getRound(sup, roundId)).round.status, "scoring", "เริ่มให้คะแนน = กำลังให้คะแนน");
  await fails(P.saveRound(sup, { title: "แคมเปญปีใหม่ NAYOO", criteria: [{ label: "รวม", weight: 100 }], presenters: [TON, SHANE] }, roundId), "LOCKED");
  await fails(P.saveRound(sup, { title: "แคมเปญปีใหม่ NAYOO", criteria: C, presenters: [SHANE] }, roundId), "LOCKED");
  await P.saveScores(sup, shane.entry_id, { scores: S2 });
});
await t("ผู้เสนอไม่เห็นคะแนนก่อนปิดรอบ · ไม่เห็นของคนอื่นเลย · Admin (admin_office) ไม่เห็น", async () => {
  assert.deepEqual((await P.personPitch(vt, TON)).rounds, []);
  await fails(P.personPitch(vt, SHANE), "FORBIDDEN");
  await fails(P.personPitch(office, TON), "FORBIDDEN");
  await fails(P.personPitch(vx, TON), "FORBIDDEN");
  assert.equal((await P.personPitch(sup, TON)).rounds.length, 1, "Super Admin เห็นก่อนปิด");
});
await t("ปิดรอบ → แจ้งผู้เสนอ · ผู้เสนอเห็นคะแนนถ่วงน้ำหนัก + คอมเมนต์ของตัวเอง · ค่าเฉลี่ยสะสม", async () => {
  const before = (await notifs()).length;
  await P.closeRound(sup, roundId);
  assert.deepEqual((await notifs()).slice(before).map((n) => n.user_email).sort(), [SHANE, TON]);
  const mine = await P.personPitch(vt, TON);
  assert.equal(mine.rounds.length, 1); assert.equal(mine.rounds[0].weighted, 83); assert.equal(mine.average, 83);
  assert.equal(mine.rounds[0].comment, "นำเสนอดี ต้องคิดงบให้ละเอียดขึ้น");
  assert.equal(mine.rounds[0].criteria.find((c) => c.key === "creative")!.comment, "ไอเดียสดมาก");
  assert.ok(!JSON.stringify(mine).includes(SHANE), "ไม่มีข้อมูลของคนอื่น");
  assert.equal((await P.personPitch(vs, SHANE)).rounds[0].weighted, 65);
});
await t("ปิดรอบแล้ว: แก้คะแนน / ข้อมูลผู้เสนอ / รอบ ไม่ได้ (LOCKED)", async () => {
  const r = await P.getRound(sup, roundId), e = r.entries[0];
  await fails(P.saveScores(sup, e.entry_id, { scores: { ...S1, brief: 1 } }), "LOCKED");
  await fails(P.saveEntry(sup, e.entry_id, { idea_title: "แก้" }), "LOCKED");
  await fails(P.saveRound(sup, { title: "แก้", criteria: C, presenters: [TON, SHANE] }, roundId), "LOCKED");
  assert.equal((await P.getRound(sup, roundId)).entries.find((x) => x.presenter_email === TON)!.weighted, 83);
});
await t("รอบที่ 2 + ค่าเฉลี่ยสะสม: (83 + 71) ÷ 2 = 77", async () => {
  const id2 = (await P.saveRound(sup, { title: "รอบ 2", pitch_date: "2027-02-20", criteria: C, presenters: [TON] })).round_id;
  const e = (await P.getRound(sup, id2)).entries[0];
  const s3 = { brief: 4, creative: 3, feasible: 4, measurable: 3, presentation: 4 }; // 20+15+16+12+8 = 71
  assert.equal((await P.saveScores(sup, e.entry_id, { scores: s3 })).weighted, 71);
  assert.equal((await P.personPitch(vt, TON)).average, 83, "รอบที่ยังไม่ปิดไม่นับ");
  await P.closeRound(sup, id2);
  assert.equal((await P.personPitch(vt, TON)).average, 77);
});
await t("สรุปตัดสิน: ผู้เข้าชิงจากรอบที่ปิด · baseline JD เลื่อนตำแหน่ง · คนที่ baseline ไม่ผ่านไม่คำนวณคะแนนรวม", async () => {
  const jd = (await J.saveTemplate(sup, { title: "หัวหน้าทีม Production", kind: "promotion" })).jd_id;
  await J.importItems(sup, jd, "# A\n- ข้อพื้นฐาน 1\n# B\n- ข้อถัดไป", ["A"]);
  const aT = (await J.assign(sup, TON, jd, "2027-06")).assign_id; await J.assign(sup, SHANE, jd, "2027-06");
  const item = (await J.personJd(sup, TON)).assignments[0].items.find((i) => i.baseline)!;
  await J.assess(sup, aT, item.item_id, "passed", "");
  const d = await P.decision(sup, { from: "2027-01", to: "2027-05" });
  assert.equal(d.jd_id, jd); assert.deepEqual(d.templates.map((x) => x.title), ["หัวหน้าทีม Production"]);
  const ton = d.rows.find((r) => r.email === TON)!, shane = d.rows.find((r) => r.email === SHANE)!;
  assert.equal(ton.baselineOk, true); assert.equal(ton.pitchAvg, 77); assert.equal(ton.monthly.length, 5);
  assert.equal(shane.baselineOk, false); assert.equal(shane.total, null); assert.equal(shane.reason, "ยังไม่ผ่าน baseline JD");
  assert.equal(ton.total, null, "ยังไม่มีคะแนนผลงานในเทสต์"); assert.equal(ton.reason, "ยังไม่มีคะแนนผลงาน");
});
console.log("pitch: ผ่านทั้งหมด");
