"use client";
import { useMemo, useState } from "react";

export type PickLead = { lead_id: string; lead_code: string; name: string; staff: string; side: "buyer" | "seller"; status: string };
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const inpErr = "w-full rounded-md border border-red-500 bg-red-50 px-2 py-1.5 text-sm ring-1 ring-red-300";

/** เลือก Lead ผู้ซื้อ / ผู้ขาย ของบรรทัดค่าคอม (8/12/2026) — ค้นด้วยรหัส / ชื่อ / Staff */
export function LeadPicker({ label, side, leads, value, onChange, error, disabled }: { label: string; side: "buyer" | "seller"; leads: PickLead[] | null; value: string; onChange: (id: string) => void; error?: string; disabled?: boolean }) {
  const [q, setQ] = useState("");
  const pool = useMemo(() => (leads ?? []).filter((l) => l.side === side), [leads, side]);
  const cur = pool.find((l) => l.lead_id === value);
  const shown = useMemo(() => { const k = q.trim().toLowerCase(); return pool.filter((l) => !k || `${l.lead_code} ${l.name} ${l.staff}`.toLowerCase().includes(k)).slice(0, 200); }, [pool, q]);
  const opt = (l: PickLead) => `${l.lead_code} · ${l.name || "(ไม่มีชื่อ)"} · Staff ${l.staff || "-"} · ${l.status}`;
  return (
    <div className="text-xs">
      <div>{label}</div>
      <div className="grid gap-1 sm:grid-cols-[1fr_2fr]">
        <input value={q} onChange={(e) => setQ(e.target.value)} disabled={disabled || !leads} placeholder="ค้นรหัส / ชื่อ / Staff" aria-label={`ค้นหา${label}`} className={inp} />
        <select value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled || !leads} aria-label={label} className={error ? inpErr : inp}>
          <option value="">{leads ? "— ไม่เลือก —" : "กำลังโหลด Lead…"}</option>
          {cur && !shown.includes(cur) && <option value={cur.lead_id}>{opt(cur)}</option>}
          {value && !cur && leads && <option value={value}>{value} (ไม่พบ Lead)</option>}
          {shown.map((l) => <option key={l.lead_id} value={l.lead_id}>{opt(l)}</option>)}
        </select>
      </div>
      {error && <span role="alert" className="mt-0.5 block font-medium text-red-600">⚠ {error}</span>}
    </div>
  );
}
