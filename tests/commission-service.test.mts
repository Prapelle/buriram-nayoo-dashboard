// หน้าค่าคอม (service): สิทธิ์ดู · ร่าง → อนุมัติ → ล็อก · เดือนที่ล็อกไม่คำนวณใหม่ · หักคืนเดือนถัดไป · อัตราตามเวอร์ชัน · CSV — รัน: npx tsx tests/commission-service.test.mts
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
const CS = await import("../src/lib/commission-service");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };
const ADMIN = "admin@example.com", SALE = "sale@example.com", PROD = "prod@example.com", AE = "ae@example.com";
const SUPER = { email: ADMIN, role: "super_admin" }, ADM = { email: "adm2@example.com", role: "admin" };

await initializeSpreadsheet(ADMIN);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
await saveUser({ email: SALE, display_name: "เซล", role: "ae", active: true } as never, ADMIN);
await saveUser({ email: PROD, display_name: "โปร", role: "production", active: true } as never, ADMIN);
await saveUser({ email: AE, display_name: "เอ", role: "ae", active: true } as never, ADMIN);
await saveUser({ email: "adm2@example.com", display_name: "แอด", role: "admin", active: true } as never, ADMIN);
await savePositions(SALE, ["sale_developer"], ADMIN); await savePositions(PROD, ["production"], ADMIN);
// ข้อมูลบัญชี: ใบเดียว Production 100,000 (ไม่มี VAT) รับเงินครบเดือน 2026-11 · ผู้ขาย = เซล
const add = async (tab: string, rec: Record<string, string>) => { const h = (await S.readTabs([tab]))[tab].headers; await S.appendRows(tab, [S.toRow(h, rec)]); };
await add("ACC_DOCS", { doc_id: "q1", doc_type: "quotation", doc_no: "QT1", root_id: "q1", status: "paid", subtotal: "100000", discount: "0", total: "100000", wht: "0", seller_name: "เซล", customer_id: "d1" });
await add("ACC_LINES", { line_id: "l1", doc_id: "q1", line_no: "1", product: "ถ่ายวิดีโอ", amount: "100000", product_group: "Production" });
await add("ACC_PAYMENTS", { payment_id: "p1", doc_id: "q1", root_id: "q1", amount: "100000", paid_at: "2026-11-10" });

await t("ร่าง: คำนวณสด · พนักงานเห็นเฉพาะของตัวเอง · Admin เห็นทุกคน", async () => {
  const all = await CS.getCommission("2026-11", ADM);
  assert.equal(all.status, "draft"); assert.ok(all.canSeeAll);
  const sale = all.people.find((p) => p.email === SALE)!; assert.equal(sale.byKind.sales_tier, 800, "Production 100,000 → 0.8%");
  assert.equal(all.people.find((p) => p.email === PROD)!.byKind.production, 1000, "1% ของ GP 100,000");
  const mine = await CS.getCommission("2026-11", { email: PROD, role: "production" });
  assert.deepEqual(mine.people.map((p) => p.email), [PROD]); assert.equal(mine.unmatched.length, 0); assert.equal(mine.production, null);
});
await t("ล็อกต้องอนุมัติก่อน · Admin ล็อกไม่ได้ · อนุมัติ → ล็อก (Super Admin)", async () => {
  await fails(CS.setStatus("2026-11", "lock", SUPER), "BAD_STATE");
  const cur = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
  await CS.setStatus(cur, "approve", ADM); await fails(CS.setStatus(cur, "lock", SUPER), "BAD_STATE"); await CS.setStatus(cur, "unapprove", ADM);
  await CS.setStatus("2026-11", "approve", ADM);
  await fails(CS.setStatus("2026-11", "lock", ADM), "FORBIDDEN");
  const r = await CS.setStatus("2026-11", "lock", SUPER); assert.equal(r.status, "locked");
});
await t("เดือนที่ล็อกแล้วไม่คำนวณใหม่ · เอกสารถูกลบหลังล็อก → หักคืนในเดือนถัดไป พร้อมที่มา", async () => {
  await S.deleteWhere("ACC_PAYMENTS", "payment_id", "p1");
  const nov = await CS.getCommission("2026-11", ADM); assert.equal(nov.people.find((p) => p.email === SALE)!.byKind.sales_tier, 800, "ล็อกแล้วยังเท่าเดิม");
  const dec = await CS.getCommission("2026-12", ADM);
  const s = dec.people.find((p) => p.email === SALE)!; assert.equal(s.byKind.adjust, -800); assert.ok(s.items[0].note.includes("2026-11"));
  assert.equal(dec.people.find((p) => p.email === PROD)!.byKind.adjust, -1000);
});
await t("ปลดล็อกได้เฉพาะเดือนล่าสุดที่ล็อก · อัตราใหม่มีผลตั้งแต่เดือนที่แก้ · CSV เฉพาะ Admin+", async () => {
  const u = await CS.setStatus("2026-11", "unlock", SUPER); assert.equal(u.status, "approved");
  await fails(CS.saveRates({ sales_tiers: [{ upto: null, rate: 1 }], pure_rate: 3, prod_gp_rate: 1, ae_buy_rate: 1, ae_sell_rate: 0.5 }, ADM), "FORBIDDEN");
  await CS.saveRates({ sales_tiers: [{ upto: null, rate: 2 }], pure_rate: 4, prod_gp_rate: 1, ae_buy_rate: 1, ae_sell_rate: 0.5 }, SUPER);
  const now = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
  assert.equal((await CS.getCommission(now, ADM)).rates.pure_rate, 4); assert.equal((await CS.getCommission("2026-01", ADM)).rates.pure_rate, 3);
  await fails(CS.exportCsv("2026-11", { email: AE, role: "ae" }), "FORBIDDEN");
  const csv = await CS.exportCsv("2026-11", ADM); assert.ok(csv.body.startsWith("\uFEFFเดือน,สถานะ")); assert.equal(csv.name, "commission-2026-11.csv");
  assert.ok(!(await CS.getCommission("2026-12", ADM)).people.some((p) => p.byKind.adjust), "ปลดล็อกเดือนก่อน → เดือนนั้นคำนวณใหม่ (ยอดหายไปเอง) ไม่ต้องหักซ้ำในเดือนถัดไป");
});
console.log("commission-service: ผ่านทั้งหมด");
