"use client";
import { Fragment, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";
import { KIND_LABEL, KINDS, STATUS_LABEL, type Item, type Person, type Rates, type RateVersion, type Tier } from "@/lib/commission";

type Data = {
  month: string; status: string; canSeeAll: boolean; canApprove: boolean; canLock: boolean; canEditRates: boolean;
  approved_by: string; approved_at: string; locked_by: string; locked_at: string;
  rates: Rates; versions: RateVersion[]; people: Person[]; notes: string[]; unmatched: { source: string; name: string; doc_no: string; amount: number }[];
  production: { gp: number; received: number; cost: number; pool: number; members: { email: string; points: number }[] } | null;
  points: Record<string, number>; productionMembers: { email: string; name: string }[];
};
const fmt = (n: number) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nowMonth = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
const inp = "rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
async function api(url: string, init?: RequestInit) { const r = await fetch(url, { cache: "no-store", ...init }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "ผิดพลาด"); return j; }
const post = (b: unknown) => api("/api/commission", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(b) });
const statusCls: Record<string, string> = { draft: "bg-slate-100 text-slate-700", approved: "bg-amber-100 text-amber-800", locked: "bg-emerald-100 text-emerald-800" };

function Source({ x }: { x: Item }) {
  return (
    <span className="space-x-2">
      {x.doc_id && <Link className="text-brand-700 underline" href={`/account/${x.doc_id}`}>{x.doc_no || "เอกสาร"}</Link>}
      {x.receipt_id && <Link className="text-brand-700 underline" href={`/account/${x.receipt_id}`}>ใบเสร็จ {x.receipt_no}</Link>}
      {x.kind === "production" && x.root_id && <Link className="text-brand-700 underline" href={`/production/costs?doc=${encodeURIComponent(x.root_id)}`}>งาน {x.root_no}</Link>}
    </span>
  );
}

/** ค่าคอมรายเดือน (8/12/2026) */
export function Commission() {
  const [month, setMonth] = useState(nowMonth()); const [d, setD] = useState<Data | null>(null); const [msg, setMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null); const [pts, setPts] = useState<Record<string, string>>({}); const [rates, setRates] = useState<Rates | null>(null); const [showRates, setShowRates] = useState(false);
  const apply = (j: Data) => { setD(j); setPts(Object.fromEntries((j.productionMembers ?? []).map((m) => [m.email, j.points?.[m.email] !== undefined ? String(j.points[m.email]) : ""]))); setRates(j.rates); };
  const load = useCallback(async () => { try { apply(await api(`/api/commission?month=${month}`)); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); setD(null); } }, [month]);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "ผิดพลาด" }); } finally { setBusy(false); } };
  const act = (action: string, ok: string, confirmText?: string) => { if (confirmText && !window.confirm(confirmText)) return; void run(async () => { apply(await post({ action, month })); setMsg({ type: "ok", text: ok }); }); };
  const savePts = () => run(async () => { apply(await post({ action: "points", month, points: pts })); setMsg({ type: "ok", text: "บันทึกแต้ม Team Production แล้ว" }); });
  const saveRates = () => rates && run(async () => { const j = await post({ action: "rates", rates }); setMsg({ type: "ok", text: `บันทึกอัตราแล้ว — มีผลตั้งแต่เดือน ${nowMonth()} เป็นต้นไป` }); setMonth(nowMonth()); apply(j); });
  const setTier = (i: number, k: keyof Tier, v: string) => rates && setRates({ ...rates, sales_tiers: rates.sales_tiers.map((t, j) => (j === i ? { ...t, [k]: k === "upto" ? (v === "" ? null : Number(v)) : Number(v) } : t)) });
  const total = d?.people.reduce((a, p) => a + p.total, 0) ?? 0;
  const locked = d?.status === "locked";
  return (
    <div className="space-y-4">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        <label className="text-sm">เดือน <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inp} /></label>
        {d && <span className={`rounded-full px-3 py-1 text-sm font-medium ${statusCls[d.status]}`}>{STATUS_LABEL[d.status]}</span>}
        {d?.approved_by && <span className="text-xs text-slate-500">อนุมัติโดย {d.approved_by} {d.approved_at.slice(0, 10)}</span>}
        {d?.locked_by && <span className="text-xs text-slate-500">· ล็อกโดย {d.locked_by} {d.locked_at.slice(0, 10)}</span>}
        <span className="ml-auto flex flex-wrap gap-2">
          {d?.canApprove && d.status === "draft" && <button type="button" disabled={busy} onClick={() => act("approve", "อนุมัติแล้ว")} className={btn.primary}>✓ อนุมัติ</button>}
          {d?.canApprove && d.status === "approved" && <button type="button" disabled={busy} onClick={() => act("unapprove", "กลับเป็นร่างแล้ว")} className={btn.secondary}>ยกเลิกอนุมัติ</button>}
          {d?.canLock && d.status === "approved" && <button type="button" disabled={busy} onClick={() => act("lock", "ล็อกเดือนแล้ว — ตัวเลขเดือนนี้จะไม่คำนวณใหม่", `ล็อกค่าคอมเดือน ${month}?\nหลังล็อก ตัวเลขจะไม่คำนวณใหม่ ถ้าเอกสารถูกยกเลิก/ลบภายหลัง ระบบจะหักในเดือนถัดไป`)} className={btn.primary}>🔒 ล็อก</button>}
          {d?.canLock && locked && <button type="button" disabled={busy} onClick={() => act("unlock", "ปลดล็อกแล้ว (กลับเป็นอนุมัติ)", `ปลดล็อกเดือน ${month}? ตัวเลขจะกลับไปคำนวณใหม่`)} className={btn.secondary}>ปลดล็อก</button>}
          {d?.canSeeAll && <a href={`/api/commission?month=${month}&format=csv`} className={btn.secondary}>⬇ CSV จ่ายเงินเดือน</a>}
          {d?.canEditRates && <button type="button" onClick={() => setShowRates((x) => !x)} className={btn.secondary}>⚙ อัตรา</button>}
        </span>
      </div>

      {showRates && rates && d?.canEditRates && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <h2 className="font-semibold">อัตราค่าคอม <span className="text-xs font-normal text-slate-500">บันทึกแล้วมีผลตั้งแต่เดือน {nowMonth()} เป็นต้นไป (เดือนก่อนหน้าใช้อัตราเดิม)</span></h2>
          <div className="space-y-1"><div className="text-xs text-slate-600">Sales: ยอด Event + Production ทั้งเดือน (อัตราเดียวทั้งก้อน)</div>
            {rates.sales_tiers.map((t, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <span className="w-28 text-xs text-slate-500">ขั้นที่ {i + 1}: ถึง</span>
                {i < rates.sales_tiers.length - 1 ? <input inputMode="decimal" value={t.upto ?? ""} onChange={(e) => setTier(i, "upto", e.target.value)} className={`${inp} w-32 text-right`} aria-label={`เพดานขั้นที่ ${i + 1}`} /> : <span className="w-32 text-xs text-slate-500">ขึ้นไป</span>}
                <span className="text-xs">บาท →</span><input inputMode="decimal" value={t.rate} onChange={(e) => setTier(i, "rate", e.target.value)} className={`${inp} w-20 text-right`} aria-label={`อัตราขั้นที่ ${i + 1}`} /><span className="text-xs">%</span>
                {rates.sales_tiers.length > 1 && <button type="button" onClick={() => setRates({ ...rates, sales_tiers: rates.sales_tiers.filter((_, j) => j !== i).map((x, j, a) => (j === a.length - 1 ? { ...x, upto: null } : x)) })} className="text-xs text-red-700 underline">ลบขั้น</button>}
              </div>))}
            <button type="button" onClick={() => setRates({ ...rates, sales_tiers: [...rates.sales_tiers.slice(0, -1).map((x) => x), { upto: (rates.sales_tiers.at(-2)?.upto ?? 0) + 50000, rate: rates.sales_tiers.at(-1)!.rate }, { upto: null, rate: rates.sales_tiers.at(-1)!.rate }] })} className="text-xs text-brand-700 underline">＋ เพิ่มขั้น</button>
          </div>
          <div className="flex flex-wrap gap-4">
            {([["pure_rate", "Sales: Pure Product"], ["prod_gp_rate", "Team Production (% ของ GP)"], ["ae_buy_rate", "AE ซื้อ (% ของค่าคอมบริษัท)"], ["ae_sell_rate", "AE ขาย (% ของค่าคอมบริษัท)"]] as const).map(([k, l]) => (
              <label key={k} className="text-xs">{l}<div className="flex items-center gap-1"><input inputMode="decimal" value={rates[k]} onChange={(e) => setRates({ ...rates, [k]: Number(e.target.value) })} className={`${inp} w-20 text-right`} />%</div></label>))}
          </div>
          <button type="button" disabled={busy} onClick={saveRates} className={btn.primary}>บันทึกอัตรา</button>
          {d.versions.length > 0 && <p className="text-xs text-slate-500">ประวัติ: {d.versions.map((v) => `เริ่ม ${v.from}${v.by ? ` (${v.by})` : ""}`).join(" · ")}</p>}
        </div>)}

      {d && d.notes.length > 0 && <ul className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{d.notes.map((n, i) => <li key={i}>• {n}</li>)}</ul>}
      {d && d.unmatched.length > 0 && (
        <details className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900"><summary className="cursor-pointer font-medium">ยอดที่หาคนรับไม่ได้ {d.unmatched.length} รายการ (ชื่อผู้ขาย / Staff ไม่ตรงกับผู้ใช้)</summary>
          <ul className="mt-2 space-y-0.5">{d.unmatched.map((u, i) => <li key={i}>{u.source} · {u.doc_no} · ชื่อ “{u.name}” · ฐาน {fmt(u.amount)} บาท</li>)}</ul></details>)}

      {d?.production && (
        <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm">
          <div><div className="text-xs text-slate-500">Team Production · เงินรับบรรทัด Production</div><div className="font-semibold tabular-nums">{fmt(d.production.received)}</div></div>
          <div><div className="text-xs text-slate-500">ต้นทุนที่รับรู้</div><div className="font-semibold tabular-nums">{fmt(d.production.cost)}</div></div>
          <div><div className="text-xs text-slate-500">GP</div><div className={`font-semibold tabular-nums ${d.production.gp < 0 ? "text-red-700" : "text-emerald-700"}`}>{fmt(d.production.gp)}</div></div>
          <div><div className="text-xs text-slate-500">ค่าคอมทีม ({d.rates.prod_gp_rate}%)</div><div className="font-semibold tabular-nums">{fmt(d.production.pool)}</div></div>
          {d.productionMembers.length > 0 && <div className="ml-auto space-y-1"><div className="text-xs text-slate-500">แต้มแบ่ง (ว่าง = 1)</div>
            <div className="flex flex-wrap items-center gap-2">{d.productionMembers.map((m) => <label key={m.email} className="text-xs">{m.name} <input inputMode="decimal" value={pts[m.email] ?? ""} placeholder="1" disabled={locked} onChange={(e) => setPts({ ...pts, [m.email]: e.target.value })} className={`${inp} w-14 text-right`} /></label>)}
              {!locked && <button type="button" disabled={busy} onClick={savePts} className={`${btn.secondary} !h-8 !px-3`}>บันทึกแต้ม</button>}</div></div>}
        </div>)}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-right text-xs text-slate-600"><tr><th className="p-2 text-left">ชื่อ</th><th>Sales E+P (ฐาน · อัตรา)</th><th>Sales E+P</th><th>Pure Product</th><th>Team Production</th><th>AE ซื้อ</th><th>AE ขาย</th><th>ปรับปรุง</th><th className="p-2">รวม</th></tr></thead>
          <tbody>
            {!d && <tr><td colSpan={9} className="p-6 text-center text-slate-500">กำลังโหลด…</td></tr>}
            {d && !d.people.length && <tr><td colSpan={9} className="p-6 text-center text-slate-500">{d.canSeeAll ? "เดือนนี้ยังไม่มีค่าคอม" : "เดือนนี้คุณยังไม่มีค่าคอม"}</td></tr>}
            {d?.people.map((p) => (
              <Fragment key={p.email}>
                <tr onClick={() => setOpen(open === p.email ? null : p.email)} className="cursor-pointer border-t border-slate-100 text-right tabular-nums hover:bg-slate-50">
                  <td className="p-2 text-left"><span className="mr-1 text-slate-400">{open === p.email ? "▾" : "▸"}</span><b>{p.name}</b><div className="text-xs text-slate-500">{p.email}</div></td>
                  <td className="text-xs text-slate-600">{p.tier_base ? `${fmt(p.tier_base)} · ${p.tier_rate}%` : "—"}</td>
                  {(["sales_tier", "sales_pure", "production", "ae_buy", "ae_sell", "adjust"] as const).map((k) => <td key={k} className={p.byKind[k] < 0 ? "text-red-700" : ""}>{p.byKind[k] ? fmt(p.byKind[k]) : "—"}</td>)}
                  <td className="p-2 font-bold">{fmt(p.total)}</td>
                </tr>
                {open === p.email && <tr className="bg-slate-50/60"><td colSpan={9} className="p-3">
                  {KINDS.filter((k) => p.items.some((x) => x.kind === k)).map((k) => (
                    <div key={k} className="mb-3">
                      <div className="mb-1 text-xs font-semibold text-slate-700">{KIND_LABEL[k]}</div>
                      <table className="w-full text-xs"><thead className="text-slate-500"><tr><th className="text-left">ที่มา</th><th className="text-left">รายละเอียด</th><th className="text-right">ฐาน</th><th className="text-right">อัตรา</th><th className="text-right">ค่าคอม</th></tr></thead>
                        <tbody>{p.items.filter((x) => x.kind === k).map((x) => (
                          <tr key={x.id} className="border-t border-slate-100"><td className="py-1"><Source x={x} /></td><td className="text-slate-600">{x.note}{x.adj_month ? ` (จากเดือน ${x.adj_month})` : ""}</td>
                            <td className="text-right tabular-nums">{fmt(x.base)}</td><td className="text-right">{x.rate}%</td><td className={`text-right tabular-nums ${x.amount < 0 ? "text-red-700" : ""}`}>{fmt(x.amount)}</td></tr>))}</tbody></table>
                    </div>))}
                </td></tr>}
              </Fragment>))}
          </tbody>
          {d && d.people.length > 1 && <tfoot><tr className="border-t border-slate-200 text-right font-semibold"><td className="p-2 text-left" colSpan={8}>รวมทั้งหมด</td><td className="p-2 tabular-nums">{fmt(total)}</td></tr></tfoot>}
        </table>
      </div>
      {d && <p className="text-xs text-slate-500">ฐานทุกตัว = เงินที่รับในเดือนนั้น หลังหักส่วนลด ก่อน VAT (รับบางส่วนคิดตามสัดส่วน) · Sales E+P {d.rates.sales_tiers.map((t, i, a) => `${i === 0 ? "1" : (a[i - 1].upto! + 1).toLocaleString()}${t.upto ? `–${t.upto.toLocaleString()}` : " ขึ้นไป"} = ${t.rate}%`).join(" · ")} · Pure Product {d.rates.pure_rate}% · Team Production {d.rates.prod_gp_rate}% ของ GP · AE ซื้อ {d.rates.ae_buy_rate}% · AE ขาย {d.rates.ae_sell_rate}% ของค่าคอมบริษัท · กดชื่อเพื่อดูที่มาแต่ละบรรทัด</p>}
    </div>
  );
}
