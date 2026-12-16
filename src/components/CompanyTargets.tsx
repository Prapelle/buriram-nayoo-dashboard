"use client";
import { useCallback, useEffect, useState } from "react";
import { Notice, type Msg } from "@/components/Toast";
import { btn } from "@/components/PageHeader";
import { CT_HINT, CT_KEYS, CT_LABEL, CT_MONTHLY, type CtKey, type RevenueResult, type YearTargets } from "@/lib/company-targets";
import { thMonth } from "@/lib/thdate";

/** เป้ารายได้บริษัททั้งปี + ยอดรับจริงเทียบเป้า (Super Admin / Admin) */
const thisYear = () => new Date(Date.now() + 7 * 3600_000).getUTCFullYear();
const fmt = (x: number | null | undefined) => (x === null || x === undefined ? "—" : Math.round(x).toLocaleString("en-US"));
const be = (y: number | string) => Number(y) + 543;
const inp = "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-right text-[15px] tabular-nums";

export function CompanyTargets() {
  const [year, setYear] = useState(thisYear());
  const [t, setT] = useState<YearTargets | null>(null);
  const [rev, setRev] = useState<RevenueResult | null>(null);
  const [form, setForm] = useState<Record<CtKey, string>>({ product: "", production: "", event: "", commission: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (y: number) => {
    setT(null); setRev(null);
    try {
      const r = await fetch(`/api/company-targets?year=${y}`, { cache: "no-store" }); const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setT(j.targets); setRev(j.revenue);
      setForm(Object.fromEntries(CT_KEYS.map((k) => [k, j.targets[k] === null ? "" : Number(j.targets[k]).toLocaleString("en-US")])) as Record<CtKey, string>);
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); }
  }, []);
  useEffect(() => { void load(year); }, [year, load]);

  const num = (s: string) => { const x = Number(s.replace(/[,\s]/g, "")); return s.trim() && Number.isFinite(x) ? x : 0; };
  const save = async () => {
    setBusy(true); setErrs({});
    try {
      const r = await fetch("/api/company-targets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ year: String(year), ...form, updated_at_seen: t?.updated_at ?? "" }) });
      const j = await r.json();
      if (!r.ok) { setErrs(j.fields ?? {}); throw new Error(j.error ?? `HTTP ${r.status}`); }
      setT(j.targets); setMsg({ type: "ok", text: `บันทึกเป้าปี ${be(year)} แล้ว` });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }); }
    finally { setBusy(false); }
  };

  const total = CT_KEYS.reduce((a, k) => a + num(form[k]), 0);
  const perMonth = CT_MONTHLY.reduce((a, k) => a + num(form[k]), 0) / 12;
  const months = rev ? Object.keys(rev.byMonth).sort() : [];
  const curMonth = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7);

  return (
    <div className="space-y-4">
      {msg && <Notice msg={msg} onClose={() => setMsg(null)} />}
      <label className="flex items-center gap-2 text-sm">ปี
        <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="h-10 rounded-lg border border-slate-300 bg-white px-2">
          {[thisYear() + 1, thisYear(), thisYear() - 1].map((y) => <option key={y} value={y}>{be(y)}</option>)}
        </select>
      </label>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-2 flex items-center justify-between gap-2"><h2 className="font-semibold">เป้ารายได้ทั้งปี {be(year)} (บาท)</h2><span className="text-xs text-slate-500">ว่าง = ไม่ตั้งเป้า</span></div>
        <div className="grid grid-cols-[minmax(0,1fr)_180px_170px] gap-3 py-1 text-xs text-slate-500"><span>ที่มา</span><span className="text-right">เป้าทั้งปี</span><span className="text-right">เฉลี่ยต่อเดือน</span></div>
        {CT_KEYS.map((k) => (
          <div key={k} className="grid grid-cols-[minmax(0,1fr)_180px_170px] items-center gap-3 border-t border-slate-100 py-3">
            <div><div className="font-medium">{CT_LABEL[k]}</div><div className="text-xs text-slate-500">{CT_HINT[k]}</div></div>
            <label><span className="sr-only">เป้า {CT_LABEL[k]} (บาท)</span>
              <input inputMode="numeric" placeholder="0" value={form[k]} disabled={!t} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={inp} aria-invalid={!!errs[k]} />
              {errs[k] && <span className="text-xs text-red-600">{errs[k]}</span>}</label>
            <span className="text-right text-sm text-slate-500">{k === "event" ? "ก้อนตามเดือนที่จัดงาน" : form[k].trim() ? `${fmt(num(form[k]) / 12)} / เดือน` : "—"}</span>
          </div>))}
        <div className="grid grid-cols-[minmax(0,1fr)_180px_170px] items-center gap-3 border-t-2 border-slate-300 pt-3">
          <span className="font-bold">ยอดรวมทั้งปี</span><span className="text-right text-xl font-bold tabular-nums">{fmt(total)}</span>
          <span className="text-right text-sm text-slate-500">{fmt(perMonth)} / เดือน (ไม่รวม Event)</span>
        </div>
        <div className="mt-3 flex items-center justify-end gap-3">
          {t?.updated_at && <span className="text-xs text-slate-500">แก้ล่าสุด {t.updated_by} · {new Date(t.updated_at).toLocaleString("th-TH")}</span>}
          <button type="button" onClick={save} disabled={busy || !t} className={btn.primary}>{busy ? "กำลังบันทึก…" : "บันทึกเป้าปี"}</button>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">ยอดรับจริงเทียบเป้า {be(year)}</h2>
        <p className="mb-3 text-xs text-slate-500">นับจากเงินที่รับจริงในเอกสารบัญชี (ก่อน VAT หลังส่วนลด) แยกตามกลุ่ม Product · บรรทัดค่าคอม = ค่าคอม · เอกสารป้ายอีเวนต์ Top deal นับเป็น Product</p>
        {!rev ? <p className="text-sm text-slate-500">กำลังโหลด…</p> : <>
          <div className="space-y-2">
            {CT_KEYS.map((k) => {
              const target = t?.[k] ?? null, actual = rev.total[k], pct = target ? Math.min(100, (actual / target) * 100) : 0;
              return (
                <div key={k} className="grid grid-cols-[100px_minmax(0,1fr)_210px] items-center gap-3 text-sm">
                  <span>{CT_LABEL[k]}</span>
                  <div className="h-3 rounded-full bg-slate-100" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={CT_LABEL[k]}><div className="h-3 rounded-full bg-brand-600" style={{ width: `${pct}%` }} /></div>
                  <span className="text-right tabular-nums text-slate-600">{fmt(actual)} / {target ? `${fmt(target)} (${Math.round((actual / target) * 100)}%)` : "ยังไม่ตั้งเป้า"}</span>
                </div>);
            })}
          </div>
          {rev.unclassified > 0 && <p className="mt-3 rounded-md bg-amber-50 p-2 text-xs text-amber-800">มียอด {fmt(rev.unclassified)} บาทจาก Product ที่ยังไม่ระบุกลุ่ม — ไม่นับในที่มาใด (ระบุกลุ่มที่ บัญชี → Product)</p>}
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="text-xs text-slate-500"><tr><th className="py-1 text-left font-medium">เดือน</th>{CT_KEYS.map((k) => <th key={k} className="py-1 text-right font-medium">{CT_LABEL[k]}</th>)}<th className="py-1 text-right font-medium">รวม (ไม่รวม Event) / เป้าเฉลี่ย</th></tr></thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {months.map((m) => {
                  const r = rev.byMonth[m], reg = CT_MONTHLY.reduce((a, k) => a + r[k], 0), tgt = CT_MONTHLY.reduce((a, k) => a + (t?.[k] ?? 0), 0) / 12;
                  return (
                    <tr key={m} className={m > curMonth ? "text-slate-400" : ""}>
                      <td className="py-1.5">{thMonth(m)}</td>
                      {CT_KEYS.map((k) => <td key={k} className="py-1.5 text-right">{r[k] ? fmt(r[k]) : "—"}</td>)}
                      <td className={`py-1.5 text-right ${tgt && m <= curMonth ? (reg >= tgt ? "text-emerald-700" : "text-red-600") : ""}`}>{fmt(reg)}{tgt ? ` / ${fmt(tgt)}` : ""}</td>
                    </tr>);
                })}
              </tbody>
            </table>
          </div>
        </>}
      </section>
    </div>
  );
}
