// แท็ก CRC + ส่งโพสต์ไป crc-marketing-dashboard (30/11/2026) · รัน: npx tsx tests/crc-sync.test.mts
import { generateKeyPairSync, createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com" });
install("SHEET");
const C = await import("../src/lib/content");
const CS = await import("../src/lib/content-service");
const X = await import("../src/lib/crc-sync");
const XS = await import("../src/lib/crc-sync-schema");
const G = await import("../src/lib/d1-groups");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const ADMIN = "admin@example.com", SECRET = "s".repeat(40);

await t("แท็ก CRC กับ งานขาย เลือกพร้อมกันไม่ได้ · ตาราง CRC_SYNC อยู่บน D1", () => {
  const v = C.validateCard({ title: "x", sales_tag: true, crc_tag: true });
  assert.equal(v.ok, false); assert.match((v as { errors: Record<string, string> }).errors.crc_tag, /อย่างเดียว/);
  assert.equal((C.validateCard({ title: "x", crc_tag: true }) as { value: { crc_tag: boolean } }).value.crc_tag, true);
  assert.ok(C.CARD_COLUMNS.includes("crc_tag") && G.NATIVE_TABS.includes(XS.CRC_SYNC_TAB));
});
await t("ส่วนต่าง: เฉพาะ CRC + PUBLISHED + มี Post ID · เปลี่ยนข้อมูล = ส่งใหม่ · ไม่สั่งลบที่ CRC (CRC เก็บข้อมูลเอง)", () => {
  const base = { crc_tag: "TRUE", stage: "PUBLISHED", post_id: "P1", title: "A", card_code: "CT-0001", published_at: "2026-11-29T20:00:00Z", planned_date: "" };
  const want = X.desiredPosts([{ ...base, card_id: "1" }, { ...base, card_id: "2", post_id: "" }, { ...base, card_id: "3", stage: "SCHEDULED" }, { ...base, card_id: "4", crc_tag: "" }]);
  assert.deepEqual(want.map((p) => p.card_id), ["1"]); assert.equal(want[0].published_date, "2026-11-30", "วันที่ตามเวลาไทย");
  const sent = [{ card_id: "1", post_id: "P1", hash: JSON.stringify(["CT-0001", "P1", "A", "2026-11-30"]) }, { card_id: "9", post_id: "P9", hash: "x" }];
  assert.deepEqual(X.diffPosts(want, sent), { upsert: [], remove: [] });
  const d = X.diffPosts([{ ...want[0], post_id: "P2" }], sent);
  assert.equal(d.upsert.length, 1); assert.deepEqual(d.remove, []);
});
await t("ยังไม่ตั้งค่า CRC_SYNC_URL / รหัสลับสั้นเกิน / ไม่ใช่ https → ไม่ส่ง", async () => {
  assert.equal((await X.syncCrcPosts()).status, "off");
  Object.assign(process.env, { CRC_SYNC_URL: "http://crc.example", CRC_SYNC_SECRET: SECRET }); assert.equal(X.crcConfig(), null);
  Object.assign(process.env, { CRC_SYNC_URL: "https://crc.example/", CRC_SYNC_SECRET: "short" }); assert.equal(X.crcConfig(), null);
  process.env.CRC_SYNC_SECRET = SECRET; assert.deepEqual(X.crcConfig(), { url: "https://crc.example", secret: SECRET });
});

await initializeSpreadsheet(ADMIN);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
type Call = { url: string; body: { upsert: X.CrcPost[]; remove: { card_id: string; post_id: string }[] }; ts: string; sig: string };
const calls: Call[] = []; let down = false;
X.setCrcFetchForTest(async (url, init) => {
  const h = init.headers as Record<string, string>, body = String(init.body);
  calls.push({ url, body: JSON.parse(body), ts: h["x-nayoo-timestamp"], sig: h["x-nayoo-signature"] });
  return down ? new Response("down", { status: 503 }) : new Response('{"ok":true}', { status: 200 });
});
const last = () => calls[calls.length - 1];

const card = await CS.saveCard({ title: "รีวิวเหล็ก CRC", content_type: "Knowledge", crc_tag: true, members: [] }, ADMIN);
const id = card.card_id as string;
const cur = async () => (await CS.getBoard()).cards.find((c) => c.card_id === id)!;

await t("สร้างการ์ด CRC (ยังไม่ PUBLISHED) → ไม่ส่ง · ลาก PUBLISHED แต่ไม่มี Post ID → ยังไม่ส่ง (ลากได้)", async () => {
  assert.equal(calls.length, 0);
  await CS.moveCard(id, "PUBLISHED", ADMIN);
  assert.equal((await cur()).stage, "PUBLISHED"); assert.equal(calls.length, 0);
});
await t("ใส่ Post ID → ส่งทันที: Post ID · ชื่องาน · วันที่ลง · รหัสการ์ด · ลายเซ็น HMAC ถูกต้อง", async () => {
  const c = await cur();
  await CS.saveCard({ ...c, crc_tag: true, post_id: "111_222", members: [], updated_at_seen: c.updated_at }, ADMIN, id);
  assert.equal(calls.length, 1); assert.equal(last().url, "https://crc.example/api/integrations/nayoo-posts");
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  assert.deepEqual(last().body.upsert, [{ card_id: id, card_code: c.card_code, post_id: "111_222", title: "รีวิวเหล็ก CRC", published_date: today }]);
  const want = createHmac("sha256", SECRET).update(`${last().ts}.${JSON.stringify(last().body)}`).digest("hex");
  assert.equal(last().sig, want);
  assert.equal((db.rows(XS.CRC_SYNC_TAB) as unknown[]).length, 1);
});
await t("ไม่มีอะไรเปลี่ยน → ไม่ส่งซ้ำ · แก้ชื่อ → ส่งอัปเดต", async () => {
  let c = await cur(); const n = calls.length;
  await CS.saveCard({ ...c, crc_tag: true, members: [], updated_at_seen: c.updated_at }, ADMIN, id); assert.equal(calls.length, n);
  c = await cur();
  await CS.saveCard({ ...c, crc_tag: true, title: "รีวิวเหล็กกล่อง CRC", members: [], updated_at_seen: c.updated_at }, ADMIN, id);
  assert.equal(calls.length, n + 1); assert.equal(last().body.upsert[0].title, "รีวิวเหล็กกล่อง CRC");
});
await t("CRC ล่ม → ไม่บันทึกว่าส่งแล้ว · กลับมาแล้วเปิดบอร์ด → ส่งที่ค้างให้เอง (ภายใน 5 นาทีไม่ทำซ้ำ)", async () => {
  down = true; const c = await cur();
  await CS.saveCard({ ...c, crc_tag: true, title: "รีวิวเหล็กกล่อง CRC v2", members: [], updated_at_seen: c.updated_at }, ADMIN, id);
  assert.equal(last().body.upsert[0].title, "รีวิวเหล็กกล่อง CRC v2");
  assert.match((db.rows(XS.CRC_SYNC_TAB) as Record<string, string>[])[0].hash, /กล่อง CRC"/, "ยังเป็นค่าเดิม (ส่งไม่สำเร็จ)");
  down = false; X.resetCrcThrottleForTest(); const n = calls.length;
  await CS.getBoard();
  assert.equal(calls.length, n + 1); assert.equal(last().body.upsert[0].title, "รีวิวเหล็กกล่อง CRC v2");
  assert.match((db.rows(XS.CRC_SYNC_TAB) as Record<string, string>[])[0].hash, /v2/);
  await CS.getBoard(); assert.equal(calls.length, n + 1, "ไม่มีอะไรเปลี่ยน / ภายใน 5 นาที = ไม่ส่ง");
});
await t("CRC เก็บข้อมูลเอง: ย้ายออกจาก PUBLISHED / ลบการ์ด → ไม่สั่งลบที่ CRC", async () => {
  const n = calls.length;
  await CS.moveCard(id, "SCHEDULED", ADMIN); await CS.moveCard(id, "PUBLISHED", ADMIN);
  assert.equal(calls.length, n, "ข้อมูลเหมือนเดิม ไม่ต้องส่ง");
  await CS.deleteCard(id, ADMIN);
  assert.equal(calls.length, n); assert.ok(calls.every((x) => x.body.remove.length === 0));
});
await t("งานที่ไม่ใช่ CRC ไม่ถูกส่ง", async () => {
  const n = calls.length;
  const o = await CS.saveCard({ title: "งาน NAYOO", content_type: "Knowledge", post_id: "333", members: [] }, ADMIN);
  await CS.moveCard(o.card_id as string, "PUBLISHED", ADMIN);
  assert.equal(calls.length, n);
});
X.setCrcFetchForTest(null); D.setD1ForTest(null); ST.invalidateD1State();
delete process.env.CRC_SYNC_URL; delete process.env.CRC_SYNC_SECRET;
console.log("ผ่านทั้งหมด (แท็ก CRC + ส่งโพสต์ไป CRC)");
