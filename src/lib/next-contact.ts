/**
 * บังคับใส่ "ติดต่อครั้งถัดไป" ทุกครั้งที่ย้ายสถานะ (2/12/2026) — ฟังก์ชันล้วน ใช้ทั้งฝั่ง Server และฟอร์ม
 * - Lead: ย้าย Sell / Call / Buy Status (บอร์ด หรือฟอร์ม) และสร้าง Lead ใหม่จากฟอร์ม → ต้องมีวัน ≥ วันนี้
 * - Developer / Home Builder: ย้าย Status (บอร์ด หรือฟอร์ม) และสร้างรายการใหม่ → ต้องมีวัน ≥ วันนี้
 * - สถานะปิดงานแล้ว (ขายแล้ว / ซื้อสำเร็จ / ไม่สนใจ / ปิดการขาย / สถานะอัตโนมัติ ฯลฯ) ไม่ต้องใส่
 * ระบบเสนอวันให้ = อีก 3 วันทำการ (จันทร์–เสาร์) แก้ได้ แต่ห้ามเว้นว่าง (ส่งมาว่าง = ใช้วันที่เสนอ) · นำเข้าจากไฟล์ไม่บังคับ
 */
import { AUTO_STATUS } from "./developers";
import { SELL_NEEDS } from "./lead-options";
import { addWorkdays } from "./workdays";

export const NEXT_SUGGEST_WORKDAYS = 3;
export const SELL_CLOSED = ["ขายแล้ว", "ยกเลิก", "บ้านไม่พร้อมขาย"];
export const CALL_CLOSED = ["ซื้อสำเร็จ", "กู้ไม่ผ่าน", "ไม่สนใจ", "ยกเลิก"];
export const BUY_CLOSED = ["Close", "Archive"];
export const DEV_CLOSED = ["ไม่ให้เข้าพบ", "ปิดการขาย", ...AUTO_STATUS];

/** วันที่เสนอให้ (ไม่รู้วันหยุดบริษัทฝั่งฟอร์ม — นับจันทร์–เสาร์) */
export const suggestNext = (today: string, holidays: ReadonlySet<string> = new Set()) => addWorkdays(today, NEXT_SUGGEST_WORKDAYS, holidays);

type Row = Record<string, string | undefined>;
/** Lead นี้ยังต้องมีวันติดต่อครั้งถัดไปไหม (ยังไม่ปิดงาน) */
export function leadNeedsNext(r: Row): boolean {
  if (SELL_NEEDS.includes(r.need ?? "")) return !SELL_CLOSED.includes(r.sell_status ?? "");
  return !CALL_CLOSED.includes(r.call_status ?? "") && !BUY_CLOSED.includes(r.buy_status ?? "");
}
export const devNeedsNext = (status: string) => !DEV_CLOSED.includes(status);

/**
 * ค่าที่จะบันทึก: เว้นว่าง = ใส่วันที่เสนอให้ (อีก 3 วันทำการ) เพื่อไม่ให้ว่าง · วันที่ผิดรูปแบบ / ผ่านไปแล้ว = error
 * (ฟอร์มและบอร์ดเสนอวันให้ผู้ใช้เลือกก่อนอยู่แล้ว — ค่าเริ่มต้นฝั่ง Server กันกรณีเรียก API ตรง)
 */
export function resolveNext(value: unknown, today: string): { ok: true; value: string } | { ok: false; error: string } {
  const v = String(value ?? "").trim().slice(0, 10);
  if (!v) return { ok: true, value: suggestNext(today) };
  const e = nextError(v, today);
  return e ? { ok: false, error: e } : { ok: true, value: v };
}

/** ตรวจค่า: null = ผ่าน · ข้อความ = ไม่ผ่าน */
export function nextError(value: unknown, today: string): string | null {
  const v = String(value ?? "").trim().slice(0, 10);
  if (!v) return "เปลี่ยนสถานะแล้วต้องใส่วันติดต่อครั้งถัดไป";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return "วันติดต่อครั้งถัดไปไม่ถูกต้อง";
  if (v < today) return "วันติดต่อครั้งถัดไปต้องเป็นวันนี้หรือหลังจากนี้";
  return null;
}
