"use client";
import { useCallback, useEffect, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";

type P = { name: string; detail: string; group: string; developers: number; docs: number };
const GROUPS = ["Event", "Pure Product", "Production", "อื่นๆ"];
const GROUP_UNSET = "ยังไม่ระบุ";
type S = { product: string; content_count: number; report_days: number };
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const inpErr = "w-full rounded-md border border-red-500 bg-red-50 px-2 py-1.5 text-sm ring-1 ring-red-300";
const DETAIL_HINT = "เช่น\nสิ่งที่โครงการได้รับ\n- Content รวมโครงการที่เข้าแคมเปญ\n- โพสต์ลงเพจ 2 ครั้ง";
const btnDanger = "inline-flex h-8 items-center gap-2 rounded-lg border border-red-300 bg-white px-3 text-sm font-medium text-red-700 hover:bg-red-50";
async function api(url: string, init?: RequestInit) { const r = await fetch(url, { cache: "no-store", ...init }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error ?? "ผิดพลาด"), { fields: j.fields as Record<string, string> | undefined }); return j; }
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** Product: เพิ่ม · แก้ไข (เปลี่ยนชื่อ แก้ทุกที่ที่ใช้) · ลบ (ลบได้เมื่อไม่มีที่ใช้งานอยู่) */
export function ProductsManager({ canDelete, readOnly = false }: { canDelete: boolean; readOnly?: boolean }) {
  const [rows, setRows] = useState<P[] | null>(null); const [msg, setMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false);
  const [name, setName] = useState(""); const [detail, setDetail] = useState(""); const [edit, setEdit] = useState<{ from: string; name: string; detail: string } | null>(null); const [err, setErr] = useState("");
  const [group, setGroup] = useState(""); const [gErr, setGErr] = useState(""); const [onlyUnset, setOnlyUnset] = useState(false);
  const load = useCallback(async () => { try { setRows((await api("/api/account/products")).products); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); setRows([]); } }, []);
  const [sets, setSets] = useState<Record<string, { c: string; d: string }> | null>(null);
  const loadSets = useCallback(async () => { try { const r = await api("/api/content/products"); setSets(Object.fromEntries((r.settings as S[]).map((x) => [x.product, { c: x.content_count ? String(x.content_count) : "", d: x.report_days ? String(x.report_days) : "" }]))); } catch { setSets(null); } }, []);
  useEffect(() => { void load(); void loadSets(); }, [load, loadSets]);
  const saveSet = (p: string) => run(async () => { const v = sets?.[p] ?? { c: "", d: "" }; await api("/api/content/products", json("PUT", { product: p, content_count: v.c, report_days: v.d })); setMsg({ type: "ok", text: `บันทึกตั้งค่า Content ของ "${p}" แล้ว` }); await loadSets(); });
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErr(""); try { await fn(); } catch (x) { const er = x as Error & { fields?: Record<string, string> }; setErr(er.fields?.name ?? ""); setMsg({ type: "error", text: er.message }); } finally { setBusy(false); } };
  const add = () => run(async () => {
    if (!name.trim()) { setErr("ใส่ชื่อ Product เช่น Top ads"); setMsg({ type: "error", text: "ใส่ชื่อ Product ก่อน" }); return; }
    if (!group) { setGErr("เลือกกลุ่ม"); setMsg({ type: "error", text: "เลือกกลุ่มของ Product ก่อน (Event / Pure Product / Production / อื่นๆ)" }); return; }
    const r = await api("/api/account/products", json("POST", { name, detail, group })); setRows(r.products); setMsg({ type: "ok", text: `เพิ่ม Product "${name.trim()}" (กลุ่ม ${group}) แล้ว` }); setName(""); setDetail(""); setGroup("");
  });
  const rename = () => edit && run(async () => {
    if (!edit.name.trim()) { setErr("ใส่ชื่อ Product"); setMsg({ type: "error", text: "ใส่ชื่อ Product ก่อน" }); return; }
    const r = await api("/api/account/products", json("PATCH", { from: edit.from, name: edit.name, detail: edit.detail })); setRows(r.products); setEdit(null);
    setMsg({ type: "ok", text: r.updated ? `เปลี่ยนชื่อแล้ว และแก้ที่ใช้งานอยู่ ${r.updated} รายการ` : "บันทึกแล้ว" });
  });
  // ระบุกลุ่ม: บรรทัดในเอกสารเก่าของ Product นี้ที่ยังไม่มีกลุ่มได้กลุ่มนี้ด้วย (8/12/2026)
  const setGroupOf = (p: P, g: string) => g && g !== p.group && run(async () => {
    const r = await api("/api/account/products", json("PATCH", { from: p.name, group: g })); setRows(r.products);
    setMsg({ type: "ok", text: `"${p.name}" อยู่กลุ่ม ${g} แล้ว${r.filled ? ` · เติมกลุ่มให้บรรทัดในเอกสารเก่า ${r.filled} รายการ` : ""}` });
  });
  const unset = rows?.filter((p) => !p.group).length ?? 0;
  const shown = rows?.filter((p) => !onlyUnset || !p.group) ?? null;
  // ลบได้ทุกคน (ยกเว้น Observer) เฉพาะ Product ที่ไม่ได้ใช้อยู่ (7/12/2026)
  const inUse = (p: P) => Number(p.developers) > 0 || Number(p.docs) > 0;
  const delBtn = (p: P) => <button type="button" disabled={busy || inUse(p)} title={inUse(p) ? "ยังถูกใช้อยู่ที่ Developer / Home Builder หรือในเอกสาร — ลบไม่ได้" : undefined} onClick={() => remove(p)} className={`${btnDanger} disabled:opacity-40`}>🗑 ลบ</button>;
  const remove = (p: P) => { if (window.confirm(`ลบ Product "${p.name}" ?`)) void run(async () => { const r = await api("/api/account/products", json("DELETE", { name: p.name })); setRows(r.products); setMsg({ type: "ok", text: `ลบ "${p.name}" แล้ว` }); }); };
  return (
    <div className="space-y-3">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      {!readOnly && (
        <div className="flex flex-wrap items-start gap-2 rounded-xl border border-slate-200 bg-white p-4">
          <label className="min-w-64 flex-1 text-sm">เพิ่ม Product ใหม่<input value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") void add(); }} placeholder="เช่น Top ads, Super Topads, แพ็กเกจ STD" className={err && !edit ? inpErr : inp} />{err && !edit && <span role="alert" className="mt-0.5 block text-xs font-medium text-red-600">⚠ {err}</span>}</label>
          <label className="text-sm">กลุ่ม <span className="text-red-600">*</span><select value={group} onChange={(e) => { setGroup(e.target.value); setGErr(""); }} className={gErr ? inpErr : inp} aria-invalid={!!gErr}><option value="">— เลือกกลุ่ม —</option>{GROUPS.map((g) => <option key={g}>{g}</option>)}</select>{gErr && <span role="alert" className="mt-0.5 block text-xs font-medium text-red-600">⚠ {gErr}</span>}</label>
          <label className="block basis-full text-sm">รายละเอียด Product (ไม่บังคับ — เติมให้อัตโนมัติในใบเสนอราคาเมื่อเลือก Product นี้)<textarea value={detail} onChange={(e) => setDetail(e.target.value)} rows={4} maxLength={2000} placeholder={DETAIL_HINT} className={inp} /></label>
          <button type="button" disabled={busy} onClick={add} className={`${btn.primary} mt-5`}>＋ เพิ่ม</button>
        </div>)}
      {rows && rows.length > 0 && (
        <div className={`flex flex-wrap items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${unset ? "border-amber-300 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
          {unset ? <span>มี Product ที่ <b>{GROUP_UNSET}</b> กลุ่ม {unset} รายการ{readOnly ? "" : " — เลือกกลุ่มในตารางได้เลย (บันทึกทันที)"}</span> : <span>✓ ทุก Product ระบุกลุ่มแล้ว</span>}
          {(unset > 0 || onlyUnset) && <label className="ml-auto inline-flex items-center gap-1.5"><input type="checkbox" checked={onlyUnset} onChange={(e) => setOnlyUnset(e.target.checked)} /> แสดงเฉพาะที่{GROUP_UNSET}</label>}
        </div>)}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-600"><tr><th className="p-2">Product / รายละเอียด</th><th className="p-2">กลุ่ม</th><th className="text-right">ใช้ที่ Developer / Home Builder</th><th className="text-right">ใช้ในเอกสาร</th>{sets && <><th className="text-right">จำนวนโพสต์</th><th className="text-right">ติดตามผล (วัน)</th></>}<th /></tr></thead>
          <tbody>
            {rows === null && <tr><td colSpan={7} className="p-6 text-center text-slate-500">กำลังโหลด…</td></tr>}
            {shown?.map((p) => (
              <tr key={p.name} className="border-t border-slate-100">
                <td className="p-2">{edit?.from === p.name ? <><input value={edit.name} onChange={(e) => { setEdit({ ...edit, name: e.target.value }); setErr(""); }} onKeyDown={(e) => { if (e.key === "Enter") void rename(); }} className={err ? inpErr : inp} aria-label="ชื่อ Product" autoFocus />{err && <span role="alert" className="mt-0.5 block text-xs font-medium text-red-600">⚠ {err}</span>}
                  <textarea value={edit.detail} onChange={(e) => setEdit({ ...edit, detail: e.target.value })} rows={4} maxLength={2000} placeholder={DETAIL_HINT} aria-label={`รายละเอียด ${p.name}`} className={`${inp} mt-1`} /></>
                  : <><div className="font-medium">{p.name}</div>{p.detail && <div className="mt-0.5 whitespace-pre-line text-xs text-slate-600">{p.detail}</div>}</>}</td>
                <td className="p-2">{readOnly ? <span className={p.group ? "" : "text-amber-700"}>{p.group || GROUP_UNSET}</span>
                  : <select value={p.group} disabled={busy} onChange={(e) => setGroupOf(p, e.target.value)} aria-label={`กลุ่มของ ${p.name}`} className={`rounded-md border px-1.5 py-1 text-sm ${p.group ? "border-slate-300 bg-white" : "border-amber-400 bg-amber-50 text-amber-800"}`}>
                    {!p.group && <option value="">{GROUP_UNSET}</option>}{GROUPS.map((g) => <option key={g}>{g}</option>)}</select>}</td>
                <td className="text-right tabular-nums">{p.developers}</td><td className="text-right tabular-nums">{p.docs}</td>
                {sets && <>{(["c", "d"] as const).map((k) => <td key={k} className="p-1 text-right"><input inputMode="numeric" aria-label={`${k === "c" ? "จำนวนโพสต์" : "ติดตามผลกี่วัน"} ${p.name}`} value={sets[p.name]?.[k] ?? ""} onChange={(e) => setSets({ ...sets, [p.name]: { ...(sets[p.name] ?? { c: "", d: "" }), [k]: e.target.value } })} onBlur={() => { if (!readOnly) void saveSet(p.name); }} readOnly={readOnly} placeholder="0" className="w-16 rounded-md border border-slate-300 px-1.5 py-1 text-right text-sm" /></td>)}</>}
                <td className="whitespace-nowrap p-2 text-right">{readOnly ? (canDelete ? delBtn(p) : null) : (edit?.from === p.name
                  ? <><button type="button" disabled={busy} onClick={rename} className={`${btn.primary} !h-8 !px-3`}>บันทึก</button> <button type="button" disabled={busy} onClick={() => { setEdit(null); setErr(""); }} className={`${btn.secondary} !h-8 !px-3`}>ยกเลิก</button></>
                  : <><button type="button" disabled={busy} onClick={() => { setEdit({ from: p.name, name: p.name, detail: p.detail ?? "" }); setErr(""); }} className={`${btn.secondary} !h-8 !px-3`}>✎ แก้ไข</button> {canDelete && delBtn(p)}</>)}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">กลุ่ม = Event / Pure Product / Production / อื่นๆ (บังคับเลือกตอนเพิ่ม · อื่นๆ = ไม่คิดค่าคอม ไม่นับยอดอีเวนต์/GP) · บรรทัดในเอกสารเก็บกลุ่ม ณ วันที่ออกเอกสาร — เปลี่ยนกลุ่มทีหลังไม่กระทบเอกสารที่ออกแล้ว (ยกเว้นบรรทัดเก่าที่ยังไม่มีกลุ่ม จะได้กลุ่มตอนระบุครั้งแรก) · จำนวนโพสต์ = จำนวนการ์ด Content ที่สร้างให้อัตโนมัติเมื่อเปิด Job (0 = ไม่สร้าง) · ติดตามผล = กี่วันหลังเผยแพร่ถึงต้องทำรายงาน (บันทึกเมื่อออกจากช่อง) · เปลี่ยนชื่อ Product จะแก้ทุกที่ที่ใช้ชื่อเดิม (Developer / Home Builder, เอกสาร, งาน Production) · ลบได้เฉพาะ Admin และเฉพาะ Product ที่ยังไม่มีที่ใช้งาน</p>
    </div>
  );
}
