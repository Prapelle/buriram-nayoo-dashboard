/**
 * ยอด Listing ฝั่งขายรายเดือน (11/12/2026) — กติกาล้วน ไม่แตะฐานข้อมูล
 * - Open Listing      = จำนวน Lead ขายที่ "ย้ายเข้า" สถานะ สัญญาเปิด ในเดือนนั้น
 * - Exclusive Listing = จำนวน Lead ขายที่ "ย้ายเข้า" สถานะ เซ็นสัญญา ในเดือนนั้น
 * นับจากประวัติ LEAD_STATUS_LOG (field = sell_status) ตามเวลาไทยของ changed_at
 * Lead เดียวกันย้ายเข้าสถานะเดิมหลายครั้งในเดือนเดียว (ลากไปมา) นับครั้งเดียว · ย้ายเข้าอีกในเดือนถัดไปนับในเดือนนั้น
 * ลีดขายรับเข้า = Lead ที่ Need = ขาย นับตามเดือนของวันที่รับ (lead_id ไม่ซ้ำ)
 */
import { SELL_NEEDS } from "./lead-options";

export const OPEN_LISTING_STATUS = "สัญญาเปิด";
export const EXCLUSIVE_LISTING_STATUS = "เซ็นสัญญา";

type Row = Record<string, string>;
export type ListingMonth = { month: string; open: number; exclusive: number; sellLeads: number };

/** เดือน (YYYY-MM) ตามเวลาไทยของเวลา ISO · วันที่ล้วน (YYYY-MM-DD) ใช้ตามนั้น */
export function thMonthOf(iso: unknown): string {
  const s = String(iso ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(0, 7);
  const t = Date.parse(s);
  return Number.isNaN(t) ? "" : new Date(t + 7 * 3600e3).toISOString().slice(0, 7);
}

/** รายการเดือนตั้งแต่ from ถึง to (รวมทั้งสองฝั่ง, YYYY-MM) */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  if (!y || !m || !ty || !tm) return out;
  while ((y < ty || (y === ty && m <= tm)) && out.length < 240) { out.push(`${y}-${String(m).padStart(2, "0")}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}

/**
 * นับยอดรายเดือนของเดือนที่ขอ (months) — เดือนที่ไม่มีความเคลื่อนไหวเป็น 0
 * logs = แถวจาก LEAD_STATUS_LOG · leads = แถว Lead (ใช้ lead_id, need, received_at)
 */
export function listingMonthly(logs: Row[], leads: Row[], months: string[]): ListingMonth[] {
  const want = new Set(months);
  const open = new Map<string, Set<string>>(), excl = new Map<string, Set<string>>(), sell = new Map<string, Set<string>>();
  const put = (m: Map<string, Set<string>>, month: string, id: string) => { if (!m.has(month)) m.set(month, new Set()); m.get(month)!.add(id); };
  for (const r of logs) {
    if (r.field !== "sell_status") continue;
    const to = String(r.to_status ?? "").trim();
    if (to !== OPEN_LISTING_STATUS && to !== EXCLUSIVE_LISTING_STATUS) continue;
    if (String(r.from_status ?? "").trim() === to) continue;
    const month = thMonthOf(r.changed_at), id = String(r.lead_id || r.lead_code || "").trim();
    if (!want.has(month) || !id) continue;
    put(to === OPEN_LISTING_STATUS ? open : excl, month, id);
  }
  for (const r of leads) {
    if (!SELL_NEEDS.includes(String(r.need ?? ""))) continue;
    const month = String(r.received_at ?? "").slice(0, 7), id = String(r.lead_id ?? "").trim();
    if (!want.has(month) || !id) continue;
    put(sell, month, id);
  }
  return months.map((month) => ({ month, open: open.get(month)?.size ?? 0, exclusive: excl.get(month)?.size ?? 0, sellLeads: sell.get(month)?.size ?? 0 }));
}
