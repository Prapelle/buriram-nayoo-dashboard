"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Skeleton } from "@/components/Skeleton";
import { Notice, type Msg } from "@/components/Toast";
import { thDate } from "@/lib/thdate";

/** หน้า "งานต้องตาม" ของ Admin office (2/12/2026) — กดแล้วนับเป็นผลงาน Admin office (ทวงตามกำหนด / ตามลูกค้า / ตามทีม) */
type Item = { kind: "dunning" | "customer" | "team"; ref: string; code: string; title: string; owner: string; since: string; deadline: string; href: string; amount?: number; last?: { by: string; day: string } };
type Data = { today: string; items: Item[] };

const SECTIONS = [
  { kind: "dunning", title: "ทวงชำระ", hint: "เอกสารครบกำหนดแล้วยังค้างชำระ · ทวงภายใน 1 วันทำการหลังวันครบกำหนด", button: "ทวงแล้ว", since: "ครบกำหนด", owner: "ผู้ขาย" },
  { kind: "customer", title: "การ์ดที่รอลูกค้า", hint: "ตามลูกค้าภายใน 3 วันทำการนับจากวันที่เริ่มรอ (ลูกค้าตอบเองทันเวลา = ผ่าน)", button: "ตามลูกค้าแล้ว", since: "เริ่มรอ", owner: "ลูกค้า" },
  { kind: "team", title: "งานของทีมที่เลยกำหนด", hint: "Lead / Developer / Home Builder เลยวันติดต่อ · การ์ด Content ค้างขั้นเกิน 3 วันทำการ (ไม่นับ IDEA / CONTENT PLANS) · ตามภายใน 1 วันทำการ — เจ้าของงานเห็นป้าย Admin ตามแล้ว ในกระดิ่ง (งานที่ต้องทำ)", button: "ตามทีมแล้ว", since: "เลยกำหนดตั้งแต่", owner: "เจ้าของงาน" },
] as const;
const baht = (n: number) => `฿${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

export function FollowBoard() {
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { const r = await fetch("/api/follow", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setD(j); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่ได้" }); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (it: Item) => {
    setBusy(true);
    try {
      const r = await fetch("/api/follow", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: it.kind, ref: it.ref, note }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      void j; setMsg({ type: "ok", text: `บันทึกแล้ว: ${it.code}${it.kind === "team" ? " · เจ้าของงานเห็นป้าย Admin ตามแล้ว ในกระดิ่ง (งานที่ต้องทำ)" : ""}` });
      setOpen(null); setNote(""); await load();
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "บันทึกไม่ได้" }); }
    finally { setBusy(false); }
  };

  if (!d) return <><Notice msg={msg} onClose={() => setMsg(null)} />{msg?.type === "error" ? null : <Skeleton kind="rows" />}</>;
  return (
    <div className="space-y-5">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      {SECTIONS.map((s) => {
        const list = d.items.filter((i) => i.kind === s.kind), todo = list.filter((i) => !i.last).length;
        return (
          <section key={s.kind} className="rounded-xl border border-slate-200 bg-white">
            <header className="border-b border-slate-100 p-4">
              <h2 className="font-semibold">{s.title} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${todo ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-500"}`}>ยังไม่ตาม {todo}</span></h2>
              <p className="text-xs text-slate-500">{s.hint}</p>
            </header>
            {!list.length ? <p className="p-4 text-sm text-slate-500">ไม่มีรายการ 🎉</p> : (
              <ul className="divide-y divide-slate-100">{list.map((it) => {
                const late = !it.last && it.deadline < d.today, key = `${it.kind}|${it.ref}`;
                return (
                  <li key={key} className="flex flex-wrap items-start gap-x-4 gap-y-2 p-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <Link href={it.href} prefetch={false} className="font-medium text-sky-800 hover:underline">{it.code || "—"}</Link> <span className="text-slate-800">{it.title}</span>
                      <div className="text-xs text-slate-500">
                        {s.since} {thDate(it.since)} · ตามภายใน {thDate(it.deadline)}{it.owner ? ` · ${s.owner}: ${it.owner}` : ""}{it.amount !== undefined ? ` · ค้าง ${baht(it.amount)}` : ""}
                      </div>
                      {it.last && <div className="text-xs text-green-700">✓ ตามล่าสุด {thDate(it.last.day)} โดย {it.last.by}</div>}
                      {late && <div className="text-xs font-medium text-red-700">เลยเวลาตามแล้ว</div>}
                    </div>
                    {open === key ? (
                      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                        <input autoFocus value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="หมายเหตุ (ไม่บังคับ)" aria-label="หมายเหตุ" className="h-9 min-w-0 flex-1 rounded-md border border-slate-300 px-2 sm:w-56" />
                        <button type="button" disabled={busy} onClick={() => save(it)} className="h-9 rounded-md bg-brand-600 px-3 font-medium text-white disabled:opacity-50">บันทึก</button>
                        <button type="button" onClick={() => { setOpen(null); setNote(""); }} className="h-9 px-2 text-slate-600">ยกเลิก</button>
                      </div>
                    ) : (
                      <button type="button" onClick={() => { setOpen(key); setNote(""); }} className={`h-9 shrink-0 rounded-md px-3 font-medium ${it.last ? "border border-slate-300 text-slate-700 hover:bg-slate-50" : "bg-brand-600 text-white"}`}>
                        {it.last ? `${s.button}อีกครั้ง` : s.button}
                      </button>
                    )}
                  </li>
                );
              })}</ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
