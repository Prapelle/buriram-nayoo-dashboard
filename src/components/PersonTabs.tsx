"use client";
import { useEffect, useState } from "react";
import { OneOnOne } from "./OneOnOne";
import { JdTab } from "./JdTab";
import { DutyTab } from "./RaciBoard";
import { PitchTab } from "./Pitching";

/** แท็บในหน้าบุคคล (ระบบทีม) — จำแท็บไว้ใน ?tab= · แท็บที่เฟสยังไม่ทำไม่อยู่ในรายการ (เพิ่มเมื่อเปิดใช้) */
const TABS = [{ key: "1on1", label: "1:1" }, { key: "jd", label: "เช็กลิสต์ JD" }, { key: "pitch", label: "คะแนนพิชชิ่ง" }, { key: "raci", label: "หน้าที่" }] as const;
type Key = (typeof TABS)[number]["key"];

export function PersonTabs({ email }: { email: string }) {
  const [tab, setTab] = useState<Key>("1on1");
  useEffect(() => { try { const q = new URLSearchParams(window.location.search).get("tab"); if (TABS.some((t) => t.key === q)) setTab(q as Key); } catch { /* ไม่มี query */ } }, []);
  const pick = (k: Key) => {
    setTab(k);
    try { const u = new URL(window.location.href); u.searchParams.set("tab", k); if (k !== "1on1") u.searchParams.delete("month"); window.history.replaceState(null, "", u); } catch { /* ไม่สำคัญ */ }
  };
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="แท็บ" className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={tab === t.key} onClick={() => pick(t.key)}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === t.key ? "border-brand-600 font-semibold text-brand-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}>{t.label}</button>))}
      </div>
      {tab === "1on1" ? <OneOnOne email={email} /> : tab === "jd" ? <JdTab email={email} /> : tab === "pitch" ? <PitchTab email={email} /> : <DutyTab email={email} />}
    </div>
  );
}
