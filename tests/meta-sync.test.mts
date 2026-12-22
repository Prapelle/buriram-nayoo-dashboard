// ดึงข้อมูล Facebook Ads + Page จาก Meta อัตโนมัติ (2/12/2026) — Graph API จำลอง · รัน: npx tsx tests/meta-sync.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install, tabs } from "./integration/fake-sheets.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "admin@example.com", AUTH_SECRET: "cron-secret-0123456789abcdef" });
install("SHEET");
const M = await import("../src/lib/meta-sync");
const P = await import("../src/lib/import/plan");
const S = await import("../src/lib/import/specs");
const K = await import("../src/lib/cron-key");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const rowsOf = (tab: string) => { const v = tabs.get(tab)!.rows as string[][]; return v.slice(1).map((r) => Object.fromEntries(v[0].map((h, i) => [h, String(r[i] ?? "")]))); };

// Graph API จำลอง
const calls: string[] = []; let badMetric = false, tokenExpired = false, noUserContent = false;
const J = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
M.setMetaFetchForTest(async (url) => {
  const u = new URL(url); calls.push(u.pathname + "?" + [...u.searchParams.keys()].filter((k) => k !== "access_token").join(","));
  if (tokenExpired) return J({ error: { message: "Error validating access token", code: 190 } }, 400);
  const p = u.pathname.replace(/^\/v\d+\.\d+\//, "");
  if (p === "act_111/insights") {
    if (!u.searchParams.has("after")) { assert.equal(u.searchParams.get("level"), "ad"); const tr = JSON.parse(u.searchParams.get("time_range")!); assert.match(tr.since, /^2026-1[0-2]-01$/); assert.ok(tr.until >= tr.since, "ช่วงวันที่ถูกต้อง"); }
    if (!u.searchParams.has("after")) return J({ data: [
      { ad_id: "a1", ad_name: "บ้านเดี่ยว-ลีด", adset_name: "Buriram 25-45", campaign_name: "Lead Nov", account_name: "NAYOO Ads", spend: "1500.50", impressions: "40000", reach: "20000", clicks: "800", cpc: "1.88", quality_ranking: "AVERAGE", engagement_rate_ranking: "ABOVE_AVERAGE", conversion_rate_ranking: "AVERAGE", attribution_setting: "7d_click_1d_view", results: [{ indicator: "actions:onsite_conversion.messaging_conversation_started_7d", values: [{ value: "45" }] }], cost_per_result: [{ indicator: "x", values: [{ value: "33.34" }] }] },
    ], paging: { next: `${u.origin}${u.pathname}?after=2&access_token=x` } });
    return J({ data: [{ ad_id: "a2", ad_name: "ทาวน์โฮม", adset_name: "Surin", campaign_name: "Lead Nov", account_name: "NAYOO Ads", spend: "300", impressions: "9000", reach: "6000", clicks: "120", cpc: "2.5" }, { ad_id: "a3", ad_name: "ไม่ได้รัน", adset_name: "X", spend: "0", impressions: "0" }] });
  }
  if (p === "act_111/ads") return J({ data: [{ id: "a1", effective_status: "ACTIVE", adset: { daily_budget: "50000", end_time: "2026-12-31T00:00:00+0700", bid_strategy: "LOWEST_COST_WITHOUT_CAP" } }, { id: "a2", effective_status: "PAUSED", adset: { lifetime_budget: "300000" } }] });
  if (p === "act_111") return J({ name: "NAYOO Ads", currency: "THB" });
  if (p === "999") return J({ name: "บุรีรัมย์น่าอยู่", access_token: "PAGE_TOKEN" });
  if (p === "999/posts") {
    assert.equal(u.searchParams.get("access_token"), "PAGE_TOKEN", "อ่านโพสต์ด้วย page token");
    if (noUserContent && /comments/.test(u.searchParams.get("fields") ?? "")) return J({ error: { code: 10, message: "(#10) This endpoint requires the 'pages_read_user_content' permission" } }, 403);
    const im = /insights\.metric\(([^)]+)\)/.exec(u.searchParams.get("fields") ?? "");
    if (im) { // ตัวชี้วัดโพสต์ผ่าน field expansion (Meta v26 เลิก ?ids= · 23/12/2026)
      const metrics = im[1].split(",");
      if (badMetric && metrics.includes("post_clicks_by_type")) return J({ error: { message: "(#100) The value must be a valid insights metric", code: 100 } }, 400);
      const val: Record<string, unknown> = { post_media_view: 5000, post_total_media_view_unique: 3200, post_clicks_by_type: { "link clicks": 70, "photo view": 30, "other clicks": 10 } };
      return J({ data: ["999_501", "999_502"].map((id) => ({ id, insights: { data: metrics.map((m) => ({ name: m, values: [{ value: val[m] }] })) } })) });
    }
    return J({ data: [
      { id: "999_501", created_time: "2026-11-05T03:00:00+0000", message: "บ้านใหม่ใจกลางเมือง\nรายละเอียด, ราคา \"พิเศษ\"", permalink_url: "https://www.facebook.com/999/posts/501", status_type: "added_photos", shares: { count: 4 }, comments: { summary: { total_count: 6 } }, reactions: { summary: { total_count: 120 } } },
      { id: "999_502", created_time: "2026-11-20T12:30:00+0000", message: "คลิปรีวิว", permalink_url: "https://www.facebook.com/reel/502", status_type: "added_video", comments: { summary: { total_count: 0 } }, reactions: { summary: { total_count: 15 } } },
    ] });
  }
  if (u.searchParams.has("ids")) throw new Error("ห้ามใช้ ?ids= (Meta v26 เลิกแล้ว)");
  if (p === "999/insights") return J({ data: [{ name: "page_total_media_view_unique", values: [{ value: 0, end_time: "2026-11-01T08:00:00+0000" }, { value: 812, end_time: "2026-11-02T08:00:00+0000" }, { value: 905, end_time: "2026-11-03T08:00:00+0000" }, { value: 1, end_time: "2026-12-01T08:00:00+0000" }] }] });
  return J({ error: { message: `unknown ${p}`, code: 100 } }, 400);
});

await t("ช่วงเดือนตามเวลาไทย · เดือนที่แล้ว · รูปแบบเวลาแบบไฟล์ Meta · CSV ใส่เครื่องหมายคำพูดให้ถูก", () => {
  assert.deepEqual(M.monthRange("2026-11"), { start: "2026-11-01", end: "2026-11-30", sinceUnix: Date.UTC(2026, 10, 1) / 1000 - 25200, untilUnix: Date.UTC(2026, 11, 1) / 1000 - 25200 });
  assert.equal(M.previousMonth(new Date("2026-12-01T01:00:00Z")), "2026-11"); assert.equal(M.previousMonth(new Date("2026-01-01T00:30:00Z")), "2025-12");
  assert.equal(M.previousMonth(new Date("2026-11-30T18:00:00Z")), "2026-11", "ตี 1 วันที่ 1 ธ.ค. เวลาไทย = ยังเป็น 30 พ.ย. ที่ UTC → เดือนที่แล้ว = พ.ย.");
  assert.equal(M.mdyTime("2026-11-05T03:00:00+0000"), "11/05/2026 10:00");
  assert.equal(M.toCsv(["a", "b"], [["x,y", 'say "hi"']]), 'a,b\n"x,y","say ""hi"""');
  assert.throws(() => M.monthRange("2026-13"), /YYYY-MM/);
  assert.deepEqual(M.monthRange("2026-12", "2026-12-05"), { start: "2026-12-01", end: "2026-12-05", sinceUnix: Date.UTC(2026, 11, 1) / 1000 - 25200, untilUnix: Date.UTC(2026, 11, 6) / 1000 - 25200 }, "ดึงรายวัน: ต้นเดือน → เมื่อวาน");
  assert.equal(M.monthRange("2026-11", "2026-12-05").end, "2026-11-30", "เดือนที่ผ่านไปแล้ว = ครบเดือน");
  assert.equal(M.yesterdayBkk(new Date("2026-11-30T22:00:00Z")), "2026-11-30", "Cron 05:00 วันที่ 1 ธ.ค. → เมื่อวาน 30 พ.ย. (ดึง พ.ย. ครบเดือน)");
  assert.equal(M.yesterdayBkk(new Date("2026-12-16T22:00:00Z")), "2026-12-16");
});
await t("ยังไม่ตั้งค่า → ไม่ดึง · ตั้งแล้วอ่านค่าถูก (act_ เติมให้)", async () => {
  await assert.rejects(M.runMetaSync("2026-11", "x"), /META_ACCESS_TOKEN/);
  Object.assign(process.env, { META_ACCESS_TOKEN: "SYS_TOKEN", META_AD_ACCOUNT_ID: "111", META_PAGE_ID: "999" });
  const c = M.metaConfig(); assert.equal(c.ads, "act_111"); assert.equal(c.page, "999"); assert.equal(c.ver, "v25.0");
});
await t("ไฟล์ที่สร้างตรงกับรูปแบบไฟล์ส่งออกของ Meta (ระบบนำเข้าตรวจประเภทได้เอง)", async () => {
  const ads = await M.fetchAdsCsv("2026-11"); assert.equal(ads.rows, 2, "แอดที่ไม่ได้ใช้เงิน/ไม่ได้แสดง ไม่นำมา");
  assert.equal(P.detectSpec(P.parseInput(ads.csv).headers).spec?.id, "fb_ads");
  const plan = P.buildPlan({ spec: S.SPEC_BY_ID.fb_ads, table: P.parseInput(ads.csv), ctx: { area: "unknown", reportStart: ads.start, reportEnd: ads.end }, existing: new Map(), areaMap: new Map() });
  assert.equal(plan.counts.insert, 2); assert.deepEqual(plan.missing, [], "คอลัมน์สำคัญครบ");
  const posts = await M.fetchPostsCsv("2026-11"); assert.equal(P.detectSpec(P.parseInput(posts.csv).headers).spec?.id, "fb_page");
  const views = await M.fetchViewersCsv("2026-11"); assert.equal(P.detectSpec(P.parseInput(views.csv).headers).spec?.id, "fb_page_viewers");
  assert.equal(views.rows, 3, "เฉพาะวันในเดือน (end_time − 1 วัน)");
});

await initializeSpreadsheet("admin@example.com");
await t("ดึง + นำเข้าทั้งเดือน: Ads 2 แอด · โพสต์ 2 โพสต์ (Lifetime) · ผู้ชมรายวัน · บันทึกผลล่าสุด + Audit", async () => {
  const r = await M.runMetaSync("2026-11", "admin@example.com");
  assert.deepEqual(r.parts.map((p) => [p.part, p.status]), [["Facebook Ads", "ok"], ["โพสต์ Facebook Page", "ok"], ["ผู้ชมเพจรายวัน", "ok"]], JSON.stringify(r.parts));
  const ads = rowsOf("META_ADS");
  const a1 = ads.find((x) => x.ad_name === "บ้านเดี่ยว-ลีด")!;
  assert.equal(a1.amount_spent_thb, "1500.5"); assert.equal(a1.results, "45"); assert.equal(a1.result_indicator, "actions:onsite_conversion.messaging_conversation_started_7d");
  assert.equal(a1.ad_set_budget, "500"); assert.equal(a1.ad_set_budget_type, "Daily"); assert.equal(a1.ad_delivery, "active"); assert.equal(a1.report_start, "2026-11-01");
  assert.equal(ads.find((x) => x.ad_name === "ทาวน์โฮม")!.ad_set_budget, "3000");
  const posts = rowsOf("FB_PAGE_POSTS");
  const p1 = posts.find((x) => x.post_id === "501")!;
  assert.equal(p1.page_id, "999"); assert.equal(p1.page_name, "บุรีรัมย์น่าอยู่"); assert.equal(p1.metric_scope, "lifetime");
  assert.equal(p1.views, "5000"); assert.equal(p1.reach, "3200"); assert.equal(p1.reactions, "120"); assert.equal(p1.link_clicks, "70"); assert.equal(p1.total_clicks, "110"); assert.equal(p1.reactions_comments_shares, "130");
  assert.match(p1.publish_time, /^2026-11-05.10:00/, p1.publish_time);
  const v = rowsOf("FB_PAGE_INSIGHTS").filter((x) => x.metric === "viewers"); assert.deepEqual(v.map((x) => [x.metric_date, x.value]), [["2026-11-01", "812"], ["2026-11-02", "905"], ["2026-11-30", "1"]]);
  assert.equal(((await M.lastMetaSync()) as { month: string }).month, "2026-11");
  assert.ok(JSON.stringify(tabs.get("AUDIT_LOG")!.rows).includes("meta_sync"));
});
await t("ดึงซ้ำวันเดียวกัน → ข้าม (ข้อมูลเหมือนเดิม) ไม่เกิดแถวซ้ำ", async () => {
  const n = rowsOf("META_ADS").length;
  const r = await M.runMetaSync("2026-11", "admin@example.com");
  assert.equal(r.parts[0].status, "skip"); assert.equal(rowsOf("META_ADS").length, n);
});
await t("เดือนที่มีไฟล์โฆษณาที่คนนำเข้าเอง → ข้ามโฆษณา ไม่ปนกัน (กันยอดซ้ำ) · โพสต์/ผู้ชมยังดึงตามปกติ", async () => {
  const Sh = await import("../src/lib/sheets");
  const A = await Sh.readTab("META_ADS"), B = await Sh.readTab("IMPORT_BATCHES");
  await Sh.appendRows("IMPORT_BATCHES", [Sh.toRow(B.headers, { batch_id: "manual-sep", uploaded_by: "admin@example.com", filename: "Ads-Sep.csv", status: "success", report_type: "fb_ads" })]);
  await Sh.appendRows("META_ADS", [Sh.toRow(A.headers, { record_id: "x1", report_start: "2026-09-01", report_end: "2026-09-30", ad_set_name: "S", ad_name: "A", amount_spent_thb: "100", source_batch_id: "manual-sep", row_key: "manual-sep-1" })]);
  const n = rowsOf("META_ADS").length;
  const r = await M.runMetaSync("2026-09", "admin@example.com", "2026-12-01");
  assert.equal(r.parts[0].status, "skip"); assert.match(r.parts[0].message ?? "", /Ads-Sep\.csv.*ไม่ให้ยอดซ้ำ/);
  assert.equal(rowsOf("META_ADS").length, n, "ไม่เพิ่ม/แก้แถวโฆษณา");
  assert.notEqual(r.parts[1].status, "error");
});
await t("ดึงรายวัน: ชุดโฆษณาวันใหม่ (ช่วงยาวขึ้น) แทนที่ชุดเมื่อวานของเดือนเดียวกัน ยอดไม่นับซ้ำ · ไม่แตะไฟล์ที่คนนำเข้าเอง", async () => {
  const dec = () => rowsOf("META_ADS").filter((x) => x.report_start === "2026-12-01");
  const r1 = await M.runMetaSync("2026-12", "cron", "2026-12-05"); assert.equal(r1.parts[0].status, "ok", JSON.stringify(r1.parts[0]));
  assert.equal(dec().length, 2); assert.ok(dec().every((x) => x.report_end === "2026-12-05"));
  const r2 = await M.runMetaSync("2026-12", "cron", "2026-12-06"); assert.equal(r2.parts[0].status, "ok");
  assert.match(r2.parts[0].message ?? "", /แทนที่ข้อมูลรอบก่อน/);
  assert.equal(dec().length, 2, "เหลือเฉพาะชุดล่าสุด"); assert.ok(dec().every((x) => x.report_end === "2026-12-06"));
  assert.ok(rowsOf("META_ADS").some((x) => x.report_start === "2026-11-01" && x.report_end === "2026-11-30"), "เดือนก่อนไม่ถูกแตะ");
  await assert.rejects(M.runMetaSync("2026-12", "x", "2026-11-30"), /ยังไม่มีวันที่จบแล้ว/);
});
await t("token ไม่มีสิทธิ์ pages_read_user_content → ยังได้โพสต์ + ยอดวิว/รีแอ็กชัน ช่องคอมเมนต์ว่าง และแจ้งในผล", async () => {
  noUserContent = true;
  const f = await M.fetchPostsCsv("2026-11"); assert.equal(f.rows, 2); assert.deepEqual(f.lacking, ["comments"]);
  const tb = P.parseInput(f.csv), cells = tb.records.find((x) => x.cells[0] === "501")!.cells;
  const row = Object.fromEntries(tb.headers.map((h, i) => [h, cells[i]]));
  assert.equal(String(row["Views"]), "5000"); assert.equal(String(row["Reactions"]), "120"); assert.equal(row["Comments"], ""); assert.equal(row["Reactions, Comments and Shares"], "");
  noUserContent = false;
});
await t("Meta ไม่รู้จักตัวชี้วัดบางตัว → ข้ามตัวนั้น ใช้ตัวที่เหลือ และแจ้งในผล", async () => {
  badMetric = true;
  const f = await M.fetchPostsCsv("2026-11");
  assert.deepEqual(f.skippedMetrics, ["post_clicks_by_type"]); assert.equal(f.rows, 2);
  badMetric = false;
});
await t("รหัสเชื่อมต่อหมดอายุ → แจ้งชัดเจนแต่ละส่วน ไม่ล้มทั้งระบบ · ทดสอบการเชื่อมต่อบอกปัญหา", async () => {
  tokenExpired = true;
  const r = await M.runMetaSync("2026-10", "admin@example.com");
  assert.ok(r.parts.every((p) => p.status === "error" && /หมดอายุ/.test(p.message ?? "")), JSON.stringify(r.parts));
  const tt = await M.testMeta(); assert.equal(tt.errors.length, 2);
  tokenExpired = false;
  const ok = await M.testMeta(); assert.equal(ok.ads, "NAYOO Ads (THB)"); assert.equal(ok.page, "บุรีรัมย์น่าอยู่");
});
await t("รหัส Cron: ถูกต้องเท่านั้นที่ผ่าน", async () => {
  const key = await K.cronKey(process.env.AUTH_SECRET!);
  assert.equal(await K.isCronRequest(new Request("https://x/", { headers: { "x-cron-key": key } })), true);
  assert.equal(await K.isCronRequest(new Request("https://x/", { headers: { "x-cron-key": "0".repeat(64) } })), false);
  assert.equal(await K.isCronRequest(new Request("https://x/")), false);
});
M.setMetaFetchForTest(null);
console.log("ผ่านทั้งหมด (ดึงข้อมูล Meta อัตโนมัติ)");
