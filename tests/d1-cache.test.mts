// ความเร็ว D1 (20/11/2026): cache รายชื่อคอลัมน์ + ข้ามการตรวจโครงสร้างตารางเมื่อไม่เปลี่ยน · รัน: npx tsx tests/d1-cache.test.mts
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
const t = async (name: string, fn: () => Promise<void>) => { await fn(); console.log("  ✓", name); };

/** นับคำสั่ง SQL ที่ส่งไป D1 */
function counting(db: ReturnType<typeof makeD1>) {
  const log: string[] = [];
  const wrap = (st: { bind: (...a: unknown[]) => unknown }, sql: string): unknown => new Proxy(st as object, { get(o, k) {
    const v = (o as Record<string | symbol, unknown>)[k];
    if (k === "bind") return (...a: unknown[]) => wrap((v as (...x: unknown[]) => { bind: (...a: unknown[]) => unknown }).apply(o, a), sql);
    if (k === "all" || k === "run" || k === "first") return (...a: unknown[]) => { log.push(sql); return (v as (...x: unknown[]) => unknown).apply(o, a); };
    return typeof v === "function" ? (v as (...x: unknown[]) => unknown).bind(o) : v;
  } });
  const proxy = {
    prepare: (sql: string) => wrap(db.prepare(sql) as never, sql),
    batch: (s: unknown[]) => { log.push(`batch(${s.length})`); return db.batch(s as never); },
  };
  return { proxy, log };
}

const raw = makeD1();
const { proxy, log } = counting(raw);
D.setD1ForTest(proxy as never); ST.invalidateD1State();

await t("เครื่องแรก: สร้างตารางที่เกิดบน D1 ครั้งเดียว แล้วบันทึกลายนิ้วมือโครงสร้างใน _meta", async () => {
  await S.readTab("CONTENT_CARDS");
  const meta = await D.metaGetAll(raw as never);
  assert.ok(meta.native_schema && meta.native_schema.includes("CONTENT_CARDS:"), "มี native_schema");
  assert.ok(meta.schema_ver, "สร้างตารางแล้วบันทึก schema_ver");
});
await t("เครื่องใหม่ (cold start) โครงสร้างไม่เปลี่ยน → ไม่ตรวจโครงสร้างซ้ำ (ไม่มี CREATE / PRAGMA ทุกตาราง)", async () => {
  const { proxy: p2, log: l2 } = counting(raw); D.setD1ForTest(p2 as never); ST.invalidateD1State(); // จำลองเครื่องใหม่ (cache ว่าง)
  await S.readTab("CONTENT_CARDS");
  assert.ok(!l2.some((x) => /CREATE TABLE|sqlite_master/.test(x)), l2.join("\n"));
  assert.ok(l2.filter((x) => /PRAGMA/.test(x)).length <= 1, "อ่านรายชื่อคอลัมน์เฉพาะตารางที่ใช้");
  log.length = 0;
});
await t("รายชื่อคอลัมน์อยู่ใน cache นาน (ไม่ PRAGMA ทุกคำขอ)", async () => {
  const { proxy: p3, log: l3 } = counting(raw); D.setD1ForTest(p3 as never); ST.invalidateD1State();
  await S.readTab("CONTENT_CARDS"); const n1 = l3.filter((x) => /PRAGMA/.test(x)).length;
  for (let i = 0; i < 5; i++) { ST.invalidateD1State(); await S.readTab("CONTENT_CARDS"); }
  assert.equal(l3.filter((x) => /PRAGMA/.test(x)).length, n1, "PRAGMA ไม่เพิ่ม");
});
await t("เครื่องอื่นเพิ่มคอลัมน์ → schema_ver เปลี่ยน → เครื่องนี้ล้าง cache และเห็นคอลัมน์ใหม่ภายในรอบอ่าน _meta ถัดไป", async () => {
  const before = await S.readTab("CONTENT_CARDS"); assert.ok(!before.headers.includes("zz_new"));
  const v0 = (await D.metaGetAll(raw as never)).schema_ver;
  // เครื่องอื่น: ใช้ db จริง (ไม่ผ่าน cache ของเครื่องนี้) เพิ่มคอลัมน์ผ่าน ensureColumns
  await raw.prepare(`ALTER TABLE "CONTENT_CARDS" ADD COLUMN "zz_new" TEXT NOT NULL DEFAULT ''`).run();
  await raw.prepare("INSERT INTO _meta (key, value) VALUES ('schema_ver', 'other-machine') ON CONFLICT(key) DO UPDATE SET value = excluded.value").run();
  assert.notEqual(v0, "other-machine");
  ST.invalidateD1State(); // ครบรอบ 3 วินาที
  const after = await S.readTab("CONTENT_CARDS"); assert.ok(after.headers.includes("zz_new"), after.headers.join(","));
});
await t("ensureColumns / ensureSchema ที่เพิ่มคอลัมน์จริง → บันทึก schema_ver ใหม่ · ไม่มีอะไรเพิ่ม → ไม่เขียน", async () => {
  const v1 = (await D.metaGetAll(raw as never)).schema_ver;
  await D.ensureColumns(raw as never, "CONTENT_CARDS", ["card_id"]); assert.equal((await D.metaGetAll(raw as never)).schema_ver, v1);
  await D.ensureColumns(raw as never, "CONTENT_CARDS", ["zz_two"]); assert.notEqual((await D.metaGetAll(raw as never)).schema_ver, v1);
});
await t("existingTabs: ตารางบน D1 ตรวจจาก D1 (ไม่ถาม Google) · ไม่มีตาราง = ไม่อยู่ในผล", async () => {
  const { proxy: p4, log: l4 } = counting(raw); D.setD1ForTest(p4 as never); ST.invalidateD1State();
  const ex = await S.existingTabs(["CONTENT_CARDS", "NOTIFICATIONS"]);
  assert.ok(ex.has("CONTENT_CARDS") && ex.has("NOTIFICATIONS"));
  assert.ok(l4.length <= 3, l4.join("\n"));
});
await t("ตารางใหญ่ที่เปลี่ยนเฉพาะตอนนำเข้า (FB_PAGE_POSTS): อ่านซ้ำไม่ยิง D1 · เขียนในเครื่องนี้ → อ่านใหม่ทันที · เครื่องอื่นเขียน → อ่านใหม่หลังรอบ _meta", async () => {
  await D.ensureSchema(raw as never, [{ name: "FB_PAGE_POSTS", headers: ["post_id", "reach"] }]);
  await D.ensureSchema(raw as never, [{ name: "LEADS", headers: ["lead_id"] }]);
  await D.ensureSchema(raw as never, [{ name: "SALES", headers: ["sale_id"] }]);
  await D.metaSet(raw as never, "active_groups", JSON.stringify(["fbposts", "leads", "sales"])); // ตารางกลุ่มเหล่านี้อยู่บน D1
  const { proxy: p5, log: l5 } = counting(raw); D.setD1ForTest(p5 as never); ST.invalidateD1State();
  await S.appendRows("FB_PAGE_POSTS", [["p1", "10"]]);
  const sel = () => l5.filter((x) => /SELECT "post_id"|SELECT "reach"|FROM "FB_PAGE_POSTS"/.test(x) && !/COUNT/.test(x)).length + l5.filter((x) => x.startsWith("batch")).length * 0;
  const r1 = await S.readTab("FB_PAGE_POSTS"); assert.equal(r1.rows.length, 1);
  const n1 = sel();
  const r2 = await S.readTab("FB_PAGE_POSTS"); assert.equal(r2.rows.length, 1); assert.equal(sel(), n1, "อ่านซ้ำใช้ cache");
  await S.appendRows("FB_PAGE_POSTS", [["p2", "20"]]); // เขียนในเครื่องนี้
  assert.equal((await S.readTab("FB_PAGE_POSTS")).rows.length, 2, "เขียนแล้วเห็นทันที");
  const ver = (await D.metaGetAll(raw as never))["dv:FB_PAGE_POSTS"]; assert.ok(ver, "เขียนแล้วเปลี่ยนเลขเวอร์ชัน");
  // เครื่องอื่นเขียนตรง (ไม่ผ่าน cache เครื่องนี้) + เปลี่ยนเลขเวอร์ชัน
  await raw.prepare(`INSERT INTO "FB_PAGE_POSTS" ("post_id","reach") VALUES ('p3','30')`).run();
  assert.equal((await S.readTab("FB_PAGE_POSTS")).rows.length, 2, "ก่อนเลขเวอร์ชันเปลี่ยน: ยังใช้ cache");
  await raw.prepare(`INSERT INTO _meta (key, value) VALUES ('dv:FB_PAGE_POSTS', 'other') ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run();
  ST.invalidateD1State();
  assert.equal((await S.readTab("FB_PAGE_POSTS")).rows.length, 3, "เลขเวอร์ชันเปลี่ยน → อ่านใหม่");
  // ตารางทั่วไป (SALES) ไม่ cache: เขียนตรงแล้วเห็นทันที
  await raw.prepare(`INSERT INTO "SALES" ("sale_id") VALUES ('a')`).run();
  assert.equal((await S.readTab("SALES")).rows.length, 1);
  await raw.prepare(`INSERT INTO "SALES" ("sale_id") VALUES ('b')`).run();
  assert.equal((await S.readTab("SALES")).rows.length, 2, "ตารางทั่วไปอ่านสดเสมอ");
  // LEADS อ่านบ่อย → cache (1/12/2026): อ่านซ้ำไม่ยิง D1 · บันทึกผ่านระบบ → เห็นทันที
  await S.appendRows("LEADS", [["a"]]);
  assert.equal((await S.readTab("LEADS")).rows.length, 1);
  const before = l5.filter((x) => /FROM "LEADS"/.test(x)).length;
  assert.equal((await S.readTab("LEADS")).rows.length, 1); assert.equal(l5.filter((x) => /FROM "LEADS"/.test(x)).length, before, "อ่านซ้ำใช้ cache");
  await S.appendRows("LEADS", [["b"]]);
  assert.equal((await S.readTab("LEADS")).rows.length, 2, "บันทึกแล้วเห็นทันที");
});
await t("ดัชนีคำค้นที่ใช้บ่อยถูกสร้าง (ข้ามตาราง/คอลัมน์ที่ยังไม่มี) · readWhere / countWhere ค้นในฐานข้อมูล ไม่ดึงทั้งตาราง (1/12/2026)", async () => {
  await S.existingTabs(["NOTIFICATIONS"]);
  const ix = (await raw.prepare("SELECT name FROM sqlite_master WHERE type='index'").all()).results.map((r: Record<string, unknown>) => String(r.name));
  assert.ok(ix.some((n) => /NOTIFICATIONS_user_email_created_at/.test(n)), ix.join(","));
  assert.ok(ix.some((n) => /CONTENT_MEMBERS_card_id/.test(n)));
  await raw.prepare(`INSERT INTO "LEADS" ("lead_id") VALUES ('c')`).run();
  const w = await S.readWhere("LEADS", { lead_id: "c" }); assert.deepEqual(w.rows.map((r) => r.lead_id), ["c"]);
  assert.equal(await D.countWhere(proxy as never, "LEADS", { lead_id: "c" }), 1);
});
D.setD1ForTest(null); ST.invalidateD1State();
console.log("ผ่านทั้งหมด (cache D1)");
