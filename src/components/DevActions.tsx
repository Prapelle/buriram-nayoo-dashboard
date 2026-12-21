"use client";
import { useState } from "react";
import { DateInput } from "@/components/DateInput";
import { categoryOf, CONTACT_METHODS, PRODUCT_CATEGORIES, productState, type Dev, type DevKind, type DevProduct } from "@/lib/developers";
import { thDate } from "@/lib/thdate";

/**
 * Product + บันทึกการติดต่อ บนบอร์ด Sale developer / Sale home builder (12/12/2026) — ไม่ต้องไปหน้า Developer
 * ใช้ API เดิม (/api/developers): action product / contact / product_type · DELETE product_id
 */
type Contact = Record<string, string>;
const dmy = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}/.test(s) ? thDate(s) : "");
const thb = (n: number) => `฿${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
const emptyProd = (): DevProduct => ({ category: "Product", product: "", start_date: "", end_date: "", price_thb: "", notes: "" });

export function DevActions({ dev, kind, products, contacts, productTypes, today, readOnly, canDelete, onChanged, onMsg }: {
  dev: Dev; kind: DevKind; products: DevProduct[]; contacts: Contact[]; productTypes: string[]; today: string; readOnly: boolean; canDelete: boolean;
  onChanged: () => Promise<void>; onMsg: (m: { type: "ok" | "error"; text: string }) => void;
}) {
  const [prod, setProd] = useState<DevProduct | null>(null); const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false);
  const [method, setMethod] = useState<string | null>(null); const [newType, setNewType] = useState(""); const [newGroup, setNewGroup] = useState("");
  async function call(method: string, body: object) {
    const r = await fetch("/api/developers", { method, headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, kind }) });
    const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error ?? "เกิดข้อผิดพลาด"), { j }); return j;
  }
  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { setErrs((e as { j?: { fields?: Record<string, string> } }).j?.fields ?? {}); onMsg({ type: "error", text: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }); } finally { setBusy(false); } };
  const saveProd = () => prod && run(async () => {
    setErrs({}); const j = await call("POST", { action: "product", ...prod, developer_id: dev.developer_id, updated_at_seen: prod.updated_at });
    setProd(null); await onChanged(); onMsg({ type: "ok", text: `บันทึก ${j.product.product} แล้ว · Status ตอนนี้: ${j.dev.status}` });
  });
  const delProd = (p: DevProduct) => { if (window.confirm(`ลบ ${p.product} (${dmy(p.start_date)}–${dmy(p.end_date)}) ?`)) void run(async () => { await call("DELETE", { product_id: p.product_id }); await onChanged(); onMsg({ type: "ok", text: `ลบ ${p.product} แล้ว` }); }); };
  const addType = () => run(async () => { const j = await call("POST", { action: "product_type", name: newType, group: newGroup }); onMsg({ type: "ok", text: j.added ? `เพิ่ม Product "${newType.trim()}" แล้ว` : "มี Product นี้อยู่แล้ว" }); setProd((p) => (p ? { ...p, product: newType.trim() } : p)); setNewType(""); setNewGroup(""); await onChanged(); });
  const logContact = () => method && run(async () => {
    await call("POST", { action: "contact", developer_id: dev.developer_id, method, contacted_at: today, updated_at_seen: dev.updated_at });
    setMethod(null); await onChanged(); onMsg({ type: "ok", text: `บันทึกการติดต่อ (${method}) แล้ว · ติดต่อล่าสุด = วันนี้` });
  });
  const inp = (k: string) => `w-full rounded-md border px-2 py-1.5 text-sm ${errs[k] ? "border-red-500 bg-red-50" : "border-slate-300"}`;
  const cur = products.filter((p) => productState(p, today) !== "expired").sort((a, b) => a.end_date.localeCompare(b.end_date));
  const old = products.filter((p) => productState(p, today) === "expired").sort((a, b) => b.end_date.localeCompare(a.end_date));
  const hist = [...contacts].sort((a, b) => (b.contacted_at + b.created_at).localeCompare(a.contacted_at + a.created_at));
  const line = (p: DevProduct, past = false) => (
    <li key={p.product_id} className="flex flex-wrap items-center gap-x-3 border-b border-slate-100 py-1.5 text-sm">
      <span className="rounded bg-brand-50 px-1.5 text-xs text-brand-800">{categoryOf(p)}</span><b>{p.product}</b><span>{dmy(p.start_date)} – {dmy(p.end_date)}</span>{p.price_thb && <span className="tabular-nums">{thb(Number(p.price_thb))}</span>}
      {!past && <span className={`rounded px-1.5 text-xs ${productState(p, today) === "future" ? "bg-slate-100" : "bg-green-100"}`}>{productState(p, today) === "future" ? "ยังไม่เริ่ม" : `เหลือ ${Math.round((Date.parse(p.end_date) - Date.parse(today)) / 864e5)} วัน`}</span>}
      {p.notes && <span className="text-xs text-slate-500">{p.notes}</span>}
      {!readOnly && <span className="ml-auto flex gap-3 text-xs"><button type="button" disabled={busy} onClick={() => { setProd({ ...p }); setErrs({}); }} className="underline">แก้ไข</button>{canDelete && <button type="button" disabled={busy} onClick={() => delProd(p)} className="text-red-700 underline">ลบ</button>}</span>}
    </li>);
  return (
    <div className="space-y-4">
      {/* บันทึกการติดต่อ */}
      <div className="space-y-2 rounded-lg border border-slate-200 p-3">
        <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">บันทึกการติดต่อ</h3>
          {!readOnly && method === null && <button type="button" disabled={busy} onClick={() => setMethod(dev.last_contact_method || CONTACT_METHODS[0])} className="ml-auto h-8 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium hover:bg-slate-50">＋ บันทึกการติดต่อวันนี้</button>}</div>
        {method !== null && <div className="flex flex-wrap items-center gap-2 rounded-md bg-slate-50 p-2 text-sm">ติดต่อวันนี้ด้วย
          {CONTACT_METHODS.map((m) => <label key={m} className={`cursor-pointer rounded-lg border px-3 py-1 ${method === m ? "border-brand-600 bg-brand-50 font-semibold" : "border-slate-300 bg-white"}`}><input type="radio" className="sr-only" checked={method === m} onChange={() => setMethod(m)} />{m}</label>)}
          <button type="button" disabled={busy} onClick={logContact} className="rounded-lg bg-brand-600 px-3 py-1 text-white disabled:opacity-40">บันทึก</button><button type="button" onClick={() => setMethod(null)} className="underline">ยกเลิก</button>
          <span className="basis-full text-xs text-slate-500">ติดต่อล่าสุด = วันนี้ · ถ้านัดครั้งถัดไปเลยมาแล้ว ระบบเลื่อนให้อีก 30 วัน (แก้ได้ที่ แก้ไข)</span></div>}
        {hist.length ? <ul className="max-h-40 space-y-0.5 overflow-y-auto text-xs text-slate-600">{hist.map((c) => <li key={c.contact_id}>{dmy(c.contacted_at)} · {c.method}{c.staff ? ` · ${c.staff}` : ""}{c.note ? ` · ${c.note}` : ""}</li>)}</ul> : <p className="text-xs text-slate-400">ยังไม่มีประวัติการติดต่อ</p>}
      </div>
      {/* Product */}
      <div className="space-y-2 rounded-lg border border-slate-200 p-3">
        <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Product ที่ใช้อยู่</h3>{!prod && !readOnly && <button type="button" onClick={() => { setProd(emptyProd()); setErrs({}); }} className="rounded-lg bg-brand-600 px-3 py-1 text-xs text-white">＋ เพิ่ม Product</button>}</div>
        {cur.length ? <ul>{cur.map((p) => line(p))}</ul> : <p className="text-sm text-slate-500">ยังไม่มี Product ที่ใช้อยู่</p>}
        {old.length > 0 && <details><summary className="cursor-pointer text-xs text-slate-500">Product ที่เคยใช้ ({old.length})</summary><ul className="text-slate-600">{old.map((p) => line(p, true))}</ul></details>}
        {prod && !readOnly && (
          <div className="space-y-2 rounded-md bg-slate-50 p-3">
            <div className="grid gap-2 sm:grid-cols-3">
              <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">ประเภท *</span><select aria-label="ประเภท" value={prod.category || "Product"} onChange={(e) => setProd({ ...prod, category: e.target.value })} className={inp("category")}>{PRODUCT_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">Product *</span><select aria-label="Product" value={prod.product} onChange={(e) => setProd({ ...prod, product: e.target.value })} className={inp("product")}><option value="">— เลือก —</option>{productTypes.map((t) => <option key={t}>{t}</option>)}</select></label>
              <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">ราคา (บาท)</span><input inputMode="decimal" aria-label="ราคา (บาท)" value={prod.price_thb} onChange={(e) => setProd({ ...prod, price_thb: e.target.value })} className={inp("price_thb")} /></label>
              <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">วันเริ่ม *</span><DateInput aria-label="วันเริ่ม" value={prod.start_date} onChange={(e) => setProd({ ...prod, start_date: e.target.value })} className={inp("start_date")} /></label>
              <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">วันหมดอายุ *</span><DateInput aria-label="วันหมดอายุ" value={prod.end_date} onChange={(e) => setProd({ ...prod, end_date: e.target.value })} className={inp("end_date")} /></label>
              <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">หมายเหตุ</span><input aria-label="หมายเหตุ Product" value={prod.notes} onChange={(e) => setProd({ ...prod, notes: e.target.value })} className={inp("notes")} /></label>
            </div>
            {Object.values(errs).length > 0 && <p className="text-xs text-red-600">{Object.values(errs).join(" · ")}</p>}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <button type="button" onClick={saveProd} disabled={busy} className="rounded-lg bg-brand-600 px-4 py-1.5 text-white disabled:opacity-40">บันทึก Product</button><button type="button" onClick={() => setProd(null)} className="underline">ยกเลิก</button>
              <span className="ml-auto flex items-center gap-1"><input aria-label="ชื่อ Product ใหม่" value={newType} onChange={(e) => setNewType(e.target.value)} placeholder="ชนิด Product ใหม่" className="w-36 rounded-md border border-slate-300 px-2 py-1 text-xs" /><select aria-label="กลุ่มของ Product ใหม่" value={newGroup} onChange={(e) => setNewGroup(e.target.value)} className="rounded-md border border-slate-300 px-1 py-1 text-xs"><option value="">กลุ่ม…</option><option>Event</option><option>Pure Product</option><option>Production</option><option>อื่นๆ</option></select><button type="button" onClick={addType} disabled={busy || !newType.trim() || !newGroup} title={!newGroup ? "เลือกกลุ่มของ Product ก่อน" : undefined} className="rounded-md border border-slate-300 px-2 py-1 text-xs disabled:opacity-40">＋ เพิ่มชนิด</button></span>
            </div>
            <p className="text-xs text-slate-500">Product ที่เริ่มแล้ว → Status เป็น กำลังใช้ Product (เหลือ ≤ 30 วัน = ใกล้หมดสัญญา) · หมดอายุทุกตัว → กลับไป เข้าร่วมแล้ว · ยังไม่ถึงวันเริ่ม → คงที่ ปิดการขาย</p>
          </div>)}
      </div>
    </div>
  );
}
