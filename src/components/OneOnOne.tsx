"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";
import { thDate, thDateTime, thMonth } from "@/lib/thdate";
import { AssessButtons, JD_STATUS } from "./JdTab";

/**
 * แท็บ 1:1 ในหน้าบุคคล (ระบบทีม เฟส 1, 10/12/2026)
 * - ไทม์ไลน์รายเดือน ใหม่สุดอยู่บน · กดเดือนเปิดบันทึก
 * - ผู้บริหาร: ฟอร์มเรียงตาม 15 นาที บันทึก draft อัตโนมัติระหว่างพิมพ์ · "บันทึกเสร็จ" เก็บ snapshot และแจ้งพนักงาน
 * - เจ้าตัว: อ่านฉบับที่เสร็จแล้ว · เพิ่มหัวข้อ · ติ๊กข้อตกลงของตัวเองว่าเสร็จ
 */
type Agreement = { agreement_id: string; what: string; due_date: string; share_to_team: boolean; status?: string; done_at?: string };
type Topic = { topic_id: string; month?: string; text: string; discussed: boolean; mine: boolean };
type KpiLine = { key: string; label: string; unit: string; actual: number | null; target: number | null; pct: number | null; missed: boolean };
type Kpi = { month: string; positions: { key: string; label: string; score: number | null; metrics: KpiLine[] }[]; overall: number | null; error?: string };
type OpenTask = { source: string; text: string; due: string; href: string };
type Rec = { oo_id: string; month: string; status: string; meeting_date: string; updated_at: string; hidden?: true; mood?: string; went_well?: string; to_improve?: string; blockers?: string; ideas?: string; kpi_snapshot?: Kpi | null; open_tasks_snapshot?: OpenTask[] | null };
type Timeline = { person: { email: string; name: string }; month: string; canEdit: boolean; isSelf: boolean; records: { month: string; status: string; meeting_date: string; visible: boolean; agreements: number }[]; topics: Topic[]; openAgreements: Agreement[] };
type JdPending = { assign_id: string; title: string; passed: number; total: number; baselineOk: boolean; items: { item_id: string; section: string; text: string; baseline: boolean; status: keyof typeof JD_STATUS; evidence: string }[] }[];
type Detail = { month: string; record: Rec | null; agreements: Agreement[]; topics: Topic[]; canEdit: boolean; live: null | { kpi: Kpi; openTasks: OpenTask[]; previousAgreements: Agreement[]; jdPending: JdPending } };
type Form = { meeting_date: string; mood: string; went_well: string; to_improve: string; blockers: string; ideas: string; agreements: Agreement[] };

const API = "/api/people/one-on-one";
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const MOODS = ["😞", "🙁", "😐", "🙂", "😄"];
async function api(url: string, body?: unknown) {
  const r = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { fields: j.fields as Record<string, string> | undefined });
  return j;
}
const fmt = (v: number | null, unit: string) => (v === null ? "—" : unit === "percent" ? `${v}%` : unit === "baht" ? `฿${v.toLocaleString("th-TH")}` : v.toLocaleString("th-TH"));
const blank = (): Agreement => ({ agreement_id: "", what: "", due_date: "", share_to_team: false });
const formOf = (d: Detail): Form => ({ meeting_date: d.record?.meeting_date ?? "", mood: d.record?.mood ?? "", went_well: d.record?.went_well ?? "", to_improve: d.record?.to_improve ?? "", blockers: d.record?.blockers ?? "", ideas: d.record?.ideas ?? "", agreements: d.agreements.map((a) => ({ ...a })) });

function KpiTable({ kpi }: { kpi: Kpi | null | undefined }) {
  if (!kpi) return <p className="text-sm text-slate-500">ไม่มีข้อมูล KPI</p>;
  if (kpi.error) return <p className="text-sm text-amber-700">{kpi.error}</p>;
  if (!kpi.positions.length) return <p className="text-sm text-slate-500">ไม่มีตำแหน่งที่วัด KPI (เดือน {thMonth(kpi.month)})</p>;
  return (
    <div className="space-y-2">
      <p className="text-xs text-slate-500">KPI เดือน {thMonth(kpi.month)}{kpi.overall !== null ? ` · คะแนนรวม ${kpi.overall}` : ""} · <span className="text-red-700">สีแดง = หลุดเป้า</span></p>
      {kpi.positions.map((p) => (
        <div key={p.key} className="overflow-x-auto rounded-lg border border-slate-200">
          <div className="bg-slate-50 px-3 py-1.5 text-xs font-medium">{p.label}{p.score !== null ? ` · คะแนน ${p.score}` : ""}</div>
          <table className="w-full text-sm"><tbody>
            {p.metrics.map((m) => (
              <tr key={m.key} className={`border-t border-slate-100 ${m.missed ? "bg-red-50 text-red-800" : ""}`}>
                <td className="px-3 py-1.5">{m.label}</td>
                <td className="whitespace-nowrap px-2 text-right">{fmt(m.actual, m.unit)} / {fmt(m.target, m.unit)}</td>
                <td className="whitespace-nowrap px-3 text-right font-medium">{m.pct === null ? "—" : `${m.pct}%`}{m.missed ? " ⚠" : ""}</td>
              </tr>))}
          </tbody></table>
        </div>))}
    </div>
  );
}
function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4"><h3 className="text-sm font-semibold"><span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-100 text-xs text-brand-800">{n}</span>{title}</h3>{children}</section>;
}
function TaskList({ items, empty }: { items: OpenTask[]; empty: string }) {
  if (!items.length) return <p className="text-sm text-slate-500">{empty}</p>;
  return <ul className="space-y-1 text-sm">{items.map((x, i) => <li key={i} className="flex gap-2"><span className="text-slate-400">•</span><a href={x.href} className="flex-1 hover:underline">{x.text}</a>{x.due && <span className="whitespace-nowrap text-xs text-slate-500">{x.source === "follow" ? "เลยกำหนดตั้งแต่ " : "กำหนด "}{thDate(x.due)}</span>}</li>)}</ul>;
}

export function OneOnOne({ email }: { email: string }) {
  const [tl, setTl] = useState<Timeline | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<"" | "saving" | "saved" | "error">("");
  const [savedAt, setSavedAt] = useState("");
  const [topic, setTopic] = useState("");
  const [newMonth, setNewMonth] = useState("");
  const dirty = useRef(false), saving = useRef(false), formRef = useRef<Form | null>(null), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  formRef.current = form;

  const loadTl = useCallback(async () => {
    try { const j: Timeline = await api(`${API}?user=${encodeURIComponent(email)}`); setTl(j); setNewMonth((m) => m || j.month); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); }
  }, [email]);
  const openMonth = useCallback(async (month: string) => {
    try {
      const d: Detail = await api(`${API}?user=${encodeURIComponent(email)}&month=${month}`);
      setDetail(d); setForm(d.canEdit && d.record ? formOf(d) : null); setErrs({}); setSaveState(""); dirty.current = false;
      try { const u = new URL(window.location.href); u.searchParams.set("month", month); window.history.replaceState(null, "", u); } catch { /* ไม่สำคัญ */ }
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "เปิดบันทึกไม่สำเร็จ" }); }
  }, [email]);
  useEffect(() => {
    void loadTl();
    try { const m = new URLSearchParams(window.location.search).get("month"); if (m) void openMonth(m); } catch { /* ไม่มี query */ }
  }, [loadTl, openMonth]);

  /** โหลดเฉพาะข้อมูลสด (ไม่แตะฟอร์มที่กำลังพิมพ์) */
  const refreshLive = async () => {
    if (!detail) return;
    try { const d: Detail = await api(`${API}?user=${encodeURIComponent(email)}&month=${detail.month}`); setDetail((p) => p && { ...p, live: d.live, topics: d.topics }); } catch { /* แสดงข้อมูลเดิม */ }
  };
  // บันทึก draft อัตโนมัติ: หยุดพิมพ์ 1.5 วินาที · ทำทีละครั้ง (ถ้ามีการแก้ระหว่างบันทึก จะบันทึกซ้ำต่อ)
  const autosave = useCallback(async () => {
    if (!detail || !formRef.current || saving.current) return;
    saving.current = true; dirty.current = false; setSaveState("saving");
    const sent = formRef.current;
    try {
      const r = await api(API, { action: "save", user: email, month: detail.month, data: sent });
      const ids: Agreement[] = r.agreements; let k = 0;
      setForm((f) => f && ({ ...f, agreements: f.agreements.map((a) => (a.what || a.due_date) && ids[k] ? { ...a, agreement_id: ids[k++].agreement_id, status: ids[k - 1].status } : a) }));
      setSaveState("saved"); setSavedAt(new Date().toISOString()); setErrs({});
    } catch (e) { setSaveState("error"); setErrs((e as { fields?: Record<string, string> }).fields ?? {}); }
    finally { saving.current = false; if (dirty.current) { timer.current = setTimeout(() => void autosave(), 800); } }
  }, [detail, email]);
  const edit = (patch: Partial<Form>) => {
    setForm((f) => f && { ...f, ...patch }); dirty.current = true;
    if (detail?.record?.status === "done") return; // ฉบับที่เสร็จแล้ว: กดบันทึกเอง (ไม่บันทึกอัตโนมัติ)
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void autosave(), 1500);
  };
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const setAg = (i: number, patch: Partial<Agreement>) => form && edit({ agreements: form.agreements.map((a, j) => (j === i ? { ...a, ...patch } : a)) });

  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } catch (e) { setErrs((e as { fields?: Record<string, string> }).fields ?? {}); setMsg({ type: "error", text: e instanceof Error ? e.message : "ผิดพลาด" }); } finally { setBusy(false); } };
  const create = () => run(async () => { await api(API, { action: "create", user: email, month: newMonth }); await loadTl(); await openMonth(newMonth); setMsg({ type: "ok", text: `เปิดบันทึก 1:1 เดือน ${thMonth(newMonth)} แล้ว` }); });
  const finish = (again: boolean) => form && detail && run(async () => {
    if (timer.current) clearTimeout(timer.current);
    await api(API, { action: "finish", user: email, month: detail.month, data: form });
    setMsg({ type: "ok", text: again ? "บันทึกการแก้ไขแล้ว" : "บันทึกเสร็จแล้ว · แจ้งพนักงานว่าบันทึกพร้อมให้ดู" });
    await Promise.all([loadTl(), openMonth(detail.month)]);
  });
  const cancelDraft = () => detail && window.confirm(`ยกเลิกร่างบันทึก 1:1 เดือน ${thMonth(detail.month)}?\nสิ่งที่พิมพ์ไว้และข้อตกลงในร่างจะถูกลบ (หัวข้ออยากคุยยังอยู่) · เปิดบันทึกเดือนนี้ใหม่ได้`) && run(async () => {
    if (timer.current) clearTimeout(timer.current);
    dirty.current = false;
    for (let i = 0; saving.current && i < 50; i++) await new Promise((r) => setTimeout(r, 100)); // รอบันทึกร่างที่ค้างอยู่ให้จบก่อน
    if (timer.current) clearTimeout(timer.current);
    await api(API, { action: "cancel_draft", user: email, month: detail.month });
    setDetail(null); setForm(null); setSaveState("");
    await loadTl();
    setMsg({ type: "ok", text: `ยกเลิกร่างบันทึก 1:1 เดือน ${thMonth(detail.month)} แล้ว` });
  });
  const addTopic = () => run(async () => { await api(API, { action: "topic", user: email, text: topic }); setTopic(""); await loadTl(); if (detail) await openMonth(detail.month); setMsg({ type: "ok", text: "เพิ่มหัวข้อแล้ว" }); });
  // ระหว่างแก้ฟอร์ม: โหลดเฉพาะข้อมูลสด ไม่ทับสิ่งที่กำลังพิมพ์
  const after = async () => { if (detail && form) await refreshLive(); else if (detail) await openMonth(detail.month); };
  const tick = (a: Agreement, status: string) => run(async () => { await api(API, { action: "agreement_status", agreement_id: a.agreement_id, status }); await loadTl(); await after(); });
  const discussed = (x: Topic, v: boolean) => run(async () => { await api(API, { action: "topic_discussed", topic_id: x.topic_id, discussed: v }); await after(); });
  const e = (k: string) => (errs[k] ? <span role="alert" className="mt-0.5 block text-xs font-medium text-red-600">⚠ {errs[k]}</span> : null);

  if (!tl) return <><Notice msg={msg} onClose={() => setMsg(null)} />{!msg && <p className="p-6 text-slate-500">กำลังโหลด…</p>}</>;
  const hasMonth = (m: string) => tl.records.some((r) => r.month === m);
  const topicsThisMonth = tl.topics.filter((x) => x.month === tl.month);

  // ── รายละเอียดบันทึก ──
  if (detail) {
    const rec = detail.record, live = detail.live, done = rec?.status === "done";
    const kpi = done ? rec?.kpi_snapshot : live?.kpi;
    return (
      <div className="space-y-3">
        <Notice msg={msg} onClose={() => setMsg(null)} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => { setDetail(null); setForm(null); void loadTl(); }} className="text-sm text-brand-700 underline">← ไทม์ไลน์ 1:1</button>
          <h2 className="text-lg font-semibold">1:1 เดือน {thMonth(detail.month)}</h2>
          {rec && <span className={`rounded-md px-2 py-0.5 text-xs ${done ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{done ? "บันทึกเสร็จแล้ว" : "ร่าง"}</span>}
          {form && saveState && <span className="text-xs text-slate-500" aria-live="polite">{saveState === "saving" ? "กำลังบันทึกร่าง…" : saveState === "saved" ? `บันทึกร่างแล้ว ${thDateTime(savedAt).slice(-5)}` : "บันทึกร่างไม่สำเร็จ — ตรวจช่องที่ระบุ"}</span>}
        </div>
        {!rec && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มีบันทึกเดือนนี้</p>}
        {rec?.hidden && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ผู้บริหารกำลังบันทึก — จะแจ้งเตือนเมื่อบันทึกพร้อมให้ดู</p>}

        {form ? (<>
          <Section n={1} title="ความรู้สึกโดยรวม">
            <div className="flex flex-wrap items-end gap-4">
              <div><div className="text-xs text-slate-500">ระดับ 1–5</div><div className="flex gap-1">{MOODS.map((m, i) => { const v = String(i + 1); return <button key={v} type="button" aria-pressed={form.mood === v} aria-label={`ความรู้สึก ${v}`} onClick={() => edit({ mood: form.mood === v ? "" : v })} className={`h-10 w-10 rounded-lg border text-xl ${form.mood === v ? "border-brand-600 bg-brand-50" : "border-slate-200"}`}>{m}</button>; })}</div>{e("mood")}</div>
              <label className="text-sm">วันที่คุย<input type="date" value={form.meeting_date} onChange={(x) => edit({ meeting_date: x.target.value })} className={inp} />{e("meeting_date")}</label>
            </div>
          </Section>
          <Section n={2} title="ตัวเลขเทียบเป้า (เดือนก่อน)"><KpiTable kpi={kpi} />{done && <p className="text-xs text-slate-400">ตัวเลข ณ วันที่บันทึกเสร็จ (ไม่เปลี่ยนตามการคำนวณใหม่)</p>}</Section>
          <Section n={3} title="ทำดี / ต้องปรับ">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-sm">ทำดี<textarea rows={4} value={form.went_well} onChange={(x) => edit({ went_well: x.target.value })} className={inp} />{e("went_well")}</label>
              <label className="text-sm">ต้องปรับ<textarea rows={4} value={form.to_improve} onChange={(x) => edit({ to_improve: x.target.value })} className={inp} />{e("to_improve")}</label>
            </div>
          </Section>
          <Section n={4} title="ปัญหา ไอเดีย และงานค้าง">
            <div className="grid gap-2 sm:grid-cols-2">
              <label className="text-sm">ปัญหา / สิ่งที่ติด<textarea rows={3} value={form.blockers} onChange={(x) => edit({ blockers: x.target.value })} className={inp} />{e("blockers")}</label>
              <label className="text-sm">ไอเดีย<textarea rows={3} value={form.ideas} onChange={(x) => edit({ ideas: x.target.value })} className={inp} />{e("ideas")}</label>
            </div>
            <div><div className="text-xs font-medium text-slate-500">หัวข้อที่เพิ่มไว้เดือนนี้</div>
              {detail.topics.length ? <ul className="space-y-1 text-sm">{detail.topics.map((x) => <li key={x.topic_id}><label className="inline-flex items-start gap-2"><input type="checkbox" checked={x.discussed} disabled={busy} onChange={(v) => discussed(x, v.target.checked)} className="mt-1" /><span className={x.discussed ? "text-slate-400 line-through" : ""}>{x.text}{x.mine && <span className="ml-1 text-xs text-brand-700">(พนักงานเพิ่ม)</span>}</span></label></li>)}</ul> : <p className="text-sm text-slate-500">ไม่มี</p>}</div>
            {done ? <div><div className="text-xs font-medium text-slate-500">งานค้าง ณ วันที่บันทึก</div><TaskList items={rec?.open_tasks_snapshot ?? []} empty="ไม่มี" /></div> : live && <>
              <div><div className="text-xs font-medium text-slate-500">งานค้าง (งานจากประชุม · งานต้องตามที่เลยกำหนด)</div><TaskList items={live.openTasks} empty="ไม่มีงานค้าง" /></div>
              <div><div className="text-xs font-medium text-slate-500">เช็กลิสต์ JD ที่ยังไม่ผ่าน (ประเมินได้เลย)</div>
                {live.jdPending.length ? live.jdPending.map((a) => (
                  <div key={a.assign_id} className="mt-1">
                    <div className="text-xs text-slate-600">{a.title} · ผ่าน {a.passed}/{a.total}{a.baselineOk ? " · ✓ พื้นฐานครบ" : ""}</div>
                    <ul className="space-y-1 text-sm">{a.items.map((i) => (
                      <li key={i.item_id} className="flex flex-wrap items-center gap-2 border-b border-slate-100 py-1">
                        <span className="flex-1">{i.baseline && <span className="mr-1 rounded bg-amber-50 px-1 text-[10px] font-semibold text-amber-800">พื้นฐาน</span>}{i.text}{i.evidence && <span className="block text-xs text-slate-500">หลักฐาน: {i.evidence}</span>}</span>
                        <span className={`rounded-md px-2 py-0.5 text-xs ${JD_STATUS[i.status].cls}`}>{JD_STATUS[i.status].text}</span>
                        <AssessButtons assignId={a.assign_id} itemId={i.item_id} busy={busy} onDone={async (m) => { setMsg({ type: "ok", text: m }); await refreshLive(); }} />
                      </li>))}</ul>
                  </div>)) : <p className="text-sm text-slate-500">ไม่มี (หรือยังไม่ได้ผูก JD)</p>}</div>
              <div><div className="text-xs font-medium text-slate-500">ข้อตกลงจาก 1:1 ครั้งก่อนที่ยังไม่เสร็จ</div>
                {live.previousAgreements.length ? <ul className="space-y-1 text-sm">{live.previousAgreements.map((a) => <li key={a.agreement_id} className="flex flex-wrap items-center gap-2"><span className="flex-1">{a.what}</span><span className="text-xs text-slate-500">{a.due_date ? thDate(a.due_date) : ""}</span><button type="button" disabled={busy} onClick={() => tick(a, "done")} className="rounded border border-emerald-300 px-2 text-xs text-emerald-700">เสร็จแล้ว</button><button type="button" disabled={busy} onClick={() => tick(a, "dropped")} className="rounded border border-slate-300 px-2 text-xs text-slate-600">ยกเลิก</button></li>)}</ul> : <p className="text-sm text-slate-500">ไม่มี</p>}</div>
            </>}
          </Section>
          <Section n={5} title="ข้อตกลง">
            {e("agreements")}
            {form.agreements.map((a, i) => (
              <div key={a.agreement_id || `new${i}`} className="grid gap-2 rounded-lg bg-slate-50 p-2 sm:grid-cols-[2fr_1fr_auto_auto] sm:items-end">
                <label className="text-xs">จะทำอะไร<input value={a.what} maxLength={500} onChange={(x) => setAg(i, { what: x.target.value })} className={inp} />{e(`agreements.${i}.what`)}</label>
                <label className="text-xs">เสร็จภายใน<input type="date" value={a.due_date} onChange={(x) => setAg(i, { due_date: x.target.value })} className={inp} />{e(`agreements.${i}.due_date`)}</label>
                <label className="inline-flex items-center gap-1 text-xs" title="ขึ้นหน้างานต้องตาม (แสดงแค่เนื้องานและวันเสร็จ)"><input type="checkbox" checked={a.share_to_team} onChange={(x) => setAg(i, { share_to_team: x.target.checked })} /> แชร์ให้คนตามงาน</label>
                <button type="button" onClick={() => edit({ agreements: form.agreements.filter((_, j) => j !== i) })} className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-700">ลบ</button>
                {a.status && a.status !== "open" && <span className="text-xs text-emerald-700 sm:col-span-4">สถานะ: {a.status === "done" ? "พนักงานติ๊กว่าเสร็จแล้ว" : "ยกเลิก"}</span>}
              </div>))}
            <button type="button" onClick={() => edit({ agreements: [...form.agreements, blank()] })} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">＋ เพิ่มข้อตกลง</button>
            <p className="text-xs text-slate-500">ไม่ติ๊ก "แชร์ให้คนตามงาน" = เห็นแค่ผู้บริหารกับพนักงาน · ติ๊ก = ขึ้นหน้างานต้องตามเมื่อเลยกำหนด (ไม่บอกว่ามาจาก 1:1) · แจ้งเตือนพนักงาน 3 วันก่อนครบกำหนด</p>
          </Section>
          <div className="flex flex-wrap gap-2">
            {done ? <button type="button" disabled={busy} onClick={() => finish(true)} className={btn.primary}>บันทึกการแก้ไข</button>
              : <><button type="button" disabled={busy} onClick={() => finish(false)} className={btn.primary}>✓ บันทึกเสร็จ (แจ้งพนักงาน)</button>
                <button type="button" disabled={busy} onClick={cancelDraft} className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700">ยกเลิกร่าง</button></>}
          </div>
        </>) : rec && !rec.hidden && (<>
          <Section n={1} title="ความรู้สึกโดยรวม"><p className="text-sm">{rec.mood ? `${MOODS[Number(rec.mood) - 1]} ${rec.mood}/5` : "—"}{rec.meeting_date ? ` · คุยวันที่ ${thDate(rec.meeting_date)}` : ""}</p></Section>
          <Section n={2} title="ตัวเลขเทียบเป้า (เดือนก่อน)"><KpiTable kpi={rec.kpi_snapshot} /></Section>
          <Section n={3} title="ทำดี / ต้องปรับ"><div className="grid gap-3 text-sm sm:grid-cols-2"><div><div className="text-xs text-slate-500">ทำดี</div><p className="whitespace-pre-wrap">{rec.went_well || "—"}</p></div><div><div className="text-xs text-slate-500">ต้องปรับ</div><p className="whitespace-pre-wrap">{rec.to_improve || "—"}</p></div></div></Section>
          <Section n={4} title="ปัญหา ไอเดีย และงานค้าง"><div className="grid gap-3 text-sm sm:grid-cols-2"><div><div className="text-xs text-slate-500">ปัญหา</div><p className="whitespace-pre-wrap">{rec.blockers || "—"}</p></div><div><div className="text-xs text-slate-500">ไอเดีย</div><p className="whitespace-pre-wrap">{rec.ideas || "—"}</p></div></div>
            <div><div className="text-xs text-slate-500">งานค้าง ณ วันที่คุย</div><TaskList items={rec.open_tasks_snapshot ?? []} empty="ไม่มี" /></div></Section>
          <Section n={5} title="ข้อตกลง">
            {detail.agreements.length ? <ul className="space-y-2 text-sm">{detail.agreements.map((a) => (
              <li key={a.agreement_id} className="flex items-start gap-2">
                <input type="checkbox" aria-label={`ทำเสร็จ: ${a.what}`} checked={a.status === "done"} disabled={busy || a.status === "dropped" || !tl.isSelf} onChange={(x) => tick(a, x.target.checked ? "done" : "open")} className="mt-1 h-4 w-4" />
                <span className={`flex-1 ${a.status !== "open" ? "text-slate-400 line-through" : ""}`}>{a.what}</span>
                <span className="whitespace-nowrap text-xs text-slate-500">{a.due_date ? `ภายใน ${thDate(a.due_date)}` : ""}</span>
              </li>))}</ul> : <p className="text-sm text-slate-500">ไม่มีข้อตกลง</p>}
          </Section>
        </>)}
      </div>
    );
  }

  // ── ไทม์ไลน์ ──
  return (
    <div className="space-y-4">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      {tl.canEdit && (
        <div className="flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-white p-3">
          <label className="text-sm">เดือน<input type="month" value={newMonth} onChange={(x) => setNewMonth(x.target.value)} className={inp} /></label>
          {hasMonth(newMonth) ? <button type="button" onClick={() => void openMonth(newMonth)} className={btn.secondary}>เปิดบันทึกเดือนนี้</button>
            : <button type="button" disabled={busy || !newMonth} onClick={create} className={btn.primary}>＋ เริ่มบันทึก 1:1</button>}
        </div>)}

      <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold">หัวข้อที่อยากคุยเดือน {thMonth(tl.month)}</h3>
        {topicsThisMonth.length ? <ul className="space-y-1 text-sm">{topicsThisMonth.map((x) => <li key={x.topic_id} className={x.discussed ? "text-slate-400 line-through" : ""}>• {x.text}</li>)}</ul> : <p className="text-sm text-slate-500">ยังไม่มีหัวข้อ</p>}
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={topic} onChange={(x) => setTopic(x.target.value)} maxLength={500} placeholder="เช่น อยากได้อุปกรณ์ / อยากลองงานใหม่ / ปัญหาที่ติดอยู่" className={inp} aria-label="หัวข้อใหม่" />
          <button type="button" disabled={busy || !topic.trim()} onClick={addTopic} className={`${btn.secondary} shrink-0 whitespace-nowrap`}>เพิ่มหัวข้อ</button>
        </div>
        <p className="text-xs text-slate-500">🔒 เห็นเฉพาะคุณและผู้บริหาร</p>
      </section>

      {tl.openAgreements.length > 0 && (
        <section className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="text-sm font-semibold">ข้อตกลงที่ยังไม่เสร็จ</h3>
          <ul className="space-y-2 text-sm">{tl.openAgreements.map((a) => (
            <li key={a.agreement_id} className="flex items-start gap-2">
              {(tl.isSelf || tl.canEdit) && <input type="checkbox" aria-label={`ทำเสร็จ: ${a.what}`} disabled={busy} onChange={() => tick(a, "done")} className="mt-1 h-4 w-4" />}
              <span className="flex-1">{a.what}</span><span className="whitespace-nowrap text-xs text-slate-500">{a.due_date ? `ภายใน ${thDate(a.due_date)}` : ""}</span>
            </li>))}</ul>
        </section>)}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">บันทึก 1:1</h3>
        {!tl.records.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มีบันทึก</p>}
        <ol className="relative space-y-2 border-l-2 border-slate-200 pl-4">
          {tl.records.map((r) => (
            <li key={r.month} className="relative">
              <span aria-hidden className={`absolute -left-[23px] top-4 h-3 w-3 rounded-full ${r.status === "done" ? "bg-emerald-500" : "bg-amber-400"}`} />
              <button type="button" onClick={() => void openMonth(r.month)} className="flex w-full flex-wrap items-baseline gap-x-3 rounded-xl border border-slate-200 bg-white p-3 text-left hover:bg-slate-50">
                <span className="font-semibold">{thMonth(r.month)}</span>
                <span className="text-xs text-slate-500">{r.meeting_date ? `คุยวันที่ ${thDate(r.meeting_date)}` : ""}</span>
                <span className="text-xs text-slate-500">{r.visible ? `ข้อตกลง ${r.agreements} ข้อ` : "กำลังบันทึก"}</span>
                <span className={`ml-auto rounded-md px-2 py-0.5 text-xs ${r.status === "done" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>{r.status === "done" ? "เสร็จ" : "ร่าง"}</span>
              </button>
            </li>))}
        </ol>
      </section>
    </div>
  );
}
