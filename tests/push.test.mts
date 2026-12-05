// โนติบนมือถือ (Web Push, 5/12/2026): เข้ารหัส aes128gcm + VAPID + ส่ง/ลบเครื่องที่เลิกรับ · รัน: npx tsx tests/push.test.mts
import assert from "node:assert/strict";
import { makeD1 } from "./integration/fake-d1.mjs";

const D = await import("../src/lib/d1");
const W = await import("../src/lib/webpush");
const P = await import("../src/lib/push-service");
const subtle = crypto.subtle;
const enc = new TextEncoder();

// เครื่องผู้รับจำลอง (เหมือนที่เบราว์เซอร์สร้าง)
async function fakeDevice(endpoint: string) {
  const kp = (await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"])) as CryptoKeyPair;
  const pub = new Uint8Array(await subtle.exportKey("raw", kp.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return { kp, pub, auth, sub: { endpoint, p256dh: W.b64u(pub), auth: W.b64u(auth) } };
}
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, n: number) {
  const k = await subtle.importKey("raw", ikm as Uint8Array<ArrayBuffer>, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: salt as Uint8Array<ArrayBuffer>, info: info as Uint8Array<ArrayBuffer> }, k, n * 8));
}
// ถอดรหัสฝั่งผู้รับตาม RFC 8291
async function decrypt(dev: Awaited<ReturnType<typeof fakeDevice>>, body: Uint8Array) {
  const salt = body.slice(0, 16), rs = new DataView(body.buffer, body.byteOffset).getUint32(16), idlen = body[20];
  assert.equal(rs, 4096); assert.equal(idlen, 65);
  const asPub = body.slice(21, 21 + idlen), ct = body.slice(21 + idlen);
  const asKey = await subtle.importKey("raw", asPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await subtle.deriveBits({ name: "ECDH", public: asKey }, dev.kp.privateKey, 256));
  const info = new Uint8Array([...enc.encode("WebPush: info\0"), ...dev.pub, ...asPub]);
  const ikm = await hkdf(dev.auth, shared, info, 32);
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const k = await subtle.importKey("raw", cek, "AES-GCM", false, ["decrypt"]);
  const pt = new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv: nonce }, k, ct));
  assert.equal(pt[pt.length - 1], 2, "ตัวคั่น record สุดท้าย");
  return JSON.parse(new TextDecoder().decode(pt.slice(0, -1)));
}
async function verifyVapid(header: string, endpoint: string) {
  const m = /^vapid t=([^,]+), k=(.+)$/.exec(header); assert.ok(m, header);
  const [h, b, s] = m[1].split(".");
  const key = await subtle.importKey("raw", W.unb64u(m[2]), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  assert.ok(await subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, W.unb64u(s), enc.encode(`${h}.${b}`)), "ลายเซ็น JWT ถูกต้อง");
  const claims = JSON.parse(new TextDecoder().decode(W.unb64u(b)));
  assert.equal(claims.aud, new URL(endpoint).origin);
  assert.ok(claims.exp > Date.now() / 1000 && claims.exp < Date.now() / 1000 + 86400);
  assert.match(claims.sub, /^mailto:/);
}

const db = makeD1();
D.setD1ForTest(db as never);

// 1) กุญแจ VAPID สร้างครั้งเดียว แล้วใช้ซ้ำ
const pk = await P.publicKey();
assert.ok(pk && W.unb64u(pk).length === 65);
assert.equal(await P.publicKey(), pk);

// 2) สมัคร 2 เครื่องของ a@x + 1 เครื่องของ b@x
const phone = await fakeDevice("https://web.push.apple.com/abc");
const pc = await fakeDevice("https://fcm.googleapis.com/fcm/send/def");
const other = await fakeDevice("https://fcm.googleapis.com/fcm/send/zzz");
await P.subscribe("A@x.com", phone.sub, "iPhone");
await P.subscribe("a@x.com", pc.sub, "Chrome");
await P.subscribe("b@x.com", other.sub, "Chrome");
await P.subscribe("a@x.com", pc.sub, "Chrome"); // ซ้ำ = อัปเดต ไม่เพิ่มแถว
assert.equal(await P.deviceCount("a@x.com"), 2);

// มีการแจ้งเตือนที่ยังไม่อ่าน 3 รายการ → ตัวเลขบนไอคอน = 3
await db.batch([db.prepare(`CREATE TABLE "NOTIFICATIONS" (_id INTEGER PRIMARY KEY AUTOINCREMENT, user_email TEXT, read_at TEXT NOT NULL DEFAULT '')`)]);
await db.batch([0, 1, 2].map(() => db.prepare(`INSERT INTO "NOTIFICATIONS" (user_email, read_at) VALUES ('a@x.com', '')`)));

// 3) ส่ง: เครื่อง pc ตอบ 410 (เลิกรับแล้ว) → ถูกลบ · phone 201
const calls: { url: string; init: RequestInit }[] = [];
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response(null, { status: url.includes("fcm") ? 410 : 201 }); }) as typeof fetch;
const sent = await P.pushTo([{ to: "a@x.com", title: "สมชาย มอบ Lead L001 ให้คุณ", body: "ซื้อ · Hot", href: "/work/leads?view=1", id: "n1" }]);
globalThis.fetch = realFetch;
assert.equal(sent, 1);
assert.equal(calls.length, 2, "ส่งเฉพาะเครื่องของ a@x");
for (const c of calls) {
  const h = c.init.headers as Record<string, string>;
  assert.equal(h["Content-Encoding"], "aes128gcm");
  await verifyVapid(h.Authorization, c.url);
}
const toPhone = calls.find((c) => c.url === phone.sub.endpoint)!;
const msg = await decrypt(phone, toPhone.init.body as Uint8Array);
assert.deepEqual(msg, { title: "สมชาย มอบ Lead L001 ให้คุณ", body: "ซื้อ · Hot", href: "/work/leads?view=1", id: "n1", tag: "n1", badge: 3 });
assert.equal(await P.deviceCount("a@x.com"), 1, "เครื่องที่ตอบ 410 ถูกลบ");
assert.ok(db.raw.prepare(`SELECT last_ok FROM "PUSH_SUBS" WHERE endpoint = ?`).get(phone.sub.endpoint)!.last_ok, "บันทึกส่งสำเร็จล่าสุด");

// 4) ปิดบนเครื่อง: ลบได้เฉพาะของตัวเอง
await P.unsubscribe("a@x.com", other.sub.endpoint);
assert.equal(await P.deviceCount("b@x.com"), 1);
await P.unsubscribe("a@x.com", phone.sub.endpoint);
assert.equal(await P.deviceCount("a@x.com"), 0);

// 5) ไม่มีเครื่องเปิดไว้ = ไม่ยิง fetch · ไม่มี D1 = ไม่พัง
globalThis.fetch = (() => { throw new Error("ไม่ควรเรียก"); }) as typeof fetch;
assert.equal(await P.pushTo([{ to: "nobody@x.com", title: "t", href: "/" }]), 0);
globalThis.fetch = realFetch;
D.setD1ForTest(null);
assert.equal(await P.pushTo([{ to: "a@x.com", title: "t", href: "/" }]), 0);
assert.equal(await P.publicKey(), null);
D.setD1ForTest(undefined);

console.log("push tests passed ✔");
