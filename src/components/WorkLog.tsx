"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { DateInput } from "@/components/DateInput";
import { thDate, thMonth } from "@/lib/thdate";

/**
 * บันทึกงานจิปาถะ (2/12/2026) — ไม่นำมาคิดคะแนน
 * WorkLogButton: ปุ่ม "+ บันทึกงาน" ข้างกระดิ่งแจ้งเตือน (ทุกระบบ) · WorkLogPage: หน้า งานจิปาถะ ในเมนูทีม (ย้ายจากหน้าประสิทธิภาพรายคน 12/12/2026)
 */
const CATS = ["ประสานงาน", "จัดซื้อ / เบิกของ", "เอกสารทั่วไป", "ต้อนรับ / รับสาย", "อื่น ๆ"];
const BACKDATE = 3;
const todayBkk = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
type Item = { log_id: string; user_email: string; name: string; work_day: string; category: string; detail: string; minutes: string; editable: boolean; deletable?: boolean };
type Form = { work_day: string; category: string; detail: string; minutes: string };
const empty = (): Form => ({ work_day: todayBkk(), category: CATS[0], detail: "", minutes: "" });
const inp = "h-9 w-full rounded-md border border-slate-300 px-2 text-sm";

async function send(body: object) {
  const r = await fetch("/api/worklog", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); return j;
}

function Fields({ f, set }: { f: Form; set: (f: Form) => void }) {
  const today = todayBkk();
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="text-xs text-slate-600">วันที่<DateInput value={f.work_day} min={addDays(today, -BACKDATE)} max={today} onChange={(e) => set({ ...f, work_day: e.target.value })} className={inp} /></label>
      <label className="text-xs text-slate-600">ประเภทงาน<select value={f.category} onChange={(e) => set({ ...f, category: e.target.value })} className={inp}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
      <label className="col-span-2 text-xs text-slate-600">รายละเอียด<input value={f.detail} maxLength={200} onChange={(e) => set({ ...f, detail: e.target.value })} placeholder="เช่น ประสานช่างแก้แอร์ห้องประชุม" className={inp} /></label>
      <label className="text-xs text-slate-600">เวลาที่ใช้ (นาที · ไม่บังคับ)<input inputMode="numeric" value={f.minutes} onChange={(e) => set({ ...f, minutes: e.target.value.replace(/\D/g, "").slice(0, 3) })} className={inp} /></label>
    </div>
  );
}

export function WorkLogButton() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Form>(empty);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const c = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", k); document.addEventListener("mousedown", c);
    return () => { window.removeEventListener("keydown", k); document.removeEventListener("mousedown", c); };
  }, [open]);
  const save = async () => {
    setBusy(true); setNote(null);
    try { await send(f); setNote({ ok: true, text: "บันทึกแล้ว" }); setF({ ...empty(), category: f.category }); window.dispatchEvent(new Event("worklog:changed")); setTimeout(() => setOpen(false), 700); }
    catch (e) { setNote({ ok: false, text: e instanceof Error ? e.message : "บันทึกไม่ได้" }); }
    finally { setBusy(false); }
  };
  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => { setOpen((o) => !o); setNote(null); }} aria-haspopup="dialog" aria-expanded={open} title="บันทึกงาน (งานจิปาถะ ไม่คิดคะแนน)"
        className="flex h-10 items-center gap-1 rounded-lg px-2 text-slate-700 hover:bg-slate-100">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg>
        <span className="hidden text-sm md:inline">+ บันทึกงาน</span>
      </button>
      {open && (
        <div role="dialog" aria-label="บันทึกงาน" className="fixed inset-x-2 top-14 z-50 mt-1 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:w-96">
          <div><div className="font-semibold text-slate-900">บันทึกงาน</div><p className="text-xs text-slate-500">งานจิปาถะนอกการ์ด · ไม่นำมาคิดคะแนน · แก้/ลบได้ภายใน 3 วันนับจากวันที่บันทึก</p></div>
          <Fields f={f} set={setF} />
          {note && <p role="status" className={`text-sm ${note.ok ? "text-green-700" : "text-red-700"}`}>{note.text}</p>}
          <div className="flex items-center justify-between gap-2">
            <a href="/misc-work" className="text-xs text-sky-700 underline">ดูบันทึกทั้งหมด</a>
            <button type="button" disabled={busy || !f.detail.trim()} onClick={save} className="h-9 rounded-md bg-brand-600 px-4 text-sm font-medium text-white disabled:opacity-50">บันทึก</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** รายการบันทึกงานของเดือน (หน้า ทีม → งานจิปาถะ) — Admin เห็นทุกคน · คนอื่นเห็นของตัวเอง */
export function WorkLogList({ month }: { month: string }) {
  const [d, setD] = useState<{ canSeeAll: boolean; items: Item[] } | null>(null);
  const [err, setErr] = useState("");
  const [edit, setEdit] = useState<{ id: string; f: Form } | null>(null);
  const load = useCallback(async () => {
    try { const r = await fetch(`/api/worklog?month=${month}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setD(j); setErr(""); }
    catch (e) { setErr(e instanceof Error ? e.message : "โหลดไม่ได้"); }
  }, [month]);
  useEffect(() => { void load(); const h = () => void load(); window.addEventListener("worklog:changed", h); return () => window.removeEventListener("worklog:changed", h); }, [load]);
  const act = async (body: object) => { try { await send(body); setEdit(null); await load(); } catch (e) { setErr(e instanceof Error ? e.message : "บันทึกไม่ได้"); } };

  // ตัวกรอง + จัดกลุ่ม (12/12/2026): เลือกคน / วัน / ประเภท · จัดกลุ่มตามคน วัน หรือประเภท
  const [fPerson, setFPerson] = useState(""), [fDay, setFDay] = useState(""), [fCat, setFCat] = useState("");
  const [groupBy, setGroupBy] = useState<"person" | "day" | "category">("person");
  useEffect(() => { setFDay(""); }, [month]);
  useEffect(() => { if (d && !d.canSeeAll) setGroupBy((g) => (g === "person" ? "day" : g)); }, [d]);
  const all = d?.items ?? [];
  const persons = [...new Map(all.map((i) => [i.user_email, i.name])).entries()].sort((x, y) => x[1].localeCompare(y[1], "th"));
  const days = [...new Set(all.map((i) => i.work_day))].sort().reverse();
  const cats = [...CATS, ...[...new Set(all.map((i) => i.category))].filter((c) => !CATS.includes(c))];
  const shown = all.filter((i) => (!fPerson || i.user_email === fPerson) && (!fDay || i.work_day === fDay) && (!fCat || i.category === fCat));
  const keyOf = (i: Item) => (groupBy === "person" ? i.user_email : groupBy === "day" ? i.work_day : i.category);
  const titleOf = (i: Item) => (groupBy === "person" ? i.name : groupBy === "day" ? thDate(i.work_day) : i.category);
  const keys = [...new Set(shown.map(keyOf))];
  if (groupBy === "day") keys.sort().reverse(); else if (groupBy === "category") keys.sort((x, y) => cats.indexOf(x) - cats.indexOf(y)); else keys.sort((x, y) => (persons.find((p) => p[0] === x)?.[1] ?? x).localeCompare(persons.find((p) => p[0] === y)?.[1] ?? y, "th"));
  const hrs = (list: Item[]) => { const m = list.reduce((a, i) => a + Number(i.minutes || 0), 0); return m ? ` · ${Math.round(m / 6) / 10} ชม.` : ""; };
  const sel = "h-9 rounded-md border border-slate-300 px-2 text-sm";
  const filtered = !!(fPerson || fDay || fCat);
  return (
    <section id="worklog" className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
      <div><h2 className="font-semibold">งานจิปาถะ <span className="text-sm font-normal text-slate-500">(ไม่คิดคะแนน) · {thMonth(month)}</span></h2>
        <p className="text-xs text-slate-500">บันทึกจากปุ่ม "+ บันทึกงาน" ข้างกระดิ่งแจ้งเตือน{d && !d.canSeeAll ? " · แสดงเฉพาะของคุณ" : ""}</p></div>
      {d && all.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          {d.canSeeAll && persons.length > 1 && <label className="text-xs text-slate-600"><span className="mb-1 block">คน</span><select value={fPerson} onChange={(e) => setFPerson(e.target.value)} className={sel}><option value="">ทุกคน</option>{persons.map(([e, n]) => <option key={e} value={e}>{n}</option>)}</select></label>}
          <label className="text-xs text-slate-600"><span className="mb-1 block">วันที่</span><select value={fDay} onChange={(e) => setFDay(e.target.value)} className={sel}><option value="">ทุกวัน</option>{days.map((x) => <option key={x} value={x}>{thDate(x)}</option>)}</select></label>
          <label className="text-xs text-slate-600"><span className="mb-1 block">ประเภทงาน</span><select value={fCat} onChange={(e) => setFCat(e.target.value)} className={sel}><option value="">ทุกประเภท</option>{cats.map((c) => <option key={c}>{c}</option>)}</select></label>
          <div className="text-xs text-slate-600"><span className="mb-1 block">จัดกลุ่มตาม</span>
            <div role="group" aria-label="จัดกลุ่มตาม" className="inline-flex overflow-hidden rounded-md border border-slate-300">
              {([["person", "คน"], ["day", "วัน"], ["category", "ประเภท"]] as const).filter(([k]) => k !== "person" || d.canSeeAll).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={groupBy === k} onClick={() => setGroupBy(k)} className={`h-9 px-3 text-sm ${groupBy === k ? "bg-brand-600 text-white" : "bg-white text-slate-700"}`}>{l}</button>))}
            </div></div>
          {filtered && <button type="button" onClick={() => { setFPerson(""); setFDay(""); setFCat(""); }} className="h-9 text-sm text-sky-700 underline">ล้างตัวกรอง</button>}
          <span className="ml-auto self-center text-xs text-slate-500">{shown.length} งาน{hrs(shown)}</span>
        </div>)}
      {err && <p role="alert" className="text-sm text-red-700">{err}</p>}
      {!d ? <p className="text-sm text-slate-500">กำลังโหลด…</p> : !all.length ? <p className="text-sm text-slate-500">ยังไม่มีบันทึกในเดือนนี้</p> : !shown.length ? <p className="text-sm text-slate-500">ไม่มีงานตามตัวกรองนี้</p> : keys.map((k) => {
        const list = shown.filter((i) => keyOf(i) === k);
        const sub = groupBy === "category" ? [...new Map(list.map((i) => [i.user_email, i.name])).values()].map((n) => `${n} ${list.filter((i) => i.name === n).length}`) : cats.map((c) => [c, list.filter((i) => i.category === c).length] as const).filter(([, n]) => n).map(([c, n]) => `${c} ${n}`);
        return (
          <details key={k} className="rounded-lg border border-slate-100 p-3" open={keys.length <= 3}>
            <summary className="cursor-pointer text-sm"><b>{titleOf(list[0])}</b> · {list.length} งาน{hrs(list)} <span className="text-xs text-slate-500">({sub.join(" · ")})</span></summary>
            <ul className="mt-2 divide-y divide-slate-100 text-sm">{list.map((i) => (
              <li key={i.log_id} className="py-2">
                {edit?.id === i.log_id ? (
                  <div className="space-y-2"><Fields f={edit.f} set={(f) => setEdit({ id: i.log_id, f })} />
                    <div className="flex gap-2"><button type="button" onClick={() => act({ action: "update", log_id: i.log_id, ...edit.f })} className="h-8 rounded-md bg-brand-600 px-3 text-white">บันทึก</button><button type="button" onClick={() => setEdit(null)} className="h-8 px-2 text-slate-600">ยกเลิก</button></div></div>
                ) : (
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    {groupBy !== "day" && <span className="w-20 shrink-0 text-xs text-slate-500">{thDate(i.work_day)}</span>}
                    {groupBy !== "person" && d.canSeeAll && <span className="shrink-0 text-xs font-medium text-slate-700">{i.name}</span>}
                    {groupBy !== "category" && <span className="rounded bg-slate-100 px-1.5 text-xs">{i.category}</span>}
                    <span className="min-w-0 flex-1">{i.detail}{i.minutes ? <span className="text-xs text-slate-500"> · {i.minutes} นาที</span> : null}</span>
                    {(i.editable || i.deletable) && <span className="flex gap-2 text-xs">{i.editable && <button type="button" onClick={() => setEdit({ id: i.log_id, f: { work_day: i.work_day, category: i.category, detail: i.detail, minutes: i.minutes } })} className="text-sky-700 underline">แก้</button>}
                      <button type="button" onClick={() => { if (i.editable || window.confirm(`ลบบันทึกงานของ ${i.name}?`)) void act({ action: "delete", log_id: i.log_id }); }} className="text-red-700 underline">ลบ</button></span>}
                  </div>
                )}
              </li>))}</ul>
          </details>
        );
      })}
    </section>
  );
}

/** หน้า งานจิปาถะ (เมนูทีม · 12/12/2026) — เลือกเดือน + รายการ · Super Admin / Admin เห็นทุกคน คนอื่นเห็นของตัวเอง */
export function WorkLogPage() {
  const [month, setMonth] = useState(() => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7));
  return (
    <div className="space-y-4">
      <label className="inline-block text-sm"><span className="mb-1 block text-xs text-slate-600">เดือน</span>
        <DateInput month aria-label="เดือน" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="rounded-md border border-slate-300 px-2 py-1.5 text-sm" /></label>
      <WorkLogList month={month} />
    </div>
  );
}
