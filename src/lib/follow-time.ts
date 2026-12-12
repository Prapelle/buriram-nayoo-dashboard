// เวลาติดตาม / ติดต่อครั้งถัดไป (ไม่บังคับ) — ใช้ร่วม Lead / Developer / Home Builder
/** เวลา HH:MM (ว่าง = "") · รูปแบบผิด = null (12/12/2026) */
export function normTime(v: unknown): string | null {
  const s = String(v ?? "").trim(); if (!s) return "";
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(s); if (!m) return null;
  const h = Number(m[1]), mi = Number(m[2]); return h < 24 && mi < 60 ? `${String(h).padStart(2, "0")}:${m[2]}` : null;
}
/** ค่าจากกล่องเลือกวัน: "YYYY-MM-DD" หรือ "YYYY-MM-DD HH:MM" → แยกวัน / เวลา (12/12/2026) */
export function splitDateTime(v: string): { date: string; time: string } { const [date = "", time = ""] = String(v ?? "").trim().split(/[ T]/); return { date, time: normTime(time) ?? "" }; }
