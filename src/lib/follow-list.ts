import { CLOSED_BUY, CLOSED_CALL } from "./lead-insights";
import { normCall } from "./lead-options";
import { estIncome, statusFieldOf, type Lead } from "./leads";

/**
 * รายชื่อลูกค้าที่ติดตาม (18/12/2026) — แท็บในหน้ารายงาน Lead
 * - Lead ฝั่งซื้อ (ซื้อ / เช่า / สร้าง) ที่ Call Status รอเข้าชม ขึ้นไป (รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ)
 * - ถือ lead ในมือ = Lead ฝั่งซื้อที่ยังไม่ปิดงาน (ไม่ใช่ ซื้อสำเร็จ / กู้ไม่ผ่าน / ไม่สนใจ / Close / Archive)
 * - NEW = เข้าขั้น Qualified (หรือรับ Lead) ภายใน 7 วันล่าสุด
 */
export const FOLLOW_CALL = ["รอเข้าชม", "เข้าชมแล้ว", "จอง", "ซื้อสำเร็จ"];
export const NEW_DAYS = 7;

const isBuy = (r: Lead) => !!r.need && statusFieldOf(r.need) !== "sell_status";

export type FollowRow = { lead: Lead; call: string; income: number | null; isNew: boolean };

export function followList(leads: Lead[], today: string): { rows: FollowRow[]; inHand: number; totalIncome: number } {
  const cut = new Date(Date.parse(today + "T00:00:00Z") - NEW_DAYS * 864e5).toISOString().slice(0, 10);
  const buy = leads.filter(isBuy);
  const inHand = buy.filter((r) => !CLOSED_CALL.includes(normCall(r.call_status)) && !CLOSED_BUY.includes(r.buy_status)).length;
  const rows: FollowRow[] = buy
    .map((r) => ({ lead: r, call: normCall(r.call_status), income: estIncome(r.offer_price, r.commission_pct), isNew: ((r.qualified_at || r.received_at) ?? "").slice(0, 10) >= cut }))
    .filter((x) => FOLLOW_CALL.includes(x.call))
    // วันปิดใกล้สุดอยู่บน (ไม่ระบุ = ท้าย) แล้วตามชื่อ
    .sort((a, b) => (a.lead.close_duration || "9999").localeCompare(b.lead.close_duration || "9999") || (a.lead.customer_name ?? "").localeCompare(b.lead.customer_name ?? "", "th"));
  const totalIncome = Math.round(rows.reduce((s, r) => s + (r.income ?? 0), 0) * 100) / 100;
  return { rows, inHand, totalIncome };
}
