// รัน: npx tsx tests/gads-campaign-v2.test.ts
// Google Ads Campaign report รูปแบบใหม่ (1/12/2026): คอลัมน์ "Campaign" แทน "Campaign Name", ไม่มี Campaign Group Name, มีแถว "Total: …" ท้ายไฟล์
import assert from "node:assert/strict";
import { buildPlan, detectSpec, parseInput, periodsFromFilename } from "../src/lib/import/plan";

const text = [
  "Campaign report",
  '"November 1, 2026 - November 30, 2026"',
  "Campaign status,Campaign,Budget,Budget name,Budget type,Currency code,Status,Status reasons,Optimization score,Campaign type,Bid strategy type,Avg. CPM,Conversions,Conv. rate,Cost / conv.,Impr.,Clicks,CTR,Cost,Conv. (Platform Comparable),Conv. value / Cost (Platform Comparable)",
  'Paused,มือสอง-ซื้อบ้าน-คำกว้าง,20.00, --,Daily,THB,Paused,campaign paused, --,Search,Maximize clicks,257.04,0.00,0.00%,0.00,"2,314",202,8.73%,594.79,0.00,0.00',
  "Paused,หาโครงการใหม่,100.00, --,Daily,THB,Paused,campaign paused, --,Search,Maximize clicks,0,0.00,0.00%,0.00,0,0, --,0.00,0.00,0",
  'Enabled,โครงการใหม่ หาบ้าน-eng คำเเคบ+ Location กว้าง,150.00, --,Daily,THB,Eligible (Limited),limited by budget; limited by bidding strategy type,75.17,Search,Maximize clicks,184.06,43.45,4.89%,68.85,"16,254",888,5.46%,2991.70,0.00,0.00',
  'Total: Campaigns, --, --, --, --,THB, --,, --, --, --,125.20,100.31,1.09%,224.80,"180,109","9,227",5.12%,22549.80,0.00,0.00',
  'Total: Account,,,,,THB,,,,,,125.20,100.31,1.09%,224.80,"180,109","9,227",5.12%,22549.80,0.00,0.00',
  'Total: Search,,,,,THB,,,,Search,,229.55,100.31,1.64%,214.46,"93,718","6,109",6.52%,21512.60,0.00,0.00',
  "",
].join("\n");

const t = parseInput(text);
const spec = detectSpec(t.headers).spec;
assert.equal(spec?.id, "gads_campaigns"); console.log("  ✓ ตรวจเป็น Google Ads Campaign Report");
assert.deepEqual(periodsFromFilename(t.preamble!), { start: "2026-11-01", end: "2026-11-30" }); console.log("  ✓ อ่านช่วงวันที่จากหัวรายงาน");
const p = buildPlan({ spec: spec!, table: t, ctx: { filename: "Campaign_report_2.csv", area: "unknown", reportStart: "2026-11-01", reportEnd: "2026-11-30" }, existing: new Map(), areaMap: new Map() });
assert.deepEqual(p.errors, []);
assert.equal(p.counts.insert, 3); assert.equal(p.counts.total, 3); console.log("  ✓ นำเข้า 3 แคมเปญ ข้ามแถว Total 3 แถว");
const r = p.planned.map((x) => x.rec!);
assert.equal(r[0].campaign_name, "มือสอง-ซื้อบ้าน-คำกว้าง"); assert.equal(r[0].campaign_status, "Paused"); assert.equal(r[0].cost_thb, 594.79); assert.equal(r[0].clicks, 202); assert.equal(r[0].ctr_pct, 8.73);
assert.equal(r[1].ctr_pct, ""); assert.equal(r[2].cost_thb, 2991.7);
assert.equal(JSON.parse(String(r[2].raw_json))["Impr."], "16,254");
console.log("  ✓ ค่าในแต่ละช่องถูกต้อง (CTR ' --' = ว่าง) และคอลัมน์อื่นเก็บใน raw_json");
assert.ok(!p.warnings.some((w) => w.includes("Campaign Name"))); console.log("  ✓ ไม่เตือนว่าไม่พบ Campaign Name");
const old = parseInput("Campaign Name,Campaign Group Name,Campaign Status,Cost,Clicks,CTR\nA,,Enabled,THB1,2,5%\n");
assert.equal(detectSpec(old.headers).spec?.id, "gads_campaigns"); console.log("  ✓ ไฟล์รูปแบบเดิมยังใช้ได้");
console.log("ผ่านทั้งหมด");
