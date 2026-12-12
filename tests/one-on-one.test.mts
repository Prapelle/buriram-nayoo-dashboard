// 1:1 รายเดือน (ระบบทีม เฟส 1, 10/12/2026): สิทธิ์ · เดือนละฉบับ · snapshot · ข้อตกลง/หัวข้อ · งานต้องตาม · แจ้งเตือน — รัน: npx tsx tests/one-on-one.test.mts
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
const O = await import("../src/lib/one-on-one-service");
const P = await import("../src/lib/one-on-one");
const F = await import("../src/lib/admin-follow-service");
const M = await import("../src/lib/meetings-service");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };

const SUPER = "admin@example.com", OFFICE = "office@example.com", A = "a@example.com", B = "b@example.com", OBS = "obs@example.com";
const sup = { email: SUPER, role: "super_admin" }, office = { email: OFFICE, role: "admin" }, va = { email: A, role: "production" }, vb = { email: B, role: "ae" };
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
for (const [email, name, role] of [[OFFICE, "บุ๋ม", "admin"], [A, "เอ", "production"], [B, "บี", "ae"], [OBS, "ดู", "observer"]]) await saveUser({ email, display_name: name, role, active: true } as never, SUPER);
await savePositions(OFFICE, ["admin_office"], SUPER);
await savePositions(A, ["production"], SUPER);
await savePositions(B, ["ae_buy"], SUPER);
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;
const month = P.monthBkk(), today = P.todayBkk();
const addD = (n: number) => P.addDays(today, n);

await t("สิทธิ์: Admin ที่มีตำแหน่ง admin_office · AE คนอื่น · Observer เปิด 1:1 ของคนอื่นไม่ได้ (FORBIDDEN) — ทั้งรายการ ไทม์ไลน์ บันทึก", async () => {
  for (const v of [office, vb, { email: OBS, role: "observer" }]) {
    await fails(O.personTimeline(v, A), "FORBIDDEN");
    await fails(O.getOneOnOne(v, A, month), "FORBIDDEN");
    await fails(O.teamOverview(v), "FORBIDDEN");
    await fails(O.addTopic(v, A, "แอบเพิ่ม"), "FORBIDDEN");
    await fails(O.createOneOnOne(v, A, month), "FORBIDDEN");
  }
  await fails(O.createOneOnOne(va, A, month), "FORBIDDEN"); // เจ้าตัวเปิดบันทึกเองไม่ได้
});
await t("หน้า /people: Super Admin เห็นรายชื่อทีม (ไม่รวม Super Admin / Observer) พร้อมตำแหน่ง และสถานะเดือนนี้", async () => {
  const o = await O.teamOverview(sup);
  assert.deepEqual(o.people.map((p) => p.email).sort(), [A, B, OFFICE].sort());
  assert.equal(o.people.find((p) => p.email === A)!.oo_status, "none");
  assert.deepEqual(o.people.find((p) => p.email === OFFICE)!.positions, ["Admin office"]);
});
await t("พนักงานเพิ่มหัวข้อของตัวเองได้ · Super Admin เพิ่มให้ได้ · หัวข้อว่าง = VALIDATION", async () => {
  await O.addTopic(va, A, "อยากคุยเรื่องอุปกรณ์ถ่ายงาน");
  await O.addTopic(sup, A, "ทบทวนงานเดือนที่แล้ว");
  await fails(O.addTopic(va, A, "   "), "VALIDATION");
  const tl = await O.personTimeline(va, A);
  assert.equal(tl.topics.length, 2); assert.equal(tl.canEdit, false); assert.equal(tl.isSelf, true);
});
await t("สร้างบันทึก: Super Admin เท่านั้น · เดือนเดิมซ้ำไม่ได้ (DUPLICATE) · เดือนผิดรูปแบบ = VALIDATION", async () => {
  await O.createOneOnOne(sup, A, month);
  await fails(O.createOneOnOne(sup, A, month), "DUPLICATE");
  await fails(O.createOneOnOne(sup, "A@Example.com", month), "DUPLICATE");
  await fails(O.createOneOnOne(sup, A, "2026-13"), "VALIDATION");
  assert.equal((await S.readTabs(["ONE_ON_ONES"])).ONE_ON_ONES.rows.filter((r) => r.user_email === A && r.month === month).length, 1);
});
await t("ผู้บริหารเปิดบันทึกเห็นข้อมูลสด: KPI เดือนก่อน · งานจากประชุมที่ค้าง · หัวข้อเดือนนี้", async () => {
  await M.saveMeeting({ title: "ประชุมทีม", meeting_date: today, attendees: [A], tasks: [{ assignee: A, what: "จองสตูดิโอ", due_date: addD(5) }] }, sup);
  const g = await O.getOneOnOne(sup, A, month);
  assert.equal(g.record!.status, "draft"); assert.ok(g.live);
  assert.equal(g.live!.kpi.month, P.prevMonth(month));
  assert.ok(g.live!.kpi.positions.some((p) => p.key === "production"), "KPI ตามตำแหน่งของคนนั้น");
  assert.ok(g.live!.openTasks.some((x) => x.source === "meeting" && x.text.includes("จองสตูดิโอ")));
  assert.equal(g.topics.length, 2);
});
await t("draft: พนักงานเห็นว่ามีบันทึกแต่ไม่เห็นเนื้อหา · แก้เนื้อหาไม่ได้ (FORBIDDEN)", async () => {
  await O.saveOneOnOne(sup, A, month, { mood: "4", went_well: "ส่งงานตรงเวลา", agreements: [{ what: "ทำเทมเพลตปก", due_date: addD(-2), share_to_team: true }, { what: "ฝึก After Effects", due_date: addD(3) }] }, false);
  const mine = await O.getOneOnOne(va, A, month);
  assert.ok(mine.record && "hidden" in mine.record, "เนื้อหา draft ซ่อน"); assert.equal(mine.agreements.length, 0); assert.equal(mine.live, null);
  await fails(O.saveOneOnOne(va, A, month, { went_well: "แก้เอง" }, false), "FORBIDDEN");
  await fails(O.saveOneOnOne(sup, A, month, { mood: "9" }, false), "VALIDATION");
});
let snap = "";
await t("บันทึกเสร็จ: ต้องมีวันที่คุย · เก็บ snapshot · แจ้งเจ้าตัว · พนักงานเห็นเนื้อหาทั้งหมด", async () => {
  const data = { meeting_date: today, mood: "4", went_well: "ส่งงานตรงเวลา", to_improve: "คุมเวลาตัดต่อ", blockers: "คอมช้า", ideas: "ทำ Reels ชุด", agreements: [] as unknown[] };
  const cur = await O.getOneOnOne(sup, A, month);
  data.agreements = cur.agreements.map((a) => ({ ...a }));
  await fails(O.saveOneOnOne(sup, A, month, { ...data, meeting_date: "" }, true), "VALIDATION");
  const before = (await notifs()).length;
  await O.saveOneOnOne(sup, A, month, data, true);
  const n = (await notifs()).slice(before);
  assert.deepEqual(n.map((x) => `${x.kind}:${x.user_email}`), [`one_on_one:${A}`]);
  const mine = await O.getOneOnOne(va, A, month);
  assert.ok(mine.record && !("hidden" in mine.record));
  const r = mine.record as { went_well: string; kpi_snapshot: unknown; open_tasks_snapshot: { text: string }[] };
  assert.equal(r.went_well, "ส่งงานตรงเวลา"); assert.ok(r.kpi_snapshot); assert.ok(r.open_tasks_snapshot.some((x) => x.text.includes("จองสตูดิโอ")));
  assert.equal(mine.agreements.length, 2);
  snap = JSON.stringify(r.kpi_snapshot);
  assert.equal((await O.teamOverview(sup)).people.find((p) => p.email === A)!.oo_status, "done");
});
await t("snapshot KPI ไม่เปลี่ยนหลังคำนวณ KPI ใหม่ (เปลี่ยนตำแหน่ง/แก้เนื้อหาบันทึกซ้ำ)", async () => {
  await savePositions(A, ["production", "ae_sell"], SUPER); // KPI สดตอนนี้มี 2 ตำแหน่ง
  assert.equal((await O.kpiFor(A, month)).positions.length, 2);
  const cur = await O.getOneOnOne(sup, A, month);
  const rec = cur.record as Record<string, unknown>;
  await O.saveOneOnOne(sup, A, month, { ...rec, ideas: "แก้หลังบันทึก", agreements: cur.agreements }, false);
  const after = (await O.getOneOnOne(va, A, month)).record as { kpi_snapshot: unknown; ideas: string };
  assert.equal(JSON.stringify(after.kpi_snapshot), snap); assert.equal(after.ideas, "แก้หลังบันทึก");
  assert.equal(JSON.parse(snap).positions.length, 1);
  await savePositions(A, ["production"], SUPER);
});
await t("ข้อตกลง: เจ้าตัวติ๊กเสร็จ/ยกเลิกติ๊กได้ · ยกเลิกข้อตกลงไม่ได้ · คนอื่นแตะไม่ได้ (ไม่บอกว่ามีอยู่) · Super Admin ตั้ง dropped ได้", async () => {
  const ag = (await O.getOneOnOne(va, A, month)).agreements;
  const ae = ag.find((x) => x.what === "ฝึก After Effects")!;
  assert.equal((await O.setAgreementStatus(va, ae.agreement_id, "done")).agreement.status, "done");
  assert.equal((await O.setAgreementStatus(va, ae.agreement_id, "open")).agreement.status, "open");
  await fails(O.setAgreementStatus(va, ae.agreement_id, "dropped"), "FORBIDDEN");
  await fails(O.setAgreementStatus(vb, ae.agreement_id, "done"), "NOT_FOUND");
  await fails(O.setAgreementStatus(office, ae.agreement_id, "done"), "NOT_FOUND");
  assert.equal((await O.setAgreementStatus(sup, ae.agreement_id, "dropped")).agreement.status, "dropped");
  await O.setAgreementStatus(sup, ae.agreement_id, "open");
  // ผู้บริหารแก้บันทึกภายหลัง: สถานะที่เจ้าตัวติ๊กไว้ไม่หาย
  await O.setAgreementStatus(va, ae.agreement_id, "done");
  const cur = await O.getOneOnOne(sup, A, month);
  await O.saveOneOnOne(sup, A, month, { ...(cur.record as Record<string, unknown>), agreements: cur.agreements }, false);
  assert.equal((await O.getOneOnOne(sup, A, month)).agreements.find((x) => x.agreement_id === ae.agreement_id)!.status, "done");
});
await t("งานต้องตาม: ข้อตกลงที่แชร์และเลยกำหนดขึ้น (แค่เนื้องาน ไม่มีคำว่า 1:1) · ข้อที่ไม่แชร์ไม่ขึ้น", async () => {
  const cur = await O.getOneOnOne(sup, A, month);
  await O.saveOneOnOne(sup, A, month, { ...(cur.record as Record<string, unknown>), agreements: [...cur.agreements, { what: "เรื่องส่วนตัว ไม่แชร์", due_date: addD(-3), share_to_team: false }] }, false);
  const items = (await F.getFollowList(office)).items.filter((i) => i.ref.startsWith("agreement|"));
  assert.deepEqual(items.map((i) => i.title), ["ทำเทมเพลตปก"]);
  assert.equal(items[0].owner, "เอ"); assert.equal(items[0].href, "/follow-up");
  assert.ok(!JSON.stringify(items).includes("1:1") && !JSON.stringify(items).includes("oo:"), "ไม่บอกว่ามาจาก 1:1");
});
await t("ข้อตกลงที่ยังเปิดจากเดือนก่อน แสดงในบันทึกเดือนถัดไป", async () => {
  const next = P.addDays(month + "-28", 7).slice(0, 7);
  await O.createOneOnOne(sup, A, next);
  const g = await O.getOneOnOne(sup, A, next);
  assert.ok(g.live!.previousAgreements.some((a) => a.what === "ทำเทมเพลตปก"));
  assert.ok(!g.live!.previousAgreements.some((a) => a.what === "ฝึก After Effects"), "ข้อที่เสร็จแล้วไม่ขึ้น");
});
await t("ไทม์ไลน์: ใหม่สุดอยู่บน · พนักงานเห็นว่าฉบับ draft ยังดูไม่ได้", async () => {
  const tl = await O.personTimeline(va, A);
  assert.ok(tl.records[0].month > tl.records[1].month);
  assert.equal(tl.records[0].visible, false); assert.equal(tl.records[1].visible, true);
});
await t("dailyPlan: วันที่ 1 เชิญทุกคน · วันที่ 7 แจ้งผู้บริหารชื่อคนที่ยังไม่คุย · ข้อตกลงครบกำหนดอีก 3 วัน", () => {
  const members = [{ email: A, name: "เอ" }, { email: B, name: "บี" }];
  const recs = [{ user_email: A, month: "2027-01", status: "done" }, { user_email: B, month: "2027-01", status: "draft" }];
  const ags = [{ agreement_id: "x", user_email: B, status: "open", due_date: "2027-01-10", what: "ส่งรายงาน" }, { agreement_id: "y", user_email: B, status: "done", due_date: "2027-01-10", what: "เสร็จแล้ว" }];
  const d1 = P.dailyPlan("2027-01-01", members, [SUPER], recs, ags);
  assert.deepEqual(d1.topicInvite, [A, B]); assert.equal(d1.superReminder, null); assert.equal(d1.dueSoon.length, 0);
  const d7 = P.dailyPlan("2027-01-07", members, [SUPER], recs, ags);
  assert.deepEqual(d7.topicInvite, []); assert.deepEqual(d7.superReminder, { to: [SUPER], pending: ["บี"] });
  assert.deepEqual(d7.dueSoon.map((x) => x.agreement_id), ["x"]);
  assert.equal(P.dailyPlan("2027-01-08", members, [SUPER], recs, ags).dueSoon.length, 0);
});
await t("cron รายวัน: ส่งแจ้งเตือนข้อตกลงใกล้ครบกำหนดให้เจ้าตัว", async () => {
  const cur = await O.getOneOnOne(sup, B, month).catch(() => null);
  if (!cur?.record) await O.createOneOnOne(sup, B, month);
  await O.saveOneOnOne(sup, B, month, { agreements: [{ what: "ปิดดีลบ้านมือสอง", due_date: addD(3) }] }, false);
  const before = (await notifs()).length;
  const r = await O.runOneOnOneDaily(today);
  const n = (await notifs()).slice(before);
  assert.ok(n.some((x) => x.user_email === B && x.title.includes("ปิดดีลบ้านมือสอง")));
  assert.equal(r.dueSoon >= 1, true);
});
await t("ไฮไลต์หลุดเป้า: ปกติ <100% · แบบยิ่งน้อยยิ่งดี (เป้า 0) เกินเป้า · ไม่มีเป้า/ไม่มีข้อมูล ไม่ไฮไลต์", () => {
  assert.equal(P.isMissed({ target: 10, pct: 80 }), true); assert.equal(P.isMissed({ target: 10, pct: 100 }), false);
  assert.equal(P.isMissed({ target: 0, pct: 90 }), true); assert.equal(P.isMissed({ target: null, pct: null }), false); assert.equal(P.isMissed({ target: 5, pct: null }), false);
});
await t("ยกเลิกร่าง: ลบบันทึก + ข้อตกลงในร่าง · หัวข้อยังอยู่ · เปิดใหม่ได้ · ฉบับเสร็จแล้วยกเลิกไม่ได้ · เฉพาะ Super Admin · มี audit", async () => {
  const m = "2026-01";
  await O.createOneOnOne(sup, B, m);
  await O.addTopic(sup, B, "เรื่องลูกค้าใหม่", m);
  await O.saveOneOnOne(sup, B, m, { mood: "3", went_well: "ร่าง", agreements: [{ what: "ทดลองข้อตกลง", due_date: "2026-01-31", share_to_team: true }] }, false);
  await fails(O.cancelOneOnOneDraft(vb, B, m), "FORBIDDEN"); await fails(O.cancelOneOnOneDraft(office, B, m), "FORBIDDEN");
  await fails(O.cancelOneOnOneDraft(sup, B, "2026-13"), "VALIDATION"); await fails(O.cancelOneOnOneDraft(sup, B, "2025-12"), "NOT_FOUND");
  const r = await O.cancelOneOnOneDraft(sup, B, m);
  assert.equal(r.month, m);
  const tabs = await S.readTabs(["ONE_ON_ONES", "ONE_ON_ONE_AGREEMENTS", "ONE_ON_ONE_TOPICS", "AUDIT_LOG"]);
  assert.ok(!tabs.ONE_ON_ONES.rows.some((x) => x.oo_id === r.cancelled)); assert.ok(!tabs.ONE_ON_ONE_AGREEMENTS.rows.some((x) => x.oo_id === r.cancelled));
  assert.ok(tabs.ONE_ON_ONE_TOPICS.rows.some((x) => x.text === "เรื่องลูกค้าใหม่"), "หัวข้อยังอยู่");
  assert.ok(tabs.AUDIT_LOG.rows.some((x) => x.action === "one_on_one_cancel" && x.entity_id === r.cancelled));
  await fails(O.saveOneOnOne(sup, B, m, { mood: "4" }, false), "NOT_FOUND"); // บันทึกร่างที่ค้างมาทีหลังไม่สร้างกลับ
  await O.createOneOnOne(sup, B, m); // เปิดใหม่ได้
  await O.saveOneOnOne(sup, B, m, { meeting_date: "2026-01-20", mood: "4", agreements: [] }, true);
  await fails(O.cancelOneOnOneDraft(sup, B, m), "DONE");
});
console.log("one-on-one: ผ่านทั้งหมด");
