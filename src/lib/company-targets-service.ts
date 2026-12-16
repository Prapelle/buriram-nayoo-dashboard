import { getD1, type D1Like } from "./d1";
import { readTabs } from "./sheets";
import { writeAudit } from "./audit";
import { CT_DDL, CT_KEYS, CT_TAB, computeCompanyRevenue, parseYearInput, type RevenueResult, type YearTargets } from "./company-targets";

/** เป้ารายได้บริษัททั้งปี — ดูคำอธิบายใน company-targets.ts */
export class CompanyTargetError extends Error { constructor(public status: number, msg: string, public fields?: Record<string, string>) { super(msg); } }

const ready = new WeakSet<object>();
async function db(): Promise<D1Like> {
  const d = await getD1();
  if (!d) throw new CompanyTargetError(503, "ต้องใช้ฐานข้อมูล D1");
  if (!ready.has(d)) { await d.prepare(CT_DDL).run(); ready.add(d); }
  return d;
}
const yearOk = (y: string) => /^\d{4}$/.test(y) && Number(y) >= 2020 && Number(y) <= 2100;
const toNum = (v: unknown) => { const s = String(v ?? "").trim(); if (!s) return null; const x = Number(s); return Number.isFinite(x) ? x : null; };

export async function getYearTargets(year: string): Promise<YearTargets> {
  if (!yearOk(year)) throw new CompanyTargetError(400, "ปีไม่ถูกต้อง");
  const d = await db();
  const r = (await d.prepare(`SELECT * FROM "${CT_TAB}" WHERE year = ?`).bind(year).all<Record<string, string>>()).results[0];
  return { year, ...Object.fromEntries(CT_KEYS.map((k) => [k, toNum(r?.[k])])), updated_by: r?.updated_by ?? "", updated_at: r?.updated_at ?? "" } as YearTargets;
}

export async function saveYearTargets(year: string, raw: Record<string, unknown>, actor: string, seen?: string): Promise<YearTargets> {
  if (!yearOk(year)) throw new CompanyTargetError(400, "ปีไม่ถูกต้อง");
  const { values, errors } = parseYearInput(raw);
  if (Object.keys(errors).length) throw new CompanyTargetError(422, "ข้อมูลไม่ถูกต้อง", errors);
  const prev = await getYearTargets(year);
  if (seen !== undefined && prev.updated_at !== seen) throw new CompanyTargetError(409, "เป้าปีนี้ถูกแก้ไขไปแล้ว กรุณาโหลดใหม่ก่อนแก้ไข");
  const d = await db(), now = new Date().toISOString();
  const cols = CT_KEYS.map((k) => (values[k] === null ? "" : String(values[k])));
  await d.prepare(`INSERT INTO "${CT_TAB}" (year, ${CT_KEYS.join(", ")}, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(year) DO UPDATE SET ${CT_KEYS.map((k) => `${k} = excluded.${k}`).join(", ")}, updated_by = excluded.updated_by, updated_at = excluded.updated_at`)
    .bind(year, ...cols, actor, now).run();
  const fmt = (t: Partial<YearTargets>) => CT_KEYS.map((k) => `${k} ${t[k] ?? "-"}`).join(" · ");
  await writeAudit(actor, "company_target", "target", year, `${fmt(prev)} → ${fmt(values)}`).catch(() => undefined);
  return getYearTargets(year);
}

export async function yearRevenue(year: string): Promise<RevenueResult> {
  if (!yearOk(year)) throw new CompanyTargetError(400, "ปีไม่ถูกต้อง");
  const t = await readTabs(["ACC_DOCS", "ACC_LINES", "ACC_PAYMENTS"]).catch(() => null);
  if (!t) return computeCompanyRevenue(year, [], [], []);
  return computeCompanyRevenue(year, t.ACC_DOCS.rows, t.ACC_LINES.rows, t.ACC_PAYMENTS.rows);
}
