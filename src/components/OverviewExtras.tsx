import Link from "next/link";
import type { Checklist } from "@/lib/data-checklist";
import type { Progress } from "@/lib/target-progress";
import { STALE_DAYS } from "@/lib/lead-insights";
import { thRange } from "@/lib/thdate";

// ส่วนเสริมของหน้า ภาพรวม (30/10/2026): ยอดจริงเทียบเป้า · Checklist ข้อมูลประจำเดือน · รายการติดตามของฝ่ายขาย
const thb = (n: number) => `฿${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const ST: Record<string, string> = { ครบ: "bg-emerald-100 text-emerald-800", บางส่วน: "bg-amber-100 text-amber-900", ยังไม่มี: "bg-red-100 text-red-800" };

function Bar({ label, actual, target, pctV, elapsed, unit, note, noteHref }: { label: string; actual: number | null; target: number | null; pctV: number | null; elapsed: number; unit: "thb" | "int"; note?: string; noteHref?: string }) {
  if (target === null) return null;
  const f = (n: number) => (unit === "thb" ? thb(n) : n.toLocaleString("en-US"));
  const w = Math.min(100, pctV ?? 0);
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between gap-2 text-sm"><span className="font-medium">{label}</span>
        <span className="tabular-nums">{actual === null ? <span className="text-slate-400">รอข้อมูล</span> : f(actual)} <span className="text-slate-400">/ {f(target)}</span> {pctV !== null && <b className={pctV > 100 && unit === "thb" ? "text-red-700" : ""}>({pctV}%)</b>}</span></div>
      <div className="relative h-2.5 rounded-full bg-slate-100" role="img" aria-label={`${label} ${pctV ?? 0}% ของเป้า`}>
        <div className={`h-2.5 rounded-full ${unit === "thb" && (pctV ?? 0) > 100 ? "bg-red-500" : "bg-brand-600"}`} style={{ width: `${w}%` }} />
        {elapsed > 0 && elapsed < 100 && <div className="absolute top-[-3px] h-4 w-0.5 bg-sky-500" style={{ left: `${elapsed}%` }} title={`ผ่านไปแล้ว ${elapsed}% ของเดือน`} />}
      </div>
      {note && <p className="text-xs text-amber-700">⚠ {note}{noteHref && <> · <Link href={noteHref} className="underline">นำเข้ารายงานโฆษณา</Link></>}</p>}
    </div>
  );
}

export function TargetCard({ p, canEdit }: { p: Progress | null; canEdit: boolean }) {
  if (!p) return canEdit ? <p className="rounded-lg border border-dashed border-slate-300 bg-white p-3 text-sm text-slate-500">ยังไม่ได้ตั้งงบ / เป้า Lead ของเดือนนี้ — <Link href="/settings/targets" className="underline">ตั้งเป้าหมายบริษัท</Link></p> : null;
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between"><h2 className="text-sm font-semibold">เป้าหมาย {p.label}{p.current && <span className="ml-2 font-normal text-slate-500">(ถึงวันนี้ · ผ่านไป {p.elapsedPct}% ของเดือน — เส้นสีฟ้า)</span>}</h2>
        {canEdit && <Link href="/settings/targets" className="text-xs underline">แก้ไขเป้า</Link>}</div>
      <div className="grid gap-4 md:grid-cols-2">
        <Bar label="ค่าโฆษณา vs งบ" actual={p.spend} target={p.budget} pctV={p.spendPct} elapsed={p.current ? p.elapsedPct : 0} unit="thb" note={p.budget !== null ? p.spendNote : undefined} noteHref={canEdit ? "/dashboard/import" : undefined} />
        <Bar label="Leads vs เป้า" actual={p.leads} target={p.leadTarget} pctV={p.leadPct} elapsed={p.current ? p.elapsedPct : 0} unit="int" />
      </div>
    </div>
  );
}

/** สถานะข้อมูลประจำเดือนแบบย่อ: แถบเดียวต่อเดือน กดเพื่อดูรายการ (31/10/2026) */
export function ChecklistCard({ lists }: { lists: Checklist[] }) {
  if (!lists.length) return null;
  return (
    <div className="grid gap-2">
      {lists.map((c) => {
        const missing = c.items.length - c.done;
        return (
          <details key={c.month} className={`group rounded-xl border px-4 py-2.5 ${missing ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-white"}`}>
            <summary className="flex cursor-pointer list-none items-center gap-3 text-sm [&::-webkit-details-marker]:hidden">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${missing ? "bg-amber-500" : "bg-emerald-500"}`} aria-hidden="true" />
              <span className="whitespace-nowrap font-semibold">ข้อมูลเดือน {c.label}: ครบ {c.done}/{c.items.length}</span>
              {missing ? <span className="text-amber-800">· ยังขาด {missing} รายการ</span> : <span className="text-emerald-700">· ครบทุกแหล่ง</span>}
              <span className="ml-auto flex items-center gap-2 text-xs text-slate-500"><span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-white sm:block"><span className="block h-full bg-emerald-500" style={{ width: `${Math.round((c.done / c.items.length) * 100)}%` }} /></span><span className="group-open:hidden">ดูรายการ ▾</span><span className="hidden group-open:inline">ซ่อน ▴</span></span>
            </summary>
            <ul className="mt-3 space-y-1.5 text-sm">{c.items.map((x) => (
              <li key={x.key} className="flex items-start gap-2">
                <span className={`mt-0.5 shrink-0 rounded px-1.5 text-xs ${ST[x.status]}`}>{x.status}</span>
                <span className="min-w-0"><Link href={x.href} className="font-medium underline-offset-2 hover:underline">{x.name}</Link> <span className="text-xs text-slate-500">{x.detail}</span></span>
              </li>))}</ul>
            <p className="mt-2 pb-1 text-xs text-slate-500">ช่วงที่ตรวจ {thRange(c.from, c.to)} · กดชื่อรายการเพื่อดูวิธีดาวน์โหลดไฟล์</p>
          </details>
        );
      })}
    </div>
  );
}

export function FollowUpCard({ overdue, today, stale }: { overdue: number; today: number; stale: number }) {
  // แบบ A: ป้ายซ้าย ตัวเลขขวา · มีรายการ = สีเตือน
  const box = (n: number, label: string, cls: string, q: string) => (
    <Link href={`/work/leads?follow=${q}`} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${n ? cls : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
      <span className="text-sm">{label}</span><span className="text-2xl font-bold tabular-nums">{n.toLocaleString("en-US")}</span>
    </Link>
  );
  return (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold text-slate-700">ติดตามลูกค้า (ฝ่ายขาย)</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {box(overdue, "เลยกำหนดติดตาม", "border-red-200 bg-red-50 text-red-900 hover:bg-red-100", "overdue")}
        {box(today, "ต้องติดตามวันนี้", "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100", "today")}
        {box(stale, `ค้างเกิน ${STALE_DAYS} วัน (ไม่มีวันติดตาม)`, "border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200", "stale")}
      </div>
    </div>
  );
}

/** เป้ารายได้บริษัททั้งปี (17/12/2026): ยอดรับจริงสะสมทั้งปีเทียบเป้า 4 ที่มา — Super Admin / Admin เท่านั้น (เส้นสีฟ้า = ผ่านไปกี่ % ของปี) */
export function CompanyRevenueCard({ year, targets, actual, elapsed, unclassified }: { year: string; targets: Record<string, number | null>; actual: Record<string, number>; elapsed: number; unclassified: number }) {
  const ROWS: [string, string][] = [["product", "Product (รวม Top deal)"], ["production", "Production"], ["event", "Event"], ["commission", "ค่าคอม"]];
  const set = ROWS.filter(([k]) => targets[k] !== null);
  const be = Number(year) + 543;
  if (!set.length) return <p className="rounded-lg border border-dashed border-slate-300 bg-white p-3 text-sm text-slate-500">ยังไม่ได้ตั้งเป้ารายได้ปี {be} — <Link href="/settings/targets" className="underline">ตั้งเป้าหมายบริษัท</Link></p>;
  const pct = (a: number, t: number) => (t > 0 ? Math.round((a / t) * 100) : null);
  const sumT = set.reduce((a, [k]) => a + (targets[k] ?? 0), 0), sumA = set.reduce((a, [k]) => a + (actual[k] ?? 0), 0);
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-2"><h2 className="text-sm font-semibold">รายได้บริษัทปี {be} เทียบเป้า<span className="ml-2 font-normal text-slate-500">(รับเงินจริง ก่อน VAT · ผ่านไป {elapsed}% ของปี — เส้นสีฟ้า)</span></h2>
        <Link href="/settings/targets" className="text-xs underline">ดูรายเดือน</Link></div>
      <div className="grid gap-4 md:grid-cols-2">
        {set.map(([k, label]) => <Bar key={k} label={label} actual={actual[k] ?? 0} target={targets[k]} pctV={pct(actual[k] ?? 0, targets[k] ?? 0)} elapsed={k === "event" ? 0 : elapsed} unit="int" />)}
      </div>
      <p className="text-xs text-slate-500">รวม {thb(sumA)} / {thb(sumT)} ({pct(sumA, sumT) ?? 0}%) · บาท{unclassified > 0 && <span className="text-amber-700"> · มี {thb(unclassified)} จาก Product ที่ยังไม่ระบุกลุ่ม (ไม่นับ)</span>}</p>
    </div>
  );
}
