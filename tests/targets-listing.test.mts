// เป้าฝั่งขาย (Open / Exclusive Listing / ลีดขาย) ในแท็บ MONTHLY_TARGETS เดิม (11/12/2026)
// แท็บรูปแบบเก่า → บันทึกแล้วเพิ่มคอลัมน์ต่อท้าย ข้อมูลเดิมไม่เปลี่ยน — รัน: npx tsx tests/targets-listing.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install, tabs } from "./integration/fake-sheets.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com" });
install("SHEET");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const T = await import("../src/lib/targets");
const t = async (name: string, fn: () => Promise<void>) => { await fn(); console.log("  ✓", name); };

await initializeSpreadsheet("admin@example.com");
// จำลองแท็บที่สร้างก่อนมีคอลัมน์ใหม่ + ข้อมูลเดิม 1 เดือน
const OLD_H = ["month", "ad_budget_thb", "lead_target", "notes", "updated_by", "updated_at"];
const OLD_ROW = ["2026-11", "60000", "100", "ข้อมูลเดิม", "m@x.com", "2026-11-01T00:00:00.000Z"];
tabs.get("MONTHLY_TARGETS")!.rows = [[...OLD_H], [...OLD_ROW]];

await t("แถวเดิม (ไม่มีคอลัมน์ใหม่) อ่านได้ · เป้าฝั่งขายใช้ค่าตั้งต้น", async () => {
  const [old] = await T.listTargets();
  assert.equal(old.month, "2026-11"); assert.equal(old.open_listing_target, null);
  assert.deepEqual(Object.values(T.listingTargets(old)).map((x) => x.value), [12, 3, 20]);
});
await t("บันทึกเดือนใหม่: เพิ่มคอลัมน์ต่อท้าย · แถวเดิมไม่เปลี่ยน · ไม่ลบแถว", async () => {
  await T.saveTarget({ month: "2026-12", ad_budget_thb: "50000", open_listing_target: "15", exclusive_listing_target: "4", sell_lead_target: "" }, "admin@example.com");
  const rows = tabs.get("MONTHLY_TARGETS")!.rows as string[][];
  assert.deepEqual(rows[0], [...OLD_H, "open_listing_target", "exclusive_listing_target", "sell_lead_target"]);
  assert.deepEqual(rows[1].slice(0, OLD_ROW.length), OLD_ROW, "ข้อมูลเดิมไม่ถูกเขียนทับ");
  assert.equal(rows.length, 3);
  const dec = (await T.listTargets()).find((x) => x.month === "2026-12")!;
  assert.deepEqual([dec.open_listing_target, dec.exclusive_listing_target, dec.sell_lead_target], [15, 4, null]);
  assert.equal(T.listingTargets(dec).sell_lead_target.value, 20);
});
await t("ค่าไม่ถูกต้อง → 422 ไม่เขียนอะไร", async () => {
  const before = JSON.stringify(tabs.get("MONTHLY_TARGETS")!.rows);
  await assert.rejects(T.saveTarget({ month: "2026-12", exclusive_listing_target: "-2" }, "admin@example.com"), (e: unknown) => e instanceof T.TargetError && e.code === "VALIDATION");
  assert.equal(JSON.stringify(tabs.get("MONTHLY_TARGETS")!.rows), before);
});
console.log("targets-listing: ผ่านทั้งหมด");
