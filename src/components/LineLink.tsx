"use client";
import { useCallback, useEffect, useState } from "react";

/**
 * ปุ่ม "เชื่อม LINE" (17/12/2026) — อยู่ท้ายกล่องกระดิ่ง ใต้ปุ่มโนติ
 * กดแล้วได้รหัส 6 หลัก (อายุ 10 นาที) → ส่งรหัสในแชต OA Facty → ผูก LINE กับอีเมล Dashboard นี้
 * สรุปงานทาง LINE จะเริ่มส่งเมื่อ Super Admin ติ๊กหัวข้อให้ใน ตั้งค่า → ผู้รับสรุปทีม (LINE)
 */
type Status = { linked: boolean; lineName: string; followed: boolean; sections: string[]; active: boolean; addUrl: string | null };
type Code = { code: string; expiresAt: string; addUrl: string | null };

async function call<T>(method: "GET" | "POST"): Promise<T> {
  const r = await fetch("/api/line-link", { method, cache: "no-store" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `ผิดพลาด (${r.status})`);
  return j as T;
}

export function LineLink() {
  const [st, setSt] = useState<Status | null>(null);
  const [code, setCode] = useState<Code | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => { try { setSt(await call<Status>("GET")); } catch { setSt(null); } }, []);
  useEffect(() => { void load(); }, [load]);
  // ระหว่างรอ: นับถอยหลัง + เช็กทุก 5 วินาทีว่าผูกสำเร็จหรือยัง
  useEffect(() => {
    if (!code) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    const p = setInterval(async () => { try { const s = await call<Status>("GET"); if (s.linked) { setSt(s); setCode(null); setMsg(`เชื่อมกับ LINE "${s.lineName || "ของคุณ"}" แล้ว`); } } catch {} }, 5000);
    return () => { clearInterval(t); clearInterval(p); };
  }, [code]);

  const getCode = async () => {
    setBusy(true); setMsg("");
    try { setCode(await call<Code>("POST")); setNow(Date.now()); } catch (e) { setMsg(e instanceof Error ? e.message : "ขอรหัสไม่สำเร็จ"); } finally { setBusy(false); }
  };

  if (!st) return null;
  const left = code ? Math.max(0, Math.ceil((Date.parse(code.expiresAt) - now) / 1000)) : 0;
  const btn = "rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50";
  const addUrl = code?.addUrl ?? st.addUrl;
  return (
    <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
      <div className="flex items-center gap-2">
        <span aria-hidden>💬</span>
        <span className="min-w-0 flex-1">
          {st.linked
            ? (st.followed ? `LINE Facty: เชื่อมแล้ว${st.lineName ? ` (${st.lineName})` : ""}` : "LINE Facty: คุณเลิกเป็นเพื่อน/บล็อก OA อยู่ — แอดกลับเพื่อรับสรุปงาน")
            : "รับสรุปงานทาง LINE (OA Facty)"}
        </span>
        {!st.linked && !code && <button type="button" disabled={busy} onClick={getCode} className={`${btn} bg-brand-600 text-white`}>เชื่อม LINE</button>}
      </div>
      {code && (left > 0 ? (
        <div className="mt-2 space-y-1 rounded-md border border-slate-200 bg-white p-2 text-[12px] text-slate-700" role="status">
          <p>1. {addUrl ? <a href={addUrl} target="_blank" rel="noreferrer" className="font-medium text-brand-700 underline">แอดเพื่อน OA Facty</a> : "แอดเพื่อน OA Facty ใน LINE"} (เป็นเพื่อนอยู่แล้วข้ามได้)</p>
          <p>2. ส่งรหัสนี้ในแชต Facty: <span className="select-all font-mono text-base font-bold tracking-widest text-slate-900">{code.code}</span></p>
          <p className="text-[11px] text-slate-500">หมดอายุใน {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} นาที · หน้านี้จะขึ้นว่าเชื่อมแล้วเอง</p>
        </div>
      ) : (
        <p className="mt-1 text-[11px] text-slate-500">รหัสหมดอายุแล้ว <button type="button" onClick={getCode} disabled={busy} className="font-medium text-brand-700 underline">ขอรหัสใหม่</button></p>
      ))}
      {st.linked && st.followed && !st.active && <p className="mt-1 text-[11px] text-slate-500">รอ Super Admin เลือกหัวข้อสรุปให้</p>}
      {msg && <p className="mt-1 text-[11px] text-slate-500" role="status">{msg}</p>}
    </div>
  );
}
