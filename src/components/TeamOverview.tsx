"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { thMonth } from "@/lib/thdate";

/** หน้า /people (Super Admin, ระบบทีม เฟส 1): รายชื่อทีม · ตำแหน่ง · 1:1 เดือนนี้ · ข้อตกลงค้าง · ความคืบหน้า JD */
type Person = { email: string; name: string; positions: string[]; oo_status: "none" | "draft" | "done"; open_agreements: number; jd_pct: number | null; jd_current?: number | null; jd_promotion?: number | null };
const OO: Record<Person["oo_status"], { text: string; cls: string }> = {
  done: { text: "คุยแล้ว", cls: "bg-emerald-100 text-emerald-800" },
  draft: { text: "กำลังบันทึก", cls: "bg-amber-100 text-amber-800" },
  none: { text: "ยังไม่ได้คุย", cls: "bg-slate-100 text-slate-600" },
};

export function TeamOverview() {
  const [d, setD] = useState<{ month: string; people: Person[] } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  useEffect(() => {
    void (async () => {
      try { const r = await fetch("/api/people/one-on-one?overview=1", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setD(j); }
      catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); }
    })();
  }, []);
  if (!d) return <><Notice msg={msg} onClose={() => setMsg(null)} />{!msg && <p className="p-6 text-slate-500">กำลังโหลด…</p>}</>;
  const pending = d.people.filter((p) => p.oo_status !== "done").length;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">1:1 เดือน {thMonth(d.month)}: คุยแล้ว {d.people.length - pending} / {d.people.length} คน</p>
      {!d.people.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มีพนักงานในระบบ</p>}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {d.people.map((p) => (
          <li key={p.email}>
            <Link href={`/people/${encodeURIComponent(p.email)}`} prefetch={false} className="grid gap-1 px-4 py-3 hover:bg-slate-50 sm:grid-cols-[1.2fr_2fr_auto_auto_auto] sm:items-center sm:gap-4">
              <span className="font-medium">{p.name}</span>
              <span className="text-xs text-slate-500">{p.positions.length ? p.positions.join(" · ") : "ยังไม่ได้ตั้งตำแหน่ง"}</span>
              <span className={`w-fit rounded-md px-2 py-0.5 text-xs ${OO[p.oo_status].cls}`}>1:1 {OO[p.oo_status].text}</span>
              <span className={`text-xs ${p.open_agreements ? "text-amber-700" : "text-slate-400"}`}>ข้อตกลงค้าง {p.open_agreements}</span>
              {/* JD แยก ตำแหน่งปัจจุบัน / ตำแหน่งที่รอขึ้น (12/12/2026) · ไม่มี JD ประเภทนั้น = ไม่แสดง */}
              <span className="text-xs text-slate-500">{p.jd_current == null && p.jd_promotion == null ? <span className="text-slate-400">JD –</span> : <>
                {p.jd_current != null && <span title="JD ตำแหน่งปัจจุบัน">JD ปัจจุบัน <b className="font-semibold text-slate-700">{p.jd_current}%</b></span>}
                {p.jd_current != null && p.jd_promotion != null && " · "}
                {p.jd_promotion != null && <span title="JD ตำแหน่งที่รอขึ้น">รอขึ้น <b className="font-semibold text-slate-700">{p.jd_promotion}%</b></span>}</>}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
