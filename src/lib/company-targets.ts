/**
 * เป้ารายได้บริษัททั้งปี (17/12/2026) — ส่วนหนึ่งของหน้า ตั้งค่า → ตั้งเป้าหมายบริษัท (เปลี่ยนชื่อจาก เป้าหมายรายเดือน)
 * - เป้า 4 ที่มา: Product (รวม Top deal) · Production · Event · ค่าคอม — ช่องตัวเลขที่กรอกเอง ว่าง = ไม่ตั้งเป้า
 * - เฉลี่ยต่อเดือน = ÷ 12 เฉพาะ Product / Production / ค่าคอม · Event เป็นก้อนในเดือนที่จัดงาน ไม่หารรายเดือน
 * - ยอดจริง = เงินที่รับจริงในปีนั้น (ACC_PAYMENTS) แบ่งตามบรรทัดของเอกสาร ยอดก่อน VAT หลังส่วนลด (สูตรเดียวกับค่าคอม)
 *     บรรทัดค่าคอม (isCommissionProduct) → ค่าคอม · กลุ่ม Production → Production · Pure Product → Product
 *     กลุ่ม Event → Event ยกเว้นเอกสารป้ายอีเวนต์ Top deal → Product เสมอ · ยังไม่ระบุกลุ่ม → แยกแสดง
 * - ค่าคงที่และฟังก์ชันล้วน (ใช้ได้ทั้ง server และหน้าเว็บ)
 */
import { isCommissionProduct } from "./account";

export const CT_TAB = "COMPANY_TARGETS";
export const CT_KEYS = ["product", "production", "event", "commission"] as const;
export type CtKey = (typeof CT_KEYS)[number];
export const CT_LABEL: Record<CtKey, string> = { product: "Product", production: "Production", event: "Event", commission: "ค่าคอม" };
export const CT_HINT: Record<CtKey, string> = {
  product: "รวม Top deal และ Product อื่น (Top ads, Super Topads ฯลฯ)",
  production: "งานผลิตคอนเทนต์ที่ขาย",
  event: "Home expo, Celebrate night ฯลฯ · รายละเอียดแต่ละงานอยู่ที่ งาน Admin → ข้อมูลบริษัท → อีเวนต์",
  commission: "ค่าคอมมิชชันขายบ้านมือสอง",
};
/** ที่มาที่หารเฉลี่ยรายเดือนได้ (Event ไม่หาร) */
export const CT_MONTHLY: CtKey[] = ["product", "production", "commission"];
export const CT_DDL = `CREATE TABLE IF NOT EXISTS "${CT_TAB}" (year TEXT PRIMARY KEY, product TEXT NOT NULL DEFAULT '', production TEXT NOT NULL DEFAULT '', event TEXT NOT NULL DEFAULT '', commission TEXT NOT NULL DEFAULT '', updated_by TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT '')`;

export type YearTargets = { year: string } & Record<CtKey, number | null> & { updated_by: string; updated_at: string };

export const isTopDeal = (event: unknown) => /top\s*-?\s*deal/i.test(String(event ?? ""));
const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/,/g, "")); return Number.isFinite(x) ? x : 0; };
const r2 = (x: number) => Math.round(x * 100) / 100;

export type Row = Record<string, string>;
export type RevenueResult = {
  year: string;
  total: Record<CtKey, number>;
  byMonth: Record<string, Record<CtKey, number>>; // "YYYY-MM" → ยอด
  unclassified: number; // บรรทัดที่ Product ยังไม่ระบุกลุ่ม
};

/** ยอดรับจริงของปี (ค.ศ.) แยกตามที่มา */
export function computeCompanyRevenue(year: string, docs: Row[], lines: Row[], payments: Row[]): RevenueResult {
  const zero = () => ({ product: 0, production: 0, event: 0, commission: 0 }) as Record<CtKey, number>;
  const total = zero(), byMonth: Record<string, Record<CtKey, number>> = {};
  for (let m = 1; m <= 12; m++) byMonth[`${year}-${String(m).padStart(2, "0")}`] = zero();
  let unclassified = 0;
  const docById = new Map(docs.filter((d) => d.doc_id).map((d) => [d.doc_id, d]));
  const linesOf = new Map<string, Row[]>(); for (const l of lines) if (l.doc_id) (linesOf.get(l.doc_id) ?? linesOf.set(l.doc_id, []).get(l.doc_id)!).push(l);
  const eventOf = (d: Row, p: Row) => d.event || docById.get(d.parent_doc_id ?? "")?.event || docById.get(d.root_id ?? "")?.event || docById.get(p.receipt_doc_id ?? "")?.event || "";
  for (const p of payments) {
    const month = String(p.paid_at ?? "").slice(0, 7);
    if (!p.payment_id || month.slice(0, 4) !== year || !byMonth[month]) continue;
    const d = docById.get(p.doc_id ?? ""); if (!d || d.status === "cancelled") continue;
    const payable = n(d.total) - n(d.wht); if (!(payable > 0)) continue;
    const ls = linesOf.get(d.doc_id) ?? [], sum = ls.reduce((a, l) => a + n(l.amount), 0);
    const dr = sum > 0 ? 1 - Math.min(Math.max(n(d.discount), 0), sum) / sum : 1, f = n(p.amount) / payable;
    const topDeal = isTopDeal(eventOf(d, p));
    for (const l of ls) {
      const base = n(l.amount) * dr * f; if (!base) continue;
      const g = l.product_group ?? "";
      const k: CtKey | null = isCommissionProduct(l.product) ? "commission"
        : g === "Production" ? "production"
        : g === "Pure Product" ? "product"
        : g === "Event" ? (topDeal ? "product" : "event")
        : null;
      if (!k) { if (g !== "อื่นๆ") unclassified += base; continue; } // กลุ่ม อื่นๆ = ตั้งใจไม่นับในที่มาใด (21/12/2026)
      total[k] += base; byMonth[month][k] += base;
    }
  }
  for (const k of CT_KEYS) total[k] = r2(total[k]);
  for (const m of Object.values(byMonth)) for (const k of CT_KEYS) m[k] = r2(m[k]);
  return { year, total, byMonth, unclassified: r2(unclassified) };
}

/** ตรวจค่าที่กรอก: ว่าง = ไม่ตั้งเป้า · ตัวเลข 0 – 1,000 ล้าน */
export function parseYearInput(raw: Record<string, unknown>): { values: Record<CtKey, number | null>; errors: Record<string, string> } {
  const values = {} as Record<CtKey, number | null>, errors: Record<string, string> = {};
  for (const k of CT_KEYS) {
    const s = String(raw[k] ?? "").replace(/[,\s฿]/g, "");
    if (!s) { values[k] = null; continue; }
    const x = Number(s);
    if (!Number.isFinite(x) || x < 0 || x > 1e9) { errors[k] = "ต้องเป็นตัวเลข 0 ขึ้นไป"; values[k] = null; continue; }
    values[k] = r2(x);
  }
  return { values, errors };
}
