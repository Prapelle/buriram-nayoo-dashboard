// คอลัมน์สำคัญหายในไฟล์ Meta Ads (2/12/2026) — รัน: npx tsx tests/import-missing.test.mts
import assert from "node:assert/strict";
const P = await import("../src/lib/import/plan");
const S = await import("../src/lib/import/specs");
const t = (name: string, fn: () => void) => { fn(); console.log("  ✓", name); };
const spec = S.SPECS.find((s) => s.id === "fb_ads")!;
const plan = (csv: string) => P.buildPlan({ spec, table: P.parseInput(csv), ctx: { area: "unknown" }, existing: new Map(), areaMap: new Map() });
const full = ["Reporting starts", "Reporting ends", "Ad name", "Ad delivery", "Results", "Result indicator", "Amount spent (THB)", "Impressions", "Reach", "Quality ranking", "Ad set name", "Campaign name", "Clicks (all)"];

t("ไฟล์ครบ = ไม่มีคำเตือนสีแดง", () => {
  const p = plan(`${full.join(",")}\n2026-11-01,2026-11-30,A1,active,10,actions:link_click,100,1000,800,Average,Set1,Camp,50`);
  assert.deepEqual(p.missing, []);
});
t("ไม่มีคอลัมน์ (แบบไฟล์ ต.ค./พ.ย.) → แจ้งชื่อคอลัมน์ + ผลกระทบ · ไม่ซ้ำในคำเตือนสีเหลือง", () => {
  const cols = ["Reporting starts", "Reporting ends", "Ad name", "Results", "Amount spent (THB)", "Impressions", "Reach", "Ad set name", "Campaign name"];
  const p = plan(`${cols.join(",")}\n2026-11-01,2026-11-30,A1,10,100,1000,800,Set1,Camp`);
  assert.deepEqual(p.missing.map((m) => m.column).sort(), ["Ad delivery", "Clicks (all)", "Quality ranking", "Result indicator"].sort());
  assert.ok(p.missing.every((m) => m.impact && !m.empty));
  assert.ok(!p.warnings.some((w) => w.includes("Result indicator")), "คอลัมน์สำคัญไม่ซ้ำในคำเตือนสีเหลือง");
});
t("มีคอลัมน์แต่ว่างทุกแถว = นับว่าหาย (empty)", () => {
  const p = plan(`${full.join(",")}\n2026-11-01,2026-11-30,A1,active,10,,100,1000,800,Average,Set1,Camp,50\n2026-11-01,2026-11-30,A2,active,5,,50,500,400,Average,Set1,Camp,20`);
  assert.deepEqual(p.missing.map((m) => [m.column, m.empty]), [["Result indicator", true]]);
});
console.log("import-missing: ผ่านทั้งหมด");
