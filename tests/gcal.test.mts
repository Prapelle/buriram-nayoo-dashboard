// Google Calendar + ลิงก์ Meet จากบัญชีบริษัท (ระบบทีม เฟส 5B, 10/12/2026) — mock fetch ของ Google · รัน: npx tsx tests/gcal.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com" });
install("SHEET");

// ── Google จำลอง: เก็บนัดตาม id · POST id ซ้ำ = 409 · down = 503 ──
const SECRET_REFRESH = "1//refresh-SECRET-xyz", ACCESS = "ya29.ACCESS-SECRET";
const store = new Map<string, Record<string, unknown>>();
const calls: { method: string; url: string; body: Record<string, unknown> | null }[] = [];
let down = false, tokenCalls = 0;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  // ส่งต่อให้ Sheets จำลอง ยกเว้น Calendar API และการแลก refresh token (OAuth ของบัญชีบริษัท)
  const isRefresh = url.startsWith("https://oauth2.googleapis.com/token") && String(init?.body ?? "").includes("grant_type=refresh_token");
  if (!url.startsWith("https://www.googleapis.com/calendar/") && !isRefresh) return realFetch(input, init);
  const method = init?.method ?? "GET";
  const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
  if (url.startsWith("https://oauth2.googleapis.com/token")) { tokenCalls++; const p = new URLSearchParams(String(init?.body)); assert.equal(p.get("refresh_token"), SECRET_REFRESH); return json(200, { access_token: ACCESS, expires_in: 3600 }); }
  const body = init?.body ? JSON.parse(String(init.body)) as Record<string, unknown> : null;
  calls.push({ method, url, body });
  if (down) return json(503, { error: { message: "backend error" } });
  assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${ACCESS}`);
  const m = url.match(/\/events(?:\/([^?]+))?\?/), id = m?.[1] ? decodeURIComponent(m[1]) : String(body?.id ?? "");
  const withMeet = (ev: Record<string, unknown>) => ((ev.conferenceData as { createRequest?: unknown } | undefined)?.createRequest ? { ...ev, hangoutLink: `https://meet.google.com/${id.slice(0, 3)}-${id.slice(3, 7)}-${id.slice(7, 10)}` } : ev);
  if (method === "POST") { if (store.has(id)) return json(409, { error: { message: "The requested identifier already exists." } }); const ev = withMeet({ ...body, status: "confirmed" }); store.set(id, ev); return json(200, ev); }
  if (method === "PATCH") { if (!store.has(id)) return json(404, { error: { message: "Not Found" } }); const ev = withMeet({ ...store.get(id), ...body }); store.set(id, ev); return json(200, { id, ...ev }); }
  return json(400, {});
}) as typeof fetch;
// จับ log ทั้งหมด (ตรวจว่าไม่มี token / secret หลุด)
const logs: string[] = [];
for (const k of ["log", "error", "warn", "info"] as const) { const o = console[k]; console[k] = (...a: unknown[]) => { logs.push(a.map(String).join(" ")); o.apply(console, a as []); }; }

const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const S = await import("../src/lib/sheets");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const C = await import("../src/lib/calendar-service");
const G = await import("../src/lib/gcal");
const L = await import("../src/lib/calendar");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };

const SUPER = "admin@example.com", A = "a@example.com", B = "b@example.com";
const va = { email: A, role: "ae" }, vb = { email: B, role: "ae" };
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
for (const [email, name, role] of [[A, "เอ", "ae"], [B, "บี", "ae"]]) await saveUser({ email, display_name: name, role, active: true } as never, SUPER);
const d = (n: number) => L.addDays(L.todayBkk(), n);
const evRow = async (id: string) => (await S.readTabs(["CAL_EVENTS"])).CAL_EVENTS.rows.find((e) => e.event_id === id)!;
const notifs = async () => (await S.readTabs(["NOTIFICATIONS"])).NOTIFICATIONS.rows;

await t("ไม่มี Secret: ปิดฟีเจอร์เงียบ ๆ · ฟอร์มไม่แสดงช่องติ๊ก (gcalEnabled=false) · ติ๊กมาก็ไม่เรียก Google · ปฏิทินใช้งานได้ครบ", async () => {
  assert.equal(G.gcalEnabled(), false);
  assert.equal((await C.calendarFeed(va, { from: d(0), to: d(5) })).gcalEnabled, false);
  const r = await C.saveEvent(va, { title: "ไม่มี Google", start_at: `${d(1)}T10:00`, attendees: [B], invite_google: true, online: true });
  assert.equal(r.gcal_sync, "off"); assert.equal(calls.length, 0);
  assert.deepEqual([(await evRow(r.event_id)).gcal_sync, (await evRow(r.event_id)).online], ["off", "n"]);
});

Object.assign(process.env, { GCAL_CLIENT_ID: "cid.apps.googleusercontent.com", GCAL_CLIENT_SECRET: "GOCSPX-SECRET", GCAL_REFRESH_TOKEN: SECRET_REFRESH });
let evId = "";
await t("มี Secret: สร้างนัดออนไลน์ → สร้างใน Google ด้วย event_id เดิม · ได้ลิงก์ Meet · เชิญคนที่ถูกแท็กด้วยอีเมลล็อกอิน · แนบลิงก์ในกระดิ่ง", async () => {
  assert.equal(G.gcalEnabled(), true);
  const before = (await notifs()).length;
  const r = await C.saveEvent(va, { title: "ประชุมทีมออนไลน์", start_at: `${d(1)}T10:00`, end_at: `${d(1)}T11:00`, location: "ออนไลน์", attendees: [B, A], invite_google: true, online: true });
  evId = r.event_id;
  assert.equal(r.gcal_sync, "ok"); assert.match(r.meet_url, /^https:\/\/meet\.google\.com\//);
  const c = calls.at(-1)!; const q = new URL(c.url).searchParams;
  assert.equal(c.method, "POST"); assert.equal(c.body!.id, evId);
  assert.deepEqual([q.get("conferenceDataVersion"), q.get("sendUpdates")], ["1", "all"]);
  assert.equal(c.body!.guestsCanModify, false);
  assert.deepEqual(c.body!.start, { dateTime: `${d(1)}T10:00:00`, timeZone: "Asia/Bangkok" });
  assert.deepEqual((c.body!.attendees as { email: string }[]).map((x) => x.email).sort(), [A, B]);
  assert.equal((c.body!.conferenceData as { createRequest: { requestId: string } }).createRequest.requestId, evId);
  const row = await evRow(evId);
  assert.deepEqual([row.gcal_sync, row.gcal_event_id, row.online, row.meet_url], ["ok", evId, "y", r.meet_url]);
  assert.ok((await notifs()).slice(before).some((n) => n.user_email === B && n.body.includes(r.meet_url)), "ลิงก์ Meet อยู่ในแจ้งเตือนกระดิ่ง");
  assert.equal((await C.getEvent(vb, evId)).event.meet_url, r.meet_url);
});
await t("แก้วันเวลา / ผู้เข้าร่วม → PATCH ใน Google (sendUpdates=all · conferenceDataVersion=1) · ไม่สร้างใหม่", async () => {
  const n = calls.length;
  await C.saveEvent(va, { title: "ประชุมทีมออนไลน์", start_at: `${d(2)}T14:00`, end_at: `${d(2)}T15:00`, location: "ออนไลน์", attendees: [B], invite_google: true, online: true }, evId);
  const c = calls.slice(n);
  assert.deepEqual(c.map((x) => x.method), ["PATCH"]);
  const q = new URL(c[0].url).searchParams;
  assert.deepEqual([q.get("sendUpdates"), q.get("conferenceDataVersion")], ["all", "1"]);
  assert.deepEqual((store.get(evId)!.start as { dateTime: string }).dateTime, `${d(2)}T14:00:00`);
  assert.deepEqual((store.get(evId)!.attendees as { email: string }[]).map((x) => x.email), [B]);
  assert.equal(store.size, 1);
});
await t("กดบันทึกซ้ำ / cron ลองซ้ำ ไม่เกิดนัดซ้ำใน Google (id เดิม → 409 → แก้แทน)", async () => {
  const before = store.size;
  const r = await G.insertEvent({ id: evId, title: "ซ้ำ", allDay: false, start: `${d(2)}T14:00`, end: `${d(2)}T15:00`, attendees: [], online: true });
  assert.equal(r.id, evId); assert.equal(store.size, before);
  assert.deepEqual(calls.slice(-2).map((x) => x.method), ["POST", "PATCH"]);
  await C.retryGoogle(va, evId);
  assert.equal(store.size, before);
});
await t("ยกเลิกนัด → ตั้ง status cancelled ใน Google ด้วย (sendUpdates=all)", async () => {
  await C.cancelEvent(va, evId);
  assert.equal(store.get(evId)!.status, "cancelled");
  assert.equal(new URL(calls.at(-1)!.url).searchParams.get("sendUpdates"), "all");
  assert.equal((await evRow(evId)).status, "cancelled");
});
let failedId = "";
await t("Google ล่ม: นัดยังบันทึกได้ · gcal_sync=failed (ป้าย \"ยังไม่ได้ส่งเชิญ\") · ลิงก์ที่วางเองใช้ได้เสมอ · กลับมาแล้ว cron ลองซ้ำสำเร็จ", async () => {
  down = true;
  const r = await C.saveEvent(va, { title: "นัดตอน Google ล่ม", all_day: true, start_at: d(3), end_at: d(4), attendees: [B], invite_google: true, meet_url: "https://meet.google.com/aaa-bbbb-ccc" });
  failedId = r.event_id;
  assert.equal(r.gcal_sync, "failed");
  const row = await evRow(failedId);
  assert.deepEqual([row.status, row.gcal_sync, row.meet_url], ["active", "failed", "https://meet.google.com/aaa-bbbb-ccc"]);
  assert.equal((await C.getEvent(vb, failedId)).event.gcal_sync, "failed");
  down = false;
  const cr = await C.retryFailedGoogle();
  assert.deepEqual(cr, { retried: 1, ok: 1 });
  assert.equal((await evRow(failedId)).gcal_sync, "ok");
  const g = store.get(failedId)!;
  assert.deepEqual([g.start, g.end], [{ date: d(3) }, { date: d(5) }], "ทั้งวัน: วันจบใน Google ไม่นับรวม (+1 วัน)");
  assert.ok(String(g.description).includes("https://meet.google.com/aaa-bbbb-ccc"), "ลิงก์ที่วางเองอยู่ในรายละเอียดนัด");
  assert.deepEqual(await C.retryFailedGoogle(), { retried: 0, ok: 0 }, "สำเร็จแล้วไม่ลองซ้ำ");
});
await t("เลิกติ๊กส่งเชิญ → ยกเลิกนัดใน Google · ปุ่มลองใหม่เฉพาะคนสร้าง/ผู้บริหาร", async () => {
  await C.saveEvent(va, { title: "นัดตอน Google ล่ม", all_day: true, start_at: d(3), end_at: d(4), attendees: [B], invite_google: false }, failedId);
  assert.equal(store.get(failedId)!.status, "cancelled"); assert.equal((await evRow(failedId)).gcal_sync, "off");
  try { await C.retryGoogle(vb, failedId); assert.fail("ควรถูกปฏิเสธ"); } catch (e) { assert.equal((e as { code?: string }).code, "FORBIDDEN"); }
});
await t("access token แคชในหน่วยความจำ (แลกครั้งเดียว) · ไม่มี token / secret ใน log", async () => {
  assert.equal(tokenCalls, 1);
  const all = logs.join("\n");
  for (const s of [SECRET_REFRESH, ACCESS, "GOCSPX-SECRET"]) assert.ok(!all.includes(s), `log มี ${s.slice(0, 6)}…`);
  G.resetGcalToken();
});
console.log("gcal: ผ่านทั้งหมด");
