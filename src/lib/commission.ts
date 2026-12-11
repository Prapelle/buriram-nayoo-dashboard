/**
 * ค่าคอมรายเดือน (8/12/2026) — ฟังก์ชันล้วน ๆ ไม่แตะฐานข้อมูล
 * ฐานทุกตัว = เงินที่รับในเดือนนั้น (ACC_PAYMENTS.paid_at) แปลงเป็นยอดหลังหักส่วนลด ก่อน VAT ตามสัดส่วนของใบที่รับเงิน
 *   ฐานของบรรทัด = ยอดบรรทัด × (1 − ส่วนลด ÷ ยอดรวมบรรทัด) × เงินที่รับ ÷ ยอดที่ลูกค้าต้องโอน (รับบางส่วนจึงคิดตามสัดส่วนเอง)
 * - Sales: กลุ่ม Production รวมทั้งเดือนต่อคน → อัตราเดียวทั้งก้อนตามขั้น · Pure Product อัตราแยก · กลุ่ม Event ไม่คิดค่าคอม (8/12/2026) · ไม่รวมบรรทัดค่าคอมมิชชัน
 *   คนได้ = ผู้ขายในเอกสาร ถ้าเป็นคนตำแหน่ง Sale developer / Sale home builder · ไม่ใช่ → Staff ของลูกค้า
 * - Team Production: อัตรา × GP เดือนนี้ของงานกลุ่ม Production (เงินรับของบรรทัด Production − ต้นทุนตามสัดส่วนเงินที่รับ) แบ่งเท่ากันทุกคนที่มีตำแหน่ง Production
 *   ต้นทุนที่รับรู้เดือน M = f(M)·C(M) − f(M−1)·C(M−1) · f = เงินรับสะสม ÷ ยอด Production ตามเอกสาร (ไม่เกิน 1) · C = ต้นทุนที่บันทึกถึงสิ้นเดือน
 * - AE ซื้อ: อัตรา × ค่าคอมที่บริษัทได้ (บรรทัดค่าคอม) → Staff ของ Lead ผู้ซื้อ (ไม่เลือก = ผู้ขายในเอกสาร)
 * - AE ขาย: อัตรา × ค่าคอมที่บริษัทได้ เฉพาะบรรทัดที่ผูก Lead ผู้ขาย → Staff ของ Lead ผู้ขาย
 * - ปรับปรุง: รายการของเดือนที่ล็อกแล้วที่เงินก้อนนั้นหายไป (เอกสารถูกลบ/ยกเลิก) → หักคืนในเดือนแรกที่ยังไม่ล็อกถัดจากเดือนนั้น
 */
import { isCommissionProduct } from "./account";
import { productionNet } from "./job-cost";
import { csvSafe } from "./csvsafe";

export type Row = Record<string, string>;
export type Tier = { upto: number | null; rate: number };
export type Rates = { sales_tiers: Tier[]; pure_rate: number; prod_gp_rate: number; ae_buy_rate: number; ae_sell_rate: number };
export type RateVersion = Rates & { from: string; by?: string; at?: string };
export const DEFAULT_RATES: Rates = { sales_tiers: [{ upto: 50000, rate: 0.5 }, { upto: 100000, rate: 0.8 }, { upto: null, rate: 1 }], pure_rate: 3, prod_gp_rate: 1, ae_buy_rate: 1, ae_sell_rate: 0.5 };
export const KIND_LABEL: Record<string, string> = { sales_tier: "Sales: Production", sales_pure: "Sales: Pure Product", production: "Team Production (GP)", ae_buy: "AE ซื้อ (Sales)", ae_sell: "AE ขาย (AE Listing)", adjust: "ปรับปรุงจากเดือนที่ล็อก" };
export const KINDS = ["sales_tier", "sales_pure", "production", "ae_buy", "ae_sell", "adjust"] as const;
export const MONTH_STATUS = ["draft", "approved", "locked"] as const;
export const STATUS_LABEL: Record<string, string> = { draft: "ร่าง", approved: "อนุมัติแล้ว", locked: "ล็อกแล้ว" };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (v: unknown) => Number(String(v ?? "").replace(/,/g, "")) || 0;
const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
export const prevMonthOf = (m: string) => { const [y, mo] = m.split("-").map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${String(mo - 1).padStart(2, "0")}`; };
const monthOfIso = (iso: unknown) => { const s = String(iso ?? ""); if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.slice(0, 7); const t = Date.parse(s); return Number.isNaN(t) ? "" : new Date(t + 7 * 3600e3).toISOString().slice(0, 7); };

/** อัตราที่ใช้กับเดือน = เวอร์ชันล่าสุดที่เริ่มไม่เกินเดือนนั้น (ไม่มีเลย = ค่าเริ่มต้น) */
export function ratesFor(versions: RateVersion[], month: string): Rates {
  const v = [...versions].filter((x) => x.from <= month).sort((a, b) => b.from.localeCompare(a.from))[0];
  return v ? { sales_tiers: v.sales_tiers, pure_rate: v.pure_rate, prod_gp_rate: v.prod_gp_rate, ae_buy_rate: v.ae_buy_rate, ae_sell_rate: v.ae_sell_rate } : DEFAULT_RATES;
}
/** อัตราเดียวทั้งก้อน: ขั้นแรกที่ยอดไม่เกินเพดาน (upto = null = ไม่มีเพดาน) */
export function tierRate(tiers: Tier[], base: number): number {
  if (!(base > 0)) return 0;
  const t = tiers.find((x) => x.upto === null || base <= x.upto) ?? tiers[tiers.length - 1];
  return t ? t.rate : 0;
}
export function validateRates(raw: unknown): { ok: true; rates: Rates } | { ok: false; error: string } {
  const o = (raw ?? {}) as Record<string, unknown>;
  const pct = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 100 ? n : NaN; };
  const tiersRaw = Array.isArray(o.sales_tiers) ? (o.sales_tiers as Record<string, unknown>[]) : [];
  if (!tiersRaw.length || tiersRaw.length > 10) return { ok: false, error: "ขั้นยอดขายต้องมี 1–10 ขั้น" };
  const tiers: Tier[] = tiersRaw.map((t, i) => ({ upto: i === tiersRaw.length - 1 || t.upto === null || t.upto === "" ? null : Number(t.upto), rate: pct(t.rate) }));
  for (let i = 0; i < tiers.length; i++) {
    if (Number.isNaN(tiers[i].rate)) return { ok: false, error: `อัตราขั้นที่ ${i + 1} ต้องเป็น 0–100%` };
    const u = tiers[i].upto;
    if (i < tiers.length - 1 && !(u !== null && Number.isFinite(u) && u > 0 && (i === 0 || u > (tiers[i - 1].upto ?? 0)))) return { ok: false, error: `เพดานขั้นที่ ${i + 1} ต้องเป็นตัวเลขมากกว่าขั้นก่อนหน้า` };
  }
  const rates: Rates = { sales_tiers: tiers, pure_rate: pct(o.pure_rate), prod_gp_rate: pct(o.prod_gp_rate), ae_buy_rate: pct(o.ae_buy_rate), ae_sell_rate: pct(o.ae_sell_rate) };
  for (const [k, l] of [["pure_rate", "Pure Product"], ["prod_gp_rate", "Team Production"], ["ae_buy_rate", "AE ซื้อ (Sales)"], ["ae_sell_rate", "AE ขาย (AE Listing)"]] as const) if (Number.isNaN(rates[k])) return { ok: false, error: `อัตรา ${l} ต้องเป็น 0–100%` };
  return { ok: true, rates };
}

export type Item = {
  id: string; month: string; email: string; kind: string; base: number; rate: number; amount: number; note: string;
  payment_id: string; doc_id: string; doc_no: string; receipt_id: string; receipt_no: string; root_id: string; root_no: string; adj_of: string; adj_month: string;
};
export type CalcUser = { email: string; name: string; positions: string[] };
export type CommInput = {
  month: string; rates: Rates; users: CalcUser[];
  docs: Row[]; lines: Row[]; payments: Row[]; costs: Row[]; devs: Row[]; leads: Row[];
  locked?: Item[];                 // รายการของเดือนที่ล็อกแล้ว (ทุกเดือน) — ใช้หาเงินที่หายไปแล้วหักคืน
  lockedMonths?: string[];
};
export type Unmatched = { source: string; name: string; doc_no: string; amount: number };
export type Person = { email: string; name: string; positions: string[]; items: Item[]; byKind: Record<string, number>; tier_base: number; tier_rate: number; total: number };
export type CommResult = { month: string; rates: Rates; people: Person[]; unmatched: Unmatched[]; notes: string[]; production: { gp: number; received: number; cost: number; pool: number; members: { email: string; points: number }[] } };

const blankItem = (month: string): Item => ({ id: "", month, email: "", kind: "", base: 0, rate: 0, amount: 0, note: "", payment_id: "", doc_id: "", doc_no: "", receipt_id: "", receipt_no: "", root_id: "", root_no: "", adj_of: "", adj_month: "" });

export function computeCommission(inp: CommInput): CommResult {
  const { month, rates } = inp;
  const users = inp.users.map((u) => ({ ...u, email: lc(u.email) }));
  const byName = new Map<string, string | null>(); for (const u of users) { const k = lc(u.name); if (k) byName.set(k, byName.has(k) ? null : u.email); }
  const byEmail = new Map(users.map((u) => [u.email, u]));
  const userOf = (name: unknown): string | null => { const k = lc(name); if (!k) return null; if (byEmail.has(k)) return k; return byName.get(k) ?? null; };
  const isSale = (e: string | null) => !!e && !!byEmail.get(e)?.positions.some((p) => p === "sale_developer" || p === "sale_home_builder");
  const docById = new Map(inp.docs.filter((d) => d.doc_id).map((d) => [d.doc_id, d]));
  const linesOf = new Map<string, Row[]>(); for (const l of inp.lines) if (l.doc_id) (linesOf.get(l.doc_id) ?? linesOf.set(l.doc_id, []).get(l.doc_id)!).push(l);
  const devStaff = new Map(inp.devs.filter((d) => d.developer_id).map((d) => [d.developer_id, d.staff ?? ""]));
  const leadStaff = new Map(inp.leads.filter((l) => l.lead_id).map((l) => [l.lead_id, l.staff ?? ""]));
  const rootOf = (d: Row) => d.root_id || d.doc_id;
  const unmatched: Unmatched[] = [], notes: string[] = [];
  const raw = new Map<string, Item>(); // รวมตามคน × ชนิด × การชำระ
  const put = (key: string, init: () => Item, base: number) => { const x = raw.get(key) ?? raw.set(key, init()).get(key)!; x.base += base; };
  let noGroup = 0;
  const lockedSet = new Set(inp.lockedMonths ?? []);
  const firstOpenAfter = (m: string) => { let x = m; for (let i = 0; i < 240; i++) { const [y, mo] = x.split("-").map(Number); x = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`; if (!lockedSet.has(x)) return x; } return ""; };
  // การรับเงินที่ลงวันที่ย้อนไปในเดือนที่ล็อกแล้ว (ยังไม่เคยถูกคิด) → คิดในเดือนแรกที่ยังไม่ล็อกถัดจากเดือนนั้น
  const lockedPays = new Set((inp.locked ?? []).map((x) => x.payment_id).filter(Boolean));
  const lateNote = (p: Row) => { const mo = monthOfIso(p.paid_at); return mo !== month ? ` · รับเงินวันที่ ${p.paid_at} (เดือน ${mo} ล็อกแล้ว จึงคิดในเดือนนี้)` : ""; };
  const takes = (p: Row) => { const mo = monthOfIso(p.paid_at); if (mo === month) return true; return !!mo && mo < month && lockedSet.has(mo) && firstOpenAfter(mo) === month && !lockedPays.has(p.payment_id); };
  // ── การชำระของเดือนนี้ ──
  const prodByPay: { p: Row; d: Row; base: number }[] = [];
  for (const p of inp.payments) {
    if (!p.payment_id || !takes(p)) continue;
    const d = docById.get(p.doc_id); if (!d || d.status === "cancelled") continue;
    const payable = num(d.total) - num(d.wht); if (!(payable > 0)) continue;
    const ls = linesOf.get(d.doc_id) ?? [], sum = ls.reduce((a, l) => a + num(l.amount), 0);
    const dr = sum > 0 ? 1 - Math.min(Math.max(num(d.discount), 0), sum) / sum : 1, f = num(p.amount) / payable;
    const rc = docById.get(p.receipt_doc_id ?? ""), root = docById.get(rootOf(d)) ?? d;
    const ref = { payment_id: p.payment_id, doc_id: d.doc_id, doc_no: d.doc_no, receipt_id: rc?.doc_id ?? "", receipt_no: rc?.doc_no ?? "", root_id: root.doc_id, root_no: root.doc_no };
    const mk = (kind: string, email: string, note: string) => () => ({ ...blankItem(month), ...ref, id: `${kind}|${email}|${p.payment_id}`, kind, email, note: note + lateNote(p) });
    let prodBase = 0;
    // Sales: ผู้ขายในเอกสาร (ถ้าเป็นคนตำแหน่ง Sale) → Staff ของลูกค้า
    const sellerUser = userOf(d.seller_name);
    const salesOwner = isSale(sellerUser) ? sellerUser : userOf(devStaff.get(d.customer_id) ?? "");
    for (const l of ls) {
      const base = num(l.amount) * dr * f; if (!base) continue;
      if (isCommissionProduct(l.product)) {
        const bStaff = leadStaff.get(l.buyer_lead_id ?? "");
        const buyer = bStaff !== undefined ? userOf(bStaff) : userOf(d.seller_name);
        if (buyer) put(`ae_buy|${buyer}|${p.payment_id}`, mk("ae_buy", buyer, `ค่าคอมที่บริษัทได้${bStaff !== undefined ? " (Staff ของ Lead ผู้ซื้อ)" : " (ผู้ขายในเอกสาร)"}`), base);
        else unmatched.push({ source: "AE ซื้อ (Sales)", name: bStaff ?? d.seller_name ?? "", doc_no: d.doc_no, amount: r2(base) });
        if (l.seller_lead_id) {
          const sStaff = leadStaff.get(l.seller_lead_id), seller = userOf(sStaff ?? "");
          if (seller) put(`ae_sell|${seller}|${p.payment_id}`, mk("ae_sell", seller, "ค่าคอมที่บริษัทได้ (Staff ของ Lead ผู้ขาย)"), base);
          else unmatched.push({ source: "AE ขาย (AE Listing)", name: sStaff ?? "(ไม่พบ Lead)", doc_no: d.doc_no, amount: r2(base) });
        }
        continue;
      }
      const g = l.product_group ?? "";
      if (g === "Production") prodBase += base;
      if (g === "Event") continue; // กลุ่ม Event ไม่คิดค่าคอม (ยังนับในยอดขาย / ตัวชี้วัดอีเวนต์)
      if (g === "Production" || g === "Pure Product") {
        const kind = g === "Pure Product" ? "sales_pure" : "sales_tier";
        if (salesOwner) put(`${kind}|${salesOwner}|${p.payment_id}`, mk(kind, salesOwner, isSale(sellerUser) ? "ผู้ขายในเอกสาร" : "Staff ของลูกค้า"), base);
        else unmatched.push({ source: "Sales", name: d.seller_name || devStaff.get(d.customer_id) || "(ไม่ระบุ)", doc_no: d.doc_no, amount: r2(base) });
      } else noGroup += base;
    }
    if (prodBase) prodByPay.push({ p, d, base: prodBase });
  }
  if (noGroup > 0.005) notes.push(`มียอด ${r2(noGroup).toLocaleString()} บาทจากบรรทัดที่ Product ยังไม่ระบุกลุ่ม — ไม่นับเป็นค่าคอม Sales / Production (ระบุกลุ่มที่หน้า บัญชี → Product)`);

  // อัตรา: Sales ขั้นบันไดคิดจากยอด Production รวมของคนนั้นทั้งเดือน
  const tierBase = new Map<string, number>(); for (const x of raw.values()) if (x.kind === "sales_tier") tierBase.set(x.email, (tierBase.get(x.email) ?? 0) + x.base);
  const items: Item[] = [];
  for (const x of raw.values()) {
    x.base = r2(x.base);
    x.rate = x.kind === "sales_tier" ? tierRate(rates.sales_tiers, r2(tierBase.get(x.email) ?? 0)) : x.kind === "sales_pure" ? rates.pure_rate : x.kind === "ae_buy" ? rates.ae_buy_rate : rates.ae_sell_rate;
    x.amount = r2((x.base * x.rate) / 100); items.push(x);
  }

  // ── Team Production: GP ของเดือน ──
  const comps: Omit<Item, "email" | "id" | "amount" | "rate" | "kind">[] = [];
  for (const { p, d, base } of prodByPay) { const rc = docById.get(p.receipt_doc_id ?? ""), root = docById.get(rootOf(d)) ?? d; comps.push({ ...blankItem(month), base: r2(base), note: "เงินรับของบรรทัด Production" + lateNote(p), payment_id: p.payment_id, doc_id: d.doc_id, doc_no: d.doc_no, receipt_id: rc?.doc_id ?? "", receipt_no: rc?.doc_no ?? "", root_id: root.doc_id, root_no: root.doc_no }); }
  // ต้นทุนตามสัดส่วนเงินที่รับ (ต่องาน)
  const costsBy = new Map<string, Row[]>(); for (const c of inp.costs) if (c.cost_id && c.root_id) (costsBy.get(c.root_id) ?? costsBy.set(c.root_id, []).get(c.root_id)!).push(c);
  const pm = prevMonthOf(month);
  for (const [rootId, cs] of costsBy) {
    const root = docById.get(rootId); if (!root) continue;
    const chain = inp.docs.filter((d) => d.doc_id && rootOf(d) === rootId);
    const rank: Record<string, number> = { quotation: 1, billing: 2, invoice: 3 };
    const latest = chain.filter((d) => d.status !== "cancelled" && rank[d.doc_type]).sort((a, b) => rank[b.doc_type] - rank[a.doc_type])[0];
    const contract = latest ? productionNet(latest, linesOf.get(latest.doc_id) ?? []) : 0;
    const cum = (upto: string) => {
      let s = 0;
      for (const p of inp.payments) {
        const d = docById.get(p.doc_id); if (!p.payment_id || !d || rootOf(d) !== rootId || d.status === "cancelled") continue;
        const mo = monthOfIso(p.paid_at); if (!mo || mo > upto) continue;
        const payable = num(d.total) - num(d.wht), prod = productionNet(d, linesOf.get(d.doc_id) ?? []);
        if (payable > 0 && prod > 0) s += num(p.amount) * Math.min(1, prod / payable);
      }
      return s;
    };
    const frac = (upto: string) => { const c = cum(upto); return contract > 0 ? Math.min(1, c / contract) : c > 0 ? 1 : 0; };
    const C = (upto: string) => cs.filter((c) => { const mo = monthOfIso(c.created_at); return mo && mo <= upto; }).reduce((a, c) => a + num(c.amount), 0);
    const rec = r2(frac(month) * C(month) - frac(pm) * C(pm));
    if (rec) comps.push({ ...blankItem(month), base: -rec, note: `ต้นทุนงานที่รับรู้เดือนนี้ (สัดส่วนเงินรับ ${Math.round(frac(month) * 1000) / 10}% · ต้นทุนรวม ${r2(C(month)).toLocaleString()})`, root_id: rootId, root_no: root.doc_no, doc_id: rootId, doc_no: root.doc_no });
  }
  const received = r2(comps.filter((c) => c.base > 0).reduce((a, c) => a + c.base, 0)), cost = r2(-comps.filter((c) => c.base < 0).reduce((a, c) => a + c.base, 0));
  const gp = r2(received - cost);
  const members = users.filter((u) => u.positions.includes("production")).map((u) => ({ email: u.email, points: 1 })); // แบ่งเท่ากันทุกคนที่มีตำแหน่ง Production (8/12/2026)
  const pts = members.reduce((a, m) => a + m.points, 0);
  const on = gp > 0 ? 1 : 0;
  if (gp < 0) notes.push(`GP งาน Production เดือนนี้ติดลบ (${gp.toLocaleString()} บาท) — ค่าคอม Team Production = 0`);
  if (comps.length && !members.length) notes.push("ยังไม่มีใครมีตำแหน่ง Production (ตั้งที่ ทีม → ตั้งเป้าประสิทธิภาพรายคน) — ค่าคอม Team Production ไม่มีคนรับ");
  if (pts > 0) for (const m of members) {
    if (!m.points) continue;
    const share = m.points / pts;
    comps.forEach((c, i) => items.push({ ...c, id: `production|${m.email}|${c.payment_id || `cost:${c.root_id}`}|${i}`, kind: "production", email: m.email, rate: rates.prod_gp_rate, note: `${c.note} · แบ่งเท่ากัน ${pts} คน`, amount: r2(((c.base * rates.prod_gp_rate) / 100) * share * on) }));
  }

  // ── ปรับปรุง: เงินของเดือนที่ล็อกแล้วที่หายไป → หักในเดือนแรกที่ยังไม่ล็อกถัดจากเดือนนั้น ──
  const payOk = new Map(inp.payments.filter((p) => p.payment_id).map((p) => [p.payment_id, docById.get(p.doc_id)?.status !== "cancelled" && !!docById.get(p.doc_id)]));
  const adjusted = new Set((inp.locked ?? []).filter((x) => x.kind === "adjust").map((x) => x.adj_of));
  for (const x of inp.locked ?? []) {
    if (x.kind === "adjust" || !x.payment_id || !x.amount || adjusted.has(x.id) || payOk.get(x.payment_id)) continue;
    if (x.month >= month || firstOpenAfter(x.month) !== month) continue;
    items.push({ ...x, id: `adjust|${x.id}`, month, kind: "adjust", base: -x.base, amount: -x.amount, adj_of: x.id, adj_month: x.month,
      note: `หักคืน ${KIND_LABEL[x.kind] ?? x.kind} เดือน ${x.month} — ${payOk.has(x.payment_id) ? "เอกสารถูกยกเลิก" : "การรับเงินนี้ถูกลบ (เอกสารถูกลบ/คืนเงิน)"}` });
  }
  return { month, rates, ...summarize(month, users, items), unmatched, notes, production: { gp, received, cost, pool: r2((Math.max(0, gp) * rates.prod_gp_rate) / 100), members } };
}

/** รวมรายการเป็นรายคน (ใช้ทั้งเดือนที่คำนวณสดและเดือนที่ล็อกแล้ว) */
export function summarize(month: string, users: CalcUser[], items: Item[]): { people: Person[] } {
  const by = new Map<string, Item[]>(); for (const x of items) (by.get(x.email) ?? by.set(x.email, []).get(x.email)!).push(x);
  const uMap = new Map(users.map((u) => [lc(u.email), u]));
  const people: Person[] = [...by.entries()].map(([email, its]) => {
    const byKind = Object.fromEntries(KINDS.map((k) => [k, r2(its.filter((x) => x.kind === k).reduce((a, x) => a + x.amount, 0))]));
    const tier = its.filter((x) => x.kind === "sales_tier");
    const u = uMap.get(email);
    return { email, name: u?.name ?? email, positions: u?.positions ?? [], items: its, byKind, tier_base: r2(tier.reduce((a, x) => a + x.base, 0)), tier_rate: tier[0]?.rate ?? 0, total: r2(Object.values(byKind).reduce((a, v) => a + v, 0)) };
  }).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "th"));
  void month;
  return { people };
}

/** CSV สำหรับจ่ายเงินเดือน (หนึ่งแถวต่อคน) */
export function commissionCsv(month: string, status: string, people: Person[]): string {
  const esc = (v: unknown) => { const s = String(typeof v === "number" ? v : csvSafe(String(v ?? ""))); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ["เดือน", "สถานะ", "ชื่อ", "อีเมล", "ฐาน Sales Production", "อัตรา Sales (%)", "ค่าคอม Sales Production", "ค่าคอม Sales Pure Product", "ค่าคอม Team Production", "ค่าคอม AE ซื้อ", "ค่าคอม AE ขาย", "ปรับปรุงจากเดือนที่ล็อก", "รวม"];
  const rows = people.map((p) => [month, STATUS_LABEL[status] ?? status, p.name, p.email, p.tier_base, p.tier_rate, p.byKind.sales_tier, p.byKind.sales_pure, p.byKind.production, p.byKind.ae_buy, p.byKind.ae_sell, p.byKind.adjust, p.total]);
  const total = r2(people.reduce((a, p) => a + p.total, 0));
  return "﻿" + [head, ...rows, ["", "", "รวมทั้งหมด", "", "", "", "", "", "", "", "", "", total]].map((r) => r.map(esc).join(",")).join("\n");
}
