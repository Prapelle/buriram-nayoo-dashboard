// รับนัดจาก LILY (ระบบทีม เฟส 5C, 10/12/2026): คีย์ · request_id ซ้ำ · ชื่อที่ไม่รู้จัก · แจ้งเตือนเหมือนสร้างในแดชบอร์ด · GET รายวัน — รัน: npx tsx tests/lily-external.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const BOSS = "jsuparkit@gmail.com";
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: BOSS });
install("SHEET");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const S = await import("../src/lib/sheets");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const { savePositions } = await import("../src/lib/perf-service");
const R = await import("../src/app/api/calendar/events/external/route");
const X = await import("../src/lib/calendar-external");
const C = await import("../src/lib/calendar-service");
const L = await import("../src/lib/calendar");
const { emailOfNick } = await import("../src/lib/team-nicknames");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };

await initializeSpreadsheet(BOSS);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
const SHANE = emailOfNick("คเชน")!, TON = emailOfNick("ต้นสัก")!, JAR = emailOfNick("จ๋า")!, NOOK = emailOfNick("นุ๊กนิก")!;
for (const [email, name, role] of [[SHANE, "Shane", "production"], [TON, "tonsak", "production"], [JAR, "Jar", "ae"], [NOOK, "Nooknick", "ae"]]) await saveUser({ email, display_name: name, role, active: true } as never, BOSS);
await savePositions(SHANE, ["production"], BOSS); await savePositions(TON, ["production"], BOSS); await savePositions(JAR, ["ae_buy"], BOSS); await savePositions(NOOK, ["ae_sell"], BOSS);
const KEY = "k".repeat(16) + "-lily-secret-0123";
const URL0 = "https://dash.example.com/api/calendar/events/external";
const post = (body: unknown, key: string | null = KEY) => R.POST(new Request(URL0, { method: "POST", headers: { "content-type": "application/json", ...(key ? { "x-nayoo-key": key } : {}) }, body: JSON.stringify(body) }));
const get = (q: string, key: string | null = KEY) => R.GET(new Request(`${URL0}?${q}`, { headers: key ? { "x-nayoo-key": key } : {} }));
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;
const tomorrow = L.addDays(L.todayBkk(), 1);
const base = { request_id: "draft-001", title: "ประชุมทีม Production", start_at: `${tomorrow}T10:00`, end_at: `${tomorrow}T11:00`, all_day: false, location: "ห้องประชุม", detail: "สรุปแผนเดือนหน้า", online: false, invite_google: false, visibility: "company", attendees: ["ทีม Production", "จ๋า"], created_by_email: BOSS };

await t("ไม่ตั้ง Secret / ไม่มีคีย์ / คีย์ผิด = 401 (ทั้ง POST และ GET)", async () => {
  assert.equal((await post(base)).status, 401, "ยังไม่ตั้ง NAYOO_CAL_KEY");
  process.env.NAYOO_CAL_KEY = KEY;
  assert.equal((await post(base, null)).status, 401);
  assert.equal((await post(base, KEY + "x")).status, 401);
  assert.equal((await get(`date=${tomorrow}`, "wrong")).status, 401);
  assert.equal((await get(`date=${tomorrow}`, null)).status, 401);
  process.env.NAYOO_CAL_KEY = "short"; assert.equal((await post(base, "short")).status, 401, "คีย์สั้นเกิน = ปิด");
  process.env.NAYOO_CAL_KEY = KEY;
});
await t("ชื่อที่ไม่รู้จัก: ไม่สร้างนัด และบอกว่าชื่อไหน", async () => {
  const r = await post({ ...base, request_id: "draft-x", attendees: ["คเชน", "สมศรี", "ทีมบัญชี"] });
  assert.equal(r.status, 422);
  const j = await r.json(); assert.deepEqual(j.unmatched, ["สมศรี", "ทีมบัญชี"]);
  assert.equal((await S.readTabs(["CAL_EVENTS"])).CAL_EVENTS.rows.length, 0);
});
let id = "";
await t("สร้างนัด: จับคู่ชื่อเล่น + กลุ่ม · แจ้งเตือนกระดิ่งเหมือนสร้างในแดชบอร์ด · ตอบ event_id / attendees / url · ขึ้นในปฏิทิน", async () => {
  const before = (await notifs()).length;
  const r = await post(base); assert.equal(r.status, 200);
  const j = await r.json(); id = j.event_id;
  assert.match(id, /^[a-v0-9]{26}$/);
  assert.equal(j.url, `https://dash.example.com/calendar?event=${id}`);
  assert.deepEqual(j.attendees.map((a: { email: string }) => a.email).sort(), [JAR, SHANE, TON].sort());
  assert.deepEqual([j.gcal_sync, j.meet_url], ["off", ""]);
  const n = (await notifs()).slice(before);
  assert.deepEqual(n.map((x) => x.user_email).sort(), [JAR, SHANE, TON].sort()); assert.ok(n.every((x) => x.kind === "calendar"));
  const row = (await S.readTabs(["CAL_EVENTS"])).CAL_EVENTS.rows.find((e) => e.event_id === id)!;
  assert.deepEqual([row.created_by, row.link_type, row.link_id], [BOSS, "lily", "draft-001"]);
  assert.ok((await C.calendarFeed({ email: SHANE, role: "production" }, { from: tomorrow, to: tomorrow, view: "mine" })).items.some((i) => i.id === id));
  assert.ok((await S.readTabs(["AUDIT_LOG"])).AUDIT_LOG.rows.some((a) => a.action === "cal_event_lily" && a.entity_id === id));
});
await t("ส่ง request_id ซ้ำ: ได้นัดเดิมกลับไป · ไม่สร้างซ้ำ · ไม่แจ้งเตือนซ้ำ", async () => {
  const before = (await notifs()).length;
  const r = await post({ ...base, title: "ส่งซ้ำ" }); assert.equal(r.status, 200);
  const j = await r.json(); assert.equal(j.event_id, id); assert.equal(j.duplicate, true); assert.equal(j.title, "ประชุมทีม Production");
  assert.equal((await S.readTabs(["CAL_EVENTS"])).CAL_EVENTS.rows.filter((e) => e.event_id === id).length, 1);
  assert.equal((await notifs()).length, before);
  assert.equal(await X.eventIdFor("draft-001"), id, "event_id คงที่ตาม request_id");
});
await t("ข้อมูลไม่ครบ: ไม่มี request_id / ผู้สร้างไม่อยู่ในระบบ / เวลาผิด = 422", async () => {
  assert.equal((await post({ ...base, request_id: "" })).status, 422);
  assert.equal((await post({ ...base, request_id: "d2", created_by_email: "nobody@x.com" })).status, 422);
  const r = await post({ ...base, request_id: "d3", start_at: "พรุ่งนี้สิบโมง" }); assert.equal(r.status, 422); assert.ok((await r.json()).fields.start_at);
});
await t("เวลาแบบ ISO มีโซน (Z) แปลงเป็นเวลาไทย · ทั้งวัน · กลุ่มสะกดอื่น (ทีมคอนเท้น / ทุกคน)", async () => {
  assert.equal(X.toBkk("2027-01-22T03:00:00Z", false), "2027-01-22T10:00");
  assert.equal(X.toBkk("2027-01-22T10:00:00+07:00", false), "2027-01-22T10:00");
  const us = [{ email: SHANE, name: "คเชน", role: "production", display: "Shane" }];
  assert.deepEqual(X.resolveAttendees(["ทีมคอนเท้น", "ทุกคน", "Shane", SHANE.toUpperCase()], us), { emails: [SHANE], groups: ["ทีม Production", "ทุกคน"], unmatched: [] });
  const r = await post({ ...base, request_id: "allday-1", title: "Home expo", all_day: true, start_at: "2027-01-22T00:00:00+07:00", end_at: "2027-01-23", attendees: ["ทุกคน"] });
  assert.equal(r.status, 200); const j = await r.json();
  assert.deepEqual([j.all_day, j.start_at, j.end_at], [true, "2027-01-22", "2027-01-23"]);
  assert.equal(j.attendees.length, 5, "ทุกคน = ผู้ใช้ที่แท็กได้ทั้งหมด");
});
await t("GET ?date=: นัดทั้งบริษัทของวันนั้น (ไม่รวมนัดยกเลิก · นัดเฉพาะคนที่ถูกแท็กแสดงเมื่อ for= เกี่ยวข้อง)", async () => {
  const priv = await post({ ...base, request_id: "priv-1", title: "คุยส่วนตัว", visibility: "attendees", attendees: ["คเชน"] });
  const pid = (await priv.json()).event_id;
  let r = await get(`date=${tomorrow}`); assert.equal(r.status, 200);
  let j = await r.json(); assert.deepEqual(j.events.map((e: { event_id: string }) => e.event_id), [id]);
  assert.equal(j.events[0].attendees.find((a: { email: string }) => a.email === SHANE).name, "คเชน");
  r = await get(`date=${tomorrow}&for=${encodeURIComponent(SHANE)}`); j = await r.json();
  assert.deepEqual(j.events.map((e: { event_id: string }) => e.event_id).sort(), [id, pid].sort());
  await C.cancelEvent({ email: BOSS, role: "super_admin" }, id);
  j = await (await get(`date=${tomorrow}`)).json(); assert.equal(j.events.length, 0);
  assert.equal((await get("date=2027-13-01")).status, 422);
});
console.log("lily-external: ผ่านทั้งหมด");
