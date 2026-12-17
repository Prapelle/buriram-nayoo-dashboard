// ผู้รับสรุปทีม (LINE OA Facty, 17/12/2026): รายชื่อ · ติ๊กหัวข้อ · รหัสเชื่อม LINE · ยกเลิกผูก — รัน: npx tsx tests/line-recipients.test.mts
import assert from "node:assert/strict";
import { makeD1 } from "./integration/fake-d1.mjs";

const D = await import("../src/lib/d1");
const L = await import("../src/lib/line-recipients");
const S = await import("../src/lib/line-recipients-service");

const db = makeD1();
db.raw.exec(`CREATE TABLE "APP_USERS" (_id INTEGER PRIMARY KEY, email TEXT, display_name TEXT, role TEXT, active TEXT)`);
db.raw.exec(`INSERT INTO "APP_USERS" (email, display_name, role, active) VALUES ('pim@x.com','พิม','ae','TRUE'), ('minta@x.com','Minta','ae','TRUE'), ('old@x.com','Old','ae','FALSE')`);
db.raw.exec(`CREATE TABLE "PERF_POSITIONS" (_id INTEGER PRIMARY KEY, user_email TEXT, positions TEXT)`);
D.setD1ForTest(db as never);

// 1) รายชื่อ = ผู้ใช้ที่ active · ยังไม่ผูก · ยังไม่มีหัวข้อ
let list = await S.listRecipients();
assert.deepEqual(list.recipients.map((r) => r.email).sort(), ["minta@x.com", "pim@x.com"]);
assert.equal(list.recipients.every((r) => !r.linked && !r.active && r.sections.length === 0), true);
assert.equal(list.sections.length, 5);

// 2) ติ๊กหัวข้อ: เรียงตามลำดับมาตรฐาน · หัวข้อแปลก/อีเมลที่ไม่มีในระบบ = ปฏิเสธ
let saved = await S.saveRecipient("PIM@x.com", ["production", "developer"], true, "boss@x.com");
assert.deepEqual(saved.sections, ["developer", "production"]);
await assert.rejects(S.saveRecipient("pim@x.com", ["hack"], true, "boss@x.com"), /หัวข้อ/);
await assert.rejects(S.saveRecipient("nobody@x.com", ["seller"], true, "boss@x.com"), /ไม่พบผู้ใช้/);
list = await S.listRecipients();
const pim = list.recipients.find((r) => r.email === "pim@x.com")!;
assert.deepEqual([pim.active, pim.sections], [true, ["developer", "production"]]);

// 3) รหัสเชื่อม LINE: 6 หลัก อายุ 10 นาที · ขอใหม่ = รหัสเดิมถูกลบ
const t0 = new Date("2026-12-17T01:00:00Z");
const c1 = await S.createLinkCode("pim@x.com", t0);
assert.match(c1.code, L.LINK_CODE_RE);
assert.equal(c1.expiresAt, "2026-12-17T01:10:00.000Z");
const c2 = await S.createLinkCode("pim@x.com", t0);
const codes = db.raw.prepare(`SELECT code, email FROM "${L.LC_TAB}"`).all();
assert.equal(codes.length, 1);
assert.equal(codes[0].code, c2.code);

// 4) worker ของ LILY ผูก userId (จำลองด้วย SQL เดียวกับ team-link.js) → สถานะของตัวเองขึ้นว่าเชื่อมแล้ว
db.raw.prepare(`INSERT INTO "${L.LR_TAB}" (email, line_user_id, line_name, followed, linked_at) VALUES (?, 'Upim', 'พิม LINE', 1, ?) ON CONFLICT(email) DO UPDATE SET line_user_id = excluded.line_user_id, line_name = excluded.line_name, followed = 1, linked_at = excluded.linked_at`).run("pim@x.com", t0.toISOString());
const me = await S.myLineStatus("pim@x.com");
assert.deepEqual([me.linked, me.lineName, me.active], [true, "พิม LINE", true]);
assert.deepEqual(me.sections, ["developer", "production"], "ผูกทีหลังไม่ล้างหัวข้อที่ตั้งไว้");

// 5) ยกเลิกผูก: หัวข้อยังอยู่ · คนที่ไม่ได้ผูก = 404
await S.unlinkRecipient("pim@x.com", "boss@x.com");
assert.equal((await S.myLineStatus("pim@x.com")).linked, false);
assert.deepEqual((await S.myLineStatus("pim@x.com")).sections, ["developer", "production"]);
await assert.rejects(S.unlinkRecipient("minta@x.com", "boss@x.com"), /ยังไม่ได้ผูก/);

// 6) ลิงก์แอดเพื่อน
assert.equal(L.factyAddUrl("@123abcd"), "https://line.me/R/ti/p/%40123abcd");
assert.equal(L.factyAddUrl("123abcd"), "https://line.me/R/ti/p/%40123abcd");
assert.equal(L.factyQrUrl("@123abcd"), "https://qr-official.line.me/sid/L/123abcd.png"); assert.equal(L.factyQrUrl(""), null);
assert.equal(L.factyAddUrl(""), null);
assert.equal(L.factyAddUrl("<script>"), null);

D.setD1ForTest(null);
console.log("line-recipients: ผ่าน ✓");
