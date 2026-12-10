// ทดสอบสิทธิ์ครบชุด (ระบบทีม เฟส 6, 10/12/2026): ทุก Role (ยกเว้น Super Admin) เรียกข้อมูลรายคนของคนอื่นทุกตัว → ต้องถูกปฏิเสธ
// · เจ้าตัวอ่านของตัวเองได้ · Super Admin ทำได้ — รัน: npx tsx tests/team-permissions.test.mts (ฝั่ง HTTP อยู่ใน tests/integration/run.mjs)
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "boss@example.com" });
install("SHEET");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const S = await import("../src/lib/sheets");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const { savePositions } = await import("../src/lib/perf-service");
const O = await import("../src/lib/one-on-one-service");
const OO = await import("../src/lib/one-on-one");
const J = await import("../src/lib/jd-service");
const P = await import("../src/lib/pitch-service");
const C = await import("../src/lib/calendar-service");
const L = await import("../src/lib/calendar");
const R = await import("../src/lib/raci-service");
const { DEFAULT_CRITERIA } = await import("../src/lib/pitch");

const BOSS = "boss@example.com", T = "target@example.com";
const boss = { email: BOSS, role: "super_admin" };
await initializeSpreadsheet(BOSS);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
// ผู้เรียกหนึ่งคนต่อ Role · admin มีตำแหน่ง admin_office (คนตามงานทั้งทีม) — ต้องไม่ได้สิทธิ์เพิ่ม
const CALLERS = [["admin", "office@example.com"], ["ae", "ae@example.com"], ["marketing", "mkt@example.com"], ["production", "prod@example.com"], ["observer", "obs@example.com"]] as const;
await saveUser({ email: T, display_name: "เป้าหมาย", role: "production", active: true } as never, BOSS);
for (const [role, email] of CALLERS) await saveUser({ email, display_name: role, role, active: true } as never, BOSS);
await savePositions("office@example.com", ["admin_office"], BOSS);
await savePositions(T, ["production"], BOSS);

// ── ข้อมูลของ T (สร้างโดย Super Admin / T เอง) ──
const month = OO.monthBkk(), day = L.addDays(L.todayBkk(), 1), vt = { email: T, role: "production" };
await O.createOneOnOne(boss, T, month);
await O.saveOneOnOne(boss, T, month, { meeting_date: L.todayBkk(), went_well: "ลับ", agreements: [{ what: "ข้อตกลงลับ", due_date: day }] }, true);
const agreementId = (await O.getOneOnOne(boss, T, month)).agreements[0].agreement_id;
const topicId = (await O.addTopic(vt, T, "หัวข้อลับ")).topic.topic_id;
const jdId = (await J.saveTemplate(boss, { title: "JD ทดสอบ", kind: "promotion" })).jd_id;
await J.importItems(boss, jdId, "# A\n- ข้อพื้นฐาน", ["A"]);
const assignId = (await J.assign(boss, T, jdId, "2027-06")).assign_id;
const itemId = (await J.personJd(boss, T)).assignments[0].items[0].item_id;
const roundId = (await P.saveRound(boss, { title: "รอบทดสอบ", criteria: DEFAULT_CRITERIA, presenters: [T] })).round_id;
const entryId = (await P.getRound(boss, roundId)).entries[0].entry_id;
await P.saveScores(boss, entryId, { scores: { brief: 4, creative: 4, feasible: 4, measurable: 4, presentation: 4 }, comment: "คอมเมนต์ลับ" });
await P.closeRound(boss, roundId);
const noteId = (await C.saveNote(vt, { note_date: day, text: "โน้ตลับของ T" })).note.note_id;
const privId = (await C.saveEvent(vt, { title: "นัดลับของ T", start_at: `${day}T10:00`, visibility: "attendees", attendees: [] })).event_id;
const raciTask = (await R.getRaci(boss)).tasks[0]?.task_id ?? "";

type Case = [string, () => Promise<unknown>];
const rejects = async (name: string, fn: () => Promise<unknown>) => {
  try { await fn(); } catch (e) { const c = (e as { code?: string }).code; assert.ok(["FORBIDDEN", "NOT_FOUND", "UNAUTHENTICATED"].includes(c ?? ""), `${name}: ได้ ${c} ${(e as Error).message}`); return; }
  assert.fail(`${name}: ต้องถูกปฏิเสธ`);
};
const leaks = (v: unknown) => /ลับ|คอมเมนต์ลับ|โน้ตลับ|นัดลับ/.test(JSON.stringify(v));

let total = 0;
for (const [role, email] of CALLERS) {
  const v = { email, role };
  const cases: Case[] = [
    ["1:1 ภาพรวมทีม", () => O.teamOverview(v)], ["1:1 ไทม์ไลน์", () => O.personTimeline(v, T)], ["1:1 บันทึกรายเดือน", () => O.getOneOnOne(v, T, month)],
    ["1:1 สร้างบันทึก", () => O.createOneOnOne(v, T, OO.prevMonth(month))], ["1:1 แก้บันทึก", () => O.saveOneOnOne(v, T, month, { went_well: "แก้" }, false)],
    ["1:1 เพิ่มหัวข้อให้คนอื่น", () => O.addTopic(v, T, "แอบเพิ่ม")], ["1:1 ติ๊กหัวข้อ", () => O.setTopicDiscussed(v, topicId, true)],
    ["1:1 ติ๊กข้อตกลงของคนอื่น", () => O.setAgreementStatus(v, agreementId, "done")],
    ["JD ของคนอื่น", () => J.personJd(v, T)], ["JD ตั้งค่า", () => J.getJdAdmin(v)], ["JD สร้างแม่แบบ", () => J.saveTemplate(v, { title: "x", kind: "current" })],
    ["JD ผูกคน", () => J.assign(v, T, jdId, "")], ["JD ส่งหลักฐานแทนคนอื่น", () => J.submitEvidence(v, assignId, itemId, "x")], ["JD ประเมิน", () => J.assess(v, assignId, itemId, "passed", "")],
    ["พิชชิ่ง คะแนนของคนอื่น", () => P.personPitch(v, T)], ["พิชชิ่ง รายการรอบ", () => P.listRounds(v)], ["พิชชิ่ง รอบ", () => P.getRound(v, roundId)],
    ["พิชชิ่ง ให้คะแนน", () => P.saveScores(v, entryId, { scores: {} })], ["พิชชิ่ง ปิดรอบ", () => P.closeRound(v, roundId)], ["พิชชิ่ง สรุปตัดสิน", () => P.decision(v, {})],
    ["โน้ต แก้ของคนอื่น", () => C.saveNote(v, { note_date: day, text: "แก้" }, noteId)], ["โน้ต ติ๊กของคนอื่น", () => C.setNoteDone(v, noteId, true)], ["โน้ต ลบของคนอื่น", () => C.deleteNote(v, noteId)],
    ["นัดเฉพาะคนที่ถูกแท็ก", () => C.getEvent(v, privId)], ["แก้นัดของคนอื่น", () => C.saveEvent(v, { title: "แก้", start_at: `${day}T10:00` }, privId)], ["ยกเลิกนัดของคนอื่น", () => C.cancelEvent(v, privId)],
    ["RACI แก้รหัส", () => R.setCell(v, raciTask, T, "R")],
  ];
  for (const [name, fn] of cases) { await rejects(`${role} · ${name}`, fn); total++; }
  // อ่านแบบรายการ: ต้องไม่มีข้อมูลของ T หลุดมา
  const feed = await C.calendarFeed(v, { from: L.todayBkk(), to: L.addDays(L.todayBkk(), 5) });
  assert.ok(!leaks(feed.items), `${role}: ปฏิทินมีข้อมูลรายคนของคนอื่น`);
  assert.ok(!leaks(await C.myNotes(v, L.todayBkk(), L.addDays(L.todayBkk(), 5))), `${role}: myNotes มีโน้ตของคนอื่น`);
  console.log(`  ✓ ${role}${role === "admin" ? " (ตำแหน่ง admin_office)" : ""}: ข้อมูลรายคนของคนอื่น ${cases.length} รายการ ถูกปฏิเสธทั้งหมด · ปฏิทิน/โน้ตไม่มีข้อมูลของคนอื่นหลุด`);
}
// เจ้าตัวอ่านของตัวเองได้ · Super Admin อ่านได้
for (const v of [vt, boss]) {
  assert.ok((await O.personTimeline(v, T)).records.length === 1);
  assert.equal((await J.personJd(v, T)).assignments.length, 1);
  assert.equal((await P.personPitch(v, T)).rounds.length, 1);
  assert.ok((await C.calendarFeed(v, { from: L.todayBkk(), to: L.addDays(L.todayBkk(), 5), ...(v === boss ? { as: T } : {}) })).items.some((i) => i.id === noteId));
}
console.log("  ✓ เจ้าตัวและ Super Admin อ่านข้อมูลของ T ได้ (1:1 · JD · พิชชิ่ง · โน้ต)");
console.log(`team-permissions: ผ่านทั้งหมด (${total} กรณีปฏิเสธ)`);
