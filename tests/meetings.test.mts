// บันทึกประชุม (8/12/2026): สิทธิ์สร้าง · แจ้งเตือน · สถานะงาน · งานของฉัน · เลยกำหนด → งานต้องตาม + admin_office.team_follow — รัน: npx tsx tests/meetings.test.mts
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
const M = await import("../src/lib/meetings-service");
const { meetingTaskRows } = await import("../src/lib/meetings");
const PA = await import("../src/lib/perf-admin");
const { todosOf } = await import("../src/lib/notify-service");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };
const SUPER = "admin@example.com", OFFICE = "office@example.com", A = "a@example.com", B = "b@example.com";
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
for (const [email, name, role] of [[OFFICE, "ออฟฟิศ", "ae"], [A, "เอ", "production"], [B, "บี", "ae"]]) await saveUser({ email, display_name: name, role, active: true } as never, SUPER);
await savePositions(OFFICE, ["admin_office"], SUPER);
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;
const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const addD = (n: number) => new Date(Date.parse(today) + n * 864e5).toISOString().slice(0, 10);
let saved: Awaited<ReturnType<typeof M.saveMeeting>>["meeting"];

await t("สร้างได้เฉพาะ Admin office / Super Admin · ตรวจข้อมูล", async () => {
  await fails(M.saveMeeting({ title: "x", meeting_date: today, attendees: [A], tasks: [] }, { email: B, role: "ae" }), "FORBIDDEN");
  await fails(M.saveMeeting({ title: "", meeting_date: "", attendees: [], tasks: [{ assignee: "nobody@x.com", what: "" }] }, { email: OFFICE, role: "ae" }), "VALIDATION");
  assert.equal((await M.listMeetings({ email: OFFICE, role: "ae" })).canManage, true); assert.equal((await M.listMeetings({ email: B, role: "ae" })).canManage, false);
});
await t("บันทึกแล้วแจ้งเตือนผู้เข้าร่วมทุกคน + คนรับผิดชอบแต่ละงาน (ไม่แจ้งคนบันทึกเอง)", async () => {
  const r = await M.saveMeeting({ title: "ประชุมทีม", meeting_date: today, attendees: [A, B, OFFICE], decisions: "- ใช้งบ 30,000", tasks: [
    { assignee: A, what: "จองบูธ", place: "เซ็นทรัล", how: "โทรหาห้าง", due_date: addD(-3), status: "รอทำ" },
    { assignee: B, what: "ทำสไลด์", due_date: addD(5) },
  ] }, { email: OFFICE, role: "ae" });
  saved = r.meeting;
  const n = await notifs();
  assert.equal(n.filter((x) => x.kind === "meeting").map((x) => x.user_email).sort().join(), [A, B].sort().join(), "ผู้เข้าร่วม (ยกเว้นคนบันทึก)");
  assert.deepEqual(n.filter((x) => x.kind === "assign").map((x) => x.user_email).sort(), [A, B].sort());
  assert.equal(r.meeting.tasks.length, 2); assert.equal(r.meeting.tasks[0].place, "เซ็นทรัล");
});
await t("แก้ไข: แจ้งเฉพาะผู้เข้าร่วมใหม่ / งานใหม่ / เปลี่ยนคนรับผิดชอบ · ข้อมูลเก่า → STALE", async () => {
  const before = (await notifs()).length;
  const tasks = saved.tasks.map((x) => ({ ...x })); tasks[1].assignee = A;
  const r = await M.saveMeeting({ ...saved, tasks, attendees: [A, B, OFFICE, SUPER], updated_at_seen: saved.updated_at }, { email: OFFICE, role: "ae" });
  const fresh = (await notifs()).slice(before);
  assert.deepEqual(fresh.map((x) => `${x.kind}:${x.user_email}`).sort(), [`assign:${A}`, `meeting:${SUPER}`].sort());
  assert.equal(r.meeting.tasks[0].task_id, saved.tasks[0].task_id, "งานเดิมเก็บรหัสเดิม");
  await fails(M.saveMeeting({ ...saved, updated_at_seen: "old" }, { email: OFFICE, role: "ae" }), "STALE");
  saved = r.meeting;
});
await t("สถานะงาน: คนรับผิดชอบเปลี่ยนได้ · คนอื่นไม่ได้ · เสร็จ = บันทึกวันที่เสร็จ · งานของฉันในหน้าแรก", async () => {
  const [t1, t2] = saved.tasks;
  await fails(M.setTaskStatus(t1.task_id, "กำลังทำ", { email: B, role: "ae" }), "FORBIDDEN");
  assert.equal((await M.setTaskStatus(t1.task_id, "กำลังทำ", { email: A, role: "production" })).task.status, "กำลังทำ");
  const mine = await M.myMeetingTasks(A); assert.deepEqual(mine.map((x) => x.what), ["จองบูธ", "ทำสไลด์"], "เรียงตามกำหนดเสร็จ");
  const d = await M.setTaskStatus(t2.task_id, "เสร็จ", { email: A, role: "production" }); assert.equal(d.task.done_day, today);
  assert.deepEqual((await M.myMeetingTasks(A)).map((x) => x.what), ["จองบูธ"], "งานที่เสร็จแล้วไม่แสดง");
});
await t("เลยกำหนดยังไม่เสร็จ → งานต้องตาม (team) + นับใน admin_office.team_follow · ปรากฏในงานที่ต้องทำของคนรับผิดชอบ", async () => {
  const tb = await S.readTabs(["MEETINGS", "MEETING_TASKS", "APP_USERS"]);
  const rows = meetingTaskRows(tb.MEETINGS.rows, tb.MEETING_TASKS.rows, tb.APP_USERS.rows);
  const base = { today, holidays: new Set<string>(), docs: [], payments: [], cards: [], waits: [], history: [], members: [], leads: [], devs: [], followups: [], logs: [], meetingTasks: rows };
  const list = PA.followList(base);
  const it = list.find((x) => x.ref.startsWith("meeting|"))!; assert.ok(it, "มีในงานต้องตาม"); assert.equal(it.owner, "เอ"); assert.ok(it.title.includes("จองบูธ") && it.title.includes("ประชุมทีม"));
  const a = PA.computeAdmin({ ...base, month: it.deadline.slice(0, 7), today: addD(10) });
  assert.match(a.detail["admin_office.team_follow"], /0\/1/, "หมดเวลาตามแล้วยังไม่กดตาม = นับ 0/1");
  const td = todosOf({ me: A, myName: "เอ", today, leads: [], devs: [], cards: [], isProduction: false, meetingTasks: rows });
  assert.ok(td.some((x) => x.group === "งานจากประชุม" && x.text.includes("จองบูธ") && x.tone === "red"));
  assert.ok(!td.some((x) => x.text.includes("ทำสไลด์")), "งานที่เสร็จแล้วไม่ขึ้น");
});
await t("ลบบันทึก: เฉพาะคนสร้างได้ · ลบงานไปด้วย", async () => {
  await fails(M.deleteMeeting(saved.meeting_id, { email: A, role: "production" }), "FORBIDDEN");
  await M.deleteMeeting(saved.meeting_id, { email: SUPER, role: "super_admin" });
  assert.equal((await S.readTabs(["MEETING_TASKS"])).MEETING_TASKS.rows.length, 0);
});
console.log("meetings: ผ่านทั้งหมด");
