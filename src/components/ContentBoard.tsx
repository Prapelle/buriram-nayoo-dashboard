"use client";
import { LinkInput } from "@/components/LinkInput";
import { FollowButton } from "@/components/FollowButton";
import { ART_DUTIES, ART_STAGE } from "@/lib/notify";
import { useAutoRefresh } from "@/lib/use-auto-refresh";
import { Skeleton } from "@/components/Skeleton";
import { Notice, type Msg } from "@/components/Toast";
import { BoardScroller, BoardTabs, byDate } from "@/components/Board";
import { ContentCalendar } from "@/components/ContentCalendar";
import { useCalendarExtras } from "@/components/CompanyCalendar";
import { CardComments } from "@/components/CardComments";
import { ContentArchive } from "@/components/ContentArchive";
import { btn } from "@/components/PageHeader";
import { thDate, thDateTime } from "@/lib/thdate";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CONTENT_TYPES, DUTIES, PROD_STAGES, REPORT_STAGES, SALES_GOALS, archivable, isReportStage } from "@/lib/content";

type Member = { email: string; name: string; duty: string; is_main: boolean };
type Wait = { open: { kind: string; since: string; days: number } | null; alert: boolean; prod_days: number; report_days: number; planned_eff: string; report_due_eff: string };
type Card = Record<string, string> & { due: "none" | "upcoming" | "due" | "overdue"; members: Member[]; wait: Wait; comment_count?: number };
type Board = { waitKinds: string[]; cards: Card[]; today: string; products: string[]; users: { email: string; name: string }[]; customers: { developer_id: string; name: string }[]; settings: { product: string; content_count: number; report_days: number }[]; plans?: { plan_id: string; name: string }[] };
type Metrics = { scope: "lifetime" | "daily" | "none"; as_of: string; permalink: string; views: number; reach: number; reactions: number; comments: number; shares: number; link_clicks: number; total_clicks: number };
type Hist = { from_stage: string; to_stage: string; actor_name: string; at: string; note: string };

const HEAD: Record<string, string> = { IDEA: "bg-slate-200", "CONTENT PLANS": "bg-sky-200", "ART WORK / VIDEO": "bg-violet-200", "เสร็จ ART / VIDEO": "bg-indigo-200", REVIEW: "bg-amber-200", SCHEDULED: "bg-yellow-200", PUBLISHED: "bg-green-200",
  "รอครบเพื่อทำรายงาน": "bg-orange-200", "กำลังทำรายงาน": "bg-rose-200", "รายงานเสร็จแล้ว": "bg-teal-200", "ส่งให้ลูกค้าแล้ว": "bg-emerald-300" };
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const dmy = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? thDate(iso) : "");
const STAGES = [...PROD_STAGES, ...REPORT_STAGES] as string[];

async function api(url: string, init?: RequestInit) {
  const r = await fetch(url, { cache: "no-store", ...init }); const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { fields: j.fields as Record<string, string> | undefined, code: j.code as string | undefined });
  return j;
}
const send = (method: string, body: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

/** canComment = เขียนความคิดเห็นได้ (ทุก Role ยกเว้น Observer) · canModerate = ลบความคิดเห็นของคนอื่นได้ (Super Admin / Admin) */
/** กรอบการ์ด: งานขาย = แดง · CRC = น้ำเงิน */
export const tagBorder = (c: Record<string, unknown>) => (c.crc_tag === "TRUE" ? "border-2 border-blue-600" : c.sales_tag === "TRUE" ? "border-2 border-red-500" : "border border-slate-200");
export function ContentBoard({ canDelete, readOnly = false, me = "", canComment = false, canModerate = false }: { canDelete: boolean; readOnly?: boolean; me?: string; canComment?: boolean; canModerate?: boolean }) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [b, setB] = useState<Board | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [q, setQ] = useState(""); const [who, setWho] = useState(""); const [cust, setCust] = useState(""); const [salesOnly, setSalesOnly] = useState(false); const [crcOnly, setCrcOnly] = useState(false);
  const [stageF, setStageF] = useState(""); // ปฏิทิน: กรองตามสถานะงาน (3/12/2026) · "__open" = ยังไม่ลง (ก่อน PUBLISHED)
  const [tab, setTab] = useState(""); const [dragId, setDragId] = useState(""); const [over, setOver] = useState("");
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [edit, setEdit] = useState<Card | "new" | null>(null);
  // กดการ์ด = เปิดหน้าแก้ไขเลย (22/12/2026) · ดูอย่างเดียว → หน้าดูการ์ด · ลิงก์จากการแจ้งเตือน (?card=) ยังเปิดหน้าดู (ความคิดเห็น)
  const openCard = (c: Card) => { if (readOnly) setViewId(c.card_id); else setEdit(c); };
  const [newDay, setNewDay] = useState(""); // เพิ่มจากปฏิทิน → วันลงเริ่มต้น
  const [viewId, setViewId] = useState(""); // หน้าดูการ์ด (11/11/2026) · ข้อมูลอัปเดตตามบอร์ดที่โหลดใหม่
  // มุมมอง บอร์ด / ปฏิทิน (10/11/2026) · จำใน URL (?view=calendar) ให้บุ๊กมาร์ก/รีเฟรชแล้วอยู่หน้าเดิม
  // + คลังงาน (30/11/2026)
  const [view, setView] = useState<"board" | "calendar" | "archive">("board");
  // ปฏิทินบริษัท (เฟส 5A): โน้ต To-do (ตารางเดียวกับ /calendar) + "แสดงนัดหมาย" ที่ฉันถูกแท็ก — จำค่าในเบราว์เซอร์
  const [showEvents, setShowEvents] = useState(false);
  useEffect(() => { try { setShowEvents(localStorage.getItem("prodcal.events") === "1"); } catch { /* ไม่มี storage */ } }, []);
  const cal = useCalendarExtras(showEvents);
  useEffect(() => { const v = new URLSearchParams(window.location.search).get("view"); if (v === "calendar" || v === "archive") setView(v); }, []);
  const [archCard, setArchCard] = useState<Card | null>(null); const [archKey, setArchKey] = useState(0);
  const openArchived = useCallback(async (id: string) => {
    try { const j = await api(`/api/content/archive?id=${encodeURIComponent(id)}`); setArchCard(j.card); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "เปิดการ์ดไม่สำเร็จ" }); }
  }, []);
  async function archiveAct(c: Card, action: "archive" | "restore") {
    setBusy((s) => new Set(s).add(c.card_id));
    try {
      await api("/api/content/archive", send("POST", { action, card_id: c.card_id }));
      setViewId(""); setArchCard(null); setArchKey((k) => k + 1);
      setMsg({ type: "ok", text: action === "archive" ? `${c.card_code} ย้ายเข้าคลังงานแล้ว` : `${c.card_code} นำกลับบอร์ดแล้ว` }); await load(true);
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "ไม่สำเร็จ" }); }
    finally { setBusy((s) => { const n = new Set(s); n.delete(c.card_id); return n; }); }
  }
  const pickView = (v: "board" | "calendar" | "archive") => {
    setView(v);
    try { const u = new URL(window.location.href); if (v !== "board") u.searchParams.set("view", v); else u.searchParams.delete("view"); window.history.replaceState(null, "", u); } catch { /* */ }
  };
  const [matching, setMatching] = useState(false);
  async function matchFb() {
    setMatching(true); setMsg(null);
    try { const r = await api("/api/content/match", { method: "POST" }); setMsg({ type: "ok", text: r.matched ? `จับคู่โพสต์ Facebook ได้ ${r.matched} การ์ด (จาก ${r.checked} ที่ยังไม่มี Post ID)` : r.checked ? `ยังจับคู่ไม่ได้ (${r.checked} การ์ดที่ยังไม่มี Post ID — ต้องนำเข้าสถิติโพสต์ก่อน และชื่อ Content ต้องคล้ายข้อความโพสต์ในวันเดียวกัน) · ใส่ Post ID เองที่การ์ดได้` : "ไม่มีการ์ดที่รอจับคู่ (ต้องมีวันกำหนด/เผยแพร่ และยังไม่มี Post ID)" }); await load(true); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "จับคู่ไม่สำเร็จ" }); } finally { setMatching(false); }
  }

  const load = useCallback(async (silent = false) => {
    try { setB(await api("/api/content")); setState("ok"); }
    catch (e) { if (silent) return; setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); setState("error"); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  // เปิดการ์ดจากลิงก์แจ้งเตือน (?card=<id>) ครั้งเดียวเมื่อโหลดบอร์ดแล้ว (20/11/2026)
  const [cardParam, setCardParam] = useState<string | null>(null);
  useEffect(() => { setCardParam(new URLSearchParams(window.location.search).get("card")); }, []);
  useEffect(() => {
    if (!cardParam || !b) return;
    if (b.cards.some((x) => x.card_id === cardParam)) setViewId(cardParam); else void openArchived(cardParam); // ไม่อยู่บนบอร์ด → อาจอยู่ในคลังงาน
    setCardParam(null);
    try { const u = new URL(window.location.href); u.searchParams.delete("card"); window.history.replaceState(null, "", u); } catch { /* */ }
  }, [cardParam, b]);
  async function claim(c: Card, duty: string) {
    setBusy((x) => new Set(x).add(c.card_id));
    try { await api("/api/content", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "claim", card_id: c.card_id, duty }) }); setMsg({ type: "ok", text: `รับงาน ${c.card_code} แล้ว (${duty})` }); await load(true); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "รับงานไม่สำเร็จ" }); }
    finally { setBusy((x) => { const n = new Set(x); n.delete(c.card_id); return n; }); }
  }
  useAutoRefresh(() => load(true), busy.size > 0 || !!dragId || edit !== null);

  const shown = useMemo(() => (b?.cards ?? []).filter((c) =>
    (!salesOnly || c.sales_tag === "TRUE") && (!crcOnly || c.crc_tag === "TRUE") && (!cust || c.developer_id === cust) && (!who || c.members.some((m) => m.email === who)) &&
    (!q || `${c.title} ${c.card_code} ${c.customer_name} ${c.product}`.toLowerCase().includes(q.toLowerCase()))), [b, q, who, cust, salesOnly, crcOnly]);
  const cols = useMemo(() => { const m: Record<string, Card[]> = Object.fromEntries(STAGES.map((s) => [s, []])); for (const c of shown) (m[c.stage] ?? (m[c.stage] = [])).push(c);
    // วันใกล้ถึงอยู่บน: ช่วงรายงาน = วันครบกำหนดรายงาน · ช่วงผลิต = วันลง (รวมที่เลื่อนเพราะรอลูกค้า)
    for (const k of Object.keys(m)) m[k] = byDate(m[k], (c) => (isReportStage(c.stage) ? c.wait.report_due_eff || c.report_due_date : c.wait.planned_eff || c.planned_date));
    return m; }, [shown]);
  const active = STAGES.includes(tab) ? tab : STAGES[0];

  async function move(id: string, to: string) {
    const c = b?.cards.find((x) => x.card_id === id);
    if (!c || busy.has(id) || c.stage === to) return;
    setBusy((s) => new Set(s).add(id)); setMsg(null);
    try {
      const r = await api("/api/content", send("PATCH", { card_id: id, stage: to, updated_at_seen: c.updated_at }));
      setMsg({ type: "ok", text: r.auto ? `${c.card_code}: เผยแพร่แล้ว → ${r.stage}` : `${c.card_code}: ${c.stage} → ${r.stage}` });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "ย้ายไม่สำเร็จ" }); }
    finally { setBusy((s) => { const n = new Set(s); n.delete(id); return n; }); await load(true); }
  }

  async function reschedule(c: Card, day: string) {
    if (busy.has(c.card_id)) return;
    setBusy((s) => new Set(s).add(c.card_id)); setMsg(null);
    try {
      const r = await api("/api/content", send("PATCH", { card_id: c.card_id, planned_day: day, updated_at_seen: c.updated_at }));
      setMsg({ type: "ok", text: `${c.card_code}: เลื่อนวันลงเป็น ${dmy(r.planned_eff || day)}${r.planned_date !== day ? ` (ตั้งวันลง ${dmy(r.planned_date)} + วันที่รอลูกค้า)` : ""}` });
    } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "เลื่อนวันไม่สำเร็จ" }); }
    finally { setBusy((s) => { const n = new Set(s); n.delete(c.card_id); return n; }); await load(true); }
  }

  const chip = (c: Card) => {
    return (
      <>
        <div className="font-medium leading-snug">{c.title}</div>
        <div className="mt-0.5 text-xs text-slate-500">{[c.customer_name, c.product].filter(Boolean).join(" · ") || <span className="text-slate-300">—</span>}</div>
        <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
          {c.sales_tag === "TRUE" && <span className="rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-700">งานขาย</span>}
          {c.crc_tag === "TRUE" && <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700">CRC</span>}
          {c.content_type && <span className="rounded bg-slate-100 px-1.5 py-0.5">{c.content_type}</span>}
          {c.sales_tag === "TRUE" && c.sales_goal && <span className="rounded bg-slate-100 px-1.5 py-0.5">{c.sales_goal}</span>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
          <span className="font-mono">{c.card_code}</span>
          {!!c.comment_count && <span title="ความคิดเห็น" aria-label={`ความคิดเห็น ${c.comment_count}`}>💬 {c.comment_count}</span>}
          {c.planned_date && !c.published_at && <span>วันลง {dmy(c.wait.planned_eff || c.planned_date)}{c.wait.planned_eff && c.wait.planned_eff !== c.planned_date && <span className="text-slate-400"> (เลื่อนจาก {dmy(c.planned_date)})</span>}</span>}
          {c.published_at && <span>เผยแพร่ {dmy(c.published_at)}</span>}
        </div>
        {c.members.length > 0 && ( // ผู้ร่วมงานทุกคน (24/11/2026) · คนหลักขึ้นก่อน ตัวหนา
          <ul aria-label="ผู้ร่วมงาน" className="mt-1 flex flex-wrap gap-1 text-[11px]">
            {[...c.members].sort((a, b) => Number(b.is_main) - Number(a.is_main)).map((m) => (
              <li key={m.email} title={m.duty} className={`rounded-full px-1.5 py-0.5 ${m.is_main ? "bg-brand-50 font-semibold text-brand-800" : "bg-slate-100 text-slate-700"}`}>👤 {m.name}</li>))}
          </ul>)}
        {c.wait.open && (
          <div role={c.wait.alert ? "alert" : undefined} className={`mt-1 rounded px-1.5 py-0.5 text-xs ${c.wait.alert ? "bg-red-100 font-semibold text-red-700" : "bg-amber-100 text-amber-800"}`}>
            ⏳ รอลูกค้า ({c.wait.open.kind}) มาแล้ว {c.wait.open.days} วันทำการ{c.wait.alert && " — เกิน 3 วัน ควรตามลูกค้า"}
          </div>)}
        {c.report_due_date && c.stage !== "ส่งให้ลูกค้าแล้ว" && c.stage !== "รายงานเสร็จแล้ว" && (
          <div className={`mt-1 text-xs ${c.due === "overdue" ? "font-semibold text-red-600" : c.due === "due" ? "font-semibold text-amber-700" : "text-slate-500"}`}>
            รายงานครบกำหนด {dmy(c.wait.report_due_eff || c.report_due_date)}{c.due === "overdue" && " (เลยกำหนด)"}{c.due === "due" && " (วันนี้)"}
          </div>)}
        {c.report_sent_at && <div className="mt-1 text-xs text-emerald-700">ส่งแล้ว {dmy(c.report_sent_at)}</div>}
      </>);
  };

  return (
    <div className="space-y-3">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex flex-wrap items-end gap-3">
        <div role="group" aria-label="มุมมอง" className="flex h-9 overflow-hidden rounded-lg border border-slate-300 text-sm">
          {(["board", "calendar", "archive"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => pickView(v)} className={`px-3 ${view === v ? "bg-brand-600 font-semibold text-white" : "bg-white text-slate-700 hover:bg-slate-50"}`}>{v === "board" ? "บอร์ด" : v === "calendar" ? "ปฏิทิน" : "🗄 คลังงาน"}</button>)}
        </div>
        <label className="text-sm"><span className="mb-1 block text-xs text-slate-500">ค้นหา</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ชื่อ / รหัส / ลูกค้า" className="h-9 w-48 rounded-lg border border-slate-300 bg-white px-2.5 text-sm" /></label>
        <label className="text-sm"><span className="mb-1 block text-xs text-slate-500">ผู้รับผิดชอบ</span><select value={who} onChange={(e) => setWho(e.target.value)} className="h-9 max-w-40 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"><option value="">ทั้งหมด</option>{b?.users.map((u) => <option key={u.email} value={u.email}>{u.name}</option>)}</select></label>
        <label className="text-sm"><span className="mb-1 block text-xs text-slate-500">ลูกค้า</span><select value={cust} onChange={(e) => setCust(e.target.value)} className="h-9 max-w-44 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"><option value="">ทั้งหมด</option>{b?.customers.map((u) => <option key={u.developer_id} value={u.developer_id}>{u.name}</option>)}</select></label>
        <label className="flex h-9 items-center gap-1.5 text-sm"><input type="checkbox" checked={salesOnly} onChange={(e) => setSalesOnly(e.target.checked)} />เฉพาะงานขาย</label>
        <label className="flex h-9 items-center gap-1.5 text-sm"><input type="checkbox" checked={crcOnly} onChange={(e) => setCrcOnly(e.target.checked)} />เฉพาะงาน CRC</label>
        {view === "calendar" && <label className="flex h-9 items-center gap-1.5 text-sm" title="นัดหมายในปฏิทินบริษัทที่คุณถูกแท็ก (เช่น ออกกองถ่าย)"><input type="checkbox" checked={showEvents} onChange={(e) => { setShowEvents(e.target.checked); try { localStorage.setItem("prodcal.events", e.target.checked ? "1" : "0"); } catch { /* ไม่มี storage */ } }} />แสดงนัดหมาย</label>}
        {view === "calendar" && cal.onAddNote && <button type="button" onClick={() => cal.onAddNote!(b?.today ?? "")} className="h-9 rounded-lg border border-yellow-300 bg-yellow-50 px-3 text-sm" title="โน้ตส่วนตัว — เห็นเฉพาะคุณและผู้บริหาร · ขึ้นในปฏิทินบริษัทด้วย">📝 โน้ต</button>}
        {view === "calendar" && (
          <select aria-label="กรองตามสถานะงาน" value={stageF} onChange={(e) => setStageF(e.target.value)} className={`h-9 rounded-lg border px-2.5 text-sm ${stageF ? "border-brand-600 bg-brand-50 font-medium text-brand-700" : "border-slate-300 bg-white"}`}>
            <option value="">สถานะ: ทั้งหมด</option>
            <option value="__open">ยังไม่ลง (ก่อน PUBLISHED)</option>
            {[...PROD_STAGES, ...REPORT_STAGES].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>)}
        {!readOnly && <><button type="button" disabled={matching} onClick={matchFb} className={`${btn.secondary} ml-auto`} title="จับคู่การ์ดที่ยังไม่มี Post ID กับโพสต์ Facebook ที่นำเข้าแล้ว (ตามวันที่ + ข้อความ)">{matching ? "กำลังจับคู่…" : "🔗 จับคู่โพสต์ Facebook"}</button>
        <button type="button" onClick={() => { setNewDay(""); setEdit("new"); }} className={btn.primary}>＋ เพิ่ม Content</button></>}
      </div>

      {state === "loading" && view !== "archive" && <Skeleton kind="board" />}
      {view === "archive" && <ContentArchive canRestore={!readOnly} reloadKey={archKey} onOpen={(id) => void openArchived(id)} onRestored={(code) => { setMsg({ type: "ok", text: `${code} นำกลับบอร์ดแล้ว` }); void load(true); }} />}
      {archCard && <CardView card={archCard} me={me} canComment={canComment} canModerate={canModerate} archived onClose={() => setArchCard(null)} onRestore={readOnly ? undefined : () => void archiveAct(archCard, "restore")} claiming={busy.has(archCard.card_id)} />}
      {state === "ok" && b && view === "calendar" && (
        <ContentCalendar cards={stageF ? shown.filter((c) => (stageF === "__open" ? (PROD_STAGES as readonly string[]).slice(0, -1).includes(c.stage) : c.stage === stageF)) : shown} today={b.today} stageCls={HEAD} busy={busy} readOnly={readOnly} onOpen={openCard} onReschedule={(c, d) => void reschedule(c, d)} onAdd={(d) => { setNewDay(d); setEdit("new"); }}
          extras={cal.extras} onExtra={cal.onExtra} onAddNote={cal.onAddNote} onRange={cal.onRange} />)}
      {view === "calendar" && cal.dialogs}
      {state === "ok" && b && view === "board" && (
        <>
          <BoardTabs tabs={STAGES.map((k) => ({ key: k, label: k, count: cols[k]?.length ?? 0, cls: HEAD[k] }))} active={active} onPick={setTab} />
          <BoardScroller>
            {STAGES.map((k, idx) => (
              <div key={k} data-col={k}
                onDragOver={(e) => { if (dragId) { e.preventDefault(); setOver(k); } }} onDragLeave={() => setOver((o) => (o === k ? "" : o))}
                onDrop={(e) => { e.preventDefault(); setOver(""); const id = e.dataTransfer.getData("text/plain") || dragId; setDragId(""); if (id && !readOnly) void move(id, k); }}
                className={`${active === k ? "flex" : "hidden"} max-h-[75vh] w-full shrink-0 flex-col rounded-lg border bg-slate-50 md:flex md:w-64 ${idx === PROD_STAGES.length ? "md:ml-3" : ""} ${over === k ? "border-brand-600 ring-2 ring-slate-300" : "border-slate-200"}`}>
                <div className={`flex items-center justify-between rounded-t-lg px-3 py-2 text-sm font-semibold ${HEAD[k]}`}>
                  <span>{k}</span><span className="rounded-full bg-white/70 px-2 text-xs">{cols[k]?.length ?? 0}</span>
                </div>
                {isReportStage(k) && <div className="px-3 pt-1 text-[11px] text-slate-400">เฉพาะงานขาย</div>}
                <ul className="flex-1 space-y-2 overflow-y-auto p-2">
                  {(cols[k] ?? []).length === 0 && <li className="py-6 text-center text-xs text-slate-400">ยังไม่มีการ์ด<span className="hidden md:inline"> · ลากมาวางได้</span></li>}
                  {(cols[k] ?? []).map((c) => (
                    <li key={c.card_id} draggable={!readOnly && !busy.has(c.card_id)}
                      onDragStart={(e) => { e.dataTransfer.setData("text/plain", c.card_id); e.dataTransfer.effectAllowed = "move"; setDragId(c.card_id); }} onDragEnd={() => { setDragId(""); setOver(""); }}
                      className={`rounded-md bg-white p-2.5 text-sm shadow-sm ${tagBorder(c)} ${busy.has(c.card_id) ? "opacity-50" : readOnly ? "" : "cursor-grab active:cursor-grabbing"} ${dragId === c.card_id ? "opacity-40" : ""}`}>
                      <button type="button" onClick={() => openCard(c)} className="block w-full text-left" aria-label={`${readOnly ? "ดู" : "แก้ไข"}การ์ด ${c.card_code} ${c.title}`}>{chip(c)}</button>
                      {!readOnly && <select aria-label={`ย้ายสถานะ ${c.card_code}`} value={c.stage} disabled={busy.has(c.card_id)} onChange={(e) => void move(c.card_id, e.target.value)} className="mt-2 w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs">
                        {STAGES.map((s) => <option key={s}>{s}</option>)}
                      </select>}
                    </li>))}
                </ul>
              </div>))}
          </BoardScroller>
          <p className="text-xs text-slate-500">• 7 คอลัมน์แรก = ช่วงผลิต · 4 คอลัมน์หลัง = ช่วงรายงานลูกค้า (เฉพาะ Content ที่ติดแท็กงานขาย) · งานขายที่เผยแพร่แล้วจะเลื่อนไป "รอครบเพื่อทำรายงาน" อัตโนมัติ พร้อมวันครบกำหนดจากระยะติดตามผล · ลากบนมือถือไม่สะดวก ใช้เมนูสถานะบนการ์ดแทน</p>
        </>)}
      {!edit && viewId && b && (() => { const vc = b.cards.find((x) => x.card_id === viewId); return vc ? <CardView card={vc} me={me} canComment={canComment} canModerate={canModerate} onClose={() => setViewId("")} onEdit={readOnly ? undefined : () => { setViewId(""); setEdit(vc); }}
        onClaim={!readOnly && me && vc.stage === ART_STAGE && !vc.members.some((m) => m.email.toLowerCase() === me.toLowerCase()) ? (d) => void claim(vc, d) : undefined} claiming={busy.has(vc.card_id)}
        onStage={readOnly ? undefined : (st) => void move(vc.card_id, st)}
        onArchive={!readOnly && archivable(vc) ? () => { if (window.confirm(`ย้าย ${vc.card_code} เข้าคลังงาน? (นำกลับบอร์ดได้ทุกเมื่อ)`)) void archiveAct(vc, "archive"); } : undefined} /> : null; })()}
      {edit && b && !readOnly && <CardDialog board={b} card={edit === "new" ? null : edit} initialDate={edit === "new" ? newDay : ""} canDelete={canDelete} me={me} onView={edit === "new" ? undefined : () => { const id = edit.card_id; setEdit(null); setViewId(id); }} onClose={() => setEdit(null)} onDone={(t) => { setEdit(null); setMsg({ type: "ok", text: t }); void load(true); }} />}
    </div>
  );
}

/** ปุ่มคัดลอกแคปชันไปโพสต์ */
function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" onClick={() => { void navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => {}); }} className="mt-2 rounded-md border border-slate-300 px-2.5 py-1 text-xs">{done ? "คัดลอกแล้ว ✓" : "คัดลอกแคปชัน"}</button>;
}

/** ดูข้อมูลการ์ด (อ่านอย่างเดียว) — กด แก้ไข เพื่อเปิดฟอร์มเดิม */
function CardView({ card, me, canComment, canModerate, onClose, onEdit, onClaim, claiming, archived = false, onArchive, onRestore, onStage }: { card: Card; me: string; canComment: boolean; canModerate: boolean; onClose: () => void; onEdit?: () => void; onClaim?: (duty: string) => void; claiming?: boolean; archived?: boolean; onArchive?: () => void; onRestore?: () => void; onStage?: (stage: string) => void }) {
  const [duty, setDuty] = useState(ART_DUTIES[0]);
  const [hist, setHist] = useState<Hist[] | null>(null);
  const [mx, setMx] = useState<Metrics | null | undefined>(undefined);
  useEffect(() => { api(`/api/content/history?id=${card.card_id}`).then((j) => setHist(j.history)).catch(() => setHist([])); }, [card.card_id]);
  useEffect(() => { if (card.post_id) api(`/api/content/metrics?post_id=${encodeURIComponent(card.post_id)}`).then((j) => setMx(j.metrics)).catch(() => setMx(null)); }, [card.post_id]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const sales = card.sales_tag === "TRUE";
  const link = (u: string) => (/^https?:\/\//i.test(u) ? <a href={u} target="_blank" rel="noopener noreferrer" className="break-all text-sky-700 underline">{u}</a> : <span className="break-all">{u}</span>);
  const rows: [string, React.ReactNode][] = [
    ["ประเภท Content", card.content_type],
    ["ลูกค้า", card.customer_name],
    ["Product", card.product],
    ["วันลง (กำหนดเผยแพร่)", card.planned_date && <>{dmy(card.wait.planned_eff || card.planned_date)}{card.wait.planned_eff && card.wait.planned_eff !== card.planned_date && <span className="text-slate-500"> (เลื่อนจาก {dmy(card.planned_date)} เพราะรอลูกค้า)</span>}</>],
    ["เผยแพร่จริง", card.published_at && dmy(card.published_at)],
    ...(sales ? [
      ["เป้าหมายงานขาย", card.sales_goal],
      ["ระยะติดตามผล", card.follow_days && `${card.follow_days} วันหลังเผยแพร่`],
      ["รายงานครบกำหนด", (card.wait.report_due_eff || card.report_due_date) && <span className={card.due === "overdue" ? "font-semibold text-red-600" : card.due === "due" ? "font-semibold text-amber-700" : ""}>{dmy(card.wait.report_due_eff || card.report_due_date)}{card.due === "overdue" && " (เลยกำหนด)"}{card.due === "due" && " (วันนี้)"}</span>],
      ["ส่งรายงานแล้ว", card.report_sent_at && dmy(card.report_sent_at)],
    ] as [string, React.ReactNode][] : []),
    ["ลิงก์ไฟล์งาน", card.drive_link && link(card.drive_link)],
    ...(sales ? [["ลิงก์ไฟล์รายงาน", card.report_link && link(card.report_link)]] as [string, React.ReactNode][] : []),
    ["Facebook Post ID", card.post_id],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 md:p-8" role="dialog" aria-modal="true" aria-label={`${card.card_code} ${card.title}`} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className={`w-full max-w-2xl space-y-3 rounded-xl bg-white p-4 shadow-xl ${sales ? "border-2 border-red-500" : ""}`}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500"><span className="font-mono">{card.card_code}</span> ·
              {/* แก้สถานะได้จากหน้าดูการ์ดเลย ไม่ต้องกดแก้ไข (1/12/2026) — กติกาเดียวกับการลากบนบอร์ด */}
              {onStage ? (
                <select aria-label="สถานะงาน" value={card.stage} disabled={claiming} onChange={(e) => onStage(e.target.value)}
                  className="rounded-md border border-slate-300 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-800">
                  {[...new Set([...PROD_STAGES, ...(card.sales_tag === "TRUE" ? REPORT_STAGES : []), card.stage])].map((x) => <option key={x} value={x}>{x}</option>)}
                </select>
              ) : <span>{card.stage}</span>}
            </div>
            <h2 className="text-lg font-semibold leading-snug">{card.title}</h2>
            <div className="mt-1 flex flex-wrap gap-1 text-[11px]">
              {sales && <span className="rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-700">งานขาย</span>}
              {card.wait.open && <span className={`rounded px-1.5 py-0.5 ${card.wait.alert ? "bg-red-100 font-semibold text-red-700" : "bg-amber-100 text-amber-800"}`}>⏳ รอ {card.wait.open.kind} ตั้งแต่ {dmy(card.wait.open.since)} · {card.wait.open.days} วันทำการ</span>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="ปิด" className="px-2 text-xl leading-none text-slate-500">×</button>
        </div>
        <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
          {rows.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-slate-500">{k}</dt><dd>{v || <span className="text-slate-300">—</span>}</dd></div>)}
        </dl>
        {(card.wait.prod_days > 0 || card.wait.report_days > 0) && <p className="text-xs text-slate-600">รอลูกค้ามาแล้ว: ช่วงผลิต {card.wait.prod_days} วันทำการ · ช่วงรายงาน {card.wait.report_days} วันทำการ</p>}
        {onClaim && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 p-2 text-sm">
            <span className="font-medium text-sky-900">การ์ดนี้อยู่ใน {ART_STAGE} — รับงาน:</span>
            <select value={duty} onChange={(e) => setDuty(e.target.value)} aria-label="หน้าที่ที่รับ" className="h-9 rounded-md border border-slate-300 bg-white px-2">{ART_DUTIES.map((d) => <option key={d}>{d}</option>)}</select>
            <button type="button" disabled={claiming} onClick={() => onClaim(duty)} className={btn.primary}>{claiming ? "กำลังบันทึก…" : "รับงานนี้"}</button>
          </div>)}
        <div>
          <div className="text-xs text-slate-500">ผู้ร่วมงาน</div>
          {card.members.length ? <ul className="mt-0.5 flex flex-wrap gap-1.5 text-sm">{card.members.map((m) => <li key={m.email} className={`rounded-full px-2 py-0.5 ${m.is_main ? "bg-brand-50 font-medium text-brand-700" : "bg-slate-100"}`}>{m.name}{m.duty && <span className="text-slate-500"> · {m.duty}</span>}{m.is_main && " (หลัก)"}</li>)}</ul> : <span className="text-sm text-slate-300">—</span>}
        </div>
        {/* รายละเอียดอยู่บน แคปชันอยู่ล่าง · ทั้งสองกดเพื่อแสดง (30/11/2026) */}
        {card.details ? (
          <details className="rounded-lg border border-slate-200 px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium text-slate-700">รายละเอียด <span className="text-xs font-normal text-slate-500">({card.details.length.toLocaleString()} ตัวอักษร · กดเพื่อแสดง)</span></summary>
            <p className="mt-2 whitespace-pre-wrap text-sm">{card.details}</p>
          </details>
        ) : <div><div className="text-xs text-slate-500">รายละเอียด</div><span className="text-sm text-slate-300">—</span></div>}
        {card.caption ? (
          <details className="rounded-lg border border-slate-200 px-3 py-2">
            <summary className="cursor-pointer text-sm font-medium text-slate-700">แคปชัน <span className="text-xs font-normal text-slate-500">({card.caption.length.toLocaleString()} ตัวอักษร · กดเพื่อแสดง)</span></summary>
            <p className="mt-2 whitespace-pre-wrap text-sm">{card.caption}</p>
            <CopyText text={card.caption} />
          </details>
        ) : <div><div className="text-xs text-slate-500">แคปชัน</div><span className="text-sm text-slate-300">—</span></div>}
        {card.post_id && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <div className="mb-1 flex items-center justify-between text-xs text-slate-600"><span>ผลโพสต์ Facebook</span>{mx?.permalink && <a href={mx.permalink} target="_blank" rel="noopener noreferrer" className="underline">เปิดโพสต์</a>}</div>
            {mx === undefined ? <span className="text-xs text-slate-500">กำลังโหลด…</span> : !mx || mx.scope === "none" ? <span className="text-xs text-slate-500">ยังไม่พบสถิติของ Post ID นี้</span> : (
              <dl className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
                {([["Views", mx.views], ["Reach", mx.reach], ["Reactions", mx.reactions], ["Comments", mx.comments], ["Shares", mx.shares], ["Link clicks", mx.link_clicks]] as const).map(([k, v]) => <div key={k}><dt className="text-[11px] text-slate-500">{k}</dt><dd className="font-semibold">{Number(v).toLocaleString("th-TH")}</dd></div>)}
              </dl>)}
          </div>)}
        <details className="text-xs text-slate-600"><summary className="cursor-pointer">ประวัติสถานะ{hist ? ` (${hist.length})` : ""}</summary>
          <ul className="mt-1 space-y-0.5">{(hist ?? []).map((h, i) => <li key={i}>{thDateTime(h.at)} · {h.actor_name} · {h.from_stage || "สร้าง"} → {h.to_stage}{h.note && ` · ${h.note}`}</li>)}</ul></details>
        <CardComments cardId={card.card_id} me={me} canPost={canComment} canModerate={canModerate} />
        <div className="flex items-center gap-2 border-t border-slate-200 pt-3">
          {onEdit && <button type="button" onClick={onEdit} className={btn.primary} autoFocus>แก้ไข</button>}
          {onRestore && <button type="button" disabled={claiming} onClick={onRestore} className={btn.primary}>นำกลับบอร์ด</button>}
          {archived && <span className="text-xs text-slate-500">🗄 อยู่ในคลังงาน{onRestore ? " — นำกลับบอร์ดก่อนจึงแก้ไขได้" : ""}</span>}
          <button type="button" onClick={onClose} className={btn.secondary}>ปิด</button>
          {onArchive && <button type="button" disabled={claiming} onClick={onArchive} className="ml-auto text-sm text-slate-600 underline">🗄 ย้ายเข้าคลัง</button>}
        </div>
      </div>
    </div>
  );
}

function CardDialog({ board, card, initialDate = "", canDelete, me = "", onView, onClose, onDone }: { board: Board; card: Card | null; initialDate?: string; canDelete: boolean; me?: string; onView?: () => void; onClose: () => void; onDone: (t: string) => void }) {
  const [f, setF] = useState({ title: card?.title ?? "", content_type: card?.content_type ?? "", sales_tag: card ? card.sales_tag === "TRUE" : false, crc_tag: card ? card.crc_tag === "TRUE" : false, sales_goal: card?.sales_goal ?? "", developer_id: card?.developer_id ?? "", product: card?.product ?? "",
    follow_days: card?.follow_days ?? "", planned_date: card?.planned_date ?? initialDate, details: card?.details ?? "", caption: card?.caption ?? "", drive_link: card?.drive_link ?? "", report_link: card?.report_link ?? "", post_id: card?.post_id ?? "", plan_id: card?.plan_id ?? "" });
  const [members, setMembers] = useState<{ email: string; duty: string; is_main: boolean }[]>(() => card ? card.members.map((m) => ({ email: m.email, duty: m.duty, is_main: m.is_main }))
    : board.users.some((u) => u.email.toLowerCase() === me.toLowerCase()) ? [{ email: me.toLowerCase(), duty: "", is_main: true }] : []); // การ์ดใหม่: คนสร้าง = ผู้รับผิดชอบหลัก (21/12/2026)
  const [err, setErr] = useState<Record<string, string>>({}); const [top, setTop] = useState(""); const [saving, setSaving] = useState(false);
  const [hist, setHist] = useState<Hist[] | null>(null);
  const [mx, setMx] = useState<Metrics | null | undefined>(undefined);
  useEffect(() => { if (card?.post_id) api(`/api/content/metrics?post_id=${encodeURIComponent(card.post_id)}`).then((j) => setMx(j.metrics)).catch(() => setMx(null)); }, [card]);
  useEffect(() => { if (card) api(`/api/content/history?id=${card.card_id}`).then((j) => setHist(j.history)).catch(() => setHist([])); }, [card]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => { setF((p) => ({ ...p, [k]: v })); setErr((e) => ({ ...e, [k]: "" })); };
  const inReport = !!card && isReportStage(card.stage);
  const [stage, setStage] = useState(card?.stage ?? "IDEA");
  // การ์ดใหม่ + คนสร้างเป็นคนทำงาน → ระบบตั้งคนสร้างเป็นหลักเสมอ (ฝั่งเซิร์ฟเวอร์) · ล็อกในฟอร์มให้ตรงกัน (22/12/2026)
  const creatorMain = !card && !!me && board.users.some((u) => u.email.toLowerCase() === me.toLowerCase());
  const isMe = (m: { email: string }) => m.email.toLowerCase() === me.toLowerCase();
  // เปลี่ยนสถานะในหน้าแก้ไข (22/12/2026): ยังไม่ได้แก้ช่องอื่น → ย้ายทันที (เหมือนเมนูบนการ์ด) · แก้ช่องอื่นค้างอยู่ → ย้ายพร้อมกดบันทึก
  const [initial] = useState(() => JSON.stringify([f, members]));
  const [moving, setMoving] = useState(false);
  async function changeStage(to: string) {
    setStage(to);
    if (!card || to === card.stage || JSON.stringify([f, members]) !== initial) return;
    setMoving(true); setTop("");
    try {
      const m = await api("/api/content", send("PATCH", { card_id: card.card_id, stage: to, updated_at_seen: card.updated_at })) as { stage: string; auto?: boolean };
      onDone(`${card.card_code}: ${card.stage} → ${m.stage}${m.auto ? " (เลื่อนอัตโนมัติ)" : ""}`);
    } catch (e) { setStage(card.stage); setTop(e instanceof Error ? e.message : "เปลี่ยนสถานะไม่สำเร็จ"); setMoving(false); }
  }
  // ช่วงรายงานใช้ได้เฉพาะงานขาย · คงสถานะปัจจุบันไว้ในรายการเสมอ
  // เพิ่มใหม่เลือกได้เฉพาะช่วงผลิต (ช่วงรายงานต้องเผยแพร่ก่อน)
  const stageOpts = [...new Set([...PROD_STAGES, ...(f.sales_tag && card ? REPORT_STAGES : []), ...(card ? [card.stage] : [])])];
  const [waitKind, setWaitKind] = useState<string>(board.waitKinds[0] ?? "");
  const isMember = !!card && card.members.length > 0; // ปุ่มใช้ได้เสมอ — server ตรวจว่าเป็นผู้ร่วมงานจริง และตอบเหตุผลกลับมา
  async function waitAct(start: boolean) {
    if (!card) return; setSaving(true); setTop("");
    try { await api("/api/content/wait", send(start ? "POST" : "DELETE", { card_id: card.card_id, kind: waitKind })); onDone(start ? `${card.card_code}: เริ่มนับรอลูกค้า (${waitKind})` : `${card.card_code}: ลูกค้าตอบแล้ว หยุดนับเวลา`); }
    catch (e) { setTop(e instanceof Error ? e.message : "ไม่สำเร็จ"); setSaving(false); }
  }
  const field = (k: string, label: string, el: React.ReactNode) => <label className="block text-sm"><span className="mb-0.5 block text-xs text-slate-600">{label}</span>{el}{err[k] && <span role="alert" className="mt-0.5 block text-xs font-medium text-red-600">⚠ {err[k]}</span>}</label>;
  const cls = (k: string) => `${inp} ${err[k] ? "border-red-500 bg-red-50" : ""}`;
  const [prods, setProds] = useState(board.products); const [newP, setNewP] = useState<string | null>(null); const [addingP, setAddingP] = useState(false);
  async function addProduct() {
    const name = (newP ?? "").trim(); if (!name) { setErr((e) => ({ ...e, product: "ใส่ชื่อ Product" })); return; }
    setAddingP(true);
    try { const r = await api("/api/account/products", send("POST", { name })); const list = (r.products as { name: string }[]).map((x) => x.name); setProds(list); set("product", name); setNewP(null); }
    catch (e) { setErr((x) => ({ ...x, product: e instanceof Error ? e.message : "เพิ่มไม่สำเร็จ" })); } finally { setAddingP(false); }
  }
  const pickProduct = (p: string) => { set("product", p); const s = board.settings.find((x) => x.product === p); if (s?.report_days && !f.follow_days) set("follow_days", String(s.report_days)); };

  async function save() {
    setSaving(true); setTop(""); setErr({});
    try {
      const r = await api("/api/content", send("POST", { ...f, members, card_id: card?.card_id, updated_at_seen: card?.updated_at })) as { updated_at?: string };
      // เปลี่ยนสถานะงานจากหน้าแก้ไข (24/11/2026): บันทึกข้อมูลก่อน แล้วย้ายช่องตามกติกาเดียวกับการลากบนบอร์ด
      // เพิ่มใหม่ + เลือกสถานะอื่นที่ไม่ใช่ IDEA (30/11/2026): สร้างการ์ดก่อน แล้วย้ายช่องตามกติกาเดียวกับการลากบนบอร์ด
      if (!card && stage !== "IDEA") {
        const nr = r as { card_id?: string; card_code?: string; updated_at?: string };
        try {
          const m = await api("/api/content", send("PATCH", { card_id: nr.card_id, stage, updated_at_seen: nr.updated_at })) as { stage: string; auto?: boolean };
          onDone(`เพิ่ม ${nr.card_code ?? "Content"} แล้ว · สถานะ ${m.stage}${m.auto ? " (เลื่อนอัตโนมัติ)" : ""}`); return;
        } catch (e) { onDone(`เพิ่ม ${nr.card_code ?? "Content"} แล้ว (อยู่ IDEA) แต่ตั้งสถานะ ${stage} ไม่สำเร็จ: ${e instanceof Error ? e.message : "ลองใหม่"}`); return; }
      }
      if (card && stage !== card.stage) {
        try {
          const m = await api("/api/content", send("PATCH", { card_id: card.card_id, stage, updated_at_seen: r.updated_at })) as { stage: string; auto?: boolean };
          onDone(`บันทึก ${card.card_code} แล้ว · สถานะ ${card.stage} → ${m.stage}${m.auto ? " (เลื่อนอัตโนมัติ)" : ""}`); return;
        } catch (e) { onDone(`บันทึก ${card.card_code} แล้ว แต่เปลี่ยนสถานะไม่สำเร็จ: ${e instanceof Error ? e.message : "ลองใหม่"}`); return; }
      }
      onDone(card ? `บันทึก ${card.card_code} แล้ว` : "เพิ่ม Content แล้ว (อยู่คอลัมน์ IDEA)");
    }
    catch (e) { const x = e as Error & { fields?: Record<string, string> }; setErr(x.fields ?? {}); setTop(x.message); } finally { setSaving(false); }
  }
  async function del() {
    if (!card || !window.confirm(`ลบ ${card.card_code} "${card.title}" ?`)) return;
    setSaving(true);
    try { await api("/api/content", send("DELETE", { card_id: card.card_id })); onDone(`ลบ ${card.card_code} แล้ว`); } catch (e) { setTop(e instanceof Error ? e.message : "ลบไม่สำเร็จ"); setSaving(false); }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 md:p-8" role="dialog" aria-modal="true" aria-label={card ? card.card_code : "เพิ่ม Content"}>
      <div className="w-full max-w-2xl space-y-3 rounded-xl bg-white p-4 shadow-xl">
        <div className="flex items-center justify-between"><h2 className="text-base font-semibold">{card ? `${card.card_code} · ${card.stage}` : "เพิ่ม Content"}</h2><div className="flex items-center gap-1">{onView && <button type="button" onClick={onView} className="rounded-md border border-slate-300 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50">ดูการ์ด · ความคิดเห็น · ผลโพสต์</button>}<button type="button" onClick={onClose} aria-label="ปิด" className="px-2 text-xl leading-none">×</button></div></div>
        {top && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{top}</p>}
        {field("title", "ชื่อ Content *", <input value={f.title} onChange={(e) => set("title", e.target.value)} className={cls("title")} autoFocus />)}
        {field("stage", "สถานะงาน", <><select value={stage} disabled={moving} onChange={(e) => void changeStage(e.target.value)} className={cls("stage")} aria-label="สถานะงาน">
          {stageOpts.map((x) => <option key={x} value={x}>{x}{card && x === card.stage ? " (ปัจจุบัน)" : ""}</option>)}</select>
          {moving && <span className="text-xs text-slate-500">กำลังเปลี่ยนสถานะ…</span>}
          {card && !moving && stage !== card.stage && <span className="text-xs text-amber-700">มีช่องอื่นที่แก้ไว้ — สถานะจะเปลี่ยนเมื่อกดบันทึก</span>}</>)}
        <div className="grid gap-3 sm:grid-cols-2">
          {field("content_type", "ประเภท Content", <select value={f.content_type} onChange={(e) => set("content_type", e.target.value)} className={cls("content_type")}><option value="">—</option>{CONTENT_TYPES.map((x) => <option key={x}>{x}</option>)}</select>)}
          {field("plan_id", "แผนงาน", <select value={f.plan_id} onChange={(e) => set("plan_id", e.target.value)} className={cls("plan_id")}><option value="">— ไม่อยู่ในแผนงาน —</option>{(board.plans ?? []).map((p) => <option key={p.plan_id} value={p.plan_id}>{p.name}</option>)}{f.plan_id && !(board.plans ?? []).some((p) => p.plan_id === f.plan_id) && <option value={f.plan_id}>(แผนงานที่ยกเลิก/ลบแล้ว)</option>}</select>)}
          {field("planned_date", "วันลง (กำหนดเผยแพร่)", <input type="date" value={f.planned_date} onChange={(e) => set("planned_date", e.target.value)} className={cls("planned_date")} />)}
          {field("developer_id", "ลูกค้า", <select value={f.developer_id} onChange={(e) => set("developer_id", e.target.value)} className={cls("developer_id")}><option value="">—</option>{board.customers.map((c) => <option key={c.developer_id} value={c.developer_id}>{c.name}</option>)}</select>)}
          {field("product", "Product", newP === null
            ? <select value={f.product} onChange={(e) => { if (e.target.value === "__new") setNewP(""); else pickProduct(e.target.value); }} className={cls("product")}><option value="">—</option>{prods.map((p) => <option key={p}>{p}</option>)}<option value="__new">＋ เพิ่ม Product ใหม่…</option></select>
            : <div className="flex gap-1"><input autoFocus value={newP} onChange={(e) => setNewP(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void addProduct(); } }} placeholder="ชื่อ Product ใหม่" className={cls("product")} /><button type="button" disabled={addingP} onClick={addProduct} className={`${btn.primary} !h-9 !px-3`}>เพิ่ม</button><button type="button" onClick={() => setNewP(null)} className="px-1.5 text-slate-500" aria-label="ยกเลิก">✕</button></div>)}
        </div>
        <fieldset className="space-y-2 rounded-lg border border-slate-200 p-3">
          {/* แท็ก "งานขาย" กับ "CRC" เลือกได้อย่างเดียว (30/11/2026) */}
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={f.sales_tag} disabled={inReport || f.crc_tag} onChange={(e) => set("sales_tag", e.target.checked)} />แท็ก “งานขาย” (เข้าช่วงรายงานลูกค้าได้){inReport && <span className="text-xs font-normal text-slate-500"> — ล็อกขณะอยู่ช่วงรายงาน</span>}{f.crc_tag && <span className="text-xs font-normal text-slate-500"> — งาน CRC ไม่ใช่งานขาย</span>}</label>
          <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={f.crc_tag} disabled={f.sales_tag} onChange={(e) => set("crc_tag", e.target.checked)} /><span className="rounded bg-blue-50 px-1.5 text-blue-700">CRC</span> งานของ CRC (ลง PUBLISHED + มี Post ID → ส่งไปเว็บ CRC){f.sales_tag && <span className="text-xs font-normal text-slate-500"> — เอาแท็กงานขายออกก่อน</span>}</label>
          {err.crc_tag && <p role="alert" className="text-xs font-medium text-red-600">⚠ {err.crc_tag}</p>}
          {f.crc_tag && <p className="text-xs text-slate-500">งาน CRC ไม่จับคู่ Post ID อัตโนมัติ (โพสต์อยู่บนเพจ CRC) — ใส่เองในช่อง "Facebook Post ID"</p>}
          {f.sales_tag && <div className="grid gap-3 sm:grid-cols-2">
            {field("sales_goal", "เป้าหมายงานขาย", <select value={f.sales_goal} onChange={(e) => set("sales_goal", e.target.value)} className={cls("sales_goal")}><option value="">—</option>{SALES_GOALS.map((x) => <option key={x}>{x}</option>)}</select>)}
            {field("follow_days", "ระยะติดตามผล (วันหลังเผยแพร่)", <input inputMode="numeric" value={f.follow_days} onChange={(e) => set("follow_days", e.target.value)} placeholder="เช่น 30" className={cls("follow_days")} />)}
          </div>}
          {card && f.sales_tag && card.sales_tag === "TRUE" && (
            <div className="space-y-1.5 rounded-md bg-slate-50 p-2.5 text-sm">
              <div className="text-xs font-medium text-slate-700">รอลูกค้า <span className="font-normal text-slate-500">(นับเฉพาะวันทำการ จันทร์–เสาร์ ตัดวันหยุดบริษัท · วันที่รอจะเลื่อนวันลง/วันครบกำหนดรายงานออกไปให้)</span></div>
              {card.wait.open ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className={card.wait.alert ? "font-semibold text-red-700" : "text-amber-800"}>⏳ รอ {card.wait.open.kind} ตั้งแต่ {dmy(card.wait.open.since)} · {card.wait.open.days} วันทำการ</span>
                  <button type="button" disabled={saving || !isMember} onClick={() => void waitAct(false)} className={btn.primary}>ลูกค้าตอบแล้ว</button>
                  <FollowButton kind="customer" label="ตามลูกค้าแล้ว" match={(x) => x.href.endsWith(`card=${encodeURIComponent(card.card_id)}`)} />
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <select aria-label="รออะไรจากลูกค้า" value={waitKind} onChange={(e) => setWaitKind(e.target.value)} className={`${inp} !w-auto`}>{board.waitKinds.map((k) => <option key={k}>{k}</option>)}</select>
                  <button type="button" disabled={saving || !isMember} onClick={() => void waitAct(true)} className={btn.secondary}>เริ่มรอลูกค้า</button>
                </div>)}
              {(card.wait.prod_days > 0 || card.wait.report_days > 0) && <p className="text-xs text-slate-600">รอมาแล้ว: ช่วงผลิต {card.wait.prod_days} วัน · ช่วงรายงาน {card.wait.report_days} วัน{card.wait.planned_eff && card.wait.planned_eff !== card.planned_date && ` · วันลงใหม่ ${dmy(card.wait.planned_eff)}`}{card.wait.report_due_eff && card.wait.report_due_eff !== card.report_due_date && ` · รายงานครบกำหนดใหม่ ${dmy(card.wait.report_due_eff)}`}</p>}
              {!isMember && <p className="text-xs text-slate-500">เพิ่มผู้ร่วมงานและบันทึกก่อน — เฉพาะผู้ร่วมงานในการ์ดกดได้</p>}
            </div>)}
          {card?.report_due_date && <p className="text-xs text-slate-600">เผยแพร่ {dmy(card.published_at)} · รายงานครบกำหนด {dmy(card.report_due_date)}{card.report_sent_at && ` · ส่งแล้ว ${dmy(card.report_sent_at)}`}</p>}
        </fieldset>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600"><span>{creatorMain ? "ผู้ร่วมงาน (คุณเป็นผู้รับผิดชอบหลักอัตโนมัติ · เปลี่ยนคนหลักได้หลังบันทึก)" : "ผู้ร่วมงาน (เลือกผู้รับผิดชอบหลักได้ 1 คน)"}</span><button type="button" onClick={() => setMembers((m) => [...m, { email: "", duty: "", is_main: !creatorMain && m.length === 0 }])} className="underline">＋ เพิ่มคน</button></div>
          {members.map((m, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5">
              <select aria-label="ผู้ร่วมงาน" value={m.email} disabled={creatorMain && isMe(m)} onChange={(e) => setMembers((a) => a.map((x, k) => (k === i ? { ...x, email: e.target.value } : x)))} className={`${inp} !w-auto min-w-40 flex-1`}><option value="">— เลือกคน —</option>{board.users.map((u) => <option key={u.email} value={u.email}>{u.name}</option>)}
                {/* คนที่อยู่ในการ์ดเดิมแต่ไม่ใช่คนทำงาน (เพิ่มก่อนมีกติกา 20/11/2026) — คงไว้ได้ เลือกใหม่ไม่ได้ */}
                {(card?.members ?? []).filter((x) => x.email.toLowerCase() === m.email.toLowerCase() && !board.users.some((u) => u.email === x.email.toLowerCase())).map((x) => <option key={"old" + x.email} value={m.email}>{x.name} (ไม่ใช่คนทำงาน)</option>)}</select>
              <select aria-label="หน้าที่" value={m.duty} onChange={(e) => setMembers((a) => a.map((x, k) => (k === i ? { ...x, duty: e.target.value } : x)))} className={`${inp} !w-auto`}><option value="">หน้าที่</option>{DUTIES.map((d) => <option key={d}>{d}</option>)}</select>
              <label className="flex items-center gap-1 text-xs"><input type="radio" name="main" checked={m.is_main} disabled={creatorMain} onChange={() => setMembers((a) => a.map((x, k) => ({ ...x, is_main: k === i })))} />หลัก</label>
              {!(creatorMain && isMe(m)) && <button type="button" aria-label="เอาออก" onClick={() => setMembers((a) => a.filter((_, k) => k !== i))} className="px-1.5 text-slate-500">✕</button>}
            </div>))}
          {err.members && <span role="alert" className="block text-xs font-medium text-red-600">⚠ {err.members}</span>}
        </div>
        <details className="rounded-lg border border-slate-200 px-3 py-2" open={!!err.details}>
          <summary className="cursor-pointer text-sm font-medium">รายละเอียด <span className="text-xs font-normal text-slate-500">{f.details ? `(${f.details.length.toLocaleString()} ตัวอักษร) · ` : ""}กดเพื่อแสดง</span></summary>
          <div className="mt-2">{field("details", "บรีฟงาน / สิ่งที่ต้องทำ / ข้อมูลประกอบ", <textarea rows={4} value={f.details} onChange={(e) => set("details", e.target.value)} className={cls("details")} />)}</div>
        </details>
        <details className="rounded-lg border border-slate-200 px-3 py-2" open={!!err.caption}>
          <summary className="cursor-pointer text-sm font-medium">แคปชัน <span className="text-xs font-normal text-slate-500">{f.caption ? `(${f.caption.length.toLocaleString()} ตัวอักษร) · ` : ""}กดเพื่อแสดง</span></summary>
          <div className="mt-2">{field("caption", "ข้อความโพสต์", <><textarea rows={5} value={f.caption} onChange={(e) => set("caption", e.target.value)} className={cls("caption")} />{f.caption.trim() && <CopyText text={f.caption} />}</>)}</div>
        </details>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("drive_link", "ลิงก์ไฟล์งาน (Drive)", <LinkInput value={f.drive_link} onChange={(v) => set("drive_link", v)} placeholder="https://" className={cls("drive_link")} />)}
          {f.sales_tag && field("report_link", "ลิงก์ไฟล์รายงาน (Drive)", <LinkInput value={f.report_link} onChange={(v) => set("report_link", v)} placeholder="https://" className={cls("report_link")} />)}
          {field("post_id", "Facebook Post ID (ถ้ามี)", <input value={f.post_id} onChange={(e) => set("post_id", e.target.value)} className={cls("post_id")} />)}
        </div>
        {card?.post_id && (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
            <div className="mb-1 flex items-center justify-between text-xs text-slate-600"><span>ผลโพสต์ Facebook</span>{mx?.permalink && <a href={mx.permalink} target="_blank" rel="noopener noreferrer" className="underline">เปิดโพสต์</a>}</div>
            {mx === undefined ? <span className="text-xs text-slate-500">กำลังโหลด…</span> : !mx || mx.scope === "none" ? <span className="text-xs text-slate-500">ยังไม่พบสถิติของ Post ID นี้ในข้อมูลที่นำเข้า</span> : (
              <>
                <dl className="grid grid-cols-3 gap-2 text-center sm:grid-cols-6">
                  {([["Views", mx.views], ["Reach", mx.reach], ["Reactions", mx.reactions], ["Comments", mx.comments], ["Shares", mx.shares], ["Link clicks", mx.link_clicks]] as const).map(([k, v]) => <div key={k}><dt className="text-[11px] text-slate-500">{k}</dt><dd className="font-semibold tabular-nums">{v.toLocaleString("en-US")}</dd></div>)}
                </dl>
                <p className="mt-1 text-[11px] text-slate-500">{mx.scope === "lifetime" ? `ยอดสะสม ณ ${dmy(mx.as_of)}` : `รวมรายวันถึง ${dmy(mx.as_of)} (Reach รวมข้ามวันอาจนับคนซ้ำ)`}</p>
              </>)}
          </div>)}
        {card && <details className="text-xs text-slate-600"><summary className="cursor-pointer">ประวัติสถานะ{hist ? ` (${hist.length})` : ""}</summary>
          <ul className="mt-1 space-y-0.5">{(hist ?? []).map((h, i) => <li key={i}>{thDateTime(h.at)} · {h.actor_name} · {h.from_stage || "สร้าง"} → {h.to_stage}{h.note && ` · ${h.note}`}</li>)}</ul></details>}
        <div className="flex items-center gap-2 pt-1">
          <button type="button" disabled={saving} onClick={save} className={btn.primary}>บันทึก</button>
          <button type="button" disabled={saving} onClick={onClose} className={btn.secondary}>ยกเลิก</button>
          {card && canDelete && <button type="button" disabled={saving} onClick={del} className="ml-auto text-sm text-red-700 underline">🗑 ลบ</button>}
        </div>
      </div>
    </div>
  );
}
