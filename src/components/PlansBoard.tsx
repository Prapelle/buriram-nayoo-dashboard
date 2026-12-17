"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Notice, type Msg } from "@/components/Toast";
import { btn } from "@/components/PageHeader";
import { GOAL_KIND_LABEL, GOAL_KINDS, MAX_GOALS, type GoalKind } from "@/lib/plans";

/** แผนงาน (ระบบทีม, 17/12/2026): รายการแผน · รายละเอียด (เป้า ไทม์ไลน์ งานย่อย การ์ด Production) · ฟอร์มสร้าง/แก้ (Super Admin / Admin) */
type User = { email: string; name: string };
type Phase = { name: string; start: string; end: string };
type GoalV = { key: string; type: GoalKind; label: string; target: number | null; current: number | null; unit: string; event: string; pct: number | null };
type Task = { task_id: string; task_no: string; title: string; assignee: string; due_date: string; status: string; done_day: string; note: string; comments: number };
type CardV = { card_id: string; card_code: string; title: string; stage: string; published_at: string; who: string };
type Plan = { plan_id: string; name: string; start_date: string; end_date: string; status: string; owner: string; members: string[]; phases: Phase[]; goals: GoalV[]; event_name: string; detail: string; pct: number; tasks: Task[]; cards: CardV[]; updated_at: string };
type Data = { plans: Plan[]; users: User[]; statuses: string[]; taskStatuses: string[]; events: string[]; canManage: boolean; canComment: boolean; me: string; today: string };
type Comment = { comment_id: string; author: string; author_name: string; body: string; created_at: string };

const TH_MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const thd = (d: string, year = true) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "—"; const [y, m, x] = d.split("-").map(Number); return `${x} ${TH_MON[m - 1]}${year ? ` ${y + 543}` : ""}`; };
const fmt = (n: number | null) => (n === null ? "—" : Math.round(n).toLocaleString("en-US"));
const ms = (d: string) => Date.parse(d + "T00:00:00Z");
const STATUS_CLS: Record<string, string> = { "ยังไม่เริ่ม": "bg-slate-100 text-slate-700", "กำลังทำ": "bg-blue-100 text-blue-800", "เสร็จ": "bg-emerald-100 text-emerald-800", "ยกเลิก": "bg-red-100 text-red-700", "รอทำ": "bg-slate-100 text-slate-700" };
const chip = (s: string) => `inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CLS[s] ?? "bg-slate-100 text-slate-700"}`;
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";

async function api<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `ผิดพลาด (${r.status})`), { fields: j.fields as Record<string, string> | undefined });
  return j as T;
}

export function PlansBoard({ initialId }: { initialId: string }) {
  const [d, setD] = useState<Data | null>(null);
  const [sel, setSel] = useState(initialId);
  const [mine, setMine] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [edit, setEdit] = useState<Plan | "new" | null>(null);
  const load = useCallback(async () => {
    try { const j = await api<Data>("/api/plans"); setD(j); setSel((s) => (s && j.plans.some((p) => p.plan_id === s) ? s : j.plans[0]?.plan_id ?? "")); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (sel) window.history.replaceState(null, "", `/plans?id=${encodeURIComponent(sel)}`); }, [sel]);

  const list = useMemo(() => (d?.plans ?? []).filter((p) => !mine || p.members.includes(d!.me) || p.tasks.some((t) => t.assignee === d!.me)), [d, mine]);
  if (!d) return <div>{msg && <Notice msg={msg} onClose={() => setMsg(null)} />}<p className="text-sm text-slate-500">กำลังโหลด…</p></div>;
  const name = (e: string) => d.users.find((u) => u.email === e)?.name ?? e.split("@")[0];
  const plan = d.plans.find((p) => p.plan_id === sel) ?? null;

  return (
    <div className="space-y-3">
      {msg && <Notice msg={msg} onClose={() => setMsg(null)} />}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="กรอง" className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm">
          {([[false, "ทั้งหมด"], [true, "ของฉัน"]] as const).map(([v, l]) => <button key={l} type="button" aria-pressed={mine === v} onClick={() => setMine(v)} className={`rounded-md px-3 py-1 ${mine === v ? "bg-white font-semibold shadow-sm" : "text-slate-600"}`}>{l}</button>)}
        </div>
        {d.canManage && <button type="button" onClick={() => setEdit("new")} className={btn.primary}>+ สร้างแผนงาน</button>}
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <section aria-label="รายการแผนงาน" className="flex min-w-0 flex-[1_1_280px] flex-col gap-2">
          {!list.length && <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">{mine ? "ยังไม่มีแผนงานที่คุณอยู่" : "ยังไม่มีแผนงาน"}</p>}
          {list.map((p) => (
            <button key={p.plan_id} type="button" onClick={() => setSel(p.plan_id)} className={`flex flex-col gap-1.5 rounded-xl bg-white p-3 text-left ${sel === p.plan_id ? "border-2 border-brand-600" : "border border-slate-200 hover:border-slate-300"}`}>
              <span className="flex items-start justify-between gap-2"><span className="font-semibold text-slate-900">{p.name}</span><span className={chip(p.status)}>{p.status}</span></span>
              <span className="text-xs text-slate-500">{thd(p.start_date)} → {thd(p.end_date)} · {p.members.length} คน</span>
              <span className="flex justify-between text-xs text-slate-600"><span>เป้า {p.goals.length} ข้อ</span><b>{p.pct}%</b></span>
              <span className="block h-1.5 rounded-full bg-slate-100"><span className="block h-1.5 rounded-full bg-brand-600" style={{ width: `${p.pct}%` }} /></span>
            </button>))}
        </section>
        <section aria-label="รายละเอียดแผนงาน" className="min-w-0 flex-[3_1_560px]">
          {plan ? <Detail key={plan.plan_id} p={plan} d={d} name={name} onEdit={() => setEdit(plan)} onChanged={load} onMsg={setMsg} /> : <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">เลือกแผนงานทางซ้าย</p>}
        </section>
      </div>
      {edit && <Editor d={d} plan={edit === "new" ? null : edit} onClose={() => setEdit(null)} onSaved={async (id, text) => { setEdit(null); setSel(id); setMsg({ type: "ok", text }); await load(); }} onDeleted={async () => { setEdit(null); setSel(""); setMsg({ type: "ok", text: "ลบแผนงานแล้ว" }); await load(); }} />}
    </div>
  );
}

function Detail({ p, d, name, onEdit, onChanged, onMsg }: { p: Plan; d: Data; name: (e: string) => string; onEdit: () => void; onChanged: () => Promise<void>; onMsg: (m: Msg) => void }) {
  const [tab, setTab] = useState<"tasks" | "cards">("tasks");
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState("");
  const setStatus = async (t: Task, status: string) => {
    setBusy(t.task_id);
    try { await api("/api/plans", { action: "task_status", task_id: t.task_id, status }); await onChanged(); }
    catch (e) { onMsg({ type: "error", text: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }); } finally { setBusy(""); }
  };
  // ไทม์ไลน์: แบ่งตามเดือนในช่วงแผน · เฟสวางตามสัดส่วนวัน · เส้นแดง = วันนี้
  const s0 = ms(p.start_date), s1 = ms(p.end_date) + 864e5, span = Math.max(1, s1 - s0);
  const pos = (x: string) => Math.min(100, Math.max(0, ((ms(x) - s0) / span) * 100));
  const months: { label: string; left: number }[] = [];
  for (let t = new Date(p.start_date.slice(0, 7) + "-01T00:00:00Z"); t.getTime() < s1; t.setUTCMonth(t.getUTCMonth() + 1)) months.push({ label: TH_MON[t.getUTCMonth()], left: pos(t.toISOString().slice(0, 10)) });
  const todayIn = d.today >= p.start_date && d.today <= p.end_date;
  const nowPhase = p.phases.find((x) => x.start <= d.today && d.today <= x.end)?.name ?? (d.today < p.start_date ? "ยังไม่เริ่ม" : d.today > p.end_date ? "จบช่วงแผนแล้ว" : "—");
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-xl font-bold">{p.name}</h2><p className="text-sm text-slate-500">{thd(p.start_date)} → {thd(p.end_date)} · เจ้าของ {name(p.owner)}</p></div>
        <div className="flex items-center gap-2"><span className={chip(p.status)}>{p.status}</span>{d.canManage && <button type="button" onClick={onEdit} className={`${btn.secondary} !h-9`}>แก้ไข</button>}</div>
      </div>
      {p.detail && <p className="whitespace-pre-line text-sm text-slate-700">{p.detail}</p>}
      <div className="flex flex-wrap items-center gap-1.5"><span className="mr-1 text-xs text-slate-500">สมาชิก</span>{p.members.map((m) => <span key={m} className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800">@{name(m)}</span>)}</div>
      <div className="flex flex-wrap gap-3">
        <div className="flex flex-[1_1_240px] flex-col gap-2 rounded-lg bg-slate-50 p-3">
          <span className="text-xs text-slate-500">เป้า {p.goals.length} ข้อ</span>
          {p.goals.map((g) => (
            <div key={g.key} className="space-y-1"><div className="flex justify-between gap-2 text-sm"><span>{g.label}<span className="block text-[11px] text-slate-500">{GOAL_KIND_LABEL[g.type]}</span></span><b className="tabular-nums">{g.target === null && g.current === null ? `${g.pct ?? 0}%` : `${fmt(g.current)} / ${fmt(g.target)} ${g.unit}`}</b></div>
              <div className="h-1.5 rounded-full bg-slate-200"><div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${g.pct ?? 0}%` }} /></div></div>))}
          <span className="text-xs text-slate-500">ความคืบหน้ารวม <b className="text-slate-800">{p.pct}%</b></span>
        </div>
        <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-2 rounded-lg bg-slate-50 p-3">
          <span className="text-xs text-slate-500">ไทม์ไลน์ · ตอนนี้: <b className="text-slate-900">{nowPhase}</b></span>
          <div className="relative h-4 text-[11px] text-slate-500">{months.map((m, i) => <span key={i} className="absolute" style={{ left: `${m.left}%` }}>{m.label}</span>)}</div>
          <div className="relative" style={{ height: `${Math.max(1, p.phases.length) * 28 + 6}px` }}>
            {!p.phases.length && <span className="text-xs text-slate-400">ยังไม่ได้แบ่งเฟส</span>}
            {p.phases.map((x, i) => { const cur = x.start <= d.today && d.today <= x.end, l = pos(x.start), w = Math.max(2, pos(x.end) + (100 / (span / 864e5)) - l);
              return <span key={i} title={`${x.name} · ${thd(x.start, false)}–${thd(x.end, false)}`} className={`absolute flex h-6 items-center overflow-hidden text-ellipsis whitespace-nowrap rounded px-2 text-xs ${cur ? "border-2 border-brand-600 bg-sky-100 font-bold text-sky-900" : "bg-sky-100 text-sky-800"}`} style={{ top: i * 28, left: `${l}%`, width: `${Math.min(100 - l, w)}%` }}>{x.name}</span>; })}
            {todayIn && <span aria-label="วันนี้" className="absolute bottom-0 top-0 w-0.5 bg-red-600" style={{ left: `${pos(d.today)}%` }} />}
          </div>
        </div>
      </div>
      <div role="tablist" className="flex gap-1 border-b border-slate-200">
        {([["tasks", `งานย่อย (${p.tasks.length})`], ["cards", `การ์ด Production (${p.cards.length})`]] as const).map(([k, l]) => (
          <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-3 py-2 text-sm ${tab === k ? "font-semibold text-brand-700 shadow-[inset_0_-2px_0] shadow-brand-600" : "text-slate-500"}`}>{l}</button>))}
      </div>
      {tab === "tasks" ? (
        !p.tasks.length ? <p className="text-sm text-slate-500">ยังไม่มีงานย่อย{d.canManage ? " — กด แก้ไข เพื่อเพิ่ม" : ""}</p> : (
          <ul className="divide-y divide-slate-100">
            {p.tasks.map((t) => {
              const late = t.status !== "เสร็จ" && t.due_date < d.today, can = d.canManage || t.assignee === d.me;
              return (
                <li key={t.task_id} className="py-2">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_120px_110px_130px_auto]">
                    <span className={`text-sm ${t.status === "เสร็จ" ? "text-slate-400 line-through" : "text-slate-900"}`}>{t.title}{t.note && <span className="block text-xs text-slate-500">{t.note}</span>}</span>
                    <span className="text-xs font-semibold text-sky-800">@{name(t.assignee)}</span>
                    <span className={`text-xs ${late ? "font-semibold text-red-600" : "text-slate-500"}`}>{thd(t.due_date, false)}{late && " · เลยกำหนด"}</span>
                    {can ? <select aria-label={`สถานะ ${t.title}`} value={t.status} disabled={busy === t.task_id} onChange={(e) => setStatus(t, e.target.value)} className={`${chip(t.status)} cursor-pointer border-0`}>{d.taskStatuses.map((s) => <option key={s}>{s}</option>)}</select> : <span className={chip(t.status)}>{t.status}</span>}
                    <button type="button" onClick={() => setOpen(open === t.task_id ? "" : t.task_id)} aria-expanded={open === t.task_id} className="text-xs text-slate-500 underline">💬 {t.comments}</button>
                  </div>
                  {open === t.task_id && <Comments taskId={t.task_id} canComment={d.canComment} onPosted={onChanged} />}
                </li>);
            })}
          </ul>)
      ) : (
        !p.cards.length ? <p className="text-sm text-slate-500">ยังไม่มีการ์ด — เปิดการ์ดในบอร์ด งาน Production แล้วเลือก “แผนงาน” เป็นแผนนี้</p> : (
          <ul className="divide-y divide-slate-100">
            {p.cards.map((c) => (
              <li key={c.card_id}><a href={`/production/content?card=${encodeURIComponent(c.card_id)}`} className="flex flex-wrap items-center gap-3 py-2 text-sm hover:bg-slate-50">
                <span className="w-16 text-xs font-bold text-slate-500">{c.card_code}</span><span className="flex-[1_1_200px]">{c.title}</span><span className="text-xs text-slate-600">{c.who}</span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${c.published_at ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-700"}`}>{c.stage}</span></a></li>))}
          </ul>)
      )}
    </div>
  );
}

function Comments({ taskId, canComment, onPosted }: { taskId: string; canComment: boolean; onPosted: () => Promise<void> }) {
  const [list, setList] = useState<Comment[] | null>(null);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  useEffect(() => { api<{ comments: Comment[] }>(`/api/plans?comments=${encodeURIComponent(taskId)}`).then((j) => setList(j.comments)).catch(() => setList([])); }, [taskId]);
  const post = async () => {
    setBusy(true); setErr("");
    try { const j = await api<{ comment: Comment }>("/api/plans", { action: "comment", task_id: taskId, body: text }); setList((l) => [...(l ?? []), j.comment]); setText(""); await onPosted(); }
    catch (e) { setErr(e instanceof Error ? e.message : "ส่งไม่สำเร็จ"); } finally { setBusy(false); }
  };
  return (
    <div className="mt-2 space-y-2 rounded-lg bg-slate-50 p-3">
      {list === null ? <p className="text-xs text-slate-500">กำลังโหลด…</p> : !list.length ? <p className="text-xs text-slate-500">ยังไม่มีความคิดเห็น</p>
        : list.map((c) => <div key={c.comment_id} className="text-sm"><span className="font-semibold">{c.author_name}</span> <span className="text-xs text-slate-400">{new Date(c.created_at).toLocaleString("th-TH")}</span><p className="whitespace-pre-line text-slate-700">{c.body}</p></div>)}
      {canComment && <div className="flex gap-2"><textarea aria-label="เขียนความคิดเห็น" value={text} onChange={(e) => setText(e.target.value)} rows={2} maxLength={1000} placeholder="อัปเดตความคืบหน้า / ถามเรื่องงานนี้" className={inp} />
        <button type="button" disabled={busy || !text.trim()} onClick={post} className={`${btn.primary} !h-auto self-stretch`}>ส่ง</button></div>}
      {err && <p role="alert" className="text-xs text-red-600">{err}</p>}
    </div>
  );
}

type GoalForm = { type: GoalKind; label: string; target: string; current: string; unit: string; event: string };
const AUTO_LABEL = (g: GoalV) => g.type !== "manual" && (g.label.startsWith("งานย่อยที่เสร็จ") || g.label.startsWith("การ์ดที่เผยแพร่") || g.label.startsWith("โครงการ/ลูกค้าที่เข้าร่วม") || g.label.startsWith("ยอดขาย "));
type TaskForm = { task_id: string; title: string; assignee: string; due_date: string; status: string; note: string };
function Editor({ d, plan, onClose, onSaved, onDeleted }: { d: Data; plan: Plan | null; onClose: () => void; onSaved: (id: string, text: string) => Promise<void>; onDeleted: () => Promise<void> }) {
  const [f, setF] = useState({ name: plan?.name ?? "", start_date: plan?.start_date ?? d.today, end_date: plan?.end_date ?? d.today, status: plan?.status ?? d.statuses[0], owner: plan?.owner ?? d.me, detail: plan?.detail ?? "" });
  const [members, setMembers] = useState<string[]>(plan?.members ?? [d.me]);
  const [phases, setPhases] = useState<Phase[]>(plan?.phases ?? []);
  // เป้าหลายข้อ (17/12/2026): ชื่อเป้าที่ระบบตั้งให้เอง แสดงเป็นช่องว่าง (เว้นว่าง = ใช้ชื่ออัตโนมัติ)
  const [goalsF, setGoalsF] = useState<GoalForm[]>(plan?.goals.length ? plan.goals.map((g) => ({ type: g.type, label: AUTO_LABEL(g) ? "" : g.label, target: g.type === "tasks" || g.target === null ? "" : String(g.target), current: g.type === "manual" && g.current !== null ? String(g.current) : "", unit: g.type === "manual" ? g.unit : "", event: g.event })) : [{ type: "tasks", label: "", target: "", current: "", unit: "", event: "" }]);
  const [tasks, setTasks] = useState<TaskForm[]>((plan?.tasks ?? []).map((t) => ({ task_id: t.task_id, title: t.title, assignee: t.assignee, due_date: t.due_date, status: t.status, note: t.note })));
  const [err, setErr] = useState<Record<string, string>>({}); const [top, setTop] = useState(""); const [busy, setBusy] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));
  const E = (k: string) => (err[k] ? <span className="text-xs text-red-600">{err[k]}</span> : null);
  const goals = goalsF;
  const save = async () => {
    setBusy(true); setErr({}); setTop("");
    try {
      const j = await api<{ plan_id: string; notified: number }>("/api/plans", { action: "save", plan: { plan_id: plan?.plan_id ?? "", updated_at_seen: plan?.updated_at ?? "", ...f, members, phases, goals, tasks } });
      await onSaved(j.plan_id, `บันทึกแผนงานแล้ว${j.notified ? ` · แจ้งเตือน ${j.notified} รายการ` : ""}`);
    } catch (e) { setTop(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ"); setErr((e as { fields?: Record<string, string> }).fields ?? {}); } finally { setBusy(false); }
  };
  const del = async () => {
    if (!plan || !confirm(`ลบแผนงาน “${plan.name}” พร้อมงานย่อยและความคิดเห็นทั้งหมด? (การ์ด Production ยังอยู่ แค่ไม่ผูกแผนนี้)`)) return;
    setBusy(true); try { await api("/api/plans", { action: "delete", id: plan.plan_id }); await onDeleted(); } catch (e) { setTop(e instanceof Error ? e.message : "ลบไม่สำเร็จ"); setBusy(false); }
  };
  const updT = (i: number, k: keyof TaskForm, v: string) => setTasks((ts) => ts.map((t, j) => (j === i ? { ...t, [k]: v } : t)));
  const updP = (i: number, k: keyof Phase, v: string) => setPhases((ps) => ps.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const updG = (i: number, k: keyof GoalForm, v: string) => setGoalsF((gs) => gs.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-3 md:p-8" role="dialog" aria-modal="true" aria-label={plan ? `แก้แผนงาน ${plan.name}` : "สร้างแผนงาน"}>
      <div className="w-full max-w-3xl space-y-4 rounded-xl bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{plan ? "แก้แผนงาน" : "สร้างแผนงาน"}</h2><button type="button" onClick={onClose} aria-label="ปิด" className="px-2 text-2xl leading-none">×</button></div>
        {top && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{top}</p>}
        <label className="block text-sm"><span className="mb-1 block text-xs text-slate-600">ชื่อแผนงาน *</span><input value={f.name} onChange={(e) => set("name", e.target.value)} className={inp} autoFocus />{E("name")}</label>
        <div className="grid gap-3 sm:grid-cols-4">
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">วันเริ่ม *</span><input type="date" value={f.start_date} onChange={(e) => set("start_date", e.target.value)} className={inp} />{E("start_date")}</label>
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">วันสิ้นสุด *</span><input type="date" value={f.end_date} onChange={(e) => set("end_date", e.target.value)} className={inp} />{E("end_date")}</label>
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">สถานะ</span><select value={f.status} onChange={(e) => set("status", e.target.value)} className={inp}>{d.statuses.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">เจ้าของ *</span><select value={f.owner} onChange={(e) => set("owner", e.target.value)} className={inp}>{d.users.map((u) => <option key={u.email} value={u.email}>{u.name}</option>)}</select>{E("owner")}</label>
        </div>
        <label className="block text-sm"><span className="mb-1 block text-xs text-slate-600">รายละเอียด</span><textarea value={f.detail} onChange={(e) => set("detail", e.target.value)} rows={2} className={inp} />{E("detail")}</label>
        <fieldset className="rounded-lg border border-slate-200 p-3"><legend className="px-1 text-xs font-semibold text-slate-600">สมาชิก (เจ้าของและคนรับผิดชอบงานถูกเพิ่มให้เอง)</legend>
          <div className="flex flex-wrap gap-2">{d.users.map((u) => <label key={u.email} className="flex items-center gap-1 text-sm"><input type="checkbox" checked={members.includes(u.email)} onChange={(e) => setMembers((m) => (e.target.checked ? [...m, u.email] : m.filter((x) => x !== u.email)))} />{u.name}</label>)}</div>{E("members")}
        </fieldset>
        <fieldset className="space-y-2 rounded-lg border border-slate-200 p-3"><legend className="px-1 text-xs font-semibold text-slate-600">เฟส (แสดงเป็นไทม์ไลน์ และขึ้นปฏิทินบริษัท)</legend>
          {phases.map((x, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_140px_140px_auto] items-center gap-2">
              <input aria-label={`ชื่อเฟส ${i + 1}`} value={x.name} onChange={(e) => updP(i, "name", e.target.value)} placeholder="เช่น หาโครงการ" className={inp} />
              <input aria-label={`วันเริ่มเฟส ${i + 1}`} type="date" value={x.start} onChange={(e) => updP(i, "start", e.target.value)} className={inp} />
              <input aria-label={`วันสิ้นสุดเฟส ${i + 1}`} type="date" value={x.end} onChange={(e) => updP(i, "end", e.target.value)} className={inp} />
              <button type="button" onClick={() => setPhases((ps) => ps.filter((_, j) => j !== i))} aria-label={`ลบเฟส ${i + 1}`} className="px-2 text-slate-500">✕</button>
              {E(`phases.${i}`) && <div className="col-span-4">{E(`phases.${i}`)}</div>}
            </div>))}
          <button type="button" onClick={() => setPhases((ps) => [...ps, { name: "", start: f.start_date, end: f.end_date }])} className="text-sm text-brand-700 underline">+ เพิ่มเฟส</button>{E("phases")}
        </fieldset>
        <fieldset className="space-y-2 rounded-lg border border-slate-200 p-3"><legend className="px-1 text-xs font-semibold text-slate-600">เป้าของแผนงาน</legend>
          <p className="text-xs text-slate-500">ใส่ได้หลายข้อ (สูงสุด {MAX_GOALS}) · ความคืบหน้ารวม = ค่าเฉลี่ยของทุกข้อ (แต่ละข้อไม่เกิน 100%)</p>
          {goalsF.map((g, i) => (
            <div key={i} className="space-y-2 rounded-md bg-slate-50 p-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600">{i + 1}.</span>
                <select aria-label={`ชนิดเป้า ${i + 1}`} value={g.type} onChange={(e) => updG(i, "type", e.target.value)} className={inp}>{GOAL_KINDS.map((k) => <option key={k} value={k}>{GOAL_KIND_LABEL[k]}</option>)}</select>
                {goalsF.length > 1 && <button type="button" onClick={() => setGoalsF((gs) => gs.filter((_, j) => j !== i))} aria-label={`ลบเป้า ${i + 1}`} className="px-2 text-slate-500">✕</button>}
              </div>
              {g.type === "tasks" && <p className="text-xs text-slate-500">ความคืบหน้า = งานย่อยที่เสร็จ ÷ งานย่อยทั้งหมด</p>}
              <div className="grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
                {g.type.startsWith("event_") && <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">อีเวนต์ (ป้ายในเอกสารบัญชี) *</span><select aria-label={`อีเวนต์ ${i + 1}`} value={g.event} onChange={(e) => updG(i, "event", e.target.value)} className={inp}><option value="">—</option>{d.events.map((x) => <option key={x}>{x}</option>)}</select></label>}
                <label className={`text-sm ${g.type.startsWith("event_") ? "" : "sm:col-span-1"}`}><span className="mb-1 block text-xs text-slate-600">{g.type === "manual" ? "ชื่อเป้า *" : "ชื่อเป้า (เว้นว่าง = ตั้งให้เอง)"}</span><input aria-label={`ชื่อเป้า ${i + 1}`} value={g.label} onChange={(e) => updG(i, "label", e.target.value)} className={inp} /></label>
                {g.type !== "tasks" && <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">{g.type === "cards" ? "จำนวนการ์ดที่ต้องถึง PUBLISHED" : g.type === "event_projects" ? "เป้าจำนวนโครงการ/ลูกค้า" : g.type === "event_sales" ? "เป้ายอดขาย (บาท ก่อน VAT)" : "เป้า"}</span><input aria-label={`เป้า ${i + 1}`} inputMode="numeric" value={g.target} onChange={(e) => updG(i, "target", e.target.value)} className={inp} /></label>}
                {g.type === "manual" && <><label className="text-sm"><span className="mb-1 block text-xs text-slate-600">ทำได้</span><input aria-label={`ทำได้ ${i + 1}`} inputMode="numeric" value={g.current} onChange={(e) => updG(i, "current", e.target.value)} className={inp} /></label>
                  <label className="text-sm"><span className="mb-1 block text-xs text-slate-600">หน่วย</span><input aria-label={`หน่วย ${i + 1}`} value={g.unit} onChange={(e) => updG(i, "unit", e.target.value)} className={inp} /></label></>}
              </div>
              {E(`goals.${i}`)}
            </div>))}
          {goalsF.length < MAX_GOALS && <button type="button" onClick={() => setGoalsF((gs) => [...gs, { type: "manual", label: "", target: "", current: "", unit: "", event: "" }])} className="text-sm text-brand-700 underline">+ เพิ่มเป้า</button>}
          {E("goals")}
        </fieldset>
        <fieldset className="space-y-2 rounded-lg border border-slate-200 p-3"><legend className="px-1 text-xs font-semibold text-slate-600">งานย่อย (แท็กคน · ขึ้นปฏิทินบริษัท · เลยกำหนด = งานต้องตาม)</legend>
          {tasks.map((t, i) => (
            <div key={t.task_id || `n${i}`} className="grid gap-2 rounded-md bg-slate-50 p-2 sm:grid-cols-[minmax(0,1fr)_140px_140px_110px_auto]">
              <input aria-label={`ชื่องาน ${i + 1}`} value={t.title} onChange={(e) => updT(i, "title", e.target.value)} placeholder="ชื่องาน" className={inp} />
              <select aria-label={`คนรับผิดชอบงาน ${i + 1}`} value={t.assignee} onChange={(e) => updT(i, "assignee", e.target.value)} className={inp}><option value="">— คนรับผิดชอบ —</option>{d.users.map((u) => <option key={u.email} value={u.email}>{u.name}</option>)}</select>
              <input aria-label={`วันกำหนดงาน ${i + 1}`} type="date" value={t.due_date} onChange={(e) => updT(i, "due_date", e.target.value)} className={inp} />
              <select aria-label={`สถานะงาน ${i + 1}`} value={t.status} onChange={(e) => updT(i, "status", e.target.value)} className={inp}>{d.taskStatuses.map((s) => <option key={s}>{s}</option>)}</select>
              <button type="button" onClick={() => setTasks((ts) => ts.filter((_, j) => j !== i))} aria-label={`ลบงาน ${i + 1}`} className="px-2 text-slate-500">✕</button>
              <input aria-label={`หมายเหตุงาน ${i + 1}`} value={t.note} onChange={(e) => updT(i, "note", e.target.value)} placeholder="หมายเหตุ (ไม่บังคับ)" className={`${inp} sm:col-span-5`} />
              {["title", "assignee", "due_date", "status", "note"].map((k) => err[`tasks.${i}.${k}`] && <span key={k} className="text-xs text-red-600 sm:col-span-5">{err[`tasks.${i}.${k}`]}</span>)}
            </div>))}
          <button type="button" onClick={() => setTasks((ts) => [...ts, { task_id: "", title: "", assignee: "", due_date: f.end_date, status: d.taskStatuses[0], note: "" }])} className="text-sm text-brand-700 underline">+ เพิ่มงาน</button>{E("tasks")}
        </fieldset>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {plan ? <button type="button" disabled={busy} onClick={del} className="text-sm text-red-600 underline">ลบแผนงาน</button> : <span />}
          <div className="flex gap-2"><button type="button" onClick={onClose} className={btn.secondary}>ยกเลิก</button><button type="button" disabled={busy} onClick={save} className={btn.primary}>{busy ? "กำลังบันทึก…" : "บันทึก"}</button></div>
        </div>
      </div>
    </div>
  );
}
