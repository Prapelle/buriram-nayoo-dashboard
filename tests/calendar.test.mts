// ปฏิทินบริษัท (ระบบทีม เฟส 5A, 10/12/2026): นัด/แท็ก/แจ้งเตือน · สิทธิ์เห็น · โน้ตส่วนตัว · นัดลูกค้า Kanban · เตือนก่อนนัด — รัน: npx tsx tests/calendar.test.mts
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
const C = await import("../src/lib/calendar-service");
const L = await import("../src/lib/calendar");
const M = await import("../src/lib/meetings-service");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };

const SUPER = "admin@example.com", OFFICE = "office@example.com", A = "a@example.com", B = "b@example.com", P2 = "p2@example.com", OBS = "obs@example.com";
const sup = { email: SUPER, role: "super_admin" }, office = { email: OFFICE, role: "admin" }, va = { email: A, role: "ae" }, vb = { email: B, role: "ae" }, vp = { email: P2, role: "production" }, vo = { email: OBS, role: "observer" };
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
for (const [email, name, role] of [[OFFICE, "บุ๋ม", "admin"], [A, "เอ", "ae"], [B, "บี", "ae"], [P2, "พี", "production"], [OBS, "ดู", "observer"]]) await saveUser({ email, display_name: name, role, active: true } as never, SUPER);
await savePositions(OFFICE, ["admin_office"], SUPER); await savePositions(P2, ["production"], SUPER); await savePositions(A, ["ae_buy"], SUPER); await savePositions(B, ["ae_sell"], SUPER);
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;
const today = L.todayBkk(), d = (n: number) => L.addDays(today, n);
const range = { from: d(-5), to: d(30) };
const feed = (v: { email: string; role: string }, q: Record<string, string> = {}) => C.calendarFeed(v, { ...range, ...q });

await t("event_id: base32hex ตัวเล็ก 26 ตัว (ใช้เป็น id ของ Google Calendar ได้) · ไม่ซ้ำ", () => {
  const ids = new Set(Array.from({ length: 200 }, () => L.newEventId()));
  assert.equal(ids.size, 200); for (const id of ids) assert.match(id, /^[a-v0-9]{26}$/);
});
await t("ตรวจฟอร์ม: ไม่มีเวลาจบ = +1 ชม. · จบก่อนเริ่ม/ลิงก์ไม่ใช่ https/กลุ่มผิด = error", () => {
  const ok = L.validateEvent({ title: "ประชุม", start_at: `${d(1)}T10:00` }); assert.ok(ok.ok); if (ok.ok) assert.equal(ok.v.end_at, `${d(1)}T11:00`);
  const bad = L.validateEvent({ title: "", start_at: `${d(1)}T10:00`, end_at: `${d(1)}T09:00`, meet_url: "http://x", groups: ["ทีมลับ"] });
  assert.ok(!bad.ok); if (!bad.ok) assert.deepEqual(Object.keys(bad.errors).sort(), ["end_at", "groups", "meet_url", "title"]);
});
let evId = "";
await t("สร้างนัด + แท็กทีละคนและทั้งกลุ่ม (ทีม Production) → แจ้งเตือนทุกคนที่ถูกแท็ก (ไม่แจ้งคนสร้าง) · Observer สร้างไม่ได้", async () => {
  await fails(C.saveEvent(vo, { title: "x", start_at: `${d(1)}T10:00` }), "FORBIDDEN");
  const before = (await notifs()).length;
  const r = await C.saveEvent(va, { title: "ออกกองถ่าย", kind: "ถ่ายงาน", start_at: `${d(2)}T09:00`, end_at: `${d(2)}T12:00`, location: "หมู่บ้าน A", attendees: [B, A], groups: ["ทีม Production"], meet_url: "https://meet.google.com/abc-defg-hij" });
  evId = r.event_id; assert.match(evId, /^[a-v0-9]{26}$/);
  const n = (await notifs()).slice(before);
  assert.deepEqual(n.map((x) => x.user_email).sort(), [B, P2].sort());
  assert.ok(n.every((x) => x.kind === "calendar" && x.body.includes("https://meet.google.com/abc-defg-hij")));
  const e = await C.getEvent(vb, evId); assert.deepEqual(e.attendees.map((x) => x.email).sort(), [A, B, P2].sort()); assert.equal(e.canEdit, false);
});
await t("แก้นัด: เฉพาะคนสร้างและ Super Admin · เปลี่ยนเวลา/สถานที่ แจ้งผู้เข้าร่วมเดิม · เพิ่มคนใหม่แจ้ง ถูกแท็ก · เอาออกแจ้ง ถูกเอาออก", async () => {
  await fails(C.saveEvent(vb, { title: "แก้", start_at: `${d(2)}T09:00` }, evId), "FORBIDDEN");
  const before = (await notifs()).length;
  await C.saveEvent(va, { title: "ออกกองถ่าย", kind: "ถ่ายงาน", start_at: `${d(3)}T13:00`, end_at: `${d(3)}T15:00`, location: "หมู่บ้าน B", attendees: [A, P2, OFFICE] }, evId);
  const n = (await notifs()).slice(before).map((x) => `${x.ref_type}:${x.user_email}`).sort();
  assert.deepEqual(n, [`cal_event:${OFFICE}`, `cal_event_change:${P2}`, `cal_event_removed:${B}`].sort());
  await C.saveEvent(sup, { title: "ออกกองถ่าย (ผู้บริหารแก้)", kind: "ถ่ายงาน", start_at: `${d(3)}T13:00`, end_at: `${d(3)}T15:00`, location: "หมู่บ้าน B", attendees: [A, P2, OFFICE] }, evId);
});
let privId = "";
await t("นัด \"เฉพาะคนที่ถูกแท็ก\": คนที่ไม่ได้ถูกแท็กไม่เห็นในปฏิทินและเปิดรายละเอียดไม่ได้ · Super Admin เห็น", async () => {
  privId = (await C.saveEvent(va, { title: "คุยเรื่องเงินเดือน", start_at: `${d(4)}T10:00`, visibility: "attendees", attendees: [OFFICE] })).event_id;
  assert.ok(!(await feed(vb)).items.some((i) => i.id === privId));
  await fails(C.getEvent(vb, privId), "NOT_FOUND");
  assert.ok((await feed(office)).items.some((i) => i.id === privId));
  assert.ok((await feed(sup)).items.some((i) => i.id === privId));
  assert.ok((await feed(vb)).items.some((i) => i.id === evId), "นัดทั้งบริษัททุกคนเห็น");
});
await t("ยกเลิกนัด: แจ้งผู้เข้าร่วม · ยังอยู่ในปฏิทิน (ขีดฆ่า) ไม่ลบทิ้ง · คนอื่นยกเลิกไม่ได้", async () => {
  await fails(C.cancelEvent(vp, evId), "FORBIDDEN");
  const before = (await notifs()).length;
  await C.cancelEvent(va, evId);
  const n = (await notifs()).slice(before);
  assert.deepEqual(n.map((x) => x.user_email).sort(), [OFFICE, P2].sort()); assert.ok(n.every((x) => x.ref_type === "cal_event_cancel"));
  const it = (await feed(vp)).items.find((i) => i.id === evId)!; assert.equal(it.cancelled, true);
  await fails(C.saveEvent(va, { title: "x", start_at: `${d(3)}T13:00` }, evId), "CANCELLED");
});
let noteId = "";
await t("โน้ต: เจ้าของเขียน/แก้/ลบ · พนักงานคนอื่นไม่เห็น (รวม Admin) ทั้งปฏิทินและ API · Super Admin อ่านได้แต่แก้ไม่ได้", async () => {
  noteId = (await C.saveNote(vb, { note_date: d(1), text: "โทรตามลูกค้าบ้านเดี่ยว" })).note.note_id;
  for (const v of [va, office, vp]) {
    assert.ok(!(await feed(v)).items.some((i) => i.id === noteId), v.email);
    assert.equal((await C.myNotes(v, range.from, range.to)).notes.length, 0);
    await fails(C.saveNote(v, { note_date: d(1), text: "แก้ของคนอื่น" }, noteId), "NOT_FOUND");
    await fails(C.setNoteDone(v, noteId, true), "NOT_FOUND");
    await fails(C.deleteNote(v, noteId), "NOT_FOUND");
  }
  assert.ok((await feed(sup)).items.some((i) => i.id === noteId));
  await fails(C.saveNote(sup, { note_date: d(1), text: "แก้" }, noteId), "FORBIDDEN");
  await fails(C.setNoteDone(sup, noteId, true), "FORBIDDEN");
  await fails(C.deleteNote(sup, noteId), "FORBIDDEN");
  assert.equal((await C.setNoteDone(vb, noteId, true)).note.done, true);
  await fails(C.saveNote(vo, { note_date: d(1), text: "x" }), "FORBIDDEN");
});
await t("Super Admin \"ดูของ\" ทีละคน: เห็นปฏิทินและโน้ตของคนนั้นทั้งหมด", async () => {
  const r = await feed(sup, { as: B });
  assert.ok(r.items.some((i) => i.id === noteId));
  assert.ok(!r.items.some((i) => i.id === privId), "นัดที่ B ไม่ได้เกี่ยวข้องไม่ขึ้น");
  assert.ok(r.people.length > 0);
  assert.equal((await feed(vb, { as: A })).items.some((i) => i.layer === "note" && i.id !== noteId), false, "คนทั่วไปใช้ as ไม่ได้");
  assert.deepEqual((await feed(vb)).people, [], "รายชื่อ ดูของ เฉพาะ Super Admin");
});
await t("แชร์โน้ต (11/12/2026): เฉพาะฉัน / คนที่เลือก / ทั้งบริษัท · คนที่ถูกแชร์เห็นใน ของฉัน และได้แจ้งเตือนครั้งเดียว · แก้ได้เฉพาะเจ้าของ", async () => {
  const has = async (v: { email: string; role: string }, id: string, q: Record<string, string> = {}) => (await feed(v, q)).items.some((i) => i.id === id);
  // คนที่เลือก: A เห็น (รวม ของฉัน) · P2 / Admin ไม่เห็น · Super Admin เห็น
  const before = (await notifs()).length;
  const n = (await C.saveNote(vb, { note_date: d(2), text: "เตรียมเอกสารลูกค้าร่วมกัน", visibility: "people", shared_with: [A.toUpperCase(), B] })).note;
  assert.equal(n.visibility, "people"); assert.deepEqual(n.shared_with, [A], "ไม่นับตัวเอง · ตัวพิมพ์เล็ก");
  assert.ok(await has(va, n.note_id)); assert.ok(await has(va, n.note_id, { view: "mine" }));
  assert.equal(await has(vp, n.note_id), false); assert.equal(await has(office, n.note_id), false); assert.ok(await has(sup, n.note_id));
  const item = (await feed(va)).items.find((i) => i.id === n.note_id)!;
  assert.equal(item.meta?.owner, B); assert.match(item.sub ?? "", /โน้ตของ/);
  const sent = (await notifs()).slice(before).filter((x) => x.ref_id === n.note_id);
  assert.deepEqual(sent.map((x) => x.user_email), [A], "แจ้งเฉพาะคนที่ถูกแชร์");
  // คนที่ถูกแชร์แก้/ติ๊ก/ลบไม่ได้
  await fails(C.saveNote(va, { note_date: d(2), text: "แก้" }, n.note_id), "NOT_FOUND");
  await fails(C.setNoteDone(va, n.note_id, true), "NOT_FOUND");
  await fails(C.deleteNote(va, n.note_id), "NOT_FOUND");
  // แก้ซ้ำ (เพิ่ม P2) แจ้งเฉพาะคนใหม่
  const b2 = (await notifs()).length;
  await C.saveNote(vb, { note_date: d(2), text: "เตรียมเอกสารลูกค้าร่วมกัน", visibility: "people", shared_with: [A, P2] }, n.note_id);
  assert.deepEqual((await notifs()).slice(b2).filter((x) => x.ref_id === n.note_id).map((x) => x.user_email), [P2]);
  assert.ok(await has(vp, n.note_id));
  // ทั้งบริษัท: ทุกคนเห็น (Observer ด้วย) แต่ไม่นับเป็น ของฉัน · ไม่แจ้งเตือน
  const b3 = (await notifs()).length;
  await C.saveNote(vb, { note_date: d(2), text: "ออฟฟิศปิดบ่ายวันนี้", visibility: "company" }, n.note_id);
  for (const v of [va, vp, office, vo]) assert.ok(await has(v, n.note_id), v.email);
  assert.equal(await has(vp, n.note_id, { view: "mine" }), false);
  assert.equal((await notifs()).length, b3);
  // กลับเป็นเฉพาะฉัน: คนอื่นไม่เห็น
  await C.saveNote(vb, { note_date: d(2), text: "ส่วนตัว" }, n.note_id);
  assert.equal(await has(va, n.note_id), false); assert.equal(await has(vp, n.note_id), false);
  // ตรวจข้อมูล: คนที่เลือกต้องมีอย่างน้อย 1 · แชร์ให้คนที่ไม่ใช่ผู้ใช้ / Observer ไม่ได้
  await fails(C.saveNote(vb, { note_date: d(2), text: "x", visibility: "people", shared_with: [] }), "VALIDATION");
  await fails(C.saveNote(vb, { note_date: d(2), text: "x", visibility: "people", shared_with: ["nobody@example.com"] }), "VALIDATION");
  await fails(C.saveNote(vb, { note_date: d(2), text: "x", visibility: "people", shared_with: [OBS] }), "VALIDATION");
  // audit ไม่มีข้อความโน้ต
  const au = (await S.readTabs(["AUDIT_LOG"])).AUDIT_LOG.rows.filter((r) => r.entity_id === n.note_id);
  assert.ok(au.length >= 4 && au.every((r) => !JSON.stringify(r).includes("เตรียมเอกสาร")), "audit ไม่เก็บข้อความ");
});
await t("โน้ตจาก Production Calendar (source=production) ใช้ตารางเดียวกัน ขึ้นในปฏิทินบริษัท ไม่เกิดข้อมูลซ้ำ", async () => {
  const n = (await C.saveNote(vp, { note_date: d(2), text: "เตรียมไฟถ่ายงาน" }, undefined, "production")).note;
  assert.ok((await feed(vp)).items.some((i) => i.id === n.note_id && i.layer === "note"));
  assert.ok((await C.myNotes(vp, range.from, range.to)).notes.some((x) => x.note_id === n.note_id));
  assert.equal((await S.readTabs(["CAL_NOTES"])).CAL_NOTES.rows.filter((x) => x.text === "เตรียมไฟถ่ายงาน").length, 1);
});
await t("นัดลูกค้า Kanban (วันติดต่อครั้งถัดไป): ขึ้นใน ของฉัน ของเจ้าของการ์ด · ฝ่ายอื่นไม่เห็นชื่อลูกค้า · Super Admin เห็น", async () => {
  const LH = (await S.readTabs(["LEADS"])).LEADS.headers, DH = (await S.readTabs(["DEVELOPERS"])).DEVELOPERS.headers;
  await S.appendRows("LEADS", [S.toRow(LH, { lead_id: "L1", lead_code: "LD-1", customer_name: "คุณสมชาย ลับมาก", need: "ซื้อ", call_status: "ติดต่อได้แล้ว", staff: "เอ", next_follow_up_at: d(1) })]);
  await S.appendRows("DEVELOPERS", [S.toRow(DH, { developer_id: "D1", company_name: "บ้านสวยจำกัด", staff: "บี", status: "มีแผนเข้าพบ", next_follow_up_at: d(2), kind: "home_builder" })]);
  const mine = await feed(va, { view: "mine", layers: "client" });
  assert.deepEqual(mine.items.map((i) => i.title), ["คุณสมชาย ลับมาก"]); assert.equal(mine.items[0].mine, true);
  for (const v of [vb, office, vp]) assert.ok(!JSON.stringify((await feed(v)).items).includes("คุณสมชาย"), v.email);
  assert.ok((await feed(vb, { layers: "client" })).items.some((i) => i.title === "บ้านสวยจำกัด"));
  assert.equal((await feed(sup, { layers: "client" })).items.length, 2);
});
await t("งานจากประชุม: ทุกคนเห็น · ของฉัน = งานที่ฉันเป็น assignee · ตัวกรองชั้น (layers)", async () => {
  await M.saveMeeting({ title: "ประชุมทีม", meeting_date: today, attendees: [A, B], tasks: [{ assignee: B, what: "ทำสไลด์", due_date: d(3) }] }, sup);
  assert.ok((await feed(va, { layers: "meeting" })).items.some((i) => i.title === "ทำสไลด์"));
  assert.equal((await feed(va, { layers: "meeting", view: "mine" })).items.length, 0);
  assert.equal((await feed(vb, { layers: "meeting", view: "mine" })).items.length, 1);
  assert.ok((await feed(vb, { layers: "meeting" })).items.every((i) => i.layer === "meeting"));
  await fails(C.calendarFeed(vb, { from: d(0), to: d(200) }), "VALIDATION");
});
await t("เตือนก่อนนัด: 08:00 ของวันนัด + ก่อนเริ่มตามนาทีที่ตั้ง · ไม่ส่งซ้ำ · นัดยกเลิกไม่เตือน", () => {
  const day = "2027-01-22", ev = { event_id: "e1", start_at: `${day}T10:00`, end_at: `${day}T11:00`, all_day: "n", status: "active", remind_minutes: "60" };
  const att = [{ event_id: "e1", user_email: A }];
  const at = (hm: string) => L.bkkMs(`${day}T${hm}`);
  assert.deepEqual(L.dueReminders(at("07:45"), [ev], att), []);
  assert.deepEqual(L.dueReminders(at("08:00"), [ev], att).map((r) => r.type), ["morning"]);
  assert.deepEqual(L.dueReminders(at("09:00"), [ev], [{ ...att[0], remind_morning_at: "x" }]).map((r) => r.type), ["before"]);
  assert.deepEqual(L.dueReminders(at("09:15"), [ev], [{ ...att[0], remind_morning_at: "x", remind_before_at: "y" }]), []);
  assert.deepEqual(L.dueReminders(at("10:00"), [ev], att), [], "เริ่มแล้วไม่เตือน");
  assert.deepEqual(L.dueReminders(at("09:00"), [{ ...ev, status: "cancelled" }], att), []);
  assert.deepEqual(L.dueReminders(at("08:30"), [{ ...ev, all_day: "y", start_at: day, end_at: day }], att).map((r) => r.type), ["morning"]);
});
await t("cron เตือน: ส่งแล้วบันทึกเวลา ไม่ส่งซ้ำรอบถัดไป · โน้ตที่ตั้งเวลาเตือนแจ้งเจ้าของ", async () => {
  const id = (await C.saveEvent(va, { title: "ประชุมเช้า", start_at: `${d(1)}T10:00`, end_at: `${d(1)}T11:00`, attendees: [B] })).event_id;
  await C.saveNote(vb, { note_date: d(1), text: "ส่งใบเสนอราคา", remind_at: `${d(1)}T09:30` });
  const now = L.bkkMs(`${d(1)}T09:30`);
  const before = (await notifs()).length;
  const r1 = await C.runCalendarReminders(now);
  const n = (await notifs()).slice(before);
  assert.ok(n.some((x) => x.user_email === B && x.ref_type === "cal_remind_morning" && x.ref_id === id));
  assert.ok(n.some((x) => x.user_email === B && x.ref_type === "cal_remind_before" && x.ref_id === id));
  assert.ok(n.some((x) => x.user_email === B && x.ref_type === "cal_note" && x.title.includes("ส่งใบเสนอราคา")));
  assert.ok((r1 as { reminders: number }).reminders >= 2);
  const r2 = await C.runCalendarReminders(now + 15 * 60e3);
  assert.equal((r2 as { reminders: number }).reminders, 0); assert.equal((r2 as { notes: number }).notes, 0);
  // เลื่อนนัด = เตือนใหม่
  await C.saveEvent(va, { title: "ประชุมเช้า", start_at: `${d(1)}T11:00`, end_at: `${d(1)}T12:00`, attendees: [B] }, id);
  assert.ok(((await C.runCalendarReminders(L.bkkMs(`${d(1)}T10:15`))) as { reminders: number }).reminders >= 1);
});
await t("อีเวนต์บริษัท: ใส่วันจัดงานใน ตั้งค่า → อีเวนต์ แล้วขึ้นในปฏิทินของทุกคน (ปฏิทินรวมและของฉัน) · ไม่มีวัน/เอาออกจากรายการ = ไม่ขึ้น", async () => {
  const A2 = await import("../src/lib/account-service");
  await A2.saveEvents(["Home expo 2570", "Top deal 2570"], SUPER);
  await fails(A2.saveEventDetail({ name: "Home expo 2570", start: d(10), end: d(9) }, SUPER), "VALIDATION");
  await fails(A2.saveEventDetail({ name: "งานที่ไม่มี", start: d(10) }, SUPER), "NOT_FOUND");
  await A2.saveEventDetail({ name: "Home expo 2570", start: d(10), end: d(12), location: "เซ็นทรัลบุรีรัมย์" }, SUPER);
  const ev = (await A2.listEvents()).events.find((e) => e.name === "Home expo 2570")!;
  assert.deepEqual([ev.start, ev.end, ev.location], [d(10), d(12), "เซ็นทรัลบุรีรัมย์"]);
  for (const v of [vb, vo, office]) for (const view of ["all", "mine"]) {
    const items = (await feed(v, { view })).items.filter((i) => i.layer === "company");
    assert.deepEqual(items.map((i) => [i.title, i.start, i.end]), [["Home expo 2570", d(10), d(12)]], `${v.email} ${view}`);
  }
  await A2.saveEvents(["Top deal 2570"], SUPER);
  assert.equal((await feed(vb)).items.filter((i) => i.layer === "company").length, 0, "เอาออกจากรายการแล้วไม่ขึ้น");
  await A2.saveEvents(["Top deal 2570", "Home expo 2570"], SUPER);
  assert.equal((await A2.listEvents()).events.find((e) => e.name === "Home expo 2570")!.start, d(10), "ใส่ชื่อกลับเข้ารายการ = วันจัดงานเดิมกลับมา");
  assert.equal((await feed(vb)).items.filter((i) => i.layer === "company").length, 1);
});
await t("เวลาเตือนแสดงเป็นชั่วโมงกับนาที (1440 → 24 ชั่วโมง)", () => {
  assert.equal(L.minutesText(15), "15 นาที"); assert.equal(L.minutesText(60), "1 ชั่วโมง"); assert.equal(L.minutesText(90), "1 ชั่วโมง 30 นาที"); assert.equal(L.minutesText(1440), "24 ชั่วโมง");
});
console.log("calendar: ผ่านทั้งหมด");
