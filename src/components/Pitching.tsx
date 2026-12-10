"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";
import { thDate, thMonth } from "@/lib/thdate";

/**
 * พิชชิ่ง (ระบบทีม เฟส 4, 10/12/2026) — Super Admin
 * รอบ → ผู้เสนอ → ให้คะแนนทีละคน (ปุ่ม 1–5 ใหญ่ ใช้บนมือถือระหว่างฟังได้) → ปิดรอบ = คะแนนล็อก แจ้งผู้เสนอ
 */
type Criterion = { key: string; label: string; weight: number };
type RoundRow = { round_id: string; title: string; pitch_date: string; status: string; presenters: string[]; scored: number; total: number };
type Entry = { entry_id: string; presenter_email: string; name: string; idea_title: string; file_link: string; note: string; per: Record<string, { score: number | null; comment: string }>; comment: string; weighted: number | null; complete: boolean };
type Round = { round: { round_id: string; title: string; brief: string; related_project: string; pitch_date: string; status: string; criteria: Criterion[] }; entries: Entry[] };
const DEFAULT: Criterion[] = [
  { key: "brief", label: "เข้าใจโจทย์และกลุ่มลูกค้า", weight: 25 }, { key: "creative", label: "ความคิดสร้างสรรค์", weight: 25 },
  { key: "feasible", label: "ทำได้จริงภายในงบและเวลา", weight: 20 }, { key: "measurable", label: "วัดผลได้ สร้าง lead หรือรายได้", weight: 20 }, { key: "presentation", label: "การนำเสนอ", weight: 10 },
];
const STATUS: Record<string, { text: string; cls: string }> = { open: { text: "เปิดรอบ", cls: "bg-sky-100 text-sky-800" }, scoring: { text: "กำลังให้คะแนน", cls: "bg-amber-100 text-amber-800" }, closed: { text: "ปิดรอบแล้ว 🔒", cls: "bg-slate-200 text-slate-700" } };
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
async function api(url: string, body?: unknown) {
  const r = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { fields: j.fields }); return j;
}
const weighted = (cr: Criterion[], s: Record<string, number | null>) => { const tot = cr.reduce((n, c) => n + c.weight, 0); if (!tot || cr.some((c) => !s[c.key])) return null; return Math.round((cr.reduce((n, c) => n + (s[c.key]! / 5) * c.weight, 0) / tot) * 1000) / 10; };

function RoundForm({ init, users, onClose, onSaved }: { init?: Round; users: { email: string; name: string }[]; onClose: () => void; onSaved: (id: string) => void }) {
  const r = init?.round;
  const [f, setF] = useState({ title: r?.title ?? "", brief: r?.brief ?? "", related_project: r?.related_project ?? "", pitch_date: r?.pitch_date ?? "", presenters: init?.entries.map((e) => e.presenter_email) ?? [] as string[], criteria: (r?.criteria ?? DEFAULT).map((c) => ({ ...c })) });
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const sum = f.criteria.reduce((n, c) => n + (Number(c.weight) || 0), 0);
  const save = async () => { setBusy(true); setErr(""); try { const x = await api("/api/pitch", { action: "round_save", id: r?.round_id, data: { ...f, criteria: f.criteria.map((c) => ({ ...c, weight: Number(c.weight) })) } }); onSaved(x.round_id); } catch (e) { setErr(e instanceof Error ? e.message : "ผิดพลาด"); } finally { setBusy(false); } };
  const setC = (i: number, p: Partial<Criterion>) => setF({ ...f, criteria: f.criteria.map((c, j) => (j === i ? { ...c, ...p } : c)) });
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="font-semibold">{r ? "แก้รอบพิชชิ่ง" : "รอบพิชชิ่งใหม่"}</h2>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-sm">ชื่อรอบ *<input value={f.title} maxLength={200} onChange={(e) => setF({ ...f, title: e.target.value })} className={inp} placeholder="เช่น แคมเปญปีใหม่ NAYOO" /></label>
        <label className="text-sm">วันพิชชิ่ง<input type="date" value={f.pitch_date} onChange={(e) => setF({ ...f, pitch_date: e.target.value })} className={inp} /></label>
        <label className="text-sm sm:col-span-2">โจทย์<textarea value={f.brief} rows={2} maxLength={3000} onChange={(e) => setF({ ...f, brief: e.target.value })} className={inp} /></label>
        <label className="text-sm">โปรเจกต์ที่เกี่ยวข้อง<input value={f.related_project} maxLength={200} onChange={(e) => setF({ ...f, related_project: e.target.value })} className={inp} /></label>
      </div>
      <fieldset className="rounded-md border border-slate-200 p-2"><legend className="px-1 text-sm">ผู้เสนอ *</legend>
        <div className="flex flex-wrap gap-x-3 gap-y-1">{users.map((u) => <label key={u.email} className="inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={f.presenters.includes(u.email)} onChange={() => setF({ ...f, presenters: f.presenters.includes(u.email) ? f.presenters.filter((x) => x !== u.email) : [...f.presenters, u.email] })} />{u.name}</label>)}</div>
      </fieldset>
      <fieldset className="space-y-1 rounded-md border border-slate-200 p-2"><legend className="px-1 text-sm">เกณฑ์ (ผู้ให้คะแนน: ผู้บริหาร)</legend>
        {f.criteria.map((c, i) => (
          <div key={i} className="flex items-center gap-2">
            <input value={c.label} onChange={(e) => setC(i, { label: e.target.value })} className={inp} aria-label={`ชื่อเกณฑ์ ${i + 1}`} />
            <input type="number" min={1} max={100} value={c.weight} onChange={(e) => setC(i, { weight: Number(e.target.value) })} className="w-20 rounded-md border border-slate-300 px-2 py-1.5 text-sm" aria-label={`น้ำหนัก ${c.label}`} /><span className="text-sm">%</span>
            <button type="button" onClick={() => setF({ ...f, criteria: f.criteria.filter((_, j) => j !== i) })} aria-label={`ลบเกณฑ์ ${c.label}`} className="px-1 text-red-600">×</button>
          </div>))}
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => setF({ ...f, criteria: [...f.criteria, { key: "", label: "", weight: 0 }] })} className="text-sm text-brand-700 underline">＋ เพิ่มเกณฑ์</button>
          <span className={`text-sm font-semibold ${sum === 100 ? "text-emerald-700" : "text-red-600"}`}>รวม {sum}%{sum !== 100 ? " — ต้องเท่ากับ 100%" : " ✓"}</span>
        </div>
      </fieldset>
      {err && <p role="alert" className="text-sm text-red-600">⚠ {err}</p>}
      <div className="flex gap-2"><button type="button" disabled={busy || sum !== 100} onClick={save} className={btn.primary}>บันทึก</button><button type="button" onClick={onClose} className={btn.secondary}>ยกเลิก</button></div>
    </section>);
}

function ScoreCard({ e, criteria, locked, onSaved }: { e: Entry; criteria: Criterion[]; locked: boolean; onSaved: (m: string) => void }) {
  const [s, setS] = useState<Record<string, number | null>>(() => Object.fromEntries(criteria.map((c) => [c.key, e.per[c.key]?.score ?? null])));
  const [cm, setCm] = useState<Record<string, string>>(() => Object.fromEntries(criteria.map((c) => [c.key, e.per[c.key]?.comment ?? ""])));
  const [overall, setOverall] = useState(e.comment); const [idea, setIdea] = useState({ idea_title: e.idea_title, file_link: e.file_link, note: e.note });
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(""); const [dirty, setDirty] = useState(false);
  const w = weighted(criteria, s);
  const save = async () => {
    setBusy(true); setErr("");
    try {
      if (idea.idea_title !== e.idea_title || idea.file_link !== e.file_link || idea.note !== e.note) await api("/api/pitch", { action: "entry_save", id: e.entry_id, data: idea });
      const r = await api("/api/pitch", { action: "scores_save", id: e.entry_id, data: { scores: s, comments: cm, comment: overall } }); setDirty(false);
      onSaved(`บันทึกคะแนน ${e.name}${r.weighted !== null ? ` · ${r.weighted} คะแนน` : " (ยังไม่ครบทุกเกณฑ์)"}`);
    } catch (x) { setErr(x instanceof Error ? x.message : "ผิดพลาด"); } finally { setBusy(false); }
  };
  return (
    <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-baseline gap-2"><h3 className="text-lg font-semibold">{e.name}</h3><span className="ml-auto text-2xl font-bold text-brand-700">{w ?? "—"}<span className="text-sm font-normal text-slate-500"> / 100</span></span></div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-xs">ไอเดีย<input disabled={locked} value={idea.idea_title} onChange={(x) => { setIdea({ ...idea, idea_title: x.target.value }); setDirty(true); }} className={inp} /></label>
        <label className="text-xs">ลิงก์ไฟล์นำเสนอ{idea.file_link && <a href={idea.file_link} target="_blank" rel="noopener noreferrer" className="ml-1 text-brand-700 underline">เปิด</a>}<input disabled={locked} value={idea.file_link} onChange={(x) => { setIdea({ ...idea, file_link: x.target.value }); setDirty(true); }} placeholder="https://…" className={inp} /></label>
      </div>
      {criteria.map((c) => (
        <div key={c.key} className="space-y-1 border-t border-slate-100 pt-2">
          <div className="flex items-baseline justify-between text-sm"><span className="font-medium">{c.label}</span><span className="text-xs text-slate-500">{c.weight}%</span></div>
          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label={c.label}>
            {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={s[c.key] === n} disabled={locked} onClick={() => { setS({ ...s, [c.key]: s[c.key] === n ? null : n }); setDirty(true); }}
              className={`h-11 rounded-lg border text-lg font-semibold ${s[c.key] === n ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"} disabled:opacity-60`}>{n}</button>)}
          </div>
          <input disabled={locked} value={cm[c.key] ?? ""} onChange={(x) => { setCm({ ...cm, [c.key]: x.target.value }); setDirty(true); }} placeholder="คอมเมนต์ (ถ้ามี)" className={`${inp} text-xs`} aria-label={`คอมเมนต์ ${c.label}`} />
        </div>))}
      <label className="block text-sm">คอมเมนต์รวม (ผู้เสนอเห็นหลังปิดรอบ)<textarea disabled={locked} value={overall} rows={2} onChange={(x) => { setOverall(x.target.value); setDirty(true); }} className={inp} /></label>
      {err && <p role="alert" className="text-sm text-red-600">⚠ {err}</p>}
      {!locked && <button type="button" disabled={busy} onClick={save} className={`${btn.primary} w-full sm:w-auto`}>{dirty ? "บันทึกคะแนน" : "บันทึกแล้ว ✓"}</button>}
    </section>);
}

export function Pitching() {
  const [list, setList] = useState<{ rounds: RoundRow[]; users: { email: string; name: string }[] } | null>(null);
  const [round, setRound] = useState<Round | null>(null); const [form, setForm] = useState<"new" | "edit" | null>(null);
  const [msg, setMsg] = useState<Msg>(null); const [pick, setPick] = useState(0); const [busy, setBusy] = useState(false);
  const loadList = useCallback(async () => { try { setList(await api("/api/pitch")); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); } }, []);
  const open = useCallback(async (id: string) => { try { setRound(await api(`/api/pitch?round=${encodeURIComponent(id)}`)); setForm(null); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); } }, []);
  useEffect(() => { void loadList(); }, [loadList]);
  const close = async () => {
    if (!round || !window.confirm("ปิดรอบนี้? ปิดแล้วคะแนนล็อก แก้ไม่ได้ และผู้เสนอจะเห็นคะแนนของตัวเอง")) return;
    setBusy(true); try { await api("/api/pitch", { action: "round_close", id: round.round.round_id }); setMsg({ type: "ok", text: "ปิดรอบแล้ว · แจ้งผู้เสนอแล้ว" }); await open(round.round.round_id); await loadList(); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "ผิดพลาด" }); } finally { setBusy(false); }
  };
  const ranked = useMemo(() => (round ? [...round.entries].sort((a, b) => (b.weighted ?? -1) - (a.weighted ?? -1)) : []), [round]);
  if (!list) return <><Notice msg={msg} onClose={() => setMsg(null)} />{!msg && <p className="p-6 text-slate-500">กำลังโหลด…</p>}</>;

  if (form) return <><Notice msg={msg} onClose={() => setMsg(null)} /><RoundForm init={form === "edit" ? round ?? undefined : undefined} users={list.users} onClose={() => setForm(null)} onSaved={async (id) => { setMsg({ type: "ok", text: "บันทึกรอบแล้ว" }); await loadList(); await open(id); }} /></>;

  if (round) {
    const r = round.round, locked = r.status === "closed", e = round.entries[Math.min(pick, round.entries.length - 1)];
    return (
      <div className="space-y-3">
        <Notice msg={msg} onClose={() => setMsg(null)} />
        <button type="button" onClick={() => { setRound(null); void loadList(); }} className="text-sm text-brand-700 underline">← รอบทั้งหมด</button>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">{r.title}</h2><span className={`rounded-md px-2 py-0.5 text-xs ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.text}</span>
          {r.pitch_date && <span className="text-sm text-slate-500">{thDate(r.pitch_date)}</span>}
          {!locked && <button type="button" onClick={() => setForm("edit")} className="ml-auto text-sm text-brand-700 underline">แก้รอบ</button>}
        </div>
        {r.brief && <p className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm">{r.brief}</p>}
        <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="ผู้เสนอ">
          {round.entries.map((x, i) => <button key={x.entry_id} type="button" role="tab" aria-selected={e?.entry_id === x.entry_id} onClick={() => setPick(i)}
            className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${e?.entry_id === x.entry_id ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300 bg-white"}`}>{x.name} {x.complete ? `· ${x.weighted}` : "· ยังไม่ครบ"}</button>)}
        </div>
        {e && <ScoreCard key={e.entry_id + r.status} e={e} criteria={r.criteria} locked={locked} onSaved={async (m) => { setMsg({ type: "ok", text: m }); await open(r.round_id); }} />}
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="mb-2 text-sm font-semibold">สรุปรอบนี้</h3>
          <ol className="space-y-1 text-sm">{ranked.map((x, i) => <li key={x.entry_id} className="flex justify-between"><span>{i + 1}. {x.name}{x.idea_title ? ` — ${x.idea_title}` : ""}</span><b>{x.weighted ?? "—"}</b></li>)}</ol>
          {!locked && <button type="button" disabled={busy} onClick={close} className="mt-3 rounded-lg border border-slate-800 px-3 py-1.5 text-sm font-semibold">🔒 ปิดรอบ (ล็อกคะแนน)</button>}
          {locked && <p className="mt-2 text-xs text-slate-500">ปิดรอบแล้ว คะแนนแก้ไม่ได้ · ผู้เสนอเห็นคะแนนและคอมเมนต์ของตัวเองในหน้าบุคคล</p>}
        </section>
      </div>);
  }

  return (
    <div className="space-y-3">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setForm("new")} className={btn.primary}>＋ รอบพิชชิ่งใหม่</button><a href="/pitching/decision" className={btn.secondary}>สรุปตัดสิน →</a></div>
      {!list.rounds.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มีรอบพิชชิ่ง</p>}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {list.rounds.map((r) => (
          <li key={r.round_id}><button type="button" onClick={() => void open(r.round_id)} className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left hover:bg-slate-50">
            <span className="font-medium">{r.title}</span><span className={`rounded-md px-2 py-0.5 text-xs ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.text}</span>
            <span className="text-xs text-slate-500">{r.pitch_date ? thDate(r.pitch_date) : ""} · {r.presenters.join(", ")} · ให้คะแนนแล้ว {r.scored}/{r.total}</span>
          </button></li>))}
      </ul>
    </div>);
}

// ── สรุปตัดสิน ──
type DRow = { email: string; name: string; baselineOk: boolean | null; baseline: { passed: number; total: number } | null; pitches: { title: string; weighted: number | null }[]; pitchAvg: number | null; monthly: { month: string; score: number | null }[]; perfAvg: number | null; total: number | null; reason: string };
export function PitchDecision() {
  const [q, setQ] = useState({ jd_id: "", from: "2027-01", to: "2027-05" });
  const [d, setD] = useState<{ jd_id: string; templates: { jd_id: string; title: string }[]; rows: DRow[] } | null>(null); const [msg, setMsg] = useState<Msg>(null); const [loading, setLoading] = useState(false);
  const load = useCallback(async () => { setLoading(true); try { const j = await api(`/api/pitch?decision=1&jd_id=${encodeURIComponent(q.jd_id)}&from=${q.from}&to=${q.to}`); setD(j); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); } finally { setLoading(false); } }, [q]);
  useEffect(() => { void load(); }, [load]);
  return (
    <div className="space-y-3">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">JD ที่ใช้เทียบ baseline<select value={d?.jd_id ?? q.jd_id} onChange={(e) => setQ({ ...q, jd_id: e.target.value })} className={`${inp} min-w-56`}><option value="">— เลือก —</option>{d?.templates.map((x) => <option key={x.jd_id} value={x.jd_id}>{x.title}</option>)}</select></label>
        <label className="text-sm">ผลงานตั้งแต่<input type="month" value={q.from} onChange={(e) => setQ({ ...q, from: e.target.value })} className={inp} /></label>
        <label className="text-sm">ถึง<input type="month" value={q.to} onChange={(e) => setQ({ ...q, to: e.target.value })} className={inp} /></label>
        {loading && <span className="text-xs text-slate-400">กำลังคำนวณ…</span>}
      </div>
      <p className="text-sm text-slate-600">คะแนนรวม = <b>พิชชิ่ง 30%</b> + <b>ผลงาน 70%</b> (สเกล 100 ทั้งคู่) · คนที่ baseline JD ยังไม่ผ่าน ไม่คำนวณคะแนนรวม</p>
      {d && !d.rows.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มีผู้เข้าชิง (ผู้เสนอในรอบพิชชิ่งที่ปิดแล้ว)</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {d?.rows.map((r, i) => (
          <section key={r.email} className={`space-y-2 rounded-xl border bg-white p-4 ${i === 0 && r.total !== null ? "border-emerald-400 ring-1 ring-emerald-200" : "border-slate-200"}`}>
            <div className="flex items-baseline justify-between"><h3 className="text-lg font-semibold">{r.name}</h3><span className="text-3xl font-bold">{r.total ?? "—"}</span></div>
            {r.total === null && <p className="text-xs text-amber-700">ไม่คำนวณ: {r.reason}</p>}
            <dl className="grid grid-cols-3 gap-2 text-center text-sm">
              <div className={`rounded-lg p-2 ${r.baselineOk ? "bg-emerald-50" : "bg-amber-50"}`}><dt className="text-xs text-slate-500">JD baseline</dt><dd className="font-semibold">{r.baselineOk === null ? "ไม่ได้ผูก" : r.baselineOk ? "✓ ผ่าน" : "ยังไม่ผ่าน"}</dd>{r.baseline && <dd className="text-xs text-slate-500">{r.baseline.passed}/{r.baseline.total}</dd>}</div>
              <div className="rounded-lg bg-slate-50 p-2"><dt className="text-xs text-slate-500">พิชชิ่งเฉลี่ย (30%)</dt><dd className="font-semibold">{r.pitchAvg ?? "—"}</dd><dd className="text-xs text-slate-500">{r.pitches.length} รอบ</dd></div>
              <div className="rounded-lg bg-slate-50 p-2"><dt className="text-xs text-slate-500">ผลงานเฉลี่ย (70%)</dt><dd className="font-semibold">{r.perfAvg ?? "—"}</dd><dd className="text-xs text-slate-500">{r.monthly.filter((m) => m.score !== null).length}/{r.monthly.length} เดือน</dd></div>
            </dl>
            <details className="text-xs text-slate-600"><summary className="cursor-pointer">รายละเอียด</summary>
              <ul className="mt-1">{r.pitches.map((p, k) => <li key={k}>พิชชิ่ง: {p.title} · {p.weighted ?? "—"}</li>)}</ul>
              <ul className="mt-1">{r.monthly.map((m) => <li key={m.month}>ผลงาน {thMonth(m.month)}: {m.score ?? "ไม่มีข้อมูล"}</li>)}</ul>
            </details>
          </section>))}
      </div>
    </div>);
}

// ── แท็บคะแนนพิชชิ่งในหน้าบุคคล ──
type PRound = { round_id: string; title: string; pitch_date: string; status: string; idea_title: string; file_link: string; criteria: (Criterion & { score: number | null; comment: string })[]; comment: string; weighted: number | null };
export function PitchTab({ email }: { email: string }) {
  const [d, setD] = useState<{ isSelf: boolean; canManage: boolean; rounds: PRound[]; average: number | null } | null>(null); const [err, setErr] = useState("");
  useEffect(() => { void (async () => { try { setD(await api(`/api/people/pitch?user=${encodeURIComponent(email)}`)); } catch (e) { setErr(e instanceof Error ? e.message : "โหลดไม่สำเร็จ"); } })(); }, [email]);
  if (err) return <p className="text-sm text-red-600">{err}</p>;
  if (!d) return <p className="p-6 text-slate-500">กำลังโหลด…</p>;
  return (
    <div className="space-y-3">
      <div className="flex items-baseline gap-3 rounded-xl border border-slate-200 bg-white p-4"><span className="text-sm text-slate-600">คะแนนเฉลี่ยสะสม (รอบที่ปิดแล้ว)</span><span className="ml-auto text-3xl font-bold text-brand-700">{d.average ?? "—"}</span></div>
      {!d.rounds.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{d.isSelf ? "ยังไม่มีผลพิชชิ่ง — คะแนนจะแสดงหลังผู้บริหารปิดรอบ" : "ยังไม่มีรอบพิชชิ่ง"}</p>}
      {d.rounds.map((r) => (
        <section key={r.round_id} className="space-y-2 rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-baseline gap-2"><h3 className="font-semibold">{r.title}</h3><span className="text-xs text-slate-500">{r.pitch_date ? thDate(r.pitch_date) : ""}{r.status !== "closed" ? " · ยังไม่ปิดรอบ (พนักงานยังไม่เห็น)" : ""}</span><span className="ml-auto text-2xl font-bold">{r.weighted ?? "—"}</span></div>
          {r.idea_title && <p className="text-sm">💡 {r.idea_title}{r.file_link && <a href={r.file_link} target="_blank" rel="noopener noreferrer" className="ml-2 text-brand-700 underline">ไฟล์</a>}</p>}
          <table className="w-full text-sm"><tbody>{r.criteria.map((c) => (
            <tr key={c.key} className="border-t border-slate-100 align-top"><td className="py-1 pr-2">{c.label} <span className="text-xs text-slate-400">{c.weight}%</span>{c.comment && <div className="text-xs text-slate-600">“{c.comment}”</div>}</td><td className="whitespace-nowrap py-1 text-right font-semibold">{c.score ?? "—"} / 5</td></tr>))}</tbody></table>
          {r.comment && <p className="rounded bg-slate-50 p-2 text-sm">💬 {r.comment}</p>}
        </section>))}
      {d.isSelf && <p className="text-xs text-slate-500">🔒 เห็นเฉพาะคุณและผู้บริหาร</p>}
    </div>);
}
