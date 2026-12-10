"use client";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { thDate, thDateTime } from "@/lib/thdate";

/**
 * หน้าที่ของทีม (RACI) (ระบบทีม เฟส 3, 10/12/2026) — ตารางงาน × คน
 * ทุกคนดู · Super Admin กดช่องเพื่อวนรหัส (หรือเลือกรหัสที่จะใส่) พร้อมวันที่มีผล · เตือนแถวที่ไม่มี R / A ไม่เท่ากับ 1
 */
type Col = { email: string; nick: string; name: string; positions: string[] };
type Task = { task_id: string; group: string; name: string; link_path: string; note: string; cells: Record<string, string>; warnings: string[] };
type Log = { log_id: string; task: string; person: string; from_code: string; to_code: string; effective_date: string; changed_by: string; changed_at: string };
type Data = { canEdit: boolean; me: string; today: string; columns: Col[]; tasks: Task[]; log: Log[] };

export const RACI_CLS: Record<string, string> = {
  R: "bg-emerald-600 text-white", A: "bg-indigo-700 text-white", "R/A": "bg-teal-700 text-white",
  C: "bg-amber-100 text-amber-900", I: "bg-slate-100 text-slate-600",
};
const LEGEND: [string, string][] = [["R", "ลงมือทำ"], ["A", "รับผิดชอบผลสุดท้าย (คนเดียว)"], ["R/A", "ทำและรับผิดชอบเอง"], ["C", "ให้ความเห็น"], ["I", "รับทราบ"]];
const CYCLE = ["", "R", "A", "C", "I"];
const next = (c: string) => (c === "R/A" ? "C" : CYCLE[(CYCLE.indexOf(c) + 1) % CYCLE.length] ?? "R");
const inp = "rounded-md border border-slate-300 bg-white px-2 py-1 text-sm";

export function RaciBoard() {
  const [d, setD] = useState<Data | null>(null); const [msg, setMsg] = useState<Msg>(null);
  const [mine, setMine] = useState(false); const [tab, setTab] = useState<"table" | "log">("table");
  const [mode, setMode] = useState<string>("cycle"); const [eff, setEff] = useState(""); const [saving, setSaving] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { const r = await fetch("/api/raci", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setD(j); setEff((e) => e || j.today); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); }
  }, []);
  useEffect(() => { void load(); try { if (localStorage.getItem("raci.mine") === "1") setMine(true); } catch { /* ไม่มี storage */ } }, [load]);
  const toggleMine = (v: boolean) => { setMine(v); try { localStorage.setItem("raci.mine", v ? "1" : "0"); } catch { /* ไม่มี storage */ } };

  const groups = useMemo(() => {
    if (!d) return [];
    const rows = d.tasks.filter((t) => !mine || t.cells[d.me]);
    return [...new Set(rows.map((t) => t.group))].map((g) => ({ group: g, rows: rows.filter((t) => t.group === g) }));
  }, [d, mine]);

  const click = async (t: Task, c: Col) => {
    if (!d?.canEdit || saving) return;
    const cur = t.cells[c.email] ?? "", code = mode === "cycle" ? next(cur) : mode === "clear" ? "" : mode;
    if (code === cur) return;
    const key = `${t.task_id}|${c.email}`; setSaving(key);
    // แสดงผลทันที แล้วยืนยันกับเซิร์ฟเวอร์
    setD({ ...d, tasks: d.tasks.map((x) => (x.task_id === t.task_id ? { ...x, cells: { ...x.cells, [c.email]: code } } : x)) });
    try {
      const r = await fetch("/api/raci", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ task_id: t.task_id, user_email: c.email, code, effective_date: eff }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
      setD((p) => p && { ...p, tasks: p.tasks.map((x) => (x.task_id === t.task_id ? { ...x, warnings: j.warnings ?? x.warnings } : x)) });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }); await load(); }
    finally { setSaving(null); }
  };

  if (!d) return <><Notice msg={msg} onClose={() => setMsg(null)} />{!msg && <p className="p-6 text-slate-500">กำลังโหลด…</p>}</>;
  const warnCount = d.tasks.filter((t) => t.warnings.length).length;
  return (
    <div className="space-y-3">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div role="tablist" className="flex gap-1 border-b border-slate-200">
        {([["table", "ตารางหน้าที่"], ["log", "ประวัติการเปลี่ยน"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => { setTab(k); if (k === "log") void load(); }} className={`border-b-2 px-3 py-2 text-sm ${tab === k ? "border-brand-600 font-semibold text-brand-700" : "border-transparent text-slate-600"}`}>{l}</button>))}
      </div>

      {tab === "log" ? (
        d.log.length ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-sm"><thead className="bg-slate-50 text-left text-xs text-slate-500"><tr><th className="px-3 py-2">วันที่มีผล</th><th>งาน</th><th>คน</th><th>เปลี่ยน</th><th>โดย</th><th className="pr-3">เมื่อ</th></tr></thead>
              <tbody>{d.log.map((l) => (
                <tr key={l.log_id} className="border-t border-slate-100">
                  <td className="whitespace-nowrap px-3 py-1.5">{thDate(l.effective_date)}</td><td className="pr-2">{l.task}</td><td className="whitespace-nowrap pr-2">{l.person}</td>
                  <td className="whitespace-nowrap pr-2">{l.from_code || "ว่าง"} → <b>{l.to_code || "ว่าง"}</b></td><td className="whitespace-nowrap pr-2">{l.changed_by}</td><td className="whitespace-nowrap pr-3 text-xs text-slate-500">{thDateTime(l.changed_at)}</td>
                </tr>))}</tbody></table>
          </div>) : <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มีการเปลี่ยน</p>
      ) : (<>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={mine} onChange={(x) => toggleMine(x.target.checked)} /> ของฉัน</label>
          <div className="flex flex-wrap gap-1 text-xs">{LEGEND.map(([c, l]) => <span key={c} className="inline-flex items-center gap-1"><span className={`inline-flex h-5 min-w-5 items-center justify-center rounded px-1 font-bold ${RACI_CLS[c]}`}>{c}</span>{l}</span>)}</div>
          {warnCount > 0 && <span className="text-xs text-amber-700">⚠ {warnCount} งานต้องตรวจ</span>}
        </div>
        {d.canEdit && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm">
            <span>กดช่อง =</span>
            <select value={mode} onChange={(x) => setMode(x.target.value)} className={inp} aria-label="สิ่งที่ทำเมื่อกดช่อง">
              <option value="cycle">วนรหัส (ว่าง → R → A → C → I)</option>{["R", "A", "C", "I", "R/A"].map((c) => <option key={c} value={c}>ใส่ {c}</option>)}<option value="clear">ลบรหัส</option>
            </select>
            <label className="inline-flex items-center gap-1">วันที่มีผล<input type="date" value={eff} onChange={(x) => setEff(x.target.value)} className={inp} /></label>
          </div>)}
        {!groups.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{mine ? "คุณยังไม่มีรหัสในงานไหน" : "ยังไม่มีงาน"}</p>}
        {groups.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table data-nosort className="min-w-full border-separate border-spacing-0 text-sm">
              <thead>
                <tr>
                  <th className="sticky left-0 z-20 min-w-48 border-b border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-500 sm:min-w-64">งาน</th>
                  {d.columns.map((c) => (
                    <th key={c.email} className={`border-b border-slate-200 px-1 py-2 text-center align-bottom ${c.email === d.me ? "bg-brand-50" : ""}`}>
                      <div className="whitespace-nowrap text-xs font-semibold">{c.nick}</div>
                      <div className="max-w-20 truncate text-[10px] font-normal text-slate-400" title={c.positions.join(", ")}>{c.positions.join(", ") || "—"}</div>
                    </th>))}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <Fragment key={g.group}>
                    <tr><td colSpan={d.columns.length + 1} className="sticky left-0 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{g.group}</td></tr>
                    {g.rows.map((t) => (
                      <tr key={t.task_id} className="group">
                        <th scope="row" className="sticky left-0 z-10 border-b border-slate-100 bg-white px-3 py-1.5 text-left font-normal group-hover:bg-slate-50">
                          {t.link_path ? <Link href={t.link_path} prefetch={false} className="hover:underline">{t.name}</Link> : t.name}
                          {t.warnings.length > 0 && <span title={t.warnings.join(" · ")} className="ml-1 cursor-help text-amber-600">⚠</span>}
                          {t.warnings.length > 0 && <span className="block text-[11px] text-amber-700">{t.warnings.join(" · ")}</span>}
                        </th>
                        {d.columns.map((c) => {
                          const code = t.cells[c.email] ?? "", key = `${t.task_id}|${c.email}`;
                          const cell = <span className={`inline-flex h-7 min-w-8 items-center justify-center rounded px-1 text-xs font-bold ${code ? RACI_CLS[code] : "text-slate-200"}`}>{code || "·"}</span>;
                          return (
                            <td key={c.email} className={`border-b border-slate-100 px-1 py-1 text-center ${c.email === d.me ? "bg-brand-50/50" : ""}`}>
                              {d.canEdit ? <button type="button" disabled={saving === key} onClick={() => void click(t, c)} aria-label={`${t.name} · ${c.nick}: ${code || "ว่าง"}`} className="rounded focus:outline-none focus:ring-2 focus:ring-brand-400">{cell}</button> : cell}
                            </td>);
                        })}
                      </tr>))}
                  </Fragment>))}
              </tbody>
            </table>
          </div>)}
        <p className="text-xs text-slate-500">หน้าอ้างอิง — ระบบยังไม่บังคับอะไร · กดชื่องานเพื่อไปหน้าที่ใช้ทำงานนั้น{d.canEdit ? " · ทุกการเปลี่ยนบันทึกในแท็บประวัติพร้อมวันที่มีผล" : " · แก้ได้เฉพาะผู้บริหาร"}</p>
      </>)}
    </div>
  );
}

/** รายการหน้าที่ (R / A) ของคนหนึ่ง — แท็บหน้าที่ในหน้าบุคคล + กล่องในหน้าประสิทธิภาพรายคน */
export type Duty = { task_id: string; group: string; name: string; link_path: string; code: string };
export function DutyList({ duties, empty = "ยังไม่มีงานที่เป็น R หรือ A" }: { duties: Duty[]; empty?: string }) {
  if (!duties.length) return <p className="text-sm text-slate-500">{empty}</p>;
  const groups = [...new Set(duties.map((x) => x.group))];
  return (
    <div className="space-y-2">
      {groups.map((g) => (
        <div key={g}>
          <div className="text-xs font-semibold text-slate-500">{g}</div>
          <ul className="space-y-1 text-sm">{duties.filter((x) => x.group === g).map((x) => (
            <li key={x.task_id} className="flex items-center gap-2">
              <span className={`inline-flex h-5 min-w-8 items-center justify-center rounded px-1 text-[11px] font-bold ${RACI_CLS[x.code]}`}>{x.code}</span>
              {x.link_path ? <Link href={x.link_path} prefetch={false} className="hover:underline">{x.name}</Link> : <span>{x.name}</span>}
            </li>))}</ul>
        </div>))}
    </div>
  );
}

export function DutyTab({ email }: { email: string }) {
  const [duties, setDuties] = useState<Duty[] | null>(null); const [err, setErr] = useState("");
  useEffect(() => { void (async () => { try { const r = await fetch(`/api/raci?user=${encodeURIComponent(email)}`, { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setDuties(j.duties); } catch (e) { setErr(e instanceof Error ? e.message : "โหลดไม่สำเร็จ"); } })(); }, [email]);
  if (err) return <p className="text-sm text-red-600">{err}</p>;
  if (!duties) return <p className="p-6 text-slate-500">กำลังโหลด…</p>;
  return (
    <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">งานที่ลงมือทำ (R) หรือรับผิดชอบผล (A)</h3><Link href="/raci" prefetch={false} className="text-xs text-brand-700 underline">ดูตารางทั้งทีม</Link></div>
      <DutyList duties={duties} />
    </section>
  );
}
