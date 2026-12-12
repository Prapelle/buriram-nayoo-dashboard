"use client";
import { useEffect, useState } from "react";
import { DateInput } from "@/components/DateInput";
import { CONTACT_METHODS, DEV_EDITABLE, LABEL, TIERS, type Dev, type DevKind } from "@/lib/developers";

/**
 * แก้ไขข้อมูล Developer / Home Builder บนบอร์ดเลย ไม่ต้องไปหน้า Developer (12/12/2026)
 * Status เปลี่ยนด้วยการลากการ์ด / เมนูบนการ์ดเหมือนเดิม · Product / บันทึกการติดต่อ ยังอยู่หน้า Developer
 */
export function DevQuickEdit({ dev, kind, staff, onClose, onSaved }: { dev: Dev; kind: DevKind; staff: string[]; onClose: () => void; onSaved: (d: Dev) => void }) {
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(DEV_EDITABLE.map((k) => [k, dev[k] ?? ""])));
  const [busy, setBusy] = useState(false); const [errs, setErrs] = useState<Record<string, string>>({}); const [err, setErr] = useState("");
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape" && !busy) onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);
  const set = (k: string, v: string) => setF((p) => ({ ...p, [k]: v }));
  const inp = (k: string) => `w-full rounded-md border px-2 py-1.5 text-sm ${errs[k] ? "border-red-500 bg-red-50" : "border-slate-300"}`;
  const e = (k: string) => (errs[k] ? <span className="text-xs text-red-600">{errs[k]}</span> : null);
  const txt = (k: string, label = LABEL[k], o: { area?: boolean; type?: string } = {}) => (
    <label key={k} className={`text-sm ${o.area ? "sm:col-span-2" : ""}`}><span className="mb-1 block text-xs text-slate-600">{label}</span>
      {o.area ? <textarea rows={2} value={f[k] ?? ""} onChange={(x) => set(k, x.target.value)} className={inp(k)} />
        : o.type === "date" ? <DateInput aria-label={label} value={f[k] ?? ""} onChange={(x) => set(k, x.target.value)} className={inp(k)} />
        : <input type={o.type ?? "text"} value={f[k] ?? ""} onChange={(x) => set(k, x.target.value)} className={inp(k)} />}{e(k)}</label>);
  const sel = (k: string, label: string, opts: string[]) => (
    <label key={k} className="text-sm"><span className="mb-1 block text-xs text-slate-600">{label}</span>
      <select value={f[k] ?? ""} onChange={(x) => set(k, x.target.value)} className={inp(k)}><option value="">—</option>{[...new Set([...opts, ...(f[k] ? [f[k]] : [])])].map((o) => <option key={o}>{o}</option>)}</select>{e(k)}</label>);
  async function save(confirmDuplicate = false) {
    setBusy(true); setErrs({}); setErr("");
    try {
      const r = await fetch("/api/developers", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, status: dev.status, developer_id: dev.developer_id, updated_at_seen: dev.updated_at, kind, confirmDuplicate }) });
      const j = await r.json();
      if (!r.ok) {
        if (j.code === "DUPLICATE_WARNING" && window.confirm(`${j.error}\n\n${(j.matches ?? []).map((m: { dev_code?: string; company_name?: string; project_main?: string }) => `• ${m.dev_code} ${m.company_name || m.project_main || ""}`).join("\n")}\n\nบันทึกต่อไหม?`)) return void (await save(true));
        setErrs(j.fields ?? {}); setErr(j.error ?? "บันทึกไม่สำเร็จ"); return;
      }
      onSaved(j.dev);
    } catch { setErr("เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง"); } finally { setBusy(false); }
  }
  const hb = kind === "home_builder";
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 md:p-8" role="dialog" aria-modal="true" aria-label={`แก้ไข ${dev.dev_code}`} onClick={(x) => { if (x.target === x.currentTarget && !busy) onClose(); }}>
      <div className="w-full max-w-3xl space-y-3 rounded-xl bg-white p-4 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div><div className="text-xs text-slate-500"><span className="font-mono">{dev.dev_code}</span> · {dev.status}</div><h2 className="text-lg font-semibold">แก้ไข {dev.company_name || dev.project_main}</h2></div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="ปิด" className="px-2 text-xl leading-none text-slate-500">×</button>
        </div>
        {err && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
        <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          {txt("company_name")}{!hb && txt("project_main")}{!hb && txt("project_sub1")}{!hb && txt("project_sub2")}
          {txt("contact_name")}{txt("phone", LABEL.phone, { type: "tel" })}{txt("line_id")}{sel("tier", "Tier", [...TIERS])}
          {sel("staff", "Staff", staff)}{txt("nayoo_url")}
          {txt("last_contacted_at", LABEL.last_contacted_at, { type: "date" })}
          <div className="text-sm">{txt("next_follow_up_at", LABEL.next_follow_up_at, { type: "date" })}
            {f.next_follow_up_at && <label className="mt-1 flex items-center gap-2 text-xs text-slate-600">เวลา <input type="time" aria-label="เวลาติดต่อ (ไม่บังคับ)" value={f.next_follow_up_time ?? ""} onChange={(x) => set("next_follow_up_time", x.target.value)} className={`${inp("next_follow_up_time")} !w-28`} /> <span className="text-slate-400">ไม่บังคับ</span></label>}{e("next_follow_up_time")}</div>
          {sel("last_contact_method", "สถานะการเข้าพบ", CONTACT_METHODS)}
          {txt("remark", LABEL.remark, { area: true })}{txt("notes", LABEL.notes, { area: true })}
        </div>
        <p className="text-xs text-slate-500">Status เปลี่ยนด้วยการลากการ์ด · Product / บันทึกการติดต่อ อยู่ที่หน้า {hb ? "Home Builder" : "Developer"}</p>
        <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
          <button type="button" disabled={busy} onClick={() => save()} className="inline-flex h-9 items-center rounded-lg bg-brand-600 px-4 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50">{busy ? "กำลังบันทึก…" : "บันทึก"}</button>
          <button type="button" disabled={busy} onClick={onClose} className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-3 text-sm hover:bg-slate-50">ยกเลิก</button>
        </div>
      </div>
    </div>
  );
}
