"use client";
import { Skeleton } from "@/components/Skeleton";
import { Notice, type Msg } from "@/components/Toast";
import { DateInput } from "@/components/DateInput";
import { useCallback, useEffect, useState } from "react";
import { thDate } from "@/lib/thdate";

type Data = { holidays: { date: string; name: string }[]; waitKinds: string[] };
async function call(body: Record<string, unknown>) {
  const r = await fetch("/api/settings/company", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j;
}

/** ข้อมูลบริษัท (10/12/2026 · Super Admin / Admin): วันหยุดบริษัท · สิ่งที่รอจากลูกค้า (ย้ายมาจาก ตั้งเป้าประสิทธิภาพรายคน) */
export function CompanySettings() {
  const [data, setData] = useState<Data | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState("");
  const [hol, setHol] = useState({ date: "", name: "" });
  const [kinds, setKinds] = useState<string[] | null>(null); // null = ยังไม่แก้

  const load = useCallback(async () => {
    try { const r = await fetch("/api/settings/company", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setData(j); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่ได้" }); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function run(id: string, fn: () => Promise<string>) {
    setBusy(id); setMsg(null);
    try { const text = await fn(); await load(); setMsg({ type: "ok", text }); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "เกิดข้อผิดพลาด" }); } finally { setBusy(""); }
  }
  if (!data) return <><Notice msg={msg} onClose={() => setMsg(null)} /><Skeleton kind={"rows"} /></>;
  const shownKinds = kinds ?? data.waitKinds;
  const kindsChanged = kinds !== null && kinds.map((k) => k.trim()).filter(Boolean).join("|") !== data.waitKinds.join("|");
  const addHoliday = () => run("hol", async () => { await call({ action: "holiday_add", date: hol.date, name: hol.name }); setHol({ date: "", name: "" }); return "เพิ่มวันหยุดแล้ว"; });
  const delHoliday = (h: { date: string; name: string }) => { if (confirm(`ลบวันหยุด ${thDate(h.date)} ${h.name} ?`)) void run(`del:${h.date}`, async () => { await call({ action: "holiday_delete", date: h.date }); return "ลบวันหยุดแล้ว"; }); };
  const saveKinds = () => run("kinds", async () => { await call({ action: "wait_kinds", kinds: shownKinds }); setKinds(null); return "บันทึกรายการสิ่งที่รอจากลูกค้าแล้ว"; });
  const card = "space-y-3 rounded-xl border border-slate-200 bg-white p-5";
  return (
    <div className="space-y-6">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <section className={card}>
        <h2 className="font-semibold">วันหยุดบริษัท</h2>
        <p className="text-xs text-slate-500">วันทำการ = จันทร์–เสาร์ (ตัดวันอาทิตย์) และตัดวันในรายการนี้ · ใช้นับเวลาที่รอลูกค้าและความทันเวลาของงาน</p>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">วันที่</span><DateInput aria-label="วันที่หยุด" value={hol.date} onChange={(e) => setHol({ ...hol, date: e.target.value })} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" /></label>
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">ชื่อวันหยุด</span><input aria-label="ชื่อวันหยุด" value={hol.name} onChange={(e) => setHol({ ...hol, name: e.target.value })} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" /></label>
          <button onClick={addHoliday} disabled={busy === "hol" || !hol.date || !hol.name.trim()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40">เพิ่ม</button>
        </div>
        {data.holidays.length === 0 ? <p className="text-sm text-slate-500">ยังไม่มีวันหยุดบริษัท</p> : (
          <ul className="divide-y divide-slate-100 text-sm">{data.holidays.map((h) => (
            <li key={h.date} className="flex items-center justify-between gap-3 py-1.5"><span><span className="tabular-nums">{thDate(h.date)}</span> · {h.name}</span>
              <button onClick={() => delHoliday(h)} disabled={busy === `del:${h.date}`} className="text-xs text-red-600 underline disabled:opacity-40">ลบ</button></li>
          ))}</ul>
        )}
      </section>
      <section className={card}>
        <h2 className="font-semibold">สิ่งที่รอจากลูกค้า (การ์ด Content งานขาย)</h2>
        <p className="text-xs text-slate-500">รายการที่ให้เลือกตอนกด “เริ่มรอลูกค้า” — เพิ่ม/แก้ชื่อ/ลบได้ 1–12 รายการ · ที่เคยบันทึกไปแล้วยังนับวันรอตามเดิม</p>
        <div className="space-y-1.5">{shownKinds.map((k, i) => (
          <div key={i} className="flex gap-1.5">
            <input aria-label={`รายการที่ ${i + 1}`} value={k} maxLength={40} onChange={(e) => setKinds(shownKinds.map((x, j) => (j === i ? e.target.value : x)))} className="w-64 max-w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm" />
            <button type="button" aria-label="ลบรายการ" disabled={shownKinds.length <= 1} onClick={() => setKinds(shownKinds.filter((_, j) => j !== i))} className="px-2 text-slate-500 disabled:opacity-30">✕</button>
          </div>))}
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={shownKinds.length >= 12} onClick={() => setKinds([...shownKinds, ""])} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm disabled:opacity-40">＋ เพิ่มรายการ</button>
          <button type="button" onClick={saveKinds} disabled={busy === "kinds" || !kindsChanged} className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40">{busy === "kinds" ? "กำลังบันทึก..." : "บันทึกรายการ"}</button>
        </div>
      </section>
    </div>
  );
}
