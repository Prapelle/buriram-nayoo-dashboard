// Search Console วันเดียวกันหลาย property → ใช้แถวนำเข้าล่าสุด ไม่นับซ้ำ (22/12/2026) · รัน: npx tsx tests/gsc-dedupe.test.mts
import assert from "node:assert/strict";
import { gscDaily, searchAt } from "../src/lib/performance";
import type { Row } from "../src/lib/dashboard";
const d = (day: string, property: string, clicks: number, at: string) => ({ source: "search_console", granularity: "day", property, report_start: day, report_end: day, search_clicks: String(clicks), search_impressions: "100", search_position: "5", imported_at: at }) as unknown as Row;
const web = [d("2026-11-01", "", 10, "2026-11-02"), d("2026-11-01", "Page: +buriram", 4, "2026-12-03"), d("2026-11-02", "", 6, "2026-11-03"), d("2026-12-01", "", 99, "2026-12-02")];
assert.equal(gscDaily(web, "2026-11-01", "2026-11-30").length, 2);
const s = searchAt(web, { from: "2026-11-01", to: "2026-11-02" })!;
assert.equal(s.clicks, 10, "วันที่ 1 ใช้แถวล่าสุด (4) + วันที่ 2 (6) = 10 ไม่ใช่ 20");
console.log("ผ่านทั้งหมด (Search Console ไม่นับซ้ำ)");
