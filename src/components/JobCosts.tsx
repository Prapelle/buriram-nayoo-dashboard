"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";
import { money, thaiDate } from "@/lib/account";

type Job = { doc_id: string; doc_no: string; doc_date: string; status: string; customer_name: string; job_title: string; event: string; has_production: boolean; cost_count: number; contract: number; received: number; cost: number; gp: number; gp_pct: number | null };
type Opt = { doc_id: string; doc_no: string; doc_type: string; customer_name: string; job_title: string; doc_date: string };
type Cost = Record<string, string>;
type Detail = { job: Job; docs: { doc_id: string; doc_no: string; label: string; status: string }[]; lines: { product: string; group: string; amount: string }[]; costs: Cost[] };
const PAYEES = ["คนนอก", "ทีมที่มาช่วยถ่าย"];
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const inpErr = "w-full rounded-md border border-red-500 bg-red-50 px-2 py-1.5 text-sm ring-1 ring-red-300";
async function api(url: string, init?: RequestInit) { const r = await fetch(url, { cache: "no-store", ...init }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error ?? "ผิดพลาด"), { fields: j.fields as Record<string, string> | undefined }); return j; }
const gpCls = (n: number) => (n < 0 ? "text-red-700" : "text-emerald-700");
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);

/** ต้นทุนงาน + GP ต่องาน (8/12/2026) — Admin / Super Admin */
export function JobCosts() {
  const [jobs, setJobs] = useState<Job[] | null>(null); const [opts, setOpts] = useState<Opt[]>([]);
  const [sel, setSel] = useState(""); const [d, setD] = useState<Detail | null>(null); const [find, setFind] = useState("");
  const [msg, setMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false); const [errs, setErrs] = useState<Record<string, string>>({});
  const blank = { description: "", payee_type: "", payee_name: "", amount: "", cost_date: today() };
  const [f, setF] = useState(blank); const [file, setFile] = useState<File | null>(null); const [fileKey, setFileKey] = useState(0);
  const loadList = useCallback(async () => { try { const r = await api("/api/production/costs"); setJobs(r.jobs); setOpts(r.options); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); setJobs([]); } }, []);
  useEffect(() => { void loadList(); }, [loadList]);
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("doc"); if (q) setSel(q); }, []);
  const loadOne = useCallback(async (id: string) => { if (!id) { setD(null); return; } try { setD(await api(`/api/production/costs?doc=${encodeURIComponent(id)}`)); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); setD(null); } }, []);
  useEffect(() => { void loadOne(sel); setErrs({}); setF(blank); setFile(null); setFileKey((k) => k + 1); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sel, loadOne]);
  const shown = useMemo(() => opts.filter((o) => !find || `${o.doc_no} ${o.customer_name} ${o.job_title}`.toLowerCase().includes(find.toLowerCase())).slice(0, 300), [opts, find]);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErrs({}); try { await fn(); } catch (x) { const er = x as Error & { fields?: Record<string, string> }; setErrs(er.fields ?? {}); setMsg({ type: "error", text: er.message }); } finally { setBusy(false); } };
  const add = () => run(async () => {
    const pe: Record<string, string> = {};
    if (!f.description.trim()) pe.description = "ใส่รายละเอียด เช่น ค่าช่างภาพ";
    if (!f.payee_type) pe.payee_type = "เลือกผู้รับเงิน";
    if (!(Number(f.amount.replace(/,/g, "")) > 0)) pe.amount = "ใส่จำนวนเงิน เช่น 3000";
    if (!f.cost_date) pe.cost_date = "เลือกวันที่";
    if (file && file.size > 10 * 1024 * 1024) pe.file = "ไฟล์ใหญ่เกิน 10 MB";
    if (Object.keys(pe).length) { setErrs(pe); setMsg({ type: "error", text: "กรอกไม่ครบ — ดูช่องที่มีแถบสีแดง" }); return; }
    const fd = new FormData(); fd.set("doc_id", sel); for (const [k, v] of Object.entries(f)) fd.set(k, v); if (file) fd.set("file", file);
    setD(await api("/api/production/costs", { method: "POST", body: fd })); setF(blank); setFile(null); setFileKey((k) => k + 1);
    setMsg({ type: "ok", text: "เพิ่มรายการต้นทุนแล้ว" }); void loadList();
  });
  const remove = (c: Cost) => { if (window.confirm(`ลบต้นทุน "${c.description}" ${money(c.amount)} บาท ?${c.file_key ? "\nไฟล์แนบจะถูกลบด้วย" : ""}`)) void run(async () => { setD(await api(`/api/production/costs?id=${encodeURIComponent(c.cost_id)}`, { method: "DELETE" })); setMsg({ type: "ok", text: "ลบรายการต้นทุนแล้ว" }); void loadList(); }); };
  const e = (k: string) => errs[k] ? <span role="alert" className="mt-0.5 block text-xs font-medium text-red-600">⚠ {errs[k]}</span> : null;
  const ic = (k: string) => (errs[k] ? inpErr : inp);
  const j = d?.job;
  return (
    <div className="space-y-4">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">เลือกใบเสนอราคา</h2>
        <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
          <input value={find} onChange={(x) => setFind(x.target.value)} placeholder="ค้นหาเลขที่ / ลูกค้า / ชื่องาน" className={inp} aria-label="ค้นหาเอกสาร" />
          <select value={sel} onChange={(x) => setSel(x.target.value)} className={inp} aria-label="ใบเสนอราคา"><option value="">— เลือกเอกสาร —</option>
            {sel && !shown.some((o) => o.doc_id === sel) && opts.filter((o) => o.doc_id === sel).map((o) => <option key={o.doc_id} value={o.doc_id}>{o.doc_no} · {o.customer_name}</option>)}
            {shown.map((o) => <option key={o.doc_id} value={o.doc_id}>{o.doc_no} · {o.customer_name}{o.job_title ? ` — ${o.job_title}` : ""}</option>)}</select>
        </div>
      </div>

      {j && d && (<div className="space-y-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><h2 className="text-lg font-semibold">{j.doc_no}</h2><span className="text-sm text-slate-600">{j.customer_name}{j.job_title ? ` — ${j.job_title}` : ""}</span>{j.event && <span className="rounded bg-violet-100 px-1.5 text-xs text-violet-800">🎪 {j.event}</span>}
            <span className="ml-auto text-sm">{d.docs.map((x, i) => <span key={x.doc_id}>{i > 0 && " → "}<Link className="underline" href={`/account/${x.doc_id}`}>{x.doc_no}</Link></span>)}</span></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-4">
            {[["ยอด Production ตามเอกสาร", j.contract, ""], ["รับเงินแล้ว (Production)", j.received, ""], ["ต้นทุนรวม", j.cost, ""], ["GP", j.gp, gpCls(j.gp)]].map(([l, v, c]) => (
              <div key={String(l)} className="rounded-lg bg-slate-50 p-3"><div className="text-xs text-slate-500">{l}</div><div className={`text-lg font-bold tabular-nums ${c}`}>฿{money(v)}</div>{l === "GP" && <div className="text-xs text-slate-500">{j.gp_pct === null ? "ยังไม่รับเงิน" : `${j.gp_pct}% ของยอดรับ`}</div>}</div>))}
          </div>
          {!j.has_production && <p className="mt-2 rounded-md bg-amber-50 p-2 text-sm text-amber-800">ใบนี้ไม่มีบรรทัดกลุ่ม Production — ยอดรับเงินที่ใช้คิด GP จึงเป็น 0 (ตรวจกลุ่มของ Product ที่หน้า บัญชี → Product)</p>}
          <p className="mt-2 text-xs text-slate-500">บรรทัดในใบ: {d.lines.map((l, i) => <span key={i}>{i > 0 && " · "}{l.product} <span className={l.group === "Production" ? "font-medium text-slate-700" : "text-slate-400"}>({l.group || "ยังไม่ระบุ"})</span></span>)}</p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th className="p-2">วันที่</th><th>รายละเอียด</th><th>ผู้รับเงิน</th><th className="text-right">จำนวนเงิน</th><th>ไฟล์</th><th /></tr></thead>
            <tbody>
              {!d.costs.length && <tr><td colSpan={6} className="p-4 text-center text-slate-500">ยังไม่มีรายการต้นทุน</td></tr>}
              {d.costs.map((c) => <tr key={c.cost_id} className="border-t border-slate-100">
                <td className="whitespace-nowrap p-2">{thaiDate(c.cost_date)}</td><td>{c.description}</td><td>{c.payee_type}{c.payee_name ? ` · ${c.payee_name}` : ""}</td>
                <td className="text-right tabular-nums">{money(c.amount)}</td>
                <td>{c.file_key ? <a className="text-brand-700 underline" href={`/api/production/costs?file=${encodeURIComponent(c.cost_id)}`}>📎 {c.file_name}</a> : <span className="text-slate-400">—</span>}</td>
                <td className="p-2 text-right"><button type="button" disabled={busy} onClick={() => remove(c)} className="rounded border border-red-200 px-2 py-0.5 text-xs text-red-700">ลบ</button></td></tr>)}
            </tbody>
            {d.costs.length > 0 && <tfoot><tr className="border-t border-slate-200 font-semibold"><td className="p-2" colSpan={3}>รวม</td><td className="text-right tabular-nums">{money(j.cost)}</td><td colSpan={2} /></tr></tfoot>}
          </table>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold">＋ เพิ่มรายการต้นทุน</h3>
          <div className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr]">
            <label className="text-sm">รายละเอียด *<input value={f.description} onChange={(x) => setF({ ...f, description: x.target.value })} maxLength={300} placeholder="เช่น ค่าช่างภาพ / ค่าโดรน / ค่าเช่าไฟ" className={ic("description")} />{e("description")}</label>
            <label className="text-sm">ผู้รับเงิน *<select value={f.payee_type} onChange={(x) => setF({ ...f, payee_type: x.target.value })} className={ic("payee_type")}><option value="">— เลือก —</option>{PAYEES.map((p) => <option key={p}>{p}</option>)}</select>{e("payee_type")}</label>
            <label className="text-sm">ชื่อผู้รับเงิน<input value={f.payee_name} onChange={(x) => setF({ ...f, payee_name: x.target.value })} maxLength={150} placeholder="เช่น คุณเอ (ไม่บังคับ)" className={ic("payee_name")} />{e("payee_name")}</label>
            <label className="text-sm">จำนวนเงิน (บาท) *<input inputMode="decimal" value={f.amount} onChange={(x) => setF({ ...f, amount: x.target.value })} placeholder="เช่น 3000" className={ic("amount")} />{e("amount")}</label>
            <label className="text-sm">วันที่ *<input type="date" value={f.cost_date} onChange={(x) => setF({ ...f, cost_date: x.target.value })} className={ic("cost_date")} />{e("cost_date")}</label>
            <label className="text-sm">แนบไฟล์ (ไม่บังคับ · PDF / PNG / JPG ≤ 10 MB)<input key={fileKey} type="file" accept="application/pdf,image/png,image/jpeg" onChange={(x) => setFile(x.target.files?.[0] ?? null)} className="block w-full text-sm" />{e("file")}</label>
          </div>
          <button type="button" disabled={busy} onClick={add} className={btn.primary}>บันทึกต้นทุน</button>
        </div>
      </div>)}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <h2 className="px-4 pt-3 font-semibold">ภาพรวม GP ต่องาน</h2>
        <p className="px-4 text-xs text-slate-500">งานที่มีบรรทัดกลุ่ม Production หรือมีต้นทุนแล้ว · กดแถวเพื่อดู/ใส่ต้นทุน</p>
        <table className="mt-2 w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th className="p-2">เอกสาร</th><th>ลูกค้า / งาน</th><th className="text-right">ยอด Production</th><th className="text-right">รับเงินแล้ว</th><th className="text-right">ต้นทุน</th><th className="text-right">GP</th><th className="p-2 text-right">GP %</th></tr></thead>
          <tbody>
            {jobs === null && <tr><td colSpan={7} className="p-4 text-center text-slate-500">กำลังโหลด…</td></tr>}
            {jobs?.length === 0 && <tr><td colSpan={7} className="p-4 text-center text-slate-500">ยังไม่มีงานที่มีบรรทัดกลุ่ม Production</td></tr>}
            {jobs?.map((x) => <tr key={x.doc_id} onClick={() => { setSel(x.doc_id); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 ${sel === x.doc_id ? "bg-brand-50" : ""}`}>
              <td className="whitespace-nowrap p-2"><div className="font-medium">{x.doc_no}</div><div className="text-xs text-slate-500">{thaiDate(x.doc_date)}{x.status === "cancelled" ? " · ยกเลิก" : ""}</div></td>
              <td>{x.customer_name}{x.job_title && <div className="text-xs text-slate-500">{x.job_title}</div>}</td>
              <td className="text-right tabular-nums">{money(x.contract)}</td><td className="text-right tabular-nums">{money(x.received)}</td>
              <td className="text-right tabular-nums">{money(x.cost)}{x.cost_count > 0 && <span className="text-xs text-slate-400"> ({x.cost_count})</span>}</td>
              <td className={`text-right font-semibold tabular-nums ${gpCls(x.gp)}`}>{money(x.gp)}</td><td className="p-2 text-right tabular-nums">{x.gp_pct === null ? "—" : `${x.gp_pct}%`}</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
