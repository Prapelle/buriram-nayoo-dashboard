/**
 * คะแนนพิชชิ่ง (ระบบทีม เฟส 4, 10/12/2026) — ฟังก์ชันล้วน ๆ (ไม่แตะฐานข้อมูล)
 * - เกณฑ์แต่ละรอบ: [{ key, label, weight }] น้ำหนักรวมต้องเท่ากับ 100
 * - คะแนน 1–5 ต่อเกณฑ์ → คะแนนถ่วงน้ำหนักสเกล 100 = Σ (คะแนน ÷ 5 × น้ำหนัก) (ให้ครบทุกเกณฑ์ก่อนจึงคิด)
 * - คะแนนรวมตัดสิน = พิชชิ่ง 30% + ผลงาน 70% (สเกล 100 ทั้งคู่) · baseline JD ยังไม่ผ่าน = ไม่คำนวณ
 */
export type Row = Record<string, string>;
export type Criterion = { key: string; label: string; weight: number };
export const PITCH_STATUS = ["open", "scoring", "closed"] as const;
export const PITCH_STATUS_LABEL: Record<string, string> = { open: "เปิดรอบ", scoring: "กำลังให้คะแนน", closed: "ปิดรอบแล้ว" };
export const DEFAULT_CRITERIA: Criterion[] = [
  { key: "brief", label: "เข้าใจโจทย์และกลุ่มลูกค้า", weight: 25 },
  { key: "creative", label: "ความคิดสร้างสรรค์", weight: 25 },
  { key: "feasible", label: "ทำได้จริงภายในงบและเวลา", weight: 20 },
  { key: "measurable", label: "วัดผลได้ สร้าง lead หรือรายได้", weight: 20 },
  { key: "presentation", label: "การนำเสนอ", weight: 10 },
];
export const COMMENT_KEY = "_comment";
export const PITCH_WEIGHT = 30, PERF_WEIGHT = 70;
export const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
const round1 = (n: number) => Math.round(n * 10) / 10;

/** ตรวจเกณฑ์: อย่างน้อย 1 ข้อ · key ไม่ซ้ำ · น้ำหนักเป็นจำนวนเต็มบวก · รวม = 100 */
export function validateCriteria(raw: unknown): { ok: true; v: Criterion[] } | { ok: false; error: string } {
  if (!Array.isArray(raw) || !raw.length) return { ok: false, error: "ใส่เกณฑ์อย่างน้อย 1 ข้อ" };
  if (raw.length > 12) return { ok: false, error: "เกณฑ์ได้ไม่เกิน 12 ข้อ" };
  const out: Criterion[] = [], seen = new Set<string>();
  for (const [i, c] of (raw as Record<string, unknown>[]).entries()) {
    const label = String(c?.label ?? "").replace(/\s+/g, " ").trim(), weight = Number(c?.weight);
    const key = (String(c?.key ?? "").trim() || `c${i + 1}`).toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30) || `c${i + 1}`;
    if (!label) return { ok: false, error: `เกณฑ์ข้อ ${i + 1}: ใส่ชื่อเกณฑ์` };
    if (label.length > 120) return { ok: false, error: `เกณฑ์ข้อ ${i + 1}: ชื่อยาวเกิน 120 ตัวอักษร` };
    if (!Number.isInteger(weight) || weight <= 0 || weight > 100) return { ok: false, error: `เกณฑ์ "${label}": น้ำหนักต้องเป็นจำนวนเต็ม 1–100` };
    if (key === COMMENT_KEY || seen.has(key)) return { ok: false, error: `เกณฑ์ "${label}": รหัสซ้ำ` };
    seen.add(key); out.push({ key, label, weight });
  }
  const sum = out.reduce((n, c) => n + c.weight, 0);
  if (sum !== 100) return { ok: false, error: `น้ำหนักเกณฑ์รวมต้องเท่ากับ 100% (ตอนนี้ ${sum}%)` };
  return { ok: true, v: out };
}
export function parseCriteria(json: string): Criterion[] {
  try { const v = JSON.parse(json || "[]"); return Array.isArray(v) ? v.map((c) => ({ key: String(c.key), label: String(c.label), weight: Number(c.weight) || 0 })) : []; } catch { return []; }
}

/** คะแนนถ่วงน้ำหนัก (สเกล 100) — ต้องให้ครบทุกเกณฑ์ ไม่ครบ = null */
export function weightedScore(criteria: Criterion[], scores: Record<string, number | null | undefined>): number | null {
  const total = criteria.reduce((n, c) => n + c.weight, 0);
  if (!criteria.length || !total) return null;
  let sum = 0;
  for (const c of criteria) { const s = scores[c.key]; if (s === null || s === undefined || !Number.isFinite(s)) return null; sum += (s / 5) * c.weight; }
  return round1((sum / total) * 100);
}
export const isScore = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5;

/** ค่าเฉลี่ย (ไม่นับ null) · ไม่มีข้อมูล = null */
export const avg = (xs: (number | null | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === "number" && Number.isFinite(x)); return v.length ? round1(v.reduce((a, b) => a + b, 0) / v.length) : null; };

/** คะแนนรวมตัดสิน = พิชชิ่ง 30% + ผลงาน 70% · ไม่ผ่าน baseline / ขาดข้อมูล = null พร้อมเหตุผล */
export function decisionTotal(baselineOk: boolean | null, pitchAvg: number | null, perfAvg: number | null): { total: number | null; reason: string } {
  if (baselineOk !== true) return { total: null, reason: baselineOk === null ? "ยังไม่ได้ผูก JD นี้" : "ยังไม่ผ่าน baseline JD" };
  if (pitchAvg === null) return { total: null, reason: "ยังไม่มีคะแนนพิชชิ่ง (รอบที่ปิดแล้ว)" };
  if (perfAvg === null) return { total: null, reason: "ยังไม่มีคะแนนผลงาน" };
  return { total: round1((pitchAvg * PITCH_WEIGHT + Math.min(100, perfAvg) * PERF_WEIGHT) / 100), reason: "" };
}

/** เดือน from..to (รวมปลาย) */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = []; let [y, m] = from.split("-").map(Number); const [ty, tm] = to.split("-").map(Number);
  while ((y < ty || (y === ty && m <= tm)) && out.length < 24) { out.push(`${y}-${String(m).padStart(2, "0")}`); m++; if (m > 12) { m = 1; y++; } }
  return out;
}
