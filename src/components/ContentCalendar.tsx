"use client";
import { useEffect, useMemo, useState } from "react";
import type { Item as CalItem } from "./CompanyCalendar";

/**
 * ปฏิทินของบอร์ด Content (10/11/2026)
 * - การ์ดอยู่ที่ "วันลง" (วันลง + วันที่รอลูกค้า = planned_eff) · เผยแพร่แล้ว = วันเผยแพร่จริง
 * - วันครบกำหนดรายงาน = ป้ายสีส้ม (ดูอย่างเดียว)
 * - ลากการ์ดที่ยังไม่เผยแพร่ไปวางวันอื่น = เลื่อนวันลง · ลากจากช่อง "ยังไม่กำหนดวัน" = ตั้งวันลง
 * - มือถือแสดงเป็นรายการตามวัน (เลื่อนวันผ่านฟอร์มแก้ไขการ์ด)
 */
type CalCard = Record<string, string> & { wait: { planned_eff: string; report_due_eff: string }; members?: { email: string; name: string; is_main?: boolean }[] };

const DONE_REPORT = new Set(["รายงานเสร็จแล้ว", "ส่งให้ลูกค้าแล้ว"]);
/** ปฏิทินเริ่มวันอาทิตย์ (30/11/2026) */
const WD = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
/** วันที่ตามเวลาไทยของค่าที่อาจเป็นวันที่ล้วนหรือ timestamp */
const bkkDay = (v: string) => (!v ? "" : /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : new Date(new Date(v).getTime() + 7 * 3600_000).toISOString().slice(0, 10));
const monthLabel = (y: number, m: number) => new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" }).format(new Date(Date.UTC(y, m, 15)));
const dayLabel = (d: string) => new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "short" }).format(new Date(d + "T12:00:00Z"));

export const calDayOf = (c: CalCard) => (c.published_at ? bkkDay(c.published_at) : c.wait.planned_eff || c.planned_date || "");
const reportDayOf = (c: CalCard) => (!c.report_sent_at && !DONE_REPORT.has(c.stage) ? c.wait.report_due_eff || c.report_due_date || "" : "");

export function ContentCalendar<C extends CalCard>({ cards, today, stageCls, busy, readOnly = false, onOpen, onReschedule, onAdd, extras = [], onExtra, onAddNote, onRange }: {
  cards: C[]; today: string; stageCls: Record<string, string>; busy: Set<string>; readOnly?: boolean;
  onOpen: (c: C) => void; onReschedule: (c: C, day: string) => void;
  /** กดวันในปฏิทิน → เพิ่ม Content ที่มีวันลงเป็นวันนั้น (30/11/2026) */ onAdd?: (day: string) => void;
  /** โน้ต To-do ของฉัน + นัดที่ฉันถูกแท็ก (ปฏิทินบริษัท เฟส 5A — ข้อมูลชุดเดียวกับ /calendar) */ extras?: CalItem[]; onExtra?: (i: CalItem) => void; onAddNote?: (day: string) => void;
  /** แจ้งช่วงวันที่ของเดือนที่แสดง (ให้โหลดโน้ต/นัด) */ onRange?: (from: string, to: string) => void;
}) {
  const [ym, setYm] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  useEffect(() => { onRange?.(iso(ym.y, ym.m, 1), iso(ym.y, ym.m, new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate())); }, [ym, onRange]);
  const extraBy = useMemo(() => { const m = new Map<string, CalItem[]>(); for (const i of extras) { const d = i.start.slice(0, 10); (m.get(d) ?? m.set(d, []).get(d)!).push(i); } return m; }, [extras]);
  const extraChip = (i: CalItem) => (
    <button key={i.layer + i.id} type="button" onClick={() => onExtra?.(i)} title={i.layer === "note" ? `โน้ต: ${i.title}` : `นัด: ${i.title}`}
      className={`block w-full truncate rounded border px-1.5 py-0.5 text-left text-[11px] ${i.layer === "note" ? "border-yellow-300 bg-yellow-50 text-yellow-900" : "border-indigo-200 bg-indigo-50 text-indigo-900"} ${i.done || i.cancelled ? "line-through opacity-60" : ""}`}>
      {i.layer === "note" ? "📝" : "📅"} {i.all_day ? "" : <b>{i.start.slice(11, 16)} </b>}{i.title}</button>);
  const [dragId, setDragId] = useState(""); const [over, setOver] = useState("");
  const [open, setOpen] = useState(""); // วันที่กดดูทั้งหมด

  const { posts, reports, unscheduled } = useMemo(() => {
    const posts = new Map<string, C[]>(), reports = new Map<string, C[]>(), unscheduled: C[] = [];
    for (const c of cards) {
      const d = calDayOf(c);
      if (d) (posts.get(d) ?? posts.set(d, []).get(d)!).push(c); else unscheduled.push(c);
      const r = reportDayOf(c);
      if (r) (reports.get(r) ?? reports.set(r, []).get(r)!).push(c);
    }
    return { posts, reports, unscheduled };
  }, [cards]);

  // ตารางเดือน: เริ่มวันจันทร์ · ช่องก่อน/หลังเดือนเว้นว่าง
  const first = new Date(Date.UTC(ym.y, ym.m, 1)), lead = first.getUTCDay(), days = new Date(Date.UTC(ym.y, ym.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => iso(ym.y, ym.m, i + 1))];
  while (cells.length % 7) cells.push(null);
  const shift = (n: number) => setYm(({ y, m }) => { const d = new Date(Date.UTC(y, m + n, 1)); return { y: d.getUTCFullYear(), m: d.getUTCMonth() }; });
  const inMonth = (d: string) => d.startsWith(`${ym.y}-${pad(ym.m + 1)}-`);
  const byId = (id: string) => cards.find((c) => c.card_id === id);
  const drop = (day: string) => { const c = byId(dragId); setDragId(""); setOver(""); if (c && !readOnly && !c.published_at && calDayOf(c) !== day) onReschedule(c, day); };

  // 1 งานในปฏิทิน (24/11/2026): ชื่องาน · ผู้ร่วมงานทุกคน · สถานะงาน
  const item = (c: C, compact: boolean) => {
    const movable = !readOnly && !c.published_at && !busy.has(c.card_id);
    const people = [...(c.members ?? [])].sort((a, b) => Number(!!b.is_main) - Number(!!a.is_main)).map((m) => m.name);
    return (
      <button key={c.card_id} type="button" onClick={() => onOpen(c)} draggable={movable}
        onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.card_id); e.dataTransfer.effectAllowed = "move"; setDragId(c.card_id); }} onDragEnd={() => { setDragId(""); setOver(""); }}
        title={`${c.card_code} ${c.title} · ${c.stage}${people.length ? ` · ${people.join(", ")}` : ""}${c.published_at ? " · เผยแพร่แล้ว" : movable ? " · ลากเพื่อเลื่อนวันลง" : ""}`}
        className={`block w-full rounded bg-white px-1.5 py-1 text-left text-xs shadow-sm ${c.crc_tag === "TRUE" ? "border-2 border-blue-600" : c.sales_tag === "TRUE" ? "border-2 border-red-500" : "border border-slate-200"} ${movable ? "cursor-grab active:cursor-grabbing" : ""} ${busy.has(c.card_id) || dragId === c.card_id ? "opacity-40" : ""}`}>
        <span className={`block font-medium leading-snug ${compact ? "line-clamp-2" : ""}`}>{c.published_at && "✓ "}{c.title}</span>
        {people.length > 0 && <span className="mt-0.5 block text-[11px] leading-snug text-slate-600">👤 {people.join(", ")}</span>}
        <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500"><span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${stageCls[c.stage] ?? "bg-slate-200"}`} />{c.stage}</span>
      </button>);
  };
  const reportTag = (c: C) => (
    <button key={"r" + c.card_id} type="button" onClick={() => onOpen(c)} title={`ครบกำหนดรายงาน ${c.card_code} ${c.title}`}
      className="w-full truncate rounded bg-orange-100 px-1.5 py-0.5 text-left text-[11px] text-orange-800">📄 รายงาน {c.title}</button>);

  const MAX = 3;
  const add = !readOnly ? onAdd : undefined;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => shift(-1)} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm hover:bg-slate-50" aria-label="เดือนก่อน">‹</button>
        <h2 className="min-w-40 text-center text-lg font-semibold">{monthLabel(ym.y, ym.m)}</h2>
        <button type="button" onClick={() => shift(1)} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm hover:bg-slate-50" aria-label="เดือนถัดไป">›</button>
        <button type="button" onClick={() => setYm({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 })} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm hover:bg-slate-50">วันนี้</button>
        <span className="ml-auto hidden text-xs text-slate-500 md:inline">{readOnly ? "" : `${onAdd ? "กดช่องว่างในวัน หรือ ＋ เพื่อเพิ่ม Content วันนั้น · " : ""}ลากการ์ดไปวันอื่นเพื่อเลื่อนวันลง · `}✓ = เผยแพร่แล้ว (เลื่อนไม่ได้) · 📄 = ครบกำหนดรายงาน</span>
      </div>

      {unscheduled.length > 0 && (
        <details className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-2" open={unscheduled.length <= 6}>
          <summary className="cursor-pointer text-sm font-medium text-slate-700">ยังไม่กำหนดวันลง ({unscheduled.length}) {!readOnly && <span className="hidden font-normal text-slate-500 md:inline">— ลากไปวางในปฏิทินเพื่อตั้งวันลง</span>}</summary>
          <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">{unscheduled.map((c) => item(c, true))}</div>
        </details>)}

      {/* จอใหญ่: ตารางเดือน */}
      <div className="hidden overflow-hidden rounded-lg border border-slate-200 md:block">
        <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium text-slate-600">
          {WD.map((w, i) => <div key={w} className={`py-1.5 ${i === 0 ? "text-slate-400" : ""}`}>{w}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((d, i) => {
            if (!d) return <div key={"x" + i} className="min-h-28 border-b border-r border-slate-100 bg-slate-50/50" />;
            const ps = posts.get(d) ?? [], rs = reports.get(d) ?? [], all = open === d;
            const sunday = i % 7 === 0;
            return (
              <div key={d} data-day={d} onDragOver={(e) => { if (dragId) { e.preventDefault(); setOver(d); } }} onDragLeave={() => setOver((o) => (o === d ? "" : o))} onDrop={(e) => { e.preventDefault(); drop(d); }}
                onClick={add ? (e) => { if (e.target === e.currentTarget) add(d); } : undefined}
                className={`group min-h-28 space-y-1 border-b border-r border-slate-100 p-1 ${sunday ? "bg-slate-50" : "bg-white"} ${add ? "cursor-pointer hover:bg-brand-50/40" : ""} ${over === d ? "ring-2 ring-inset ring-brand-600" : ""}`}>
                <div className={`flex items-center justify-between text-xs ${d === today ? "font-bold text-brand-700" : sunday ? "text-slate-400" : "text-slate-500"}`}>
                  <span className={d === today ? "rounded-full bg-brand-600 px-1.5 text-white" : ""}>{Number(d.slice(8))}</span>
                  <span className="flex items-center gap-1">
                    {ps.length > 0 && <span className="text-[10px] text-slate-400">{ps.length}</span>}
                    {onAddNote && <button type="button" onClick={() => onAddNote(d)} aria-label={`เพิ่มโน้ตวันที่ ${dayLabel(d)}`} title="เพิ่มโน้ต (To-do) — เห็นเฉพาะคุณและผู้บริหาร"
                      className="rounded px-0.5 text-xs leading-none opacity-40 hover:bg-yellow-100 hover:opacity-100 focus:opacity-100 group-hover:opacity-100">📝</button>}
                    {add && <button type="button" onClick={() => add(d)} aria-label={`เพิ่ม Content วันที่ ${dayLabel(d)}`} title="เพิ่ม Content วันนี้"
                      className="rounded px-1 text-sm font-semibold leading-none text-brand-700 opacity-40 hover:bg-brand-100 hover:opacity-100 focus:opacity-100 group-hover:opacity-100">＋</button>}
                  </span>
                </div>
                {(all ? ps : ps.slice(0, MAX)).map((c) => item(c, true))}
                {ps.length > MAX && <button type="button" onClick={() => setOpen(all ? "" : d)} className="w-full text-left text-[11px] text-sky-700 underline">{all ? "ย่อ" : `+${ps.length - MAX} รายการ`}</button>}
                {rs.map(reportTag)}
                {(extraBy.get(d) ?? []).map(extraChip)}
              </div>);
          })}
        </div>
      </div>

      {/* มือถือ: รายการตามวันของเดือนนี้ */}
      <div className="space-y-2 md:hidden">
        {(() => {
          const ds = [...new Set([...posts.keys(), ...reports.keys(), ...extraBy.keys()])].filter(inMonth).sort();
          if (!ds.length) return <p className="rounded-lg border border-slate-200 bg-white p-4 text-center text-sm text-slate-500">ไม่มีงานในเดือนนี้</p>;
          return ds.map((d) => (
            <div key={d} className="rounded-lg border border-slate-200 bg-white p-2">
              <div className={`mb-1 flex items-center text-sm font-semibold ${d === today ? "text-brand-700" : ""}`}>{dayLabel(d)}{d === today && " · วันนี้"}
                {onAddNote && <button type="button" onClick={() => onAddNote(d)} aria-label={`เพิ่มโน้ตวันที่ ${dayLabel(d)}`} className="ml-auto rounded px-2 text-sm">📝</button>}
                {add && <button type="button" onClick={() => add(d)} aria-label={`เพิ่ม Content วันที่ ${dayLabel(d)}`} className={`${onAddNote ? "" : "ml-auto "}rounded px-2 text-base text-brand-700`}>＋</button>}</div>
              <div className="space-y-1">{(posts.get(d) ?? []).map((c) => item(c, false))}{(reports.get(d) ?? []).map(reportTag)}{(extraBy.get(d) ?? []).map(extraChip)}</div>
            </div>));
        })()}
        {!readOnly && <p className="text-xs text-slate-500">เลื่อนวันลงบนมือถือ: กดการ์ด → แก้ "วันลง (กำหนดเผยแพร่)"</p>}
      </div>
    </div>
  );
}
