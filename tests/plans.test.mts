// แผนงาน (ระบบทีม, 17/12/2026): สร้าง/แก้/สิทธิ์ · เป้า 4 แบบ · งานย่อย/คอมเมนต์ · ปฏิทิน · งานต้องตาม · แจ้งเตือนรายวัน — รัน: npx tsx tests/plans.test.mts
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
const P = await import("../src/lib/plans-service");
const PL = await import("../src/lib/plans");
const C = await import("../src/lib/calendar-service");
const L = await import("../src/lib/calendar");
const CS = await import("../src/lib/content-service");
const NS = await import("../src/lib/notify-service");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };

const SUPER = "admin@example.com", ADM = "adm@example.com", A = "a@example.com", B = "b@example.com", OBS = "obs@example.com";
const sup = { email: SUPER, role: "super_admin" }, adm = { email: ADM, role: "admin" }, va = { email: A, role: "ae" }, vb = { email: B, role: "production" }, vo = { email: OBS, role: "observer" };
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
for (const [email, name, role] of [[ADM, "แอดมิน", "admin"], [A, "เอ", "ae"], [B, "บี", "production"], [OBS, "ดู", "observer"]]) await saveUser({ email, display_name: name, role, active: true } as never, SUPER);
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;
const today = L.todayBkk(), d = (n: number) => L.addDays(today, n);

let planId = "";
const base = () => ({ name: "Top deal รอบ 1", start_date: d(-10), end_date: d(60), status: "กำลังทำ", owner: ADM, members: [A], detail: "",
  phases: [{ name: "ขาย", start: d(-10), end: d(20) }, { name: "เปิดดีล", start: d(21), end: d(60) }], goals: [{ type: "tasks" }],
  tasks: [{ title: "ร่างแพ็กเกจ", assignee: A, due_date: d(-2), status: "รอทำ" }, { title: "ทำหน้าเว็บ", assignee: B, due_date: d(1), status: "กำลังทำ" }, { title: "เสร็จแล้ว", assignee: A, due_date: d(-5), status: "เสร็จ" }] });

await t("ตรวจฟอร์ม: ชื่อ/วัน/คน/เฟส/งาน ผิด = error · เจ้าของ+คนรับผิดชอบ = สมาชิกอัตโนมัติ", () => {
  const bad = PL.validatePlan({ name: "", start_date: d(5), end_date: d(1), owner: "x@x.com", phases: [{ name: "", start: d(1), end: d(0) }], tasks: [{ title: "", assignee: "nobody@x.com", due_date: "x" }] }, [ADM, A, B]);
  assert.ok(!bad.ok); if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["end_date", "goals", "name", "owner", "phases.0", "tasks.0.assignee", "tasks.0.due_date", "tasks.0.title"].sort());
  const ok = PL.validatePlan(base(), [ADM, A, B]); assert.ok(ok.ok); if (ok.ok) assert.deepEqual(ok.p.members.sort(), [A, ADM, B].sort());
});
await t("สร้าง: Super Admin / Admin เท่านั้น · แจ้งสมาชิก + คนรับผิดชอบงาน (ไม่แจ้งตัวเอง)", async () => {
  await fails(P.savePlan(base(), va), "FORBIDDEN");
  const before = (await notifs()).length;
  const r = await P.savePlan(base(), adm); planId = r.plan_id;
  const n = (await notifs()).slice(before).map((x) => `${x.kind}:${x.user_email}`).sort();
  assert.deepEqual(n, [`assign:${A}`, `assign:${A}`, `assign:${B}`, `plan:${A}`, `plan:${B}`].sort());
});
await t("รายการ: % งานเสร็จ 1/3 · ทุก Role ดูได้ · Observer คอมเมนต์ไม่ได้", async () => {
  const l = await P.listPlans(vo); const p = l.plans.find((x) => x.plan_id === planId)!;
  assert.equal(p.pct, 33); assert.equal(l.canManage, false); assert.equal(l.canComment, false); assert.equal(p.tasks.length, 3);
  assert.equal((await P.listPlans(adm)).canManage, true);
});
await t("สถานะงาน: คนรับผิดชอบ / Admin เปลี่ยนได้ · คนอื่นไม่ได้ · เสร็จ = จดวัน", async () => {
  const l = await P.listPlans(va), tk = l.plans[0].tasks.find((x) => x.title === "ทำหน้าเว็บ")!;
  await fails(P.setPlanTaskStatus(String(tk.task_id), "เสร็จ", va), "FORBIDDEN");
  const r = await P.setPlanTaskStatus(String(tk.task_id), "เสร็จ", vb); assert.equal(r.task.done_day, today);
  assert.equal((await P.listPlans(va)).plans[0].pct, 67);
});
await t("คอมเมนต์: แจ้งคนรับผิดชอบ + เจ้าของ (ไม่แจ้งคนเขียน) · Observer ไม่ได้ · นับในรายการ", async () => {
  const tk = (await P.listPlans(va)).plans[0].tasks.find((x) => x.title === "ร่างแพ็กเกจ")!;
  await fails(P.addTaskComment(String(tk.task_id), "x", vo), "FORBIDDEN");
  await fails(P.addTaskComment(String(tk.task_id), "  ", va), "VALIDATION");
  const before = (await notifs()).length;
  await P.addTaskComment(String(tk.task_id), "ส่งร่างให้ดูพรุ่งนี้", vb);
  assert.deepEqual((await notifs()).slice(before).map((x) => x.user_email).sort(), [A, ADM].sort());
  assert.equal((await P.listPlans(va)).plans[0].tasks.find((x) => x.title === "ร่างแพ็กเกจ")!.comments, 1);
  assert.equal((await P.listTaskComments(String(tk.task_id))).comments[0].body, "ส่งร่างให้ดูพรุ่งนี้");
});
await t("แก้แผน: กันเขียนทับ (STALE) · งานเดิมคง id และความคิดเห็น · ลบงาน = ลบความคิดเห็นของงานนั้น", async () => {
  const p = (await P.listPlans(adm)).plans[0];
  await fails(P.savePlan({ ...base(), plan_id: planId, updated_at_seen: "old" }, adm), "STALE");
  const keep = p.tasks.filter((x) => x.title !== "เสร็จแล้ว").map((x) => ({ task_id: x.task_id, title: x.title, assignee: x.assignee, due_date: x.due_date, status: x.status }));
  await P.savePlan({ ...base(), plan_id: planId, updated_at_seen: p.updated_at, tasks: keep }, adm);
  const p2 = (await P.listPlans(adm)).plans[0];
  assert.deepEqual(p2.tasks.map((x) => x.task_id).sort(), keep.map((x) => x.task_id).sort());
  assert.equal(p2.tasks.find((x) => x.title === "ร่างแพ็กเกจ")!.comments, 1);
});
await t("เป้าแบบการ์ด: การ์ดเลือกแผนงานได้ · นับเฉพาะที่ PUBLISHED", async () => {
  const p = (await P.listPlans(adm)).plans[0];
  await P.savePlan({ ...base(), plan_id: planId, updated_at_seen: p.updated_at, goals: [{ type: "cards", target: 2 }], tasks: [] }, adm);
  const board = await CS.getBoard(); assert.ok(board.plans.some((x) => x.plan_id === planId), "การ์ดเห็นแผนงานในตัวเลือก");
  const c1 = await CS.saveCard({ title: "โปสเตอร์", plan_id: planId, members: [] }, ADM);
  await CS.saveCard({ title: "วิดีโอ", plan_id: planId, members: [] }, ADM);
  await fails(CS.saveCard({ title: "ผิด", plan_id: "not-a-uuid", members: [] }, ADM), "VALIDATION");
  db.raw.prepare(`UPDATE "CONTENT_CARDS" SET published_at = ?, stage = 'PUBLISHED' WHERE card_id = ?`).run(new Date().toISOString(), c1.card_id);
  D.clearDataCache();
  const q = (await P.listPlans(adm)).plans[0];
  assert.equal(q.cards.length, 2); assert.deepEqual([q.goals[0].current, q.goals[0].target, q.pct], [1, 2, 50]);
});
await t("เป้าแบบอีเวนต์: ต้องเป็นอีเวนต์ที่มีในบัญชี · คำนวณจำนวนลูกค้า + ยอดก่อน VAT จากเงินที่รับ", async () => {
  const p = (await P.listPlans(adm)).plans[0];
  await fails(P.savePlan({ ...base(), plan_id: planId, updated_at_seen: p.updated_at, goals: [{ type: "event_projects", event: "ไม่มีอีเวนต์นี้", target: 10 }] }, adm), "VALIDATION");
  const m = PL.eventMeasures("Top deal 1", [
    { doc_id: "Q1", event: "Top deal 1", customer_id: "D1", total: "1070", vat: "70", wht: "0", status: "paid" },
    { doc_id: "R1", parent_doc_id: "Q2", customer_id: "D2", total: "2140", vat: "140", wht: "0", status: "paid" }, { doc_id: "Q2", event: "Top deal 1", customer_id: "D2", total: "2140", vat: "140", wht: "0" },
    { doc_id: "Q3", event: "อื่น", customer_id: "D3", total: "999", vat: "0", wht: "0" }], [
    { payment_id: "1", doc_id: "Q1", amount: "1070" }, { payment_id: "2", doc_id: "R1", amount: "1070" }, { payment_id: "3", doc_id: "Q3", amount: "999" }]);
  assert.deepEqual(m, { projects: 2, sales: 2000 });
  const g = (type: string, target: number) => ({ key: type, type, label: "", target, current: null, unit: "", event: "Top deal 1" }) as PL.Goal;
  const v = PL.planProgress([g("event_projects", 4), g("event_sales", 4000)], { tasksTotal: 0, tasksDone: 0, cardsPublished: 0, cardsTotal: 0, events: { "Top deal 1": m } });
  assert.equal(v.pct, 50);
});
await t("เป้าหลายข้อ: แต่ละข้อมีชนิดเอง · รวม = ค่าเฉลี่ย · งานย่อย/การ์ดใส่ได้ข้อเดียว · แผนเก่าแปลงอัตโนมัติ", async () => {
  const ok = PL.validatePlan({ ...base(), goals: [{ type: "tasks" }, { type: "cards", target: 4 }, { type: "manual", label: "ยอดวิว", target: 1000, current: 250, unit: "วิว" }, { type: "event_sales", event: "Top deal 1", target: 5000 }] }, [ADM, A, B]);
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.deepEqual(ok.p.goals.map((x) => [x.type, x.label]), [["tasks", "งานย่อยที่เสร็จ"], ["cards", "การ์ดที่เผยแพร่ (PUBLISHED)"], ["manual", "ยอดวิว"], ["event_sales", "ยอดขาย Top deal 1 (รับเงินแล้ว ก่อน VAT)"]]);
    assert.equal(ok.p.goal_type, "multi");
    const v = PL.planProgress(ok.p.goals, { tasksTotal: 4, tasksDone: 2, cardsPublished: 4, cardsTotal: 5, events: { "Top deal 1": { projects: 1, sales: 2500 } } });
    assert.deepEqual(v.goals.map((x) => x.pct), [50, 100, 25, 50]); assert.equal(v.pct, 56);
  }
  const bad = PL.validatePlan({ ...base(), goals: [{ type: "tasks" }, { type: "tasks" }, { type: "manual", target: 5 }, { type: "event_projects", target: 3 }, { type: "cards" }, { type: "อะไร" }] }, [ADM, A, B]);
  assert.ok(!bad.ok); if (!bad.ok) assert.deepEqual(["goals.1", "goals.2", "goals.3", "goals.4", "goals.5"].map((k) => !!bad.errors[k]), [true, true, true, true, true]);
  const none = PL.validatePlan({ ...base(), goals: [] }, [ADM, A, B]); assert.ok(!none.ok && !!none.errors.goals, "ต้องมีเป้าอย่างน้อย 1 ข้อ");
  assert.deepEqual(PL.normalizeGoals("event", [{ key: "projects", target: 10 }, { key: "sales", target: 9000 }], "Top deal 1").map((x) => [x.type, x.event, x.target]), [["event_projects", "Top deal 1", 10], ["event_sales", "Top deal 1", 9000]]);
  assert.deepEqual(PL.normalizeGoals("tasks", []).map((x) => x.type), ["tasks"]);
  assert.deepEqual(PL.normalizeGoals("manual", [{ label: "A", target: 5, current: 2, unit: "ครั้ง" }]).map((x) => [x.type, x.label, x.current]), [["manual", "A", 2]]);
  // แผนที่บันทึกด้วยรูปแบบเก่ายังอ่านได้
  const p = (await P.listPlans(adm)).plans[0];
  db.raw.prepare(`UPDATE "PLANS" SET goal_type = 'cards', goals = '[{"target":2}]' WHERE plan_id = ?`).run(planId); D.clearDataCache();
  const q = (await P.listPlans(adm)).plans[0];
  assert.deepEqual(q.goals.map((x) => [x.type, x.target]), [["cards", 2]]);
  await P.savePlan({ ...base(), plan_id: planId, updated_at_seen: q.updated_at, goals: [{ type: "tasks" }, { type: "cards", target: 2 }] }, adm);
  assert.equal(p.plan_id, planId);
});
await t("ปฏิทิน: ชั้น แผนงาน มีงานย่อย + ช่วงเฟส · ทุกคนเห็น", async () => {
  const p = (await P.listPlans(adm)).plans[0];
  await P.savePlan({ ...base(), plan_id: planId, updated_at_seen: p.updated_at }, adm);
  const f = await C.calendarFeed(vo, { from: d(-5), to: d(30), layers: "plan" });
  assert.ok(f.items.some((i) => i.layer === "plan" && i.title === "ร่างแพ็กเกจ" && i.href.includes(planId)));
  assert.ok(f.items.some((i) => i.layer === "plan" && i.title === "Top deal รอบ 1: ขาย" && i.end === d(20)));
});
await t("งานต้องตาม / งานที่ต้องทำ: งานเลยกำหนดขึ้น (ลิงก์ไปแผนงาน)", async () => {
  const rows = PL.planTaskRows((await S.readTabs(["PLANS"])).PLANS.rows, (await S.readTabs(["PLAN_TASKS"])).PLAN_TASKS.rows, []);
  assert.ok(rows.every((r) => r.href.startsWith("/plans?id=") && r.ref_kind === "plan"));
  const todos = await NS.todosFor(A);
  const mine = todos.filter((x) => x.group === "งานจากแผนงาน");
  assert.ok(mine.some((x) => x.text.startsWith("ร่างแพ็กเกจ") && x.tone === "red" && x.href.includes(planId)), JSON.stringify(todos));
});
await t("แจ้งเตือนรายวัน: ครบกำหนดพรุ่งนี้ + เลยกำหนดวันแรก (ไม่ส่งซ้ำ)", async () => {
  const p = (await P.listPlans(adm)).plans[0];
  await P.savePlan({ ...base(), plan_id: planId, updated_at_seen: p.updated_at, tasks: [{ title: "พรุ่งนี้", assignee: A, due_date: d(1), status: "รอทำ" }, { title: "เมื่อวาน", assignee: B, due_date: d(-1), status: "กำลังทำ" }, { title: "เสร็จ", assignee: A, due_date: d(1), status: "เสร็จ" }] }, adm);
  const r = await P.runPlansDaily(today) as { dueTomorrow: number; overdue: number };
  assert.deepEqual([r.dueTomorrow, r.overdue], [1, 1]);
  const before = (await notifs()).length; await P.runPlansDaily(today); assert.equal((await notifs()).length, before, "ไม่ส่งซ้ำ");
});
await t("ลบแผนงาน: Admin ได้ · คนอื่นไม่ได้ · งาน/คอมเมนต์หายด้วย", async () => {
  await fails(P.deletePlan(planId, va), "FORBIDDEN");
  await P.deletePlan(planId, sup);
  assert.equal((await P.listPlans(adm)).plans.length, 0);
  assert.equal((await S.readTabs(["PLAN_TASKS"])).PLAN_TASKS.rows.length, 0);
});
D.setD1ForTest(null);
console.log("plans: ผ่านทั้งหมด");
