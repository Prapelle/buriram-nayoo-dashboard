/**
 * ต้นทุนงาน + GP ต่องาน (8/12/2026) — ฟังก์ชันล้วน ๆ
 * งาน = สายเอกสารหนึ่งสาย (ใบเสนอราคา → วางบิล → แจ้งหนี้ → ใบเสร็จ) อ้างด้วย root_id
 * GP = ยอดรับเงินแล้วของบรรทัดกลุ่ม Production (หลังหักส่วนลดท้ายบิลตามสัดส่วน ก่อน VAT) − ต้นทุนรวม
 */
export type Row = Record<string, string>;
export const PAYEE_TYPES = ["คนนอก", "ทีมที่มาช่วยถ่าย"] as const;
export const PROD_GROUP = "Production";
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v: unknown) => Number(String(v ?? "").replace(/,/g, "")) || 0;
const isIso = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z"));

/** ยอดบรรทัดกลุ่ม Production ของใบหนึ่ง หลังเฉลี่ยส่วนลดท้ายบิลตามสัดส่วน (ก่อน VAT) */
export function productionNet(doc: Row, lines: Row[]): number {
  const sum = lines.reduce((a, l) => a + num(l.amount), 0);
  const prod = lines.filter((l) => l.product_group === PROD_GROUP).reduce((a, l) => a + num(l.amount), 0);
  if (!(sum > 0) || !(prod > 0)) return 0;
  const discount = Math.min(Math.max(num(doc.discount), 0), sum);
  return r2(prod * (1 - discount / sum));
}

export type JobMoney = { contract: number; received: number; cost: number; gp: number; gp_pct: number | null };
/**
 * docs = เอกสารทุกใบในสายเดียวกัน · payments = การชำระของสายนี้ · costs = ต้นทุนของงานนี้
 * contract = ยอด Production ของใบล่าสุดที่ไม่ยกเลิก (แจ้งหนี้ > วางบิล > เสนอราคา)
 * received = Σ เงินที่รับ × (ยอด Production หลังส่วนลด ÷ ยอดที่ลูกค้าต้องโอน) ของใบที่รับเงิน
 */
export function jobMoney(docs: Row[], linesOf: (docId: string) => Row[], payments: Row[], costs: Row[]): JobMoney {
  const rank: Record<string, number> = { quotation: 1, billing: 2, invoice: 3 };
  const live = docs.filter((d) => d.status !== "cancelled" && rank[d.doc_type]).sort((a, b) => rank[b.doc_type] - rank[a.doc_type] || String(b.created_at ?? "").localeCompare(String(a.created_at ?? "")));
  const contract = live[0] ? productionNet(live[0], linesOf(live[0].doc_id)) : 0;
  const byId = new Map(docs.map((d) => [d.doc_id, d]));
  let received = 0;
  for (const p of payments) {
    const d = byId.get(p.doc_id); if (!d) continue;
    const payable = num(d.total) - num(d.wht), prod = productionNet(d, linesOf(d.doc_id));
    if (payable > 0 && prod > 0) received += num(p.amount) * Math.min(1, prod / payable);
  }
  received = r2(received);
  const cost = r2(costs.reduce((a, c) => a + num(c.amount), 0));
  const gp = r2(received - cost);
  return { contract, received, cost, gp, gp_pct: received > 0 ? Math.round((gp / received) * 1000) / 10 : null };
}

export type CostInput = { description: string; payee_type: string; payee_name: string; amount: number; cost_date: string };
export function validateCost(input: Record<string, unknown>): { ok: true; cost: CostInput } | { ok: false; errors: Record<string, string> } {
  const s = (k: string) => String(input[k] ?? "").trim().replace(/\s+/g, " ");
  const c: CostInput = { description: s("description"), payee_type: s("payee_type"), payee_name: s("payee_name"), amount: r2(num(input.amount)), cost_date: s("cost_date") };
  const errors: Record<string, string> = {};
  if (!c.description) errors.description = "ใส่รายละเอียด เช่น ค่าช่างภาพ / ค่าเช่าไฟ";
  else if (c.description.length > 300) errors.description = "ยาวเกิน 300 ตัวอักษร";
  if (!(PAYEE_TYPES as readonly string[]).includes(c.payee_type)) errors.payee_type = "เลือก คนนอก หรือ ทีมที่มาช่วยถ่าย";
  if (c.payee_name.length > 150) errors.payee_name = "ยาวเกิน 150 ตัวอักษร";
  if (!(c.amount > 0)) errors.amount = "จำนวนเงินต้องมากกว่า 0";
  else if (c.amount > 1e9) errors.amount = "จำนวนเงินสูงเกินไป";
  if (!isIso(c.cost_date)) errors.cost_date = "เลือกวันที่";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, cost: c };
}
