"use client";
import { Skeleton } from "@/components/Skeleton";
import { Notice } from "@/components/Toast";
import { DateInput } from "@/components/DateInput";
import { useCallback, useEffect, useState } from "react";
import { thMonth } from "@/lib/thdate";

type Target = { month: string; ad_budget_thb: number | null; lead_target: number | null; notes: string; updated_by: string; updated_at: string;
  open_listing_target: number | null; exclusive_listing_target: number | null; sell_lead_target: number | null };
/** เป้าฝั่งขาย (11/12/2026) · ว่าง = ใช้ค่าตั้งต้น — ค่าตรงกับ LISTING_DEFAULTS ใน lib/targets */
const LISTING: [keyof Target & ("open_listing_target" | "exclusive_listing_target" | "sell_lead_target"), string, number][] = [
  ["open_listing_target", "เป้า Open Listing (สัญญาเปิด)", 12], ["exclusive_listing_target", "เป้า Exclusive Listing (เซ็นสัญญา)", 3], ["sell_lead_target", "เป้าลีดขายรับเข้า (ราย)", 20]];
type Form = { month: string; ad_budget_thb: string; lead_target: string; notes: string; open_listing_target: string; exclusive_listing_target: string; sell_lead_target: string };
const label = (m: string) => thMonth(m);
const thisMonth = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7);
const thb = (n: number | null) => (n === null ? "—" : `฿${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`);

/** ตั้งงบโฆษณาและเป้า Lead รายเดือน (บันทึกเดือนเดิม = แก้ค่าเดิม) */
export function TargetsManager({ canEdit }: { canEdit: boolean }) {
  const [rows, setRows] = useState<Target[] | null>(null);
  const [form, setForm] = useState<Form>({ month: thisMonth(), ad_budget_thb: "", lead_target: "", notes: "", open_listing_target: "", exclusive_listing_target: "", sell_lead_target: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const r = await fetch("/api/targets"); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setRows(j.targets); }
    catch (e) { setRows([]); setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่ได้" }); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // เลือกเดือนที่มีค่าแล้ว → เติมค่าเดิมให้แก้
  const pickMonth = (month: string) => {
    const t = rows?.find((r) => r.month === month);
    setForm({ month, ad_budget_thb: t?.ad_budget_thb?.toString() ?? "", lead_target: t?.lead_target?.toString() ?? "", notes: t?.notes ?? "",
      open_listing_target: t?.open_listing_target?.toString() ?? "", exclusive_listing_target: t?.exclusive_listing_target?.toString() ?? "", sell_lead_target: t?.sell_lead_target?.toString() ?? "" }); setErrors({});
  };
  useEffect(() => { if (rows) pickMonth(form.month); }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    setBusy(true); setMsg(null); setErrors({});
    try {
      const prev = rows?.find((r) => r.month === form.month);
      const r = await fetch("/api/targets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, updated_at_seen: prev?.updated_at ?? undefined }) });
      const j = await r.json();
      if (!r.ok) { setErrors(j.fields ?? {}); throw new Error(j.error ?? "บันทึกไม่สำเร็จ"); }
      await load(); // โหลดค่าที่บันทึกก่อน แล้วค่อยแจ้งผล (กันค่าที่พิมพ์ต่อทันทีถูกเขียนทับด้วยค่าที่โหลดมา)
      setMsg({ type: "ok", text: `${j.created ? "บันทึก" : "แก้ไข"}เป้าหมาย ${label(form.month)} แล้ว` });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "เกิดข้อผิดพลาด" }); } finally { setBusy(false); }
  }
  const inp = (k: string) => `w-full rounded-md border px-2 py-1.5 text-sm ${errors[k] ? "border-red-400" : "border-slate-300"}`;
  const exists = rows?.some((r) => r.month === form.month);

  return (
    <div className="space-y-5">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      {canEdit && (
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold">{exists ? `แก้ไขเป้าหมาย ${label(form.month)}` : `ตั้งเป้าหมาย ${label(form.month)}`}</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">เดือน *</span><DateInput month aria-label="เดือน" value={form.month} onChange={(e) => pickMonth(e.target.value)} className={inp("month")} />{errors.month && <span className="text-xs text-red-600">{errors.month}</span>}</label>
            <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">งบโฆษณา (บาท)</span><input inputMode="decimal" aria-label="งบโฆษณา (บาท)" value={form.ad_budget_thb} onChange={(e) => setForm({ ...form, ad_budget_thb: e.target.value })} placeholder="เช่น 60000" className={inp("ad_budget_thb")} />{errors.ad_budget_thb && <span className="text-xs text-red-600">{errors.ad_budget_thb}</span>}</label>
            <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">เป้า Lead (ราย)</span><input inputMode="numeric" aria-label="เป้า Lead (ราย)" value={form.lead_target} onChange={(e) => setForm({ ...form, lead_target: e.target.value })} placeholder="เช่น 120" className={inp("lead_target")} />{errors.lead_target && <span className="text-xs text-red-600">{errors.lead_target}</span>}</label>
            <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">หมายเหตุ</span><input aria-label="หมายเหตุ" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inp("notes")} /></label>
          </div>
          <h3 className="pt-1 text-sm font-semibold">เป้าฝั่งขาย (Listing)</h3>
          <div className="grid gap-3 sm:grid-cols-3">
            {LISTING.map(([k, l, d]) => (
              <label key={k} className="text-sm"><span className="mb-1 block text-xs text-slate-600">{l}</span><input inputMode="numeric" aria-label={l} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder={`ค่าตั้งต้น ${d}`} className={inp(k)} />{errors[k] && <span className="text-xs text-red-600">{errors[k]}</span>}</label>))}
          </div>
          <button onClick={save} disabled={busy} className="rounded-lg bg-brand-600 px-5 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40">{busy ? "กำลังบันทึก..." : "บันทึกเป้าหมาย"}</button>
          <p className="text-xs text-slate-500">งบ / เป้า Lead: เว้นว่าง = ไม่ตั้งเป้า · เป้าฝั่งขาย: เว้นว่าง = ใช้ค่าตั้งต้น (Open 12 / Exclusive 3 / ลีดขาย 20 ต่อเดือน) · บันทึกเดือนเดิมซ้ำ = แก้ค่าเดิม · ผลเทียบเป้าแสดงที่หน้า ภาพรวมการตลาด และ รายงาน Lead → คนต้องการขาย</p>
        </section>
      )}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-2 font-semibold">เป้าหมายที่ตั้งไว้</h2>
        {rows === null ? <Skeleton kind={"rows"} /> : rows.length === 0 ? <p className="text-sm text-slate-500">ยังไม่ได้ตั้งเป้าหมาย</p> : (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead><tr className="border-b text-xs text-slate-500"><th className="py-1.5">เดือน</th><th className="text-right">งบโฆษณา</th><th className="text-right">เป้า Lead</th><th className="text-right">Open / Exclusive / ลีดขาย</th><th className="pl-3">หมายเหตุ</th><th>แก้ไขล่าสุด</th>{canEdit && <th />}</tr></thead>
            <tbody>{rows.map((t) => (
              <tr key={t.month} className="border-b border-slate-100">
                <td className="py-1.5 font-medium">{label(t.month)}</td><td className="text-right tabular-nums">{thb(t.ad_budget_thb)}</td><td className="text-right tabular-nums">{t.lead_target === null ? "—" : t.lead_target.toLocaleString("en-US")}</td>
                <td className="text-right tabular-nums">{LISTING.map(([k, , d]) => t[k] ?? <span key={k} className="text-slate-400">{d}*</span>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, " / ", x] : [x]), [])}</td>
                <td className="pl-3 text-slate-600">{t.notes}</td><td className="text-xs text-slate-500">{t.updated_by}</td>
                {canEdit && <td className="text-right"><button onClick={() => { pickMonth(t.month); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="text-sm underline">แก้ไข</button></td>}
              </tr>))}</tbody>
          </table></div>
        )}
      </section>
    </div>
  );
}
