"use client";
/** ดึงข้อมูล Facebook Ads + Page อัตโนมัติ (2/12/2026) — สถานะ · ทดสอบการเชื่อมต่อ · ดึงตอนนี้ (Super Admin) */
import { useEffect, useState } from "react";
import { btn } from "@/components/PageHeader";
import { thDateTime } from "@/lib/thdate";

type Part = { part: string; status: "ok" | "skip" | "error"; rows?: number; inserted?: number; updated?: number; message?: string };
type Run = { month: string; at: string; by: string; parts: Part[] };
type State = { configured: { token: boolean; ads: boolean; page: boolean }; version: string; defaultMonth: string; last: Run | null };

async function api(init?: RequestInit) {
  const r = await fetch("/api/admin/meta-sync", { cache: "no-store", ...init }); const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
  return j;
}
const post = (body: unknown) => api({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const ICON = { ok: "✅", skip: "➖", error: "⚠️" } as const;

function RunView({ run }: { run: Run }) {
  return (
    <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm">
      <div className="text-xs text-slate-500">เดือน {run.month} · ดึงเมื่อ {thDateTime(run.at)} · โดย {run.by === "cron" ? "อัตโนมัติ" : run.by}</div>
      <ul className="space-y-0.5">
        {run.parts.map((p) => <li key={p.part}>{ICON[p.status]} <b>{p.part}</b>{p.rows !== undefined && ` · ${p.rows.toLocaleString()} แถว`}{p.status === "ok" && ` (ใหม่ ${p.inserted ?? 0} · อัปเดต ${p.updated ?? 0})`}{p.message && <span className={p.status === "error" ? " text-red-700" : " text-slate-500"}> — {p.message}</span>}</li>)}
      </ul>
    </div>
  );
}

export function MetaSync() {
  const [s, setS] = useState<State | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState("");
  const [month, setMonth] = useState(""); const [test, setTest] = useState<{ ads?: string; page?: string; sample?: string; errors: string[] } | null>(null);
  useEffect(() => { api().then((j: State) => { setS(j); setMonth(j.defaultMonth); }).catch((e) => setErr(e.message)); }, []);
  async function act(kind: "test" | "run") {
    setBusy(kind); setErr("");
    try {
      if (kind === "test") setTest(await post({ action: "test" }));
      else { const r = await post({ action: "run", month }); setS((x) => (x ? { ...x, last: r } : x)); }
    } catch (e) { setErr(e instanceof Error ? e.message : "ไม่สำเร็จ"); } finally { setBusy(""); }
  }
  if (!s) return <p className="text-sm text-slate-500">{err || "กำลังโหลด…"}</p>;
  const c = s.configured, ready = c.token && (c.ads || c.page);
  return (
    <div className="space-y-3">
      <ul className="grid gap-1 text-sm sm:grid-cols-3">
        {([["META_ACCESS_TOKEN", c.token], ["META_AD_ACCOUNT_ID", c.ads], ["META_PAGE_ID", c.page]] as const).map(([k, v]) => <li key={k} className={v ? "text-emerald-700" : "text-slate-500"}>{v ? "✅" : "⬜"} <code className="text-xs">{k}</code></li>)}
      </ul>
      {!ready && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">ยังไม่ได้ตั้งค่า — เพิ่มค่าทั้ง 3 ตัวใน Cloudflare → Workers → buriram-nayoo-dashboard → Settings → Variables and Secrets แล้ว Deploy (ขั้นตอนอยู่ใน SETUP.md หัวข้อ &quot;ดึงข้อมูล Facebook อัตโนมัติ&quot;)</p>}
      <div className="flex flex-wrap items-end gap-2">
        <button type="button" disabled={!c.token || !!busy} onClick={() => void act("test")} className={btn.secondary}>{busy === "test" ? "กำลังทดสอบ…" : "ทดสอบการเชื่อมต่อ"}</button>
        <label className="text-sm"><span className="mb-1 block text-xs text-slate-500">เดือนที่ดึง</span><input id="meta-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-lg border border-slate-300 px-2 text-sm" /></label>
        <button type="button" disabled={!ready || !month || !!busy} onClick={() => void act("run")} className={btn.primary}>{busy === "run" ? "กำลังดึงและนำเข้า…" : "ดึงข้อมูลตอนนี้"}</button>
      </div>
      {test && <div className="rounded-lg bg-slate-50 p-3 text-sm">{test.ads && <div>✅ บัญชีโฆษณา: {test.ads}</div>}{test.page && <div>✅ เพจ: {test.page}</div>}{test.sample && <div className="mt-1 break-all text-xs text-slate-500">ค่าจริงจาก Meta — {test.sample}</div>}{test.errors.map((e) => <div key={e} className="text-red-700">⚠️ {e}</div>)}</div>}
      {err && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{err}</p>}
      {s.last ? <RunView run={s.last} /> : <p className="text-xs text-slate-500">ยังไม่เคยดึง</p>}
    </div>
  );
}
