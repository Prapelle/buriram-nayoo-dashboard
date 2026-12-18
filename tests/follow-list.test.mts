// 18/12/2026 — รายชื่อลูกค้าที่ติดตาม (หน้ารายงาน Lead) · รัน: npx tsx tests/follow-list.test.mts
import assert from "node:assert/strict";
import { followList } from "../src/lib/follow-list";
const L = (o: Record<string, string>) => ({ lead_id: o.customer_name, need: "ซื้อ", call_status: "รอเข้าชม", received_at: "2026-11-01", ...o });
const leads = [
  L({ customer_name: "ก", call_status: "จอง", offer_price: "2690000", commission_pct: "3", close_duration: "2026-11-30" }),
  L({ customer_name: "ข", call_status: "รอเข้าชม", offer_price: "3000000", commission_pct: "3", close_duration: "2026-12-30", qualified_at: "2026-12-15" }),
  L({ customer_name: "ค", call_status: "ติดต่อได้แล้ว" }),
  L({ customer_name: "ง", call_status: "ไม่สนใจ" }),
  L({ customer_name: "จ", need: "ขาย", call_status: "จอง" }),
  L({ customer_name: "ฉ", call_status: "เข้าชมแล้ว" }),
];
const r = followList(leads, "2026-12-18");
assert.deepEqual(r.rows.map((x) => x.lead.customer_name), ["ก", "ข", "ฉ"]); // ขึ้นไปจาก รอเข้าชม · ฝั่งซื้อ · วันปิดใกล้สุดก่อน ไม่ระบุท้าย
assert.equal(r.inHand, 4); // ก ข ค ฉ (ไม่นับ ไม่สนใจ / ฝั่งขาย)
assert.equal(r.totalIncome, 80700 + 90000);
assert.deepEqual(r.rows.map((x) => x.isNew), [false, true, false]);
console.log("ผ่านทั้งหมด (รายชื่อลูกค้าที่ติดตาม)");
