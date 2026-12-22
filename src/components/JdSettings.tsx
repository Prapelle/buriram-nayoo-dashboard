"use client";
import { LinkInput } from "@/components/LinkInput";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";
import { parseImport } from "@/lib/jd";
import { thMonth } from "@/lib/thdate";

/** ทีม → เช็กลิสต์ JD (ระบบทีม เฟส 2, Super Admin): แม่แบบ JD · นำเข้าจากข้อความ · แก้ข้อ · ผูกคน */
type Item = { item_id: string; section: string; text: string; baseline: boolean; sort_order: number; touched: boolean };
type Tpl = { jd_id: string; title: string; kind: string; position_key: string; version: number; active: boolean; source_link: string; touched: boolean; items: Item[] };
type AssignRow = { assign_id: string; user_email: string; name: string; jd_id: string; target_month: string; status: string };
type Data = { templates: Tpl[]; assignments: AssignRow[]; users: { email: string; name: string }[]; positions: string[] };
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const KIND: Record<string, string> = { current: "ตำแหน่งปัจจุบัน", promotion: "เลื่อนตำแหน่ง" };
const STATUS: Record<string, string> = { in_progress: "กำลังประเมิน", passed: "ผ่านแล้ว", closed: "ปิด" };
async function post(body: unknown) {
  const r = await fetch("/api/jd", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { fields: j.fields }); return j;
}

type FactReport = { dryRun: boolean; rows: { jd_key: string; title: string; action: "created" | "filled" | "replaced" | "skipped"; reason: string; total: number; baseline: number; people: string[]; newAssignments: string[] }[]; totals: { total: number; baseline: number; people: number; newAssignments: number; written: number }; raci: { rows: { kind: string; task: string; who: string; change: string; action: "apply" | "done" | "skipped"; reason: string }[]; changes: number } };
const RACI_ACT = { apply: "จะเปลี่ยน", done: "เรียบร้อยแล้ว", skipped: "ข้าม" } as const;
const FACT_LABEL = { created: "สร้างใหม่", filled: "เติมข้อ", replaced: "แทนข้อเดิม", skipped: "ข้าม" } as const;

export function JdSettings() {
  const [d, setD] = useState<Data | null>(null); const [msg, setMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string>(""); const [tplForm, setTplForm] = useState<Partial<Tpl> | null>(null);
  const [importText, setImportText] = useState(""); const [baseSec, setBaseSec] = useState<Record<string, boolean>>({}); const [showImport, setShowImport] = useState(false);
  const [editItem, setEditItem] = useState<Partial<Item> & { jd_id?: string } | null>(null);
  const [assignForm, setAssignForm] = useState({ user_email: "", target_month: "" });
  const [fact, setFact] = useState<FactReport | null>(null);
  const load = useCallback(async () => {
    try { const r = await fetch("/api/jd", { cache: "no-store" }); const j = await r.json(); if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`); setD(j); setSel((s) => s || j.templates[0]?.jd_id || ""); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<string | void>) => { setBusy(true); try { const m = await fn(); if (m) setMsg({ type: "ok", text: m }); await load(); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "ผิดพลาด" }); } finally { setBusy(false); } };

  const preview = useMemo(() => parseImport(importText), [importText]);
  useEffect(() => { setBaseSec((prev) => Object.fromEntries(preview.map((s) => [s.section, prev[s.section] ?? s.baseline]))); }, [preview]);

  if (!d) return <><Notice msg={msg} onClose={() => setMsg(null)} />{!msg && <p className="p-6 text-slate-500">กำลังโหลด…</p>}</>;
  const tpl = d.templates.find((x) => x.jd_id === sel);
  const assigns = d.assignments.filter((a) => a.jd_id === sel);
  const sections = tpl ? [...new Set(tpl.items.map((i) => i.section))] : [];

  return (
    <div className="space-y-4">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">JD<select value={sel} onChange={(x) => { setSel(x.target.value); setShowImport(false); setEditItem(null); }} className={`${inp} min-w-56`}>
          {d.templates.map((x) => <option key={x.jd_id} value={x.jd_id}>{x.title}{x.active ? "" : " (ปิดใช้)"} · {x.items.length} ข้อ</option>)}
        </select></label>
        <button type="button" onClick={() => setTplForm({ title: "", kind: "current", position_key: "", source_link: "", active: true })} className={btn.secondary}>＋ JD ใหม่</button>
        {tpl && <button type="button" onClick={() => setTplForm({ ...tpl })} className={btn.secondary}>✎ แก้ชื่อ / ประเภท</button>}
        <button type="button" disabled={busy} onClick={() => run(async () => { const r = await post({ action: "seed" }); return `ข้อมูลตั้งต้น: สร้าง JD ${r.templates} ชุด · ผูกคน ${r.assignments} รายการ${r.skipped.length ? ` · ข้าม ${r.skipped.join(", ")}` : ""}`; })}
          title="สร้าง JD เปล่า 10 ชุดตามชื่อ และผูก 12 คนตามตาราง (ทำซ้ำได้ ข้ามที่มีแล้ว)" className="text-sm text-brand-700 underline">สร้างข้อมูลตั้งต้น</button>
        <button type="button" disabled={busy} onClick={() => run(async () => { setFact(await post({ action: "seed_fact", dry_run: true })); })}
          title="ใส่ JD ทีม Fact digital จาก seed/jd (ดูผลก่อน แล้วค่อยยืนยัน · ทำซ้ำได้)" className="text-sm text-brand-700 underline">ใส่ JD ทีม Fact digital</button>
      </div>

      {fact && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">{fact.dryRun ? "ตัวอย่าง (ยังไม่ได้เขียน)" : "ใส่ JD ทีม Fact digital แล้ว"}</h2>
          <div className="overflow-x-auto"><table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1 pr-2">JD</th><th className="pr-2">ผล</th><th className="pr-2 text-right">ข้อ</th><th className="pr-2 text-right">baseline</th><th>ผูกกับ</th></tr></thead>
            <tbody>{fact.rows.map((r) => (
              <tr key={r.jd_key} className="border-t border-slate-100"><td className="py-1 pr-2">{r.title}</td><td className="pr-2 text-xs">{FACT_LABEL[r.action]} · {r.reason}</td><td className="pr-2 text-right">{r.total}</td><td className="pr-2 text-right">{r.baseline}</td>
                <td className="text-xs">{r.people.map((p) => r.newAssignments.includes(p) ? `${p} (ใหม่)` : p).join(", ")}</td></tr>))}
              <tr className="border-t border-slate-300 font-semibold"><td className="py-1">รวม</td><td /><td className="pr-2 text-right">{fact.totals.total}</td><td className="pr-2 text-right">{fact.totals.baseline}</td><td className="text-xs">{fact.totals.people} การผูก (ใหม่ {fact.totals.newAssignments})</td></tr>
            </tbody></table></div>
          <h3 className="pt-2 text-sm font-semibold">ปรับหน้าที่ของทีม (RACI) ให้ตรงกับ JD</h3>
          <ul className="space-y-0.5 text-sm">{fact.raci.rows.map((r, i) => (
            <li key={i}><span className={r.action === "skipped" ? "text-amber-700" : r.action === "done" ? "text-slate-400" : ""}>{fact.dryRun ? RACI_ACT[r.action] : r.action === "apply" ? "เปลี่ยนแล้ว" : RACI_ACT[r.action]}</span> · {r.task} · {r.kind === "cell" ? `${r.who} ${r.change}` : `${r.change} (${r.who})`}{r.reason ? <span className="text-xs text-slate-500"> — {r.reason}</span> : null}</li>))}</ul>
          <div className="flex gap-2">
            {fact.dryRun && (fact.totals.written > 0 || fact.totals.newAssignments > 0 || fact.raci.changes > 0) && <button type="button" disabled={busy} onClick={() => run(async () => { const r: FactReport = await post({ action: "seed_fact" }); setFact(r); return `ใส่ JD แล้ว ${r.totals.written} ชุด · ผูกคนใหม่ ${r.totals.newAssignments} รายการ · ปรับ RACI ${r.raci.changes} รายการ`; })} className={btn.primary}>ยืนยันใส่ JD</button>}
            {fact.dryRun && !fact.totals.written && !fact.totals.newAssignments && !fact.raci.changes && <span className="text-sm text-slate-500">ไม่มีอะไรต้องใส่ (ใส่ครบแล้ว)</span>}
            <button type="button" onClick={() => setFact(null)} className={btn.secondary}>ปิด</button>
          </div>
        </div>
      )}

      {tplForm && (
        <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">{tplForm.jd_id ? "แก้ JD" : "JD ใหม่"}</h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="text-sm">ชื่อ *<input value={tplForm.title ?? ""} maxLength={200} onChange={(x) => setTplForm({ ...tplForm, title: x.target.value })} className={inp} /></label>
            <label className="text-sm">ประเภท<select value={tplForm.kind} onChange={(x) => setTplForm({ ...tplForm, kind: x.target.value })} className={inp}><option value="current">ตำแหน่งปัจจุบัน</option><option value="promotion">เลื่อนตำแหน่ง</option></select></label>
            <label className="text-sm">ตำแหน่งในระบบ (ถ้ามี)<select value={tplForm.position_key ?? ""} onChange={(x) => setTplForm({ ...tplForm, position_key: x.target.value })} className={inp}><option value="">—</option>{d.positions.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className="text-sm">ลิงก์เอกสาร JD (Google Doc)<LinkInput value={tplForm.source_link ?? ""} onChange={(v) => setTplForm({ ...tplForm, source_link: v })} placeholder="https://docs.google.com/…" className={inp} /></label>
          </div>
          {tplForm.jd_id && <label className="inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={tplForm.active !== false} onChange={(x) => setTplForm({ ...tplForm, active: x.target.checked })} /> ใช้งานอยู่</label>}
          <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => run(async () => { const r = await post({ action: "template", ...tplForm }); setTplForm(null); setSel(r.jd_id); return "บันทึก JD แล้ว"; })} className={btn.primary}>บันทึก</button><button type="button" onClick={() => setTplForm(null)} className={btn.secondary}>ยกเลิก</button></div>
        </div>)}

      {!d.templates.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มี JD — กด “สร้างข้อมูลตั้งต้น” หรือ “＋ JD ใหม่”</p>}

      {tpl && (<>
        <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="text-lg font-semibold">{tpl.title}</h2>
            <span className="text-xs text-slate-500">{KIND[tpl.kind]} · ฉบับที่ {tpl.version} · {tpl.items.length} ข้อ{tpl.touched ? " · มีการประเมินแล้ว (แก้ข้อ = ขึ้นฉบับใหม่ ข้อเดิมเก็บไว้)" : ""}</span>
            {tpl.source_link && <a href={tpl.source_link} target="_blank" rel="noopener noreferrer" className="text-xs text-brand-700 underline">เอกสาร</a>}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setShowImport(!showImport)} className={btn.primary}>นำเข้าจากข้อความ</button>
            <button type="button" onClick={() => setEditItem({ jd_id: tpl.jd_id, section: sections[sections.length - 1] ?? "", text: "", baseline: false })} className={btn.secondary}>＋ เพิ่มทีละข้อ</button>
          </div>

          {showImport && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-600">วางเช็กลิสต์จาก Google Doc · บรรทัดละข้อ · บรรทัดขึ้นต้นด้วย <code>#</code> = section · รองรับ <code>- [ ] ข้อความ</code> · ข้อที่นำเข้าต่อท้ายข้อเดิม</p>
              <textarea value={importText} onChange={(x) => setImportText(x.target.value)} rows={10} placeholder={"# A. พื้นฐาน\n- [ ] วางแผน Content รายเดือนได้เอง\n- [ ] ตรวจงานทีมก่อนส่งลูกค้า\n\n# B. ขั้นถัดไป\n- [ ] คุมงบ Production"} className={`${inp} font-mono`} aria-label="ข้อความเช็กลิสต์" />
              {preview.length > 0 && (
                <div className="space-y-1 text-sm">
                  <div className="text-xs font-medium text-slate-500">ตัวอย่าง: {preview.reduce((n, s) => n + s.items.length, 0)} ข้อ · {preview.length} section</div>
                  {preview.map((s) => (
                    <div key={s.section} className="rounded border border-slate-200 bg-white p-2">
                      <div className="flex flex-wrap items-center gap-3"><span className="font-medium">{s.section || "(ไม่มี section)"}</span><span className="text-xs text-slate-500">{s.items.length} ข้อ</span>
                        <label className="inline-flex items-center gap-1 text-xs"><input type="checkbox" checked={!!baseSec[s.section]} onChange={(x) => setBaseSec({ ...baseSec, [s.section]: x.target.checked })} /> ทุกข้อใน section นี้เป็น baseline</label></div>
                      <ul className="ml-4 list-disc text-xs text-slate-600">{s.items.slice(0, 5).map((i, k) => <li key={k}>{i}</li>)}{s.items.length > 5 && <li>… อีก {s.items.length - 5} ข้อ</li>}</ul>
                    </div>))}
                </div>)}
              <div className="flex gap-2">
                <button type="button" disabled={busy || !preview.some((s) => s.items.length)} onClick={() => run(async () => { const r = await post({ action: "import", jd_id: tpl.jd_id, text: importText, baseline_sections: Object.entries(baseSec).filter(([, v]) => v).map(([k]) => k) }); setImportText(""); setShowImport(false); return `นำเข้า ${r.added} ข้อแล้ว`; })} className={btn.primary}>นำเข้า</button>
                <button type="button" onClick={() => setShowImport(false)} className={btn.secondary}>ปิด</button>
              </div>
            </div>)}

          {editItem && (
            <div className="space-y-2 rounded-lg bg-slate-50 p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
                <label className="text-xs">Section<input value={editItem.section ?? ""} list="jd-sections" onChange={(x) => setEditItem({ ...editItem, section: x.target.value })} className={inp} /></label>
                <label className="text-xs">ข้อความ *<input value={editItem.text ?? ""} maxLength={1000} onChange={(x) => setEditItem({ ...editItem, text: x.target.value })} className={inp} /></label>
              </div>
              <datalist id="jd-sections">{sections.map((s) => <option key={s} value={s} />)}</datalist>
              <label className="inline-flex items-center gap-1 text-xs"><input type="checkbox" checked={!!editItem.baseline} onChange={(x) => setEditItem({ ...editItem, baseline: x.target.checked })} /> baseline (ต้องผ่านก่อนเลื่อนตำแหน่ง)</label>
              {editItem.touched && <p className="text-xs text-amber-700">ข้อนี้มีการส่งหลักฐาน/ประเมินแล้ว — บันทึกจะสร้างข้อใหม่ (ฉบับถัดไป) ผลประเมินเดิมยังนับและแสดงว่าผ่านข้อความเดิม</p>}
              <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => run(async () => { const r = await post({ action: "item", ...editItem, jd_id: tpl.jd_id }); setEditItem(null); return r.versioned ? "บันทึกเป็นฉบับใหม่แล้ว (ข้อเดิมเก็บไว้)" : "บันทึกข้อแล้ว"; })} className={btn.primary}>บันทึก</button><button type="button" onClick={() => setEditItem(null)} className={btn.secondary}>ยกเลิก</button></div>
            </div>)}

          {!tpl.items.length && <p className="text-sm text-slate-500">ยังไม่มีข้อ — กด “นำเข้าจากข้อความ”</p>}
          {sections.map((s) => (
            <div key={s}>
              <h3 className="text-xs font-semibold text-slate-500">{s || "(ไม่มี section)"}</h3>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                {tpl.items.filter((i) => i.section === s).map((i) => (
                  <li key={i.item_id} className="flex flex-wrap items-center gap-2 px-3 py-1.5 text-sm">
                    <span className="flex-1">{i.baseline && <span className="mr-1 rounded bg-amber-50 px-1 text-[10px] font-semibold text-amber-800">baseline</span>}{i.text}</span>
                    {i.touched && <span className="text-[10px] text-slate-400">มีการประเมิน</span>}
                    <button type="button" onClick={() => setEditItem({ ...i })} className="text-xs text-brand-700 underline">แก้</button>
                    <button type="button" disabled={busy} onClick={() => window.confirm(`เอาข้อ "${i.text}" ออกจาก JD?${i.touched ? "\nผลประเมินเดิมยังเก็บไว้" : ""}`) && run(async () => { await post({ action: "item_remove", item_id: i.item_id }); return "เอาข้อออกแล้ว"; })} className="text-xs text-red-700 underline">เอาออก</button>
                  </li>))}
              </ul>
            </div>))}
        </section>

        <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="font-semibold">คนที่ผูกกับ JD นี้</h2>
          {!assigns.length && <p className="text-sm text-slate-500">ยังไม่ได้ผูกใคร</p>}
          <ul className="divide-y divide-slate-100 text-sm">
            {assigns.map((a) => (
              <li key={a.assign_id} className="flex flex-wrap items-center gap-2 py-1.5">
                <a href={`/people/${encodeURIComponent(a.user_email)}?tab=jd`} className="flex-1 font-medium hover:underline">{a.name}</a>
                <input type="month" defaultValue={a.target_month} aria-label={`เดือนเป้าหมาย ${a.name}`} onBlur={(x) => x.target.value !== a.target_month && run(async () => { await post({ action: "assign_update", assign_id: a.assign_id, target_month: x.target.value }); return `เดือนเป้าหมาย ${a.name}: ${x.target.value ? thMonth(x.target.value) : "ไม่มี"}`; })} className="rounded-md border border-slate-300 px-2 py-1 text-xs" />
                <select value={a.status} aria-label={`สถานะ ${a.name}`} onChange={(x) => run(async () => { await post({ action: "assign_update", assign_id: a.assign_id, status: x.target.value }); return `${a.name}: ${STATUS[x.target.value]}`; })} className="rounded-md border border-slate-300 px-2 py-1 text-xs">
                  {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </li>))}
          </ul>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs">คน<select value={assignForm.user_email} onChange={(x) => setAssignForm({ ...assignForm, user_email: x.target.value })} className={inp}><option value="">— เลือก —</option>{d.users.map((u) => <option key={u.email} value={u.email}>{u.name}</option>)}</select></label>
            <label className="text-xs">เดือนเป้าหมาย (ถ้ามี)<input type="month" value={assignForm.target_month} onChange={(x) => setAssignForm({ ...assignForm, target_month: x.target.value })} className={inp} /></label>
            <button type="button" disabled={busy || !assignForm.user_email} onClick={() => run(async () => { await post({ action: "assign", jd_id: tpl.jd_id, ...assignForm }); setAssignForm({ user_email: "", target_month: "" }); return "ผูก JD แล้ว"; })} className={btn.secondary}>ผูก JD</button>
          </div>
        </section>
      </>)}
    </div>
  );
}
