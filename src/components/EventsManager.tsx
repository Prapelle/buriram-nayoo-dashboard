"use client";
import { useCallback, useEffect, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";

type E = { name: string; docs: number };
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
async function api(url: string, init?: RequestInit) { const r = await fetch(url, { cache: "no-store", ...init }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? "ผิดพลาด"); return j; }

/** รายการอีเวนต์ที่เลือกได้ในเอกสารบัญชี (8/12/2026) · เอาออกจากรายการ = เลือกใหม่ไม่ได้ แต่เอกสารเดิมยังเก็บป้ายเดิม */
export function EventsManager() {
  const [rows, setRows] = useState<E[] | null>(null); const [name, setName] = useState(""); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState<Msg>(null);
  const load = useCallback(async () => { try { setRows((await api("/api/account/events")).events); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); setRows([]); } }, []);
  useEffect(() => { void load(); }, [load]);
  const save = async (list: string[], ok: string) => {
    setBusy(true);
    try { setRows((await api("/api/account/events", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ events: list }) })).events); setMsg({ type: "ok", text: ok }); return true; }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }); return false; } finally { setBusy(false); }
  };
  const names = rows?.map((r) => r.name) ?? [];
  const add = async () => { const n = name.trim(); if (!n) { setMsg({ type: "error", text: "ใส่ชื่ออีเวนต์ก่อน เช่น Home expo 2570" }); return; } if (await save([...names, n], `เพิ่มอีเวนต์ "${n}" แล้ว`)) setName(""); };
  const remove = (r: E) => { if (window.confirm(`เอา "${r.name}" ออกจากรายการ?${r.docs ? `\nเอกสาร ${r.docs} ใบที่ติดป้ายนี้อยู่ยังเก็บป้ายเดิม (นับในตัวชี้วัดเหมือนเดิม)` : ""}`)) void save(names.filter((x) => x !== r.name), `เอา "${r.name}" ออกจากรายการแล้ว`); };
  const move = (i: number, d: number) => { const a = [...names]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; void save(a, "จัดลำดับแล้ว"); };
  return (
    <div className="space-y-3">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex gap-2"><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void add(); }} maxLength={80} placeholder="เช่น Home expo 2570, Top deal 2570" aria-label="ชื่ออีเวนต์ใหม่" className={inp} /><button type="button" disabled={busy} onClick={add} className={btn.primary}>＋ เพิ่ม</button></div>
      {rows === null ? <p className="text-sm text-slate-500">กำลังโหลด…</p> : !rows.length ? <p className="text-sm text-slate-500">ยังไม่มีอีเวนต์</p> : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {rows.map((r, i) => (
            <li key={r.name} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="flex-1 font-medium">{r.name}</span><span className="text-xs text-slate-500">ใช้ในเอกสาร {r.docs} ใบ</span>
              <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`เลื่อน ${r.name} ขึ้น`} className="rounded border px-1.5 text-xs disabled:opacity-30">▲</button>
              <button type="button" disabled={busy || i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`เลื่อน ${r.name} ลง`} className="rounded border px-1.5 text-xs disabled:opacity-30">▼</button>
              <button type="button" disabled={busy} onClick={() => remove(r)} className="rounded border border-red-200 px-2 py-0.5 text-xs text-red-700">เอาออก</button>
            </li>))}
        </ul>)}
    </div>
  );
}
