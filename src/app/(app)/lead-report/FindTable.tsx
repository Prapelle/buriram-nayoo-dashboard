import type { LeadProperty } from "@/lib/lead-properties";
import { normCall } from "@/lib/lead-options";
import { areaLabel, statusFieldOf, type Lead } from "@/lib/leads";
import { Note } from "@/components/Note";
import { propName } from "./FollowTable";

/** ทรัพย์ที่ต้องหา (18/12/2026): ลูกค้าฝั่งซื้อ/เช่า/สร้าง ที่ Call Status = ติดต่อได้แล้ว (คอลัมน์ ติดต่อได้แล้ว บนบอร์ด คนต้องการซื้อ) */
export const FIND_CALL = "ติดต่อได้แล้ว";
export const findList = (leads: Lead[]) => leads
  .filter((r) => !!r.need && statusFieldOf(r.need) !== "sell_status" && normCall(r.call_status) === FIND_CALL)
  .sort((a, b) => (a.property_type ?? "").localeCompare(b.property_type ?? "", "th") || (a.price_range ?? "").localeCompare(b.price_range ?? "", "th") || (a.customer_name ?? "").localeCompare(b.customer_name ?? "", "th"));

export function FindTable({ leads, properties }: { leads: Lead[]; properties: Record<string, LeadProperty[]> }) {
  const rows = findList(leads);
  const props = (r: Lead) => (properties[r.lead_id] ?? []).filter((p) => p.status !== "ยกเลิก");
  const th = "border border-white/40 bg-emerald-600 px-2 py-2 text-center text-xs font-semibold text-white";
  const td = "border border-slate-300 px-2 py-2 align-top";
  const want = (r: Lead) => (<>
    {props(r).map((p) => <a key={p.property_id} href={p.url} target="_blank" rel="noreferrer noopener" className="block text-sky-700 underline">{propName(p.url)}</a>)}
    {r.property_note && <span className="block whitespace-pre-wrap">{r.property_note}</span>}
    {!props(r).length && !r.property_note && <span className="text-slate-300">—</span>}</>);
  return (
    <article className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">ทรัพย์ที่ต้องหา</h2>
        <p className="font-semibold">ลูกค้า {rows.length.toLocaleString("en-US")} คน</p>
      </div>
      {!rows.length ? <p className="text-sm text-slate-500">ยังไม่มีลูกค้าที่ Call Status ติดต่อได้แล้ว</p> : (<>
        <ul className="space-y-2 md:hidden">{rows.map((r) => (
          <li key={r.lead_id} className="rounded-md border border-slate-200 p-3 text-sm">
            <div className="font-semibold">{r.customer_name}{r.staff && <span className="ml-2 text-xs font-normal text-slate-500">{r.staff}</span>}</div>
            <p className="text-slate-600">{[r.property_type, r.price_range, areaLabel(r.area)].filter(Boolean).join(" · ") || "—"}</p>
            {r.interest && <p className="mt-1">สนใจ: {r.interest}</p>}
            <div className="mt-1">{want(r)}</div>
          </li>))}</ul>
        <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[900px] border-collapse text-sm">
          <thead><tr><th className={th}>ชื่อลูกค้า</th><th className={th}>ประเภททรัพย์</th><th className={th}>ช่วงราคา</th><th className={th}>พื้นที่</th><th className={`${th} min-w-[200px]`}>ความสนใจ</th><th className={`${th} min-w-[220px]`}>ทรัพย์ที่สนใจ</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.lead_id}>
              <td className={td}><span className="font-medium">{r.customer_name}</span>{r.staff && <span className="block text-xs text-slate-500">{r.staff}</span>}</td>
              <td className={td}>{r.property_type || <span className="text-slate-300">—</span>}</td>
              <td className={td}>{r.price_range || <span className="text-slate-300">—</span>}</td>
              <td className={td}>{areaLabel(r.area) || <span className="text-slate-300">—</span>}</td>
              <td className={`${td} whitespace-pre-wrap`}>{r.interest || <span className="text-slate-300">—</span>}</td>
              <td className={td}>{want(r)}</td>
            </tr>))}</tbody>
        </table></div>
      </>)}
      <Note className="">ลูกค้าฝั่งซื้อ / เช่า / สร้าง ที่ Call Status = ติดต่อได้แล้ว (คอลัมน์ ติดต่อได้แล้ว บนบอร์ด คนต้องการซื้อ) · เรียงตามประเภททรัพย์ แล้วช่วงราคา · ทรัพย์ที่สนใจ = URL ทรัพย์ (ไม่รวมที่ยกเลิก) + รายละเอียดทรัพย์ที่ยังไม่มี URL · แก้ข้อมูลได้ที่หน้า Leads</Note>
    </article>
  );
}
