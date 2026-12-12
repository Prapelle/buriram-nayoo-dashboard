// เรียงการ์ดในบอร์ด Kanban ตามวันที่ใกล้ถึง (9/12/2026) — รัน: npx tsx tests/board-sort.test.mts
import assert from "node:assert/strict";
const { byDate } = await import("../src/components/Board");
const rows = [{ id: "a", d: "2026-12-20" }, { id: "b", d: "" }, { id: "c", d: "2026-12-01" }, { id: "d", d: "2026-12-10T03:00:00Z" }, { id: "e", d: undefined }, { id: "f", d: "2026-12-10" }];
assert.deepEqual(byDate(rows, (r) => r.d).map((r) => r.id), ["c", "d", "f", "a", "b", "e"], "ใกล้ถึง (รวมเลยกำหนด) อยู่บน · วันเท่ากันคงลำดับเดิม · ไม่มีวันที่อยู่ล่างสุด");
assert.deepEqual(rows.map((r) => r.id), ["a", "b", "c", "d", "e", "f"], "ไม่แก้ลำดับของรายการเดิม");
assert.deepEqual(byDate([{ id: "x", d: "2026-12-10 99:99" }, { id: "y", d: "2026-12-10 09:30" }, { id: "z", d: "2026-12-09 16:00" }], (r) => r.d).map((r) => r.id), ["z", "y", "x"], "วันเดียวกันเรียงตามเวลา · ไม่ระบุเวลาอยู่ท้ายวัน");
console.log("  ✓ เรียงตามวันที่ใกล้ถึง ไม่มีวันที่อยู่ล่าง · วันเดียวกันเรียงตามเวลา\nboard-sort: ผ่านทั้งหมด");
