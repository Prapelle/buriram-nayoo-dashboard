/**
 * เป้าหมายรายเดือน (แท็บ MONTHLY_TARGETS): งบโฆษณา + เป้าจำนวน Lead · หนึ่งแถวต่อเดือน (YYYY-MM)
 * - 11/12/2026: เป้าฝั่งขาย Open Listing / Exclusive Listing / ลีดขายรับเข้า — ว่าง = ใช้ค่าตั้งต้น (LISTING_DEFAULTS) ไม่ใช่ "ไม่ตั้งเป้า"
 * - บันทึกเดือนเดิม = แก้แถวเดิม (ไม่เพิ่มแถวซ้ำ) · ตรวจข้อมูลเก่าก่อนแก้ (updated_at) · บันทึก Audit Log
 * - ว่าง = ไม่ตั้งเป้า (ไม่ใช่ 0)
 */
import { writeAudit } from "./audit";
import { appendRows, ensureTabColumns, readTab, toRow, updateById } from "./sheets";

export class TargetError extends Error {
  constructor(public status: number, message: string, public code: string, public fields?: Record<string, string>) { super(message); }
}
/** ค่าตั้งต้นของเป้าฝั่งขายต่อเดือน (ผู้ใช้กำหนด 11/12/2026) — ใช้เมื่อเดือนนั้นไม่ได้กรอก */
export const LISTING_DEFAULTS = { open_listing_target: 12, exclusive_listing_target: 3, sell_lead_target: 20 } as const;
export type ListingKey = keyof typeof LISTING_DEFAULTS;
export const LISTING_KEYS = Object.keys(LISTING_DEFAULTS) as ListingKey[];
/** คอลัมน์ที่เพิ่มต่อท้ายแท็บเดิม (เพิ่มให้เองตอนบันทึก ไม่แตะข้อมูลเดิม) */
export const TARGET_COLUMNS = ["month", "ad_budget_thb", "lead_target", "notes", "updated_by", "updated_at", ...LISTING_KEYS];
export type Target = { month: string; ad_budget_thb: number | null; lead_target: number | null; notes: string; updated_by: string; updated_at: string }
  & { [K in ListingKey]: number | null };
/** เป้าฝั่งขายที่ใช้จริงของเดือน: ค่าที่กรอก หรือค่าตั้งต้น */
export function listingTargets(t: Pick<Target, ListingKey> | undefined | null): Record<ListingKey, { value: number; isDefault: boolean }> {
  return Object.fromEntries(LISTING_KEYS.map((k) => { const v = t?.[k]; return [k, v === null || v === undefined ? { value: LISTING_DEFAULTS[k], isDefault: true } : { value: v, isDefault: false }]; })) as Record<ListingKey, { value: number; isDefault: boolean }>;
}

const num = (v: unknown): number | null => { const s = String(v ?? "").replace(/,/g, "").trim(); if (!s) return null; const n = Number(s); return Number.isFinite(n) ? n : NaN; };
export const toTarget = (r: Record<string, string>): Target => {
  const b = num(r.ad_budget_thb), l = num(r.lead_target);
  const lst = Object.fromEntries(LISTING_KEYS.map((k) => { const v = num(r[k]); return [k, v === null || Number.isNaN(v) ? null : v]; })) as Record<ListingKey, number | null>;
  return { month: String(r.month ?? "").slice(0, 7), ad_budget_thb: Number.isNaN(b) ? null : b, lead_target: Number.isNaN(l) ? null : l, notes: r.notes ?? "", updated_by: r.updated_by ?? "", updated_at: r.updated_at ?? "", ...lst };
};

async function load() {
  try { const t = await readTab("MONTHLY_TARGETS"); if (!t.headers.includes("month")) throw new Error(); return t; }
  catch { throw new TargetError(409, "ยังไม่มีแท็บ MONTHLY_TARGETS — ให้ Admin กด ตั้งค่า → ตั้งค่าระบบ → เตรียม Google Sheet", "SHEET_NOT_READY"); }
}

export async function listTargets(): Promise<Target[]> {
  const t = await load();
  return t.rows.filter((r) => /^\d{4}-\d{2}/.test(r.month ?? "")).map(toTarget).sort((a, b) => b.month.localeCompare(a.month));
}

export type SaveTargetInput = { month?: string; ad_budget_thb?: unknown; lead_target?: unknown; notes?: string; updated_at_seen?: string } & { [K in ListingKey]?: unknown };
export function validateTarget(input: SaveTargetInput): { month: string; budget: number | null; leads: number | null; notes: string; listing: Record<ListingKey, number | null> } {
  const fields: Record<string, string> = {};
  const month = String(input.month ?? "").trim();
  const mm = Number(month.slice(5, 7));
  if (!/^\d{4}-\d{2}$/.test(month) || mm < 1 || mm > 12 || Number(month.slice(0, 4)) < 2020 || Number(month.slice(0, 4)) > 2100) fields.month = "เดือนไม่ถูกต้อง (YYYY-MM)";
  const budget = num(input.ad_budget_thb), leads = num(input.lead_target);
  if (budget !== null && (Number.isNaN(budget) || budget < 0 || budget > 1e9)) fields.ad_budget_thb = "งบต้องเป็นตัวเลข 0 ขึ้นไป";
  if (leads !== null && (Number.isNaN(leads) || leads < 0 || !Number.isInteger(leads) || leads > 1e6)) fields.lead_target = "เป้า Lead ต้องเป็นจำนวนเต็ม 0 ขึ้นไป";
  const listing = {} as Record<ListingKey, number | null>;
  for (const k of LISTING_KEYS) {
    const v = num(input[k]);
    if (v !== null && (Number.isNaN(v) || v < 0 || !Number.isInteger(v) || v > 1e5)) fields[k] = "เป้าต้องเป็นจำนวนเต็ม 0 ขึ้นไป (เว้นว่าง = ใช้ค่าตั้งต้น)";
    listing[k] = v === null || Number.isNaN(v) ? null : v;
  }
  const notes = String(input.notes ?? "").trim();
  if (notes.length > 500) fields.notes = "หมายเหตุยาวเกิน 500 ตัวอักษร";
  if (Object.keys(fields).length) throw new TargetError(422, "ข้อมูลไม่ถูกต้อง", "VALIDATION", fields);
  return { month, budget: budget === null ? null : Math.round(budget * 100) / 100, leads, notes, listing };
}

export async function saveTarget(input: SaveTargetInput, actor: string) {
  const v = validateTarget(input);
  let t = await load();
  // แท็บเดิมยังไม่มีคอลัมน์เป้าฝั่งขาย → เพิ่มต่อท้าย (ข้อมูลเดิมไม่เปลี่ยน) แล้วอ่านใหม่
  if (await ensureTabColumns("MONTHLY_TARGETS", t.headers, TARGET_COLUMNS)) t = await load();
  const idx = t.rows.findIndex((r) => String(r.month ?? "").slice(0, 7) === v.month);
  const now = new Date().toISOString();
  const rec = { month: v.month, ad_budget_thb: v.budget ?? "", lead_target: v.leads ?? "", notes: v.notes, updated_by: actor, updated_at: now,
    ...Object.fromEntries(LISTING_KEYS.map((k) => [k, v.listing[k] ?? ""])) };
  const lstText = (r: Record<string, unknown>) => LISTING_KEYS.some((k) => r[k] !== "" && r[k] !== undefined) ? ` · Listing ${LISTING_KEYS.map((k) => r[k] === "" || r[k] === undefined ? "-" : r[k]).join("/")}` : "";
  if (idx >= 0) {
    const prev = t.rows[idx];
    if (input.updated_at_seen !== undefined && (prev.updated_at ?? "") !== input.updated_at_seen) throw new TargetError(409, "เป้าหมายเดือนนี้ถูกแก้ไขไปแล้ว กรุณาโหลดใหม่ก่อนแก้ไข", "STALE");
    if (!(await updateById("MONTHLY_TARGETS", t.headers, "month", prev.month, toRow(t.headers, rec)))) throw new TargetError(409, "เป้าหมายเดือนนี้ถูกแก้ไขไปแล้ว กรุณาโหลดใหม่ก่อนแก้ไข", "STALE");
    await writeAudit(actor, "target_update", "target", v.month, `งบ ${prev.ad_budget_thb || "-"} → ${rec.ad_budget_thb || "-"} · เป้า Lead ${prev.lead_target || "-"} → ${rec.lead_target || "-"}${lstText(prev)}${lstText(rec) ? ` →${lstText(rec)}` : ""}`);
    return { created: false, target: toTarget(rec as unknown as Record<string, string>) };
  }
  await appendRows("MONTHLY_TARGETS", [toRow(t.headers, rec)]);
  await writeAudit(actor, "target_create", "target", v.month, `งบ ${rec.ad_budget_thb || "-"} · เป้า Lead ${rec.lead_target || "-"}${lstText(rec)}`);
  return { created: true, target: toTarget(rec as unknown as Record<string, string>) };
}
