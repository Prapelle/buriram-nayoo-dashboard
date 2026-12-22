// ดึงข้อมูล Website จาก GA4 / Search Console อัตโนมัติ (17/12/2026) — API จำลอง · รัน: npx tsx tests/web-sync.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install, tabs } from "./integration/fake-sheets.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { WEB_PATH_FILTER: "*", GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com", AUTH_SECRET: "test-secret" });
install("SHEET");
const W = await import("../src/lib/website/google-sync");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const rowsOf = (tab: string) => { const v = tabs.get(tab)!.rows as string[][]; return v.slice(1).map((r) => Object.fromEntries(v[0].map((h, i) => [h, String(r[i] ?? "")]))); };

let denyGa4 = false, gscRows = 3; const bodies: { host: string; body: Record<string, unknown> }[] = [];
const J = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const mv = (...n: number[]) => n.map((value) => ({ value: String(value) }));
W.setWebFetchForTest(async (url, init) => {
  const u = new URL(url), body = init?.body ? (typeof init.body === "string" && init.body.startsWith("{") ? JSON.parse(init.body) : String(init.body)) : null;
  if (u.hostname === "oauth2.googleapis.com") { assert.match(String(body), /grant_type=urn/); return J({ access_token: "AT", expires_in: 3600 }); }
  assert.equal((init?.headers as Record<string, string>).authorization, "Bearer AT");
  bodies.push({ host: u.hostname, body });
  if (u.hostname === "analyticsdata.googleapis.com") {
    if (denyGa4) return J({ error: { code: 403, status: "PERMISSION_DENIED", message: "User does not have sufficient permissions for this property." } }, 403);
    assert.equal(u.pathname, "/v1beta/properties/123:runReport");
    const dim = body.dimensions?.[0]?.name, m = body.metrics.map((x: { name: string }) => x.name);
    if (!dim) return J({ rows: [{ metricValues: mv(1000, 800, 9000, 40, 60000, 0).slice(0, m.length) }] });
    if (dim === "pageTitle") return J({ rows: [{ dimensionValues: [{ value: "หน้าแรก" }], metricValues: mv(3000, 700, 5000) }, { dimensionValues: [{ value: "" }], metricValues: mv(500, 100, 600) }], totals: [{ metricValues: mv(4000, 1000, 6000) }], rowCount: 5 });
    if (dim === "firstUserSourceMedium") return J({ rows: [{ dimensionValues: [{ value: "google / organic" }], metricValues: mv(600) }], totals: [{ metricValues: mv(1000) }], rowCount: 1 });
    if (dim === "sessionSourceMedium") return J({ rows: [{ dimensionValues: [{ value: "google / organic" }], metricValues: mv(900) }, { dimensionValues: [{ value: "(direct) / (none)" }], metricValues: mv(300) }], totals: [{ metricValues: mv(1200) }], rowCount: 2 });
    if (dim === "city") return J({ rows: [{ dimensionValues: [{ value: "Buriram" }], metricValues: mv(500) }], totals: [{ metricValues: mv(500) }], rowCount: 1 });
    if (dim === "pagePath") return J({ rows: [{ dimensionValues: [{ value: "/" }], metricValues: mv(3000, 40000.5, 7000, 30, 0) }], totals: [{ metricValues: mv(4000, 60000, 9000, 40, 0) }], rowCount: 9 });
    throw new Error("unexpected GA4 " + dim);
  }
  if (u.hostname === "www.googleapis.com") {
    assert.equal(u.pathname, `/webmasters/v3/sites/${encodeURIComponent("sc-domain:nayoo.co")}/searchAnalytics/query`);
    const d = body.dimensions[0];
    if (d === "date") return J({ rows: Array.from({ length: gscRows }, (_, i) => ({ keys: [`${body.startDate.slice(0, 8)}${String(i + 1).padStart(2, "0")}`], clicks: 10 + i, impressions: 200, ctr: 0.05, position: 8.5 })) });
    if (d === "query") return J({ rows: Array.from({ length: 305 }, (_, i) => ({ keys: [`คำค้น ${i}`], clicks: 400 - i, impressions: 1000, position: 5 })) });
    if (d === "page") return J({ rows: [{ keys: ["https://nayoo.co/"], clicks: 30, impressions: 500, position: 4 }] });
    return J({});
  }
  throw new Error("unexpected " + url);
});

await t("ตั้งค่า: ต้องมี Service Account + GA4_PROPERTY_ID หรือ GSC_SITE_URL · ช่วงวันที่ (เวลาไทย)", async () => {
  assert.equal(W.webConfig().ready, false);
  await assert.rejects(W.runWebSync("2026-11", "x"), /GA4_PROPERTY_ID/);
  Object.assign(process.env, { GA4_PROPERTY_ID: "properties/123", GSC_SITE_URL: "sc-domain:nayoo.co" });
  const c = W.webConfig(); assert.equal(c.ga4, "123"); assert.equal(c.gsc, "sc-domain:nayoo.co"); assert.equal(c.ready, true);
  assert.equal(W.prevMonthBkk(new Date("2026-11-30T22:00:00Z")), "2026-11", "05:00 วันที่ 1 ธ.ค. เวลาไทย → เดือนที่แล้ว = พ.ย.");
  assert.deepEqual(W.webRange("2026-11", new Date("2026-12-02T22:00:00Z")), { start: "2026-11-01", end: "2026-11-30", full: true });
  assert.deepEqual(W.webRange("2026-12", new Date("2026-12-16T22:00:00Z")), { start: "2026-12-01", end: "2026-12-16", full: false });
  assert.throws(() => W.webRange("2026-12", new Date("2026-11-30T22:00:00Z")), /ยังไม่มีวันที่จบแล้ว/);
});

await initializeSpreadsheet("admin@example.com");
const NOW = new Date("2026-12-02T22:00:00Z"); // 05:00 วันที่ 3 ธ.ค.
await t("ดึงเดือน พ.ย.: GA4 ยอดรวม + รายละเอียด (อื่น ๆ ทำให้ยอดตรง) · Search Console รายวัน + คำค้นหา 300 + (อื่น ๆ)", async () => {
  const r = await W.runWebSync("2026-11", "admin@example.com", NOW);
  assert.ok(r.parts.every((p) => p.status === "ok"), JSON.stringify(r.parts));
  assert.deepEqual(r.parts.map((p) => p.part), ["GA4 ยอดรวม + ตารางสรุป", "GA4 รายหน้า", "Search Console รายวัน", "Search Console หน้า", "Search Console คำค้นหา"]);
  const sum = rowsOf("WEBSITE_ANALYTICS");
  const snap = sum.find((x) => x.source === "ga4_snapshot")!;
  assert.equal(snap.website_users, "1000"); assert.equal(snap.page_views, "4000"); assert.equal(snap.sessions, "1200"); assert.equal(snap.avg_engagement_sec_per_user, "60"); assert.equal(snap.report_end, "2026-11-30");
  const days = sum.filter((x) => x.source === "search_console"); assert.equal(days.length, 3); assert.equal(days[0].property, ""); assert.equal(days[0].search_ctr_pct, "5");
  const dims = rowsOf("WEBSITE_DIMENSIONS");
  const pt = dims.filter((x) => x.dimension_type === "ga4_page_title");
  assert.deepEqual(pt.map((x) => [x.dimension_value, x.views]), [["หน้าแรก", "3000"], ["(not set)", "500"], ["(อื่น ๆ) 3 หน้า", "500"]]);
  const q = dims.filter((x) => x.dimension_type === "search_query"); assert.equal(q.length, 301); assert.match(q[300].dimension_value, /^\(อื่น ๆ\) 5 รายการ/);
  assert.ok(JSON.stringify(tabs.get("AUDIT_LOG")!.rows).includes("web_sync"));
});
await t("ดึงซ้ำ → ข้าม ไม่เพิ่มแถว · ข้อมูลเปลี่ยน (วันเพิ่ม) → อัปเดต/เพิ่มเฉพาะส่วนที่เปลี่ยน", async () => {
  const n = rowsOf("WEBSITE_ANALYTICS").length;
  const r = await W.runWebSync("2026-11", "admin@example.com", NOW);
  assert.ok(r.parts.every((p) => p.status === "skip"), JSON.stringify(r.parts)); assert.equal(rowsOf("WEBSITE_ANALYTICS").length, n);
  gscRows = 4;
  const r2 = await W.runWebSync("2026-11", "admin@example.com", NOW);
  assert.equal(r2.parts.find((p) => p.part === "Search Console รายวัน")!.inserted, 1); assert.equal(rowsOf("WEBSITE_ANALYTICS").length, n + 1);
});
await t("Cron: ดึงเฉพาะวันที่ 3–7 และเดือนที่แล้วยังไม่สำเร็จครบ · GA4 ไม่มีสิทธิ์ → แจ้งวิธีแก้ ส่วนอื่นยังทำงาน", async () => {
  assert.match(String((await W.cronWebSync(new Date("2026-12-10T22:00:00Z")) as { skipped?: string }).skipped), /3–7/);
  assert.match(String((await W.cronWebSync(new Date("2026-12-03T22:00:00Z")) as { skipped?: string }).skipped), /ดึงครบแล้ว/);
  denyGa4 = true;
  const r = await W.cronWebSync(new Date("2027-01-02T22:00:00Z")) as { parts: { part: string; status: string; message?: string }[] };
  assert.equal(r.parts[0].status, "error"); assert.match(r.parts[0].message!, /Property access management.*sa@x\.iam/);
  assert.ok(r.parts.slice(1).every((p) => p.status === "ok"));
  denyGa4 = false;
  const again = await W.cronWebSync(new Date("2027-01-03T22:00:00Z")) as { parts: { status: string }[] };
  assert.ok(again.parts.length > 0, "ครั้งก่อนมี error → วันถัดไปลองใหม่");
  const tt = await W.testWeb(); assert.equal(tt.errors.length, 0); assert.match(tt.ga4!, /123/);
});
await t("WEB_PATH_FILTER: ค่าเริ่มต้น buriram · * = ทั้งเว็บ · กรองเฉพาะหน้าที่มีคำ (GSC page contains · GA4 pagePath contains) · property = Page: +คำ · ชื่อ GA4 ใช้ชื่อเดิมจากไฟล์", async () => {
  delete process.env.WEB_PATH_FILTER; bodies.length = 0; // ไม่ตั้ง = ค่าเริ่มต้น buriram
  const r = await W.runWebSync("2027-02", "x", new Date("2027-03-05T03:00:00Z"));
  assert.ok(r.parts.every((p) => p.status !== "error"), JSON.stringify(r.parts));
  const g = bodies.find((b) => b.host === "www.googleapis.com")!.body, a = bodies.find((b) => b.host === "analyticsdata.googleapis.com")!.body;
  assert.deepEqual(g.dimensionFilterGroups, [{ filters: [{ dimension: "page", operator: "contains", expression: "buriram" }] }]);
  assert.equal((a.dimensionFilter as { filter: { fieldName: string } }).filter.fieldName, "pagePath");
  assert.ok(rowsOf("WEBSITE_ANALYTICS").some((x) => x.source === "search_console" && x.property === "Page: +buriram" && x.report_start.startsWith("2027-02")));
  assert.ok(rowsOf("WEBSITE_ANALYTICS").some((x) => x.source === "ga4_snapshot" && x.property === "GA4 123" && x.report_start === "2027-02-01"), "ยังไม่มีชื่อจากไฟล์ → GA4 <id>");
  process.env.WEB_PATH_FILTER = "*";
});
W.setWebFetchForTest(null);
console.log("ผ่านทั้งหมด (ดึงข้อมูล Website อัตโนมัติ)");
