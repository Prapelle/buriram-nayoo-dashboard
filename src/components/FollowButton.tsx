"use client";
import { useEffect, useState } from "react";
import { thDate } from "@/lib/thdate";

/**
 * ปุ่ม "ทวงแล้ว" (หน้าเอกสารบัญชี) / "ตามลูกค้าแล้ว" (การ์ด Content ที่รอลูกค้า) — 2/12/2026
 * ใช้ข้อมูลเดียวกับหน้า งานต้องตาม (/api/follow): แสดงเฉพาะผู้มีสิทธิ์ (Super Admin / Admin / ตำแหน่ง Admin office)
 * และเฉพาะเมื่อรายการนี้อยู่ในรายการต้องตามจริง — คนอื่น / รายการที่ไม่ต้องตาม = ไม่แสดงอะไร
 */
type Item = { kind: string; ref: string; href: string; deadline: string; last?: { by: string; day: string } };
let cache: { at: number; p: Promise<Item[] | null> } | null = null;
const listOnce = (force = false) => {
  if (!force && cache && Date.now() - cache.at < 30_000) return cache.p;
  const p = fetch("/api/follow", { cache: "no-store" }).then((r) => (r.ok ? r.json().then((j) => j.items as Item[]) : null)).catch(() => null);
  cache = { at: Date.now(), p }; return p;
};

export function FollowButton({ kind, match, label }: { kind: "dunning" | "customer"; match: (it: Item) => boolean; label: string }) {
  const [it, setIt] = useState<Item | null>(null);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const find = async (force = false) => { const l = await listOnce(force); setIt(l?.find((x) => x.kind === kind && match(x)) ?? null); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void find(); }, []);
  if (!it) return null;
  const save = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/follow", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, ref: it.ref, note }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setOpen(false); setNote(""); setMsg("บันทึกแล้ว"); await find(true);
    } catch (e) { setMsg(e instanceof Error ? e.message : "บันทึกไม่ได้"); } finally { setBusy(false); }
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {open ? <>
        <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="หมายเหตุ (ไม่บังคับ)" aria-label="หมายเหตุ" className="h-8 min-w-0 flex-1 rounded-md border border-slate-300 px-2 sm:max-w-64" />
        <button type="button" disabled={busy} onClick={save} className="h-8 rounded-md bg-brand-600 px-3 font-medium text-white disabled:opacity-50">บันทึก</button>
        <button type="button" onClick={() => setOpen(false)} className="h-8 px-2 text-slate-600">ยกเลิก</button>
      </> : <button type="button" onClick={() => setOpen(true)} className={`h-8 rounded-md px-3 font-medium ${it.last ? "border border-slate-300 text-slate-700" : "bg-brand-600 text-white"}`}>{it.last ? `${label}อีกครั้ง` : label}</button>}
      <span className="text-xs text-slate-500">{it.last ? `✓ ล่าสุด ${thDate(it.last.day)} โดย ${it.last.by}` : `Admin office: ควรกดภายใน ${thDate(it.deadline)}`}</span>
      {msg && <span role="status" className="text-xs text-green-700">{msg}</span>}
    </div>
  );
}
