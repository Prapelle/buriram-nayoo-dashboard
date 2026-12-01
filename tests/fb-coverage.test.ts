// รัน: npx tsx tests/fb-coverage.test.ts
// Facebook Page รายวัน (1/12/2026): วันที่อยู่ในไฟล์แต่ยังไม่มีโพสต์ (แถวเป็น 0 ทั้งหมด ถูกข้าม) ต้องไม่ขึ้นว่า "ขาด" ใน Checklist
import assert from "node:assert/strict";
import { buildPlan, detectSpec, parseInput } from "../src/lib/import/plan";
import { buildChecklist } from "../src/lib/data-checklist";
import type { DashData } from "../src/lib/dashboard";

const H = '"Post ID","Page ID","Page name",Title,Description,"Duration (sec)","Publish time","Caption type",Permalink,"Is crosspost","Is share","Post type",Languages,"Custom labels","Funded content status","Data comment",Date,Reactions,Comments,Shares';
const row = (d: string, re: number) => `111,999,เพจ,t,,0,"11/02/2026 23:20",N/A,https://x,0,0,Photos,,,,,${d},${re},0,0`;
const text = [H, row("11/01/2026", 0), row("11/02/2026", 3), row("11/03/2026", 1)].join("\n") + "\n";
const t = parseInput(text);
const spec = detectSpec(t.headers).spec!;
assert.equal(spec.id, "fb_page");
const p = buildPlan({ spec, table: t, ctx: { filename: "x.csv", area: "unknown", snapshotDate: "2026-12-01" }, existing: new Map(), areaMap: new Map() });
assert.equal(p.counts.insert, 2); assert.equal(p.counts.skip, 1);
assert.deepEqual(p.period, { start: "2026-11-01", end: "2026-11-03" });
console.log("  ✓ ช่วงวันที่ของไฟล์นับวันที่ข้าม (ยังไม่มีโพสต์) ด้วย: 1–3 พ.ย.");

const posts = p.planned.filter((x) => x.rec).map((x) => Object.fromEntries(Object.entries(x.rec!).map(([k, v]) => [k, String(v)])));
const d = { meta: [], google: [], gtime: [], posts, line: [], leads: [], sales: [], excludedPages: [], lastImport: "", web: [], fbPage: [], targets: [] } as unknown as DashData;
const item = (spans?: [string, string][]) => buildChecklist(d, "2026-11", "2026-11-04", { fbPostSpans: spans })!.items.find((x) => x.key === "fb_posts")!;
assert.equal(item().status, "บางส่วน"); assert.match(item().detail, /ขาด 1 พ.ย./);
assert.equal(item([[p.period.start, p.period.end]]).status, "ครบ");
console.log("  ✓ Checklist: ไม่มีช่วงไฟล์ → ขาด 1 พ.ย. · มีช่วงไฟล์ 1–3 พ.ย. → ครบ");
console.log("ผ่านทั้งหมด");
