// คลังงาน Content (30/11/2026): ย้ายการ์ดเก่าเข้าคลังอัตโนมัติ · บอร์ดโหลดเฉพาะที่ไม่อยู่ในคลัง · นำกลับ · ค้นหา · รัน: npx tsx tests/content-archive.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install, tabs } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com" });
install("SHEET");
const C = await import("../src/lib/content");
const CS = await import("../src/lib/content-service");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const ADMIN = "admin@example.com", AE = "ae@example.com";
const code = (e: unknown) => (e as { status?: number; code?: string });

await t("ช่องสุดท้ายที่เข้าคลังได้: งานทั่วไป / CRC = PUBLISHED · งานขาย = ส่งให้ลูกค้าแล้ว", () => {
  assert.equal(C.archivable({ stage: "PUBLISHED", sales_tag: "FALSE" }), true);
  assert.equal(C.archivable({ stage: "PUBLISHED", sales_tag: "TRUE" }), false, "งานขายยังต้องทำรายงาน");
  assert.equal(C.archivable({ stage: "ส่งให้ลูกค้าแล้ว", sales_tag: "TRUE" }), true);
  assert.equal(C.archivable({ stage: "REVIEW" }), false);
  assert.equal(C.ARCHIVE_DAYS, 90);
});

await initializeSpreadsheet(ADMIN);
await saveUser({ email: AE, display_name: "เอ", role: "ae", active: true } as never, ADMIN);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
const mk = async (title: string, extra: Record<string, unknown> = {}) => (await CS.saveCard({ title, content_type: "Knowledge", members: [{ email: AE, duty: "Writer", is_main: true }], ...extra }, ADMIN)).card_id as string;
const raw = () => db.rows("CONTENT_CARDS") as Record<string, string>[];
const setRaw = (id: string, patch: Record<string, string>) => { for (const [k, v] of Object.entries(patch)) db.raw.prepare(`UPDATE "CONTENT_CARDS" SET "${k}" = ? WHERE card_id = ?`).run(v, id); };
const ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
const ids = (b: { cards: { card_id: string }[] }) => b.cards.map((c) => c.card_id);

const oldPub = await mk("โพสต์เก่า 4 เดือน"), newPub = await mk("โพสต์ใหม่"), oldIdea = await mk("ไอเดียค้างนาน"), oldSales = await mk("งานขายเผยแพร่นาน", { sales_tag: true, follow_days: "30" }), sent = await mk("งานขายส่งลูกค้าแล้ว", { sales_tag: true, follow_days: "30" });
for (const id of [oldPub, newPub]) await CS.moveCard(id, "PUBLISHED", ADMIN);
setRaw(oldPub, { stage_at: ago(120), published_at: "2026-07-15T03:00:00.000Z" });
setRaw(oldIdea, { stage_at: ago(200) });
setRaw(oldSales, { stage: "PUBLISHED", stage_at: ago(150) });
setRaw(sent, { stage: "ส่งให้ลูกค้าแล้ว", stage_at: ago(95), published_at: "2026-08-01T03:00:00.000Z" });

await t("เปิดบอร์ด → ย้ายเข้าคลังอัตโนมัติเฉพาะงานเสร็จที่อยู่ช่องสุดท้ายเกิน 90 วัน · ผู้ร่วมงานของการ์ดที่เหลือยังครบ · บันทึก Audit", async () => {
  CS.resetArchiveThrottleForTest();
  const b = await CS.getBoard();
  assert.deepEqual(ids(b).sort(), [newPub, oldIdea, oldSales].sort(), "งานค้าง / งานขายที่ยังไม่ส่งรายงาน ไม่เข้าคลัง");
  assert.ok(raw().find((r) => r.card_id === oldPub)!.archived_at); assert.equal(raw().find((r) => r.card_id === oldPub)!.archived_by, "auto");
  assert.ok(raw().find((r) => r.card_id === sent)!.archived_at);
  assert.equal(b.cards.find((c) => c.card_id === newPub)!.members[0].name, "เอ");
  assert.equal(b.archiveDays, 90);
  assert.ok(JSON.stringify(tabs.get("AUDIT_LOG")?.rows ?? []).includes("content_archive_auto"), "บันทึก Audit");
});
await t("คลัง: ค้นตามเดือนเผยแพร่ / ข้อความ · ดูการ์ดในคลังได้ครบ (ผู้ร่วมงาน)", async () => {
  const all = await CS.listArchive("", "");
  assert.deepEqual(all.cards.map((c) => c.card_id), [sent, oldPub], "ล่าสุดก่อน");
  assert.deepEqual((await CS.listArchive("2026-07", "")).cards.map((c) => c.card_id), [oldPub]);
  assert.deepEqual((await CS.listArchive("", "ส่งลูกค้า")).cards.map((c) => c.card_id), [sent]);
  assert.deepEqual((await CS.listArchive("", "100%_")).cards, [], "อักขระพิเศษไม่ทำให้ค้นผิด");
  const one = await CS.getArchivedCard(oldPub); assert.equal(one.card.members[0].email, AE); assert.ok(one.card.wait);
});
await t("นำกลับบอร์ด → ขึ้นบอร์ด · ไม่ถูกย้ายกลับทันที (นับ 90 วันใหม่) · เกิน 90 วันหลังนำกลับ → เข้าคลังอีก", async () => {
  await CS.restoreCard(oldPub, AE);
  CS.resetArchiveThrottleForTest();
  assert.ok(ids(await CS.getBoard()).includes(oldPub));
  setRaw(oldPub, { restored_at: ago(91) });
  CS.resetArchiveThrottleForTest();
  assert.ok(!ids(await CS.getBoard()).includes(oldPub));
});
await t("ย้ายเข้าคลังเอง: ได้เฉพาะงานเสร็จ · งานค้างไม่ได้ (422)", async () => {
  await assert.rejects(CS.archiveCard(oldIdea, AE), (e) => code(e).code === "NOT_DONE");
  await CS.archiveCard(newPub, AE);
  assert.equal(raw().find((r) => r.card_id === newPub)!.archived_by, AE);
  assert.ok(!ids(await CS.getBoard()).includes(newPub));
  await assert.rejects(CS.archiveCard("nope", AE), (e) => code(e).status === 404);
});
await t("การ์ดในคลังยังอยู่ในข้อมูลทั้งหมด (รายงาน / รหัสการ์ดใหม่ไม่ซ้ำ)", async () => {
  const n = await mk("การ์ดใหม่หลังมีคลัง");
  const codes = raw().map((r) => r.card_code); assert.equal(new Set(codes).size, codes.length);
  assert.ok(ids(await CS.getBoard()).includes(n));
});
await t("รายละเอียด กับ แคปชัน เก็บแยกกัน (30/11/2026) · ยาวเกิน 4,000 ตัว = แจ้งผิดตามช่อง", async () => {
  const id = await mk("แยกรายละเอียด", { details: "บรีฟ: ถ่ายบ้านตัวอย่าง 3 มุม", caption: "บ้านใหม่ใจกลางเมือง #NAYOO" });
  const c = (await CS.getBoard()).cards.find((x) => x.card_id === id)!;
  assert.equal(c.details, "บรีฟ: ถ่ายบ้านตัวอย่าง 3 มุม"); assert.equal(c.caption, "บ้านใหม่ใจกลางเมือง #NAYOO");
  const v = C.validateCard({ title: "x", details: "ก".repeat(4001) }); assert.equal(v.ok, false); assert.ok((v as { errors: Record<string, string> }).errors.details);
});
D.setD1ForTest(null); ST.invalidateD1State();
console.log("ผ่านทั้งหมด (คลังงาน Content)");
