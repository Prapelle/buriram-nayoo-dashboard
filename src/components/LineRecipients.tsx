"use client";
import { useCallback, useEffect, useState } from "react";
import { Notice, type Msg } from "@/components/Toast";

/** ตั้งค่า → ผู้รับสรุปทีม (LINE) — Super Admin ติ๊กหัวข้อต่อคน · worker ของ LILY อ่านแล้วส่งทาง OA Facty 08:30 */
type Rec = { email: string; name: string; role: string; positions: string[]; linked: boolean; lineName: string; followed: boolean; linkedAt: string; sections: string[]; active: boolean; inUsers: boolean };
type Data = { sections: { key: string; label: string }[]; recipients: Rec[]; addUrl: string | null };

async function api<T>(body?: unknown): Promise<T> {
  const r = await fetch("/api/line-recipients", body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `ผิดพลาด (${r.status})`);
  return j as T;
}

export function LineRecipients() {
  const [d, setD] = useState<Data | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => { try { setD(await api<Data>()); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); } }, []);
  useEffect(() => { void load(); }, [load]);

  const save = async (r: Rec, sections: string[], active: boolean) => {
    setBusy(r.email);
    try {
      await api({ action: "save", email: r.email, sections, active });
      setD((x) => x && { ...x, recipients: x.recipients.map((y) => (y.email === r.email ? { ...y, sections, active } : y)) });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }); }
    finally { setBusy(""); }
  };
  const toggle = (r: Rec, key: string) => {
    const next = r.sections.includes(key) ? r.sections.filter((k) => k !== key) : [...r.sections, key];
    void save(r, next, next.length > 0);
  };
  const unlink = async (r: Rec) => {
    if (!confirm(`ยกเลิกการผูก LINE ของ ${r.name}? (หัวข้อที่ตั้งไว้ยังอยู่ ต้องกด "เชื่อม LINE" ใหม่จึงจะได้รับสรุป)`)) return;
    setBusy(r.email);
    try { await api({ action: "unlink", email: r.email }); await load(); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "ยกเลิกไม่สำเร็จ" }); } finally { setBusy(""); }
  };

  if (!d) return <div className="space-y-3">{msg && <Notice msg={msg} onClose={() => setMsg(null)} />}<p className="text-sm text-slate-500">กำลังโหลด…</p></div>;
  const linked = d.recipients.filter((r) => r.linked).length;
  const sending = d.recipients.filter((r) => r.linked && r.followed && r.active && r.sections.length).length;
  return (
    <div className="space-y-4">
      {msg && <Notice msg={msg} onClose={() => setMsg(null)} />}
      <p className="text-sm text-slate-600">ผูก LINE แล้ว {linked} คน · ได้รับสรุปพรุ่งนี้ {sending} คน · คนที่ยังไม่ผูก ให้กด <b>เชื่อม LINE</b> ในกล่องกระดิ่งของตัวเอง แล้วส่งรหัสใน OA Facty</p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="min-w-[760px] w-full text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr><th className="px-3 py-2 text-left font-medium">พนักงาน · ตำแหน่ง</th><th className="px-3 py-2 text-left font-medium">LINE Facty</th>
              {d.sections.map((s) => <th key={s.key} className="px-2 py-2 text-center font-medium">{s.label}</th>)}<th className="px-2 py-2" /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {d.recipients.map((r) => (
              <tr key={r.email} className={r.inUsers ? "" : "opacity-60"}>
                <td className="px-3 py-2"><div className="font-medium text-slate-900">{r.name}{!r.inUsers && " (ไม่อยู่ในผู้ใช้แล้ว)"}</div>
                  <div className="text-xs text-slate-500">{r.positions.length ? r.positions.join(", ") : r.email}</div></td>
                <td className="px-3 py-2">{!r.linked ? <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">ยังไม่ผูก</span>
                  : !r.followed ? <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">เลิกเป็นเพื่อน</span>
                  : <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800" title={r.lineName}>แอดแล้ว</span>}</td>
                {d.sections.map((s) => {
                  const on = r.sections.includes(s.key);
                  return <td key={s.key} className="px-2 py-2 text-center">
                    <input type="checkbox" checked={on} disabled={busy === r.email} onChange={() => toggle(r, s.key)} aria-label={`${r.name} ${s.label}`} className="h-5 w-5 accent-brand-600" />
                  </td>;
                })}
                <td className="px-2 py-2 text-right">{r.linked && <button type="button" disabled={busy === r.email} onClick={() => unlink(r)} className="text-xs text-slate-500 underline">ยกเลิกผูก</button>}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
        <li>ส่ง 08:30 จันทร์–เสาร์ ไม่ส่งวันหยุดบริษัท · ตัวเลขและรหัสการ์ดเท่านั้น ไม่มีชื่อหรือเบอร์ลูกค้า · วันที่ไม่มีอะไรต้องรายงานจะไม่ส่ง</li>
        <li>Production = เฉพาะการ์ดที่คนนั้นเป็นผู้ร่วมงาน (จับคู่ด้วยอีเมล Dashboard)</li>
        <li>โควตา OA Facty (แพ็กเกจฟรี) 300 ข้อความ/เดือน ≈ 11 คนที่ได้รับทุกวัน{d.addUrl ? "" : " · ตั้งค่า FACTY_LINE_ID (เช่น @123abcd) ใน Cloudflare เพื่อให้ปุ่มเชื่อม LINE มีลิงก์แอดเพื่อน"}</li>
      </ul>
    </div>
  );
}
