import { requirePage } from "@/lib/page-guard";
import { RangeFields } from "@/components/RangeFields";
import { logError } from "@/lib/log";
import { rangeOf } from "@/lib/range-memory";
import Link from "next/link";
import { Note } from "@/components/Note";
import { fetchDashboardData } from "@/lib/dashboard-data";
import { POTENTIAL_TARGET_PCT } from "@/lib/lead-options";
import { readTabs } from "@/lib/sheets";
import { listingMonthly, monthsBetween, type ListingMonth } from "@/lib/listing";
import { listingTargets, toTarget, type ListingKey } from "@/lib/targets";
import { thMonth } from "@/lib/thdate";
import { canAccess } from "@/lib/roles";
import { listLeads } from "@/lib/leads-service";
import { FollowTable } from "./FollowTable";
import { FindTable } from "./FindTable";

/** ยอด Listing ฝั่งขายรายเดือน + เป้า (11/12/2026) · เดือนตามช่วงที่เลือก (ไม่เลือก = 6 เดือนล่าสุด) */
async function listingData(leads: Record<string, string>[], from?: string, to?: string): Promise<{ rows: (ListingMonth & { t: Record<ListingKey, { value: number; isDefault: boolean }> })[]; error?: string }> {
  const nowM = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
  const toM = (to ?? nowM).slice(0, 7), back = (m: string, n: number) => { const [y, mo] = m.split("-").map(Number); const d = new Date(Date.UTC(y, mo - 1 - n, 1)); return d.toISOString().slice(0, 7); };
  let months = monthsBetween((from ?? back(toM, 5)).slice(0, 7), toM);
  if (months.length > 24) months = months.slice(-24);
  const opt = async (name: string) => { try { return (await readTabs([name]))[name]?.rows ?? []; } catch { return null; } };
  const [logs, targets] = await Promise.all([opt("LEAD_STATUS_LOG"), opt("MONTHLY_TARGETS")]);
  const tByMonth = new Map((targets ?? []).map(toTarget).map((x) => [x.month, x]));
  const rows = listingMonthly(logs ?? [], leads, months).reverse().map((r) => ({ ...r, t: listingTargets(tByMonth.get(r.month)) }));
  return { rows, error: logs === null ? "อ่านประวัติสถานะ (LEAD_STATUS_LOG) ไม่ได้ — Open / Exclusive Listing จึงเป็น 0" : undefined };
}
import { channelLabel } from "@/lib/dashboard";
import { conditionBreakdown, leadsInRange, loanRejectReasons, lostReasons, LOST_REASONS, sideRows, staffPerformance, staffRow, type Side } from "@/lib/lead-insights";

// รายงาน Lead (30/10/2026 · แยก 2 แท็บ 31/10/2026): คนต้องการซื้อ / คนต้องการขาย — ผลงานรายพนักงาน + เหตุผลที่ไม่สำเร็จ — ตัวเลขรวมเท่านั้น (ไม่มีชื่อ/เบอร์ลูกค้า) ทุก Role เปิดได้
export const dynamic = "force-dynamic";
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const iso = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
const ns = (v: number | null, suffix = "") => (v === null ? "—" : `${v.toLocaleString("en-US")}${suffix}`);
const n = (v: number | null, suffix = "") => (v === null ? <span className="text-slate-400">—</span> : `${v.toLocaleString("en-US")}${suffix}`);

export default async function LeadReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const role = await requirePage("/lead-report");
  const sp = await searchParams;
  // แท็บ รายชื่อลูกค้าที่ติดตาม (18/12/2026): มีชื่อลูกค้า → เฉพาะ Role ที่เปิดหน้า Leads ได้
  const canFollow = canAccess(role, "/work/leads");
  if ((one(sp.side) === "follow" || one(sp.side) === "find") && canFollow) {
    const tab = one(sp.side);
    let data: Awaited<ReturnType<typeof listLeads>> | null = null, error = "";
    try { data = await listLeads(); } catch (e) { logError("page /lead-report follow", e); error = e instanceof Error ? e.message.slice(0, 200) : "โหลดข้อมูลไม่สำเร็จ"; }
    return (
      <section className="space-y-6">
        <h1 className="text-[26px] font-bold tracking-tight">รายงาน Lead</h1>
        {tabsNav(tab, true)}
        {data ? (tab === "find" ? <FindTable leads={data.rows} properties={data.properties} /> : <FollowTable leads={data.rows} properties={data.properties} />) : <p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-700">โหลดข้อมูลไม่สำเร็จ: {error}</p>}
      </section>);
  }
  const side: Side = one(sp.side) === "seller" ? "seller" : "buyer";
  const rg = await rangeOf(sp); const from = rg.from, to = rg.to;
  let all: Record<string, string>[], allLeads: Record<string, string>[];
  try { allLeads = (await fetchDashboardData(role, ["LEADS"])).leads; /* อ่านเฉพาะ Leads (เร็วขึ้น 22/12/2026) */ all = leadsInRange(allLeads, from, to); }
  catch (e) { logError("page /lead-report", e); return <section><h1 className="mb-4 text-[26px] font-bold tracking-tight">รายงาน Lead</h1><p role="alert" className="rounded-md bg-red-50 p-4 text-sm text-red-700">โหลดข้อมูลไม่สำเร็จ: {e instanceof Error ? e.message.slice(0, 200) : ""}</p></section>; }
  const rows = sideRows(all, side);
  const staff = staffPerformance(all, side);
  const total = staffRow("รวม", rows, side);
  const lost = lostReasons(rows);
  const reasons = LOST_REASONS.map((x) => x.key as string).filter((k) => lost.byReason.some((b) => b.reason === k));
  const loan = side === "buyer" ? loanRejectReasons(rows) : [];
  const cond = side === "buyer" ? conditionBreakdown(rows, side) : [];
  const inp = "h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm";
  const th = "px-2 py-1.5 text-right font-medium";
  const buyer = side === "buyer";
  const listing = buyer ? null : await listingData(allLeads, from, to);
  const vs = (v: number, t: { value: number; isDefault: boolean }) => <><b className={v >= t.value ? "text-emerald-700" : ""}>{v.toLocaleString("en-US")}</b><span className="text-slate-400"> / {t.value}{t.isDefault ? "*" : ""}</span></>;
  const qLabel = buyer ? "Qualified" : "Qualified (สัญญา + ขายแล้ว)";
  const wonLabel = buyer ? "ซื้อสำเร็จ" : "ขายแล้ว";
  const qs = (s: Side) => { const u = new URLSearchParams(); if (s === "seller") u.set("side", "seller"); if (from) u.set("from", from); if (to) u.set("to", to); const q = u.toString(); return "/lead-report" + (q ? "?" + q : ""); };
  const cards = (s: typeof total): [string, string][] => [["Lead ที่รับ", ns(s.leads)], ...(buyer ? [["Potential", `${ns(s.potential)} (${ns(s.potentialPct, "%")})`] as [string, string]] : []), [qLabel, `${ns(s.qualified)} (${ns(s.qualifiedPct, "%")})`], ...(buyer ? [["Walk in", ns(s.walkIn)] as [string, string]] : []), [wonLabel, ns(s.won)], ["%Conversion", ns(s.conversionPct, "%")]];

  return (
    <section className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">รายงาน Lead</h1>
        <p className="text-sm text-slate-500">ผลงานรายพนักงาน และเหตุผลที่ไม่สำเร็จ · นับ Lead ตามวันที่รับ{from || to ? "" : " (ทั้งหมด)"} · ตัวเลขรวมเท่านั้น</p>
      </div>
      {tabsNav(side, canFollow, qs)}

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        {side === "seller" && <input type="hidden" name="side" value="seller" />}
        <RangeFields from={from} to={to} className={inp} labelFrom="รับ Lead ตั้งแต่" remembered={rg.remembered} />
        <button className="h-9 rounded-lg bg-brand-600 px-4 font-medium text-white hover:bg-brand-700">ใช้ตัวกรอง</button>
        {(from || to) && <Link href={qs(side).replace(/[?&]from=[^&]*|[?&]to=[^&]*/g, "") + (side === "seller" ? "&" : "?") + "range=all"} className="py-1.5 underline">ล้าง</Link>}
      </form>

      <article className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">ผลงานรายพนักงาน — {buyer ? "คนต้องการซื้อ / เช่า / สร้าง" : "คนต้องการขาย"}</h2>
        {!rows.length ? <p className="text-sm text-slate-500">ยังไม่มี Lead ในช่วงนี้</p> : (
          <>
          {/* มือถือ: การ์ดรายพนักงาน */}
          <ul className="space-y-2 md:hidden">{[...staff, total].map((s) => (
            <li key={s.staff} className={`rounded-md border border-slate-200 p-3 text-sm ${s === total ? "bg-slate-50" : ""}`}>
              <div className="font-semibold">{s.staff}</div>
              <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 tabular-nums">
                {cards(s).map(([k, v]) => <div key={k} className="flex justify-between gap-2"><dt className="text-xs text-slate-500">{k}</dt><dd>{v}</dd></div>)}
              </dl>
            </li>))}</ul>
          <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[760px] text-sm">
            <thead><tr className="border-b text-xs text-slate-500"><th className="px-2 py-1.5 text-left font-medium">Staff</th><th className={th}>Lead ที่รับ</th>{buyer && <><th className={th}>Potential</th><th className={th}>% Potential</th></>}<th className={th}>{qLabel}</th><th className={th}>% Qualified</th>{buyer && <th className={th}>Walk in</th>}<th className={th}>{wonLabel}</th><th className={th}>%Conversion</th></tr></thead>
            <tbody>{[...staff, total].map((s) => (
              <tr key={s.staff} data-pin={s === total ? "" : undefined} className={`border-b border-slate-100 tabular-nums ${s === total ? "bg-slate-50 font-semibold" : ""}`}>
                <td className="px-2 py-1.5">{s.staff}</td><td className="px-2 text-right">{n(s.leads)}</td>{buyer && <><td className="px-2 text-right">{n(s.potential)}</td><td className={`px-2 text-right ${s.potentialPct !== null && s.potentialPct < POTENTIAL_TARGET_PCT ? "text-amber-700" : ""}`}>{n(s.potentialPct, "%")}</td></>}<td className="px-2 text-right">{n(s.qualified)}</td><td className="px-2 text-right">{n(s.qualifiedPct, "%")}</td>
                {buyer && <td className="px-2 text-right">{n(s.walkIn)}</td>}<td className="px-2 text-right">{n(s.won)}</td><td className="px-2 text-right">{n(s.conversionPct, "%")}</td>
              </tr>))}</tbody>
          </table></div>
          </>
        )}
        <Note className="" href="/settings/metrics/lead-report">{buyer
          ? <>Potential = Call Status ติดต่อได้แล้ว / รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน · % Potential = Potential ÷ Lead ที่รับ × 100 (เป้า {POTENTIAL_TARGET_PCT}% · ต่ำกว่าเป้าเป็นสีส้ม) · Qualified = Call Status รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน · Walk in = เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน · %Conversion = ซื้อสำเร็จ ÷ Lead ที่รับ × 100 · — = ยังไม่มี (หารด้วย 0 ไม่ได้)</>
          : <>Qualified ของคนต้องการขาย = สถานะ เซ็นสัญญา / สัญญาเปิด / ขายแล้ว · %Conversion = ขายแล้ว ÷ Lead ที่รับ × 100 · — = ยังไม่มี (หารด้วย 0 ไม่ได้)</>}</Note>
      </article>

      {listing && (
        <article className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">Listing ฝั่งขาย รายเดือน</h2>
          {listing.error && <p role="alert" className="rounded-md bg-amber-50 p-2 text-sm text-amber-800">{listing.error}</p>}
          <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-sm">
            <thead><tr className="border-b text-xs text-slate-500"><th className="px-2 py-1.5 text-left font-medium">เดือน</th><th className={th}>Open Listing (สัญญาเปิด)</th><th className={th}>Exclusive Listing (เซ็นสัญญา)</th><th className={th}>ลีดขายรับเข้า</th></tr></thead>
            <tbody>{listing.rows.map((r) => (
              <tr key={r.month} className="border-b border-slate-100 tabular-nums">
                <td className="px-2 py-1.5">{thMonth(r.month)}</td>
                <td className="px-2 text-right">{vs(r.open, r.t.open_listing_target)}</td>
                <td className="px-2 text-right">{vs(r.exclusive, r.t.exclusive_listing_target)}</td>
                <td className="px-2 text-right">{vs(r.sellLeads, r.t.sell_lead_target)}</td>
              </tr>))}</tbody>
          </table></div>
          <Note className="" href="/settings/metrics/lead-report">ยอดจริง / เป้า · Open Listing = จำนวน Lead ขายที่ย้ายเข้าสถานะ สัญญาเปิด ในเดือนนั้น · Exclusive Listing = ย้ายเข้า เซ็นสัญญา · Lead เดียวกันลากไปมาในเดือนเดียวนับครั้งเดียว · นับจากประวัติการเปลี่ยนสถานะ · ลีดขายรับเข้า = Lead Need ขาย ตามวันที่รับ · เป้าตั้งที่ ตั้งค่า → ตั้งเป้าหมายบริษัท (* = ค่าตั้งต้น Open 12 / Exclusive 3 / ลีดขาย 20)</Note>
        </article>
      )}

      {buyer && rows.length > 0 && (
        <article className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">แยกตาม สนใจทรัพย์ — มือ 1 / มือ 2</h2>
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b text-xs text-slate-500"><th className="px-2 py-1.5 text-left font-medium">สนใจทรัพย์</th><th className={th}>Lead ที่รับ</th><th className={th}>% ของทั้งหมด</th><th className={th}>{qLabel}</th><th className={th}>% Qualified</th><th className={th}>Walk in</th><th className={th}>{wonLabel}</th><th className={th}>%Conversion</th></tr></thead>
            <tbody>{cond.map((s) => (
              <tr key={s.staff} className="border-b border-slate-100 tabular-nums">
                <td className="px-2 py-1.5">{s.staff}</td><td className="px-2 text-right">{n(s.leads)}</td><td className="px-2 text-right">{n(total.leads ? Math.round((s.leads / total.leads) * 1000) / 10 : null, "%")}</td>
                <td className="px-2 text-right">{n(s.qualified)}</td><td className="px-2 text-right">{n(s.qualifiedPct, "%")}</td><td className="px-2 text-right">{n(s.walkIn)}</td><td className="px-2 text-right">{n(s.won)}</td><td className="px-2 text-right">{n(s.conversionPct, "%")}</td>
              </tr>))}</tbody>
          </table></div>
          <Note className="" href="/settings/metrics/lead-report">จากช่อง สนใจทรัพย์ ในฟอร์ม Lead (คนต้องการซื้อ / เช่า / สร้าง) · ไม่ระบุ = Lead ที่ยังไม่ได้เลือก · นิยาม Qualified / Walk in เหมือนตารางด้านบน</Note>
        </article>
      )}

      <article className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">เหตุผลที่ไม่สำเร็จ <span className="font-normal text-slate-500">— {lost.lost.toLocaleString("en-US")} จาก {lost.total.toLocaleString("en-US")} Lead{lost.total ? ` (${Math.round((lost.lost / lost.total) * 1000) / 10}%)` : ""}</span></h2>
        {!lost.lost ? <p className="text-sm text-slate-500">ยังไม่มี Lead ที่ไม่สำเร็จในช่วงนี้</p> : <>
          <div className="flex flex-wrap gap-2">{lost.byReason.map((b) => <span key={b.reason} className="rounded-full bg-slate-100 px-3 py-1 text-sm">{b.reason} <b className="tabular-nums">{b.count}</b></span>)}</div>
          <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm">
            <thead><tr className="border-b text-xs text-slate-500"><th className="px-2 py-1.5 text-left font-medium">ช่องทาง</th><th className={th}>Lead</th><th className={th}>ไม่สำเร็จ</th><th className={th}>% ไม่สำเร็จ</th>{reasons.map((r) => <th key={r} className={th}>{r}</th>)}</tr></thead>
            <tbody>{lost.byChannel.map((c) => (
              <tr key={c.channel} className="border-b border-slate-100 tabular-nums"><td className="px-2 py-1.5">{channelLabel(c.channel)}</td><td className="px-2 text-right">{c.leads}</td><td className="px-2 text-right font-medium">{c.lost}</td><td className="px-2 text-right">{n(c.lostPct, "%")}</td>
                {reasons.map((r) => <td key={r} className="px-2 text-right">{c.reasons[r] ?? <span className="text-slate-300">0</span>}</td>)}</tr>))}</tbody>
          </table></div>
        </>}
        {loan.length > 0 && <div><h3 className="text-sm font-medium">สาเหตุที่กู้ไม่ผ่าน</h3><ul className="mt-1 list-disc pl-5 text-sm text-slate-700">{loan.map((x) => <li key={x.reason}>{x.reason} <span className="text-slate-500">({x.count})</span></li>)}</ul></div>}
        {!buyer && lost.notes.length > 0 && <div><h3 className="text-sm font-medium">เหตุผลที่บันทึกไว้ (ช่อง เหตุผลที่ปิดไม่สำเร็จ)</h3><ul className="mt-1 list-disc pl-5 text-sm text-slate-700">{lost.notes.map((x) => <li key={x.reason}>{x.reason} <span className="text-slate-500">({x.count})</span></li>)}</ul></div>}
        <Note className="" href="/settings/metrics/lead-report">{buyer ? "นับจากสถานะ: Call Status กู้ไม่ผ่าน / ไม่สนใจ / ติดต่อไม่ได้ · Buy Status Archive" : "นับจากสถานะ: ยกเลิก / บ้านไม่พร้อมขาย (และ Call Status ไม่สนใจ / ติดต่อไม่ได้)"} — Lead หนึ่งรายนับเหตุผลเดียว · ช่องทางที่ % ไม่สำเร็จสูง อาจได้ Lead ไม่ตรงกลุ่ม</Note>
      </article>
    </section>
  );
}

/** แท็บของรายงาน: คนต้องการซื้อ / คนต้องการขาย / รายชื่อลูกค้าที่ติดตาม */
function tabsNav(cur: string, canFollow: boolean, qs: (s: Side) => string = (s) => (s === "seller" ? "/lead-report?side=seller" : "/lead-report")) {
  const tabs: [string, string, string][] = [["buyer", "คนต้องการซื้อ", qs("buyer")], ["seller", "คนต้องการขาย", qs("seller")], ...(canFollow ? [["follow", "รายชื่อลูกค้าที่ติดตาม", "/lead-report?side=follow"], ["find", "ทรัพย์ที่ต้องหา", "/lead-report?side=find"]] as [string, string, string][] : [])];
  return (
    <nav aria-label="ฝั่งของรายงาน" className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-200/60 p-1">
      {tabs.map(([k, l, href]) => (
        <Link key={k} href={href} prefetch={false} aria-current={cur === k ? "page" : undefined}
          className={`h-9 rounded-lg px-4 text-sm leading-9 ${cur === k ? "bg-white font-semibold text-brand-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{l}</Link>))}
    </nav>);
}
