"use client";
import { useCallback, useEffect, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { thDate, thMonth } from "@/lib/thdate";

/** แท็บเช็กลิสต์ JD ในหน้าบุคคล (ระบบทีม เฟส 2, 10/12/2026) — เจ้าตัวส่งหลักฐาน · ผู้บริหารประเมิน ผ่าน / ยังไม่ผ่าน */
type Item = { item_id: string; section: string; text: string; baseline: boolean; status: "not_started" | "submitted" | "passed" | "not_yet"; evidence: string; note: string; submitted_at: string; assessed_at: string; from_text: string };
type Assign = { assign_id: string; title: string; kind: string; version: number; source_link: string; target_month: string; months_left: number | null; status: string; total: number; passed: number; baselineTotal: number; baselinePassed: number; baselineOk: boolean; pct: number; items: Item[] };
type Data = { canAssess: boolean; isSelf: boolean; month: string; assignments: Assign[] };

export const JD_STATUS: Record<Item["status"], { text: string; cls: string }> = {
  not_started: { text: "ยังไม่เริ่ม", cls: "bg-slate-100 text-slate-600" },
  submitted: { text: "รอประเมิน", cls: "bg-sky-100 text-sky-800" },
  passed: { text: "ผ่าน", cls: "bg-emerald-100 text-emerald-800" },
  not_yet: { text: "ยังไม่ผ่าน", cls: "bg-red-100 text-red-700" },
};
const KIND: Record<string, string> = { current: "ตำแหน่งปัจจุบัน", promotion: "เลื่อนตำแหน่ง" };
// แยกกลุ่ม (12/12/2026): ตำแหน่งปัจจุบันก่อน แล้วตำแหน่งที่รอขึ้น เรียงเดือนเป้าหมายใกล้สุดก่อน (ไม่มีเป้าหมายไว้ท้าย) · ปิดแล้วไว้ท้ายกลุ่ม
const GROUPS = [{ key: "current", title: "ตำแหน่งปัจจุบัน" }, { key: "promotion", title: "ตำแหน่งที่รอขึ้น" }] as const;
const groupOf = (a: { kind: string }) => (a.kind === "promotion" ? "promotion" : "current");
const byTarget = (a: { target_month: string; status: string; title: string }, b: { target_month: string; status: string; title: string }) =>
  Number(a.status === "closed") - Number(b.status === "closed") || (a.target_month || "9999-99").localeCompare(b.target_month || "9999-99") || a.title.localeCompare(b.title, "th");
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
export async function jdPost(body: unknown) {
  const r = await fetch("/api/people/jd", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); return j;
}
const isUrl = (s: string) => /^https?:\/\/\S+$/i.test(s.trim());

/** ปุ่มประเมิน (ผู้บริหาร) — ใช้ทั้งในแท็บ JD และใน 1:1 */
export function AssessButtons({ assignId, itemId, busy, onDone }: { assignId: string; itemId: string; busy?: boolean; onDone: (msg: string) => void | Promise<void> }) {
  const [note, setNote] = useState(""); const [open, setOpen] = useState(false); const [working, setWorking] = useState(false); const [err, setErr] = useState("");
  const go = async (result: "passed" | "not_yet") => {
    setWorking(true); setErr("");
    try { await jdPost({ action: "assess", assign_id: assignId, item_id: itemId, result, note }); setOpen(false); setNote(""); await onDone(result === "passed" ? "บันทึก: ผ่าน" : "บันทึก: ยังไม่ผ่าน"); }
    catch (e) { setErr(e instanceof Error ? e.message : "ผิดพลาด"); } finally { setWorking(false); }
  };
  if (!open) return <button type="button" disabled={busy} onClick={() => setOpen(true)} className="rounded-md border border-slate-300 px-2 py-1 text-xs">ประเมิน</button>;
  return (
    <div className="mt-1 flex w-full flex-col gap-1 sm:flex-row sm:items-center">
      <input value={note} onChange={(x) => setNote(x.target.value)} maxLength={1000} placeholder="หมายเหตุ (ถ้ามี)" className={inp} aria-label="หมายเหตุการประเมิน" />
      <div className="flex gap-1">
        <button type="button" disabled={working} onClick={() => go("passed")} className="whitespace-nowrap rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">✓ ผ่าน</button>
        <button type="button" disabled={working} onClick={() => go("not_yet")} className="whitespace-nowrap rounded-md border border-red-300 px-3 py-1.5 text-xs text-red-700">ยังไม่ผ่าน</button>
        <button type="button" onClick={() => setOpen(false)} className="px-2 text-xs text-slate-500">ยกเลิก</button>
      </div>
      {err && <span role="alert" className="text-xs text-red-600">⚠ {err}</span>}
    </div>
  );
}

function Evidence({ text }: { text: string }) {
  if (!text) return null;
  return <div className="mt-1 rounded bg-slate-50 px-2 py-1 text-xs text-slate-600">หลักฐาน: {isUrl(text) ? <a href={text} target="_blank" rel="noopener noreferrer" className="break-all text-brand-700 underline">{text}</a> : <span className="whitespace-pre-wrap">{text}</span>}</div>;
}

export function JdTab({ email }: { email: string }) {
  const [d, setD] = useState<Data | null>(null); const [msg, setMsg] = useState<Msg>(null);
  const [sending, setSending] = useState<string | null>(null); const [ev, setEv] = useState(""); const [busy, setBusy] = useState(false);
  const [showClosed, setShowClosed] = useState(false);
  const load = useCallback(async () => {
    try { const r = await fetch(`/api/people/jd?user=${encodeURIComponent(email)}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setD(j); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); }
  }, [email]);
  useEffect(() => { void load(); }, [load]);
  const submit = async (a: Assign, it: Item) => {
    setBusy(true);
    try { await jdPost({ action: "submit", assign_id: a.assign_id, item_id: it.item_id, evidence: ev }); setSending(null); setEv(""); setMsg({ type: "ok", text: "ส่งหลักฐานแล้ว · แจ้งผู้บริหารแล้ว" }); await load(); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "ส่งไม่สำเร็จ" }); } finally { setBusy(false); }
  };

  if (!d) return <><Notice msg={msg} onClose={() => setMsg(null)} />{!msg && <p className="p-6 text-slate-500">กำลังโหลด…</p>}</>;
  const list = d.assignments.filter((a) => showClosed || a.status !== "closed"), closed = d.assignments.filter((a) => a.status === "closed").length;
  return (
    <div className="space-y-4">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      {!d.assignments.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่ได้ผูก JD{d.canAssess ? " — ผูกได้ที่ ทีม → เช็กลิสต์ JD" : ""}</p>}
      {GROUPS.map((g) => ({ ...g, items: list.filter((a) => groupOf(a) === g.key).sort(byTarget) })).filter((g) => g.items.length).map((g) => (
        <div key={g.key} className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-700">{g.title}<span className="rounded-full bg-slate-100 px-2 text-xs font-normal text-slate-500">{g.items.length} JD</span></h2>
      {g.items.map((a) => {
        const sections = [...new Set(a.items.map((i) => i.section))];
        return (
          <section key={a.assign_id} className={`space-y-3 rounded-xl border bg-white p-4 ${a.status === "closed" ? "border-slate-200 opacity-70" : "border-slate-200"}`}>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h3 className="text-base font-semibold">{a.title}</h3>
              <span className="text-xs text-slate-500">{KIND[a.kind] ?? a.kind} · ฉบับที่ {a.version}{a.status !== "in_progress" ? ` · ${a.status === "passed" ? "ผ่านแล้ว" : "ปิด"}` : ""}</span>
              {a.source_link && <a href={a.source_link} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-700 underline">เอกสาร JD</a>}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">ผ่าน {a.passed} / ทั้งหมด {a.total}</span>
                {a.baselineTotal > 0 && <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${a.baselineOk ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{a.baselineOk ? "✓ ผ่านพื้นฐานครบ" : `ยังไม่ผ่านพื้นฐาน (${a.baselinePassed}/${a.baselineTotal})`}</span>}
                {a.target_month && <span className="text-xs text-slate-500">เป้าหมาย {thMonth(a.target_month)}{a.months_left !== null ? (a.months_left > 0 ? ` · อีก ${a.months_left} เดือน` : a.months_left === 0 ? " · เดือนนี้" : ` · เลยมา ${-a.months_left} เดือน`) : ""}</span>}
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={a.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`ความคืบหน้า ${a.title}`}><div className="h-full rounded-full bg-emerald-500" style={{ width: `${a.pct}%` }} /></div>
            </div>
            {!a.total && <p className="text-sm text-slate-500">ยังไม่มีข้อในเช็กลิสต์</p>}
            {sections.map((s) => (
              <div key={s} className="space-y-1">
                {s && <h4 className="text-xs font-semibold text-slate-500">{s}</h4>}
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                  {a.items.filter((i) => i.section === s).map((it) => {
                    const st = JD_STATUS[it.status], canSend = d.isSelf && a.status === "in_progress" && it.status !== "passed";
                    return (
                      <li key={it.item_id} className="px-3 py-2 text-sm">
                        <div className="flex flex-wrap items-start gap-2">
                          <span className="flex-1">{it.baseline && <span className="mr-1 rounded bg-amber-50 px-1 text-[10px] font-semibold text-amber-800">พื้นฐาน</span>}{it.text}</span>
                          <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-xs ${st.cls}`}>{st.text}{it.status === "passed" && it.assessed_at ? ` ${thDate(it.assessed_at.slice(0, 10))}` : ""}</span>
                        </div>
                        {it.from_text && <div className="mt-0.5 text-xs text-slate-500">ประเมินจากข้อความเดิม: “{it.from_text}”</div>}
                        <Evidence text={it.evidence} />
                        {it.note && <div className="mt-1 text-xs text-slate-600">หมายเหตุ: {it.note}</div>}
                        <div className="mt-1 flex flex-wrap gap-2">
                          {canSend && sending !== it.item_id && <button type="button" onClick={() => { setSending(it.item_id); setEv(it.status === "not_yet" ? "" : it.evidence); }} className="rounded-md border border-brand-300 px-2 py-1 text-xs text-brand-700">{it.status === "submitted" ? "แก้หลักฐาน" : "ส่งหลักฐาน"}</button>}
                          {d.canAssess && a.status === "in_progress" && <AssessButtons assignId={a.assign_id} itemId={it.item_id} busy={busy} onDone={async (m) => { setMsg({ type: "ok", text: m }); await load(); }} />}
                        </div>
                        {sending === it.item_id && (
                          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                            <textarea value={ev} onChange={(x) => setEv(x.target.value)} rows={2} maxLength={2000} placeholder="อธิบายสั้น ๆ หรือวางลิงก์ผลงาน" className={inp} aria-label="หลักฐาน" />
                            <div className="flex gap-1 sm:flex-col"><button type="button" disabled={busy || !ev.trim()} onClick={() => submit(a, it)} className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white">ส่ง</button><button type="button" onClick={() => setSending(null)} className="px-2 text-xs text-slate-500">ยกเลิก</button></div>
                          </div>)}
                      </li>);
                  })}
                </ul>
              </div>))}
          </section>);
      })}
        </div>))}
      {closed > 0 && <button type="button" onClick={() => setShowClosed(!showClosed)} className="text-sm text-slate-500 underline">{showClosed ? "ซ่อน" : "แสดง"} JD ที่ปิดแล้ว ({closed})</button>}
      {d.isSelf && <p className="text-xs text-slate-500">🔒 เห็นเฉพาะคุณและผู้บริหาร · ส่งหลักฐานแล้วผู้บริหารจะเป็นคนประเมิน</p>}
    </div>
  );
}
