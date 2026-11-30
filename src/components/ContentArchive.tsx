"use client";
/**
 * คลังงาน Content (30/11/2026): การ์ดที่อยู่ช่องสุดท้ายนานเกิน 3 เดือน (หรือย้ายเข้าคลังเอง)
 * ค้นตามเดือนเผยแพร่ / ข้อความ · กดดูรายละเอียด · นำกลับบอร์ดได้
 */
import { useCallback, useEffect, useState } from "react";
import { btn } from "@/components/PageHeader";
import { thDateTime } from "@/lib/thdate";

export type ArchiveRow = { card_id: string; card_code: string; title: string; stage: string; sales_tag: string; crc_tag: string; customer_name: string; product: string; published_at: string; stage_at: string; archived_at: string; archived_by: string; post_id: string };
const dmy = (iso: string) => { if (!iso) return ""; const d = new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10); return `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`; };

export function ContentArchive({ canRestore, onOpen, onRestored, reloadKey }: { canRestore: boolean; onOpen: (id: string) => void; onRestored: (code: string) => void; reloadKey: number }) {
  const [month, setMonth] = useState(""); const [q, setQ] = useState(""); const [qq, setQq] = useState("");
  const [rows, setRows] = useState<ArchiveRow[] | null>(null); const [more, setMore] = useState(false); const [days, setDays] = useState(90);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState("");
  useEffect(() => { const t = setTimeout(() => setQq(q), 300); return () => clearTimeout(t); }, [q]);
  const load = useCallback(async () => {
    setErr("");
    try {
      const r = await fetch(`/api/content/archive?m=${encodeURIComponent(month)}&q=${encodeURIComponent(qq)}`, { cache: "no-store" }); const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setRows(j.cards); setMore(j.more); setDays(j.archiveDays ?? 90);
    } catch (e) { setErr(e instanceof Error ? e.message : "โหลดไม่สำเร็จ"); setRows((x) => x ?? []); }
  }, [month, qq]);
  useEffect(() => { void load(); }, [load, reloadKey]);

  async function restore(c: ArchiveRow) {
    setBusy(c.card_id); setErr("");
    try {
      const r = await fetch("/api/content/archive", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "restore", card_id: c.card_id }) }); const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setRows((x) => (x ?? []).filter((y) => y.card_id !== c.card_id)); onRestored(c.card_code);
    } catch (e) { setErr(e instanceof Error ? e.message : "นำกลับไม่สำเร็จ"); } finally { setBusy(""); }
  }

  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">การ์ดที่อยู่ช่องสุดท้ายนานเกิน {days} วัน (งานทั่วไป / CRC = PUBLISHED · งานขาย = ส่งให้ลูกค้าแล้ว) ย้ายมาไว้ที่นี่อัตโนมัติ เพื่อให้บอร์ดโหลดเร็ว · ข้อมูลไม่ถูกลบ ใช้ในรายงานได้ตามเดิม · นำกลับบอร์ดแล้วจะนับ {days} วันใหม่</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm"><span className="mb-1 block text-xs text-slate-500">เดือนที่เผยแพร่</span><input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm" /></label>
        {month && <button type="button" onClick={() => setMonth("")} className="h-9 px-2 text-sm text-slate-600 underline">ทุกเดือน</button>}
        <label className="text-sm"><span className="mb-1 block text-xs text-slate-500">ค้นหา</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ชื่อ / รหัส / ลูกค้า" className="h-9 w-52 rounded-lg border border-slate-300 bg-white px-2.5 text-sm" /></label>
      </div>
      {err && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {rows === null ? <p className="text-sm text-slate-500">กำลังโหลด…</p> : rows.length === 0 ? <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">ไม่มีการ์ดในคลัง{month || qq ? "ตามที่ค้นหา" : ""}</p> : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th className="px-3 py-2">การ์ด</th><th className="px-3 py-2">ลูกค้า / Product</th><th className="px-3 py-2">สถานะ</th><th className="px-3 py-2">เผยแพร่</th><th className="px-3 py-2">เข้าคลัง</th><th className="px-3 py-2"></th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.card_id} className={`border-t border-slate-100 ${busy === c.card_id ? "opacity-50" : ""}`}>
                  <td className="px-3 py-2"><button type="button" onClick={() => onOpen(c.card_id)} className="text-left"><span className="font-mono text-xs text-slate-500">{c.card_code}</span>{c.sales_tag === "TRUE" && <span className="ml-1 rounded bg-red-50 px-1 text-[11px] text-red-700">งานขาย</span>}{c.crc_tag === "TRUE" && <span className="ml-1 rounded bg-blue-50 px-1 text-[11px] text-blue-700">CRC</span>}<span className="block font-medium text-sky-800 underline">{c.title}</span></button></td>
                  <td className="px-3 py-2 text-xs text-slate-600">{c.customer_name}{c.product && <span className="block">{c.product}</span>}</td>
                  <td className="px-3 py-2 text-xs">{c.stage}</td>
                  <td className="px-3 py-2 text-xs">{dmy(c.published_at)}</td>
                  <td className="px-3 py-2 text-xs text-slate-600" title={thDateTime(c.archived_at)}>{dmy(c.archived_at)}<span className="block text-slate-400">{c.archived_by === "auto" ? "อัตโนมัติ" : c.archived_by.split("@")[0]}</span></td>
                  <td className="px-3 py-2 text-right">{canRestore && <button type="button" disabled={!!busy} onClick={() => void restore(c)} className={btn.secondary}>นำกลับบอร์ด</button>}</td>
                </tr>))}
            </tbody>
          </table>
        </div>)}
      {more && <p className="text-xs text-slate-500">แสดง 200 รายการล่าสุด — เลือกเดือนหรือค้นหาเพื่อดูรายการอื่น</p>}
    </div>
  );
}
