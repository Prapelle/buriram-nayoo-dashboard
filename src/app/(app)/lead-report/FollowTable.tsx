import { channelLabel } from "@/lib/dashboard";
import { followList, NEW_DAYS } from "@/lib/follow-list";
import type { LeadProperty } from "@/lib/lead-properties";
import { areaLabel, todayBkk, type Lead } from "@/lib/leads";
import { Note } from "@/components/Note";

/** วันที่แบบสั้น dd/mm/yy (พ.ศ.) เช่น 30/12/69 */
const d = (iso: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? ""); return m ? `${m[3]}/${m[2]}/${String(Number(m[1]) + 543).slice(-2)}` : ""; };
const money = (v: number | null) => (v === null ? "" : v.toLocaleString("en-US", { maximumFractionDigits: 2 }));
/** ชื่อทรัพย์จาก URL น่าอยู่ (ส่วนท้ายของลิงก์) */
export const propName = (url: string) => {
  try { const seg = new URL(url).pathname.split("/").filter(Boolean).pop() ?? url; return decodeURIComponent(seg).replace(/[-_]+/g, " ").slice(0, 60); }
  catch { return url; }
};
const NAME_BG: Record<string, string> = { จอง: "bg-green-300/70", ซื้อสำเร็จ: "bg-green-300/70", เข้าชมแล้ว: "bg-amber-100" };
const CALL_BADGE: Record<string, string> = { รอเข้าชม: "bg-yellow-50 text-yellow-800", เข้าชมแล้ว: "bg-sky-50 text-sky-800", จอง: "bg-violet-100 text-violet-800", ซื้อสำเร็จ: "bg-emerald-100 text-emerald-800" };

export function FollowTable({ leads, properties }: { leads: Lead[]; properties: Record<string, LeadProperty[]> }) {
  const { rows, inHand, totalIncome } = followList(leads, todayBkk());
  const props = (r: Lead) => (properties[r.lead_id] ?? []).filter((p) => p.status !== "ยกเลิก");
  const th = "border border-white/40 bg-emerald-600 px-2 py-2 text-center text-xs font-semibold text-white";
  const td = "border border-slate-300 px-2 py-2 align-middle";
  return (
    <article className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold">รายชื่อลูกค้าที่ติดตาม จังหวัดบุรีรัมย์</h2>
        <p className="text-lg font-bold">ถือ lead ในมือ {inHand.toLocaleString("en-US")} คน</p>
      </div>
      {!rows.length ? <p className="text-sm text-slate-500">ยังไม่มีลูกค้าที่ Call Status รอเข้าชม ขึ้นไป</p> : (
        <>
          {/* มือถือ: การ์ด */}
          <ul className="space-y-2 md:hidden">{rows.map(({ lead: r, call, income, isNew }) => (
            <li key={r.lead_id} className="rounded-md border border-slate-200 p-3 text-sm">
              <div className="flex items-center gap-2"><span className={`rounded px-1.5 font-semibold ${NAME_BG[call] ?? ""}`}>{r.customer_name}</span>{isNew && <New />}<span className={`ml-auto rounded px-1.5 text-xs ${CALL_BADGE[call] ?? ""}`}>{call}</span></div>
              <p className="mt-1 text-slate-600">{[r.price_range, r.property_type, areaLabel(r.area), channelLabel(r.source_channel)].filter(Boolean).join(" · ")}</p>
              {r.property_note && <p className="mt-1 whitespace-pre-wrap">{r.property_note}</p>}{props(r).length > 0 && <p className="mt-1">{props(r).map((p, i) => <a key={p.property_id} href={p.url} target="_blank" rel="noreferrer noopener" className="text-sky-700 underline">{i ? ", " : ""}{propName(p.url)}</a>)}</p>}
              {r.need_description && <p className="mt-1 whitespace-pre-wrap">{r.need_description}</p>}
              <dl className="mt-1 grid grid-cols-3 gap-1 text-xs tabular-nums"><div><dt className="text-slate-500">ปิด</dt><dd>{d(r.close_duration) || "—"}</dd></div><div><dt className="text-slate-500">รายได้</dt><dd className="font-semibold">{money(income) || "—"}</dd></div><div><dt className="text-slate-500">เงินเข้า</dt><dd>{d(r.payment_duration) || "—"}</dd></div></dl>
            </li>))}
            <li className="flex justify-between rounded-md bg-slate-50 p-3 text-sm font-bold"><span>รวมรายได้ประมาณการ</span><span className="tabular-nums">{money(totalIncome)}</span></li>
          </ul>

          <div className="hidden overflow-x-auto md:block"><table className="w-full min-w-[1100px] border-collapse text-sm">
            <thead><tr>
              <th className={th}>ชื่อลูกค้า</th><th className={th}>งบประมาณ</th><th className={th}>ทรัพย์ที่ต้องการ</th><th className={th}>โซน</th><th className={th}>ที่มาของลีด</th><th className={th}>ทรัพย์ที่เสนอ</th><th className={`${th} min-w-[220px]`}>สถานะ</th>
              <th className={th}>ระยะเวลาในการปิด<span className="block text-[10px] font-normal">(มัดจำ + ทำสัญญาจะซื้อจะขาย)</span></th><th className={th}>รายได้ประมาณการ</th><th className={th}>ระยะเวลาเงินเข้าบริษัท</th>
            </tr></thead>
            <tbody>
              {rows.map(({ lead: r, call, income, isNew }) => (
                <tr key={r.lead_id}>
                  <td className={`${td} relative ${NAME_BG[call] ?? ""}`}>{isNew && <span className="absolute -top-1 left-0"><New /></span>}<span className="font-medium">{r.customer_name}</span>{r.staff && <span className="block text-xs text-slate-500">{r.staff}</span>}</td>
                  <td className={td}>{r.price_range}</td>
                  <td className={td}>{r.property_type}</td>
                  <td className={td}>{areaLabel(r.area)}</td>
                  <td className={td}>{channelLabel(r.source_channel)}{r.campaign_name && <span className="block text-xs text-slate-500">{r.campaign_name}</span>}</td>
                  <td className={td}>{props(r).map((p) => <a key={p.property_id} href={p.url} target="_blank" rel="noreferrer noopener" className="block text-sky-700 underline">{propName(p.url)}</a>)}{r.property_note && <span className="block whitespace-pre-wrap">{r.property_note}</span>}{!props(r).length && !r.property_note && <span className="text-slate-300">—</span>}</td>
                  <td className={td}><span className={`rounded px-1.5 text-xs ${CALL_BADGE[call] ?? ""}`}>{call}</span>{r.need_description && <span className="mt-1 block whitespace-pre-wrap">{r.need_description}</span>}</td>
                  <td className={`${td} text-center tabular-nums`}>{d(r.close_duration) || <span className="text-slate-300">—</span>}</td>
                  <td className={`${td} text-right tabular-nums`}>{money(income) || <span className="text-slate-300">—</span>}</td>
                  <td className={`${td} text-center tabular-nums`}>{d(r.payment_duration) || <span className="text-slate-300">—</span>}</td>
                </tr>))}
              <tr className="font-bold"><td className={td} colSpan={7} /><td className={`${td} text-center`}>รวม</td><td className={`${td} text-right tabular-nums`}>{money(totalIncome)}</td><td className={td} /></tr>
            </tbody>
          </table></div>
        </>
      )}
      <Note className="">แสดง Lead ฝั่งซื้อ / เช่า / สร้าง ที่ Call Status รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ · เรียงตามวันที่ปิดใกล้สุด · ถือ lead ในมือ = Lead ฝั่งซื้อที่ยังไม่ปิดงาน · NEW = เข้าขั้น Qualified ภายใน {NEW_DAYS} วัน · สถานะ = Call Status + Remark · ทรัพย์ที่เสนอ = URL ทรัพย์ใน Lead (ไม่รวมที่ยกเลิก) · รายได้ = ราคาที่เสนอ × % Commission · แก้ข้อมูลได้ที่หน้า Leads → 4. การติดตาม</Note>
    </article>
  );
}

const New = () => <span className="rounded-sm bg-red-600 px-1 text-[10px] font-bold leading-4 text-white">NEW</span>;
