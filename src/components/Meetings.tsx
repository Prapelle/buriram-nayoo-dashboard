"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";

type Task = { task_id: string; assignee: string; what: string; place: string; how: string; due_date: string; status: string; done_day?: string };
type Meeting = { meeting_id: string; title: string; meeting_date: string; attendees: string[]; decisions: string; created_by: string; updated_at: string; tasks: Task[] };
type Data = { meetings: Meeting[]; users: { email: string; name: string }[]; statuses: string[]; canManage: boolean; me: string; today: string };
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const inpErr = "w-full rounded-md border border-red-500 bg-red-50 px-2 py-1.5 text-sm ring-1 ring-red-300";
const STATUS_CLS: Record<string, string> = { "รอทำ": "bg-slate-100 text-slate-700", "กำลังทำ": "bg-amber-100 text-amber-800", "เสร็จ": "bg-emerald-100 text-emerald-800" };
const thai = (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}/${Number(d.slice(0, 4)) + 543}` : "");
async function api(url: string, init?: RequestInit) { const r = await fetch(url, { cache: "no-store", ...init }); const j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.error ?? "ผิดพลาด"), { fields: j.fields as Record<string, string> | undefined }); return j; }
const json = (method: string, body: unknown): RequestInit => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const blankTask = (): Task => ({ task_id: "", assignee: "", what: "", place: "", how: "", due_date: "", status: "รอทำ" });

/** บันทึกประชุม (8/12/2026) */
export function Meetings() {
  const [d, setD] = useState<Data | null>(null); const [msg, setMsg] = useState<Msg>(null); const [busy, setBusy] = useState(false); const [errs, setErrs] = useState<Record<string, string>>({});
  const [form, setForm] = useState<(Omit<Meeting, "created_by" | "updated_at"> & { updated_at?: string }) | null>(null);
  const [open, setOpen] = useState<string | null>(null); const [mineOnly, setMineOnly] = useState(false); const [q, setQ] = useState("");
  const load = useCallback(async () => { try { setD(await api("/api/meetings")); } catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); } }, []);
  useEffect(() => { void load(); const id = new URLSearchParams(window.location.search).get("id"); if (id) setOpen(id); }, [load]);
  const nameOf = (e: string) => d?.users.find((u) => u.email === e)?.name ?? e.split("@")[0];
  const run = async (fn: () => Promise<void>) => { setBusy(true); setErrs({}); try { await fn(); } catch (x) { const er = x as Error & { fields?: Record<string, string> }; setErrs(er.fields ?? {}); setMsg({ type: "error", text: er.message }); } finally { setBusy(false); } };
  const save = () => form && run(async () => {
    const r = await api("/api/meetings", json("POST", { ...form, meeting_id: form.meeting_id || undefined, updated_at_seen: form.updated_at }));
    setForm(null); await load(); setOpen(r.meeting.meeting_id);
    setMsg({ type: "ok", text: `บันทึกแล้ว${r.notified ? ` · แจ้งเตือน ${r.notified} รายการ` : ""}` });
  });
  const setStatus = (t: Task, status: string) => run(async () => { await api("/api/meetings", json("PATCH", { task_id: t.task_id, status })); await load(); setMsg({ type: "ok", text: `"${t.what}" → ${status}` }); });
  const remove = (m: Meeting) => { if (window.confirm(`ลบบันทึกประชุม "${m.title}" พร้อมรายการงานทั้งหมด?`)) void run(async () => { await api(`/api/meetings?id=${encodeURIComponent(m.meeting_id)}`, { method: "DELETE" }); setOpen(null); await load(); setMsg({ type: "ok", text: "ลบแล้ว" }); }); };
  const e = (k: string) => (errs[k] ? <span role="alert" className="mt-0.5 block text-xs font-medium text-red-600">⚠ {errs[k]}</span> : null);
  const ic = (k: string) => (errs[k] ? inpErr : inp);
  const setT = (i: number, k: keyof Task, v: string) => form && setForm({ ...form, tasks: form.tasks.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
  const shown = useMemo(() => (d?.meetings ?? []).filter((m) => (!mineOnly || m.attendees.includes(d!.me) || m.tasks.some((t) => t.assignee === d!.me)) && (!q || `${m.title} ${m.decisions} ${m.tasks.map((t) => t.what).join(" ")}`.toLowerCase().includes(q.toLowerCase()))), [d, mineOnly, q]);

  if (!d) return <p className="p-6 text-slate-500">กำลังโหลด…</p>;
  if (form) return (
    <div className="space-y-4">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">{form.meeting_id ? "แก้ไขบันทึกประชุม" : "บันทึกประชุมใหม่"}</h2>
        <div className="grid gap-2 sm:grid-cols-[2fr_1fr]">
          <label className="text-sm">หัวข้อ *<input value={form.title} onChange={(x) => setForm({ ...form, title: x.target.value })} maxLength={200} placeholder="เช่น ประชุมทีมประจำสัปดาห์" className={ic("title")} />{e("title")}</label>
          <label className="text-sm">วันที่ *<input type="date" value={form.meeting_date} onChange={(x) => setForm({ ...form, meeting_date: x.target.value })} className={ic("meeting_date")} />{e("meeting_date")}</label>
        </div>
        <fieldset className={`rounded-md border p-2 ${errs.attendees ? "border-red-500 bg-red-50" : "border-slate-200"}`}><legend className="px-1 text-sm">ผู้เข้าร่วม * <button type="button" onClick={() => setForm({ ...form, attendees: d.users.map((u) => u.email) })} className="ml-2 text-xs text-brand-700 underline">เลือกทุกคน</button> <button type="button" onClick={() => setForm({ ...form, attendees: [] })} className="text-xs text-slate-500 underline">ล้าง</button></legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">{d.users.map((u) => <label key={u.email} className="inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={form.attendees.includes(u.email)} onChange={(x) => setForm({ ...form, attendees: x.target.checked ? [...form.attendees, u.email] : form.attendees.filter((a) => a !== u.email) })} />{u.name}</label>)}</div>{e("attendees")}</fieldset>
        <label className="block text-sm">เรื่องที่ตัดสินใจ<textarea value={form.decisions} onChange={(x) => setForm({ ...form, decisions: x.target.value })} rows={5} maxLength={5000} placeholder={"เช่น\n- เลื่อนงาน Home expo เป็นมีนาคม\n- ใช้งบโฆษณาเดือนหน้า 30,000 บาท"} className={ic("decisions")} />{e("decisions")}</label>
        <div className="space-y-2">
          <div className="text-sm font-medium">รายการงาน {e("tasks")}</div>
          {form.tasks.map((t, i) => (
            <div key={i} className="space-y-2 rounded-lg bg-slate-50 p-3">
              <div className="grid gap-2 sm:grid-cols-[1fr_2fr_1fr_1fr]">
                <label className="text-xs">ใคร *<select value={t.assignee} onChange={(x) => setT(i, "assignee", x.target.value)} className={ic(`tasks.${i}.assignee`)}><option value="">— เลือก —</option>{d.users.map((u) => <option key={u.email} value={u.email}>{u.name}</option>)}</select>{e(`tasks.${i}.assignee`)}</label>
                <label className="text-xs">ทำอะไร *<input value={t.what} onChange={(x) => setT(i, "what", x.target.value)} maxLength={500} placeholder="เช่น จองบูธงาน Home expo" className={ic(`tasks.${i}.what`)} />{e(`tasks.${i}.what`)}</label>
                <label className="text-xs">กำหนดเสร็จ *<input type="date" value={t.due_date} onChange={(x) => setT(i, "due_date", x.target.value)} className={ic(`tasks.${i}.due_date`)} />{e(`tasks.${i}.due_date`)}</label>
                <label className="text-xs">สถานะ<select value={t.status} onChange={(x) => setT(i, "status", x.target.value)} className={inp}>{d.statuses.map((s) => <option key={s}>{s}</option>)}</select></label>
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
                <label className="text-xs">ที่ไหน<input value={t.place} onChange={(x) => setT(i, "place", x.target.value)} maxLength={300} placeholder="เช่น เซ็นทรัลบุรีรัมย์" className={ic(`tasks.${i}.place`)} /></label>
                <label className="text-xs">ทำอย่างไร<input value={t.how} onChange={(x) => setT(i, "how", x.target.value)} maxLength={1000} placeholder="เช่น โทรคุยฝ่ายการตลาดห้าง ขอแผนผังบูธ" className={ic(`tasks.${i}.how`)} /></label>
                <button type="button" onClick={() => setForm({ ...form, tasks: form.tasks.filter((_, j) => j !== i) })} className="self-end rounded-md border border-red-200 px-3 py-1.5 text-sm text-red-700">ลบงาน</button>
              </div>
            </div>))}
          <button type="button" onClick={() => setForm({ ...form, tasks: [...form.tasks, blankTask()] })} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm">＋ เพิ่มงาน</button>
        </div>
        <p className="text-xs text-slate-500">บันทึกแล้วแจ้งเตือนผู้เข้าร่วม และคนรับผิดชอบแต่ละงาน (กระดิ่ง + มือถือ) · แก้ไขทีหลังแจ้งเฉพาะคนที่เพิ่มใหม่ / งานที่เพิ่มหรือเปลี่ยนคนรับผิดชอบ</p>
        <div className="flex gap-2"><button type="button" disabled={busy} onClick={save} className={btn.primary}>บันทึก</button><button type="button" disabled={busy} onClick={() => { setForm(null); setErrs({}); }} className={btn.secondary}>ยกเลิก</button></div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex flex-wrap items-center gap-2">
        {d.canManage && <button type="button" onClick={() => setForm({ meeting_id: "", title: "", meeting_date: d.today, attendees: [], decisions: "", tasks: [blankTask()] })} className={btn.primary}>＋ บันทึกประชุมใหม่</button>}
        <input value={q} onChange={(x) => setQ(x.target.value)} placeholder="ค้นหัวข้อ / เรื่อง / งาน" className={`${inp} max-w-xs`} aria-label="ค้นหา" />
        <label className="inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={mineOnly} onChange={(x) => setMineOnly(x.target.checked)} /> เฉพาะที่ฉันเกี่ยวข้อง</label>
      </div>
      {!shown.length && <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">ยังไม่มีบันทึกประชุม</p>}
      {shown.map((m) => {
        const isOpen = open === m.meeting_id, late = m.tasks.filter((t) => t.status !== "เสร็จ" && t.due_date < d.today).length, done = m.tasks.filter((t) => t.status === "เสร็จ").length;
        return (
          <div key={m.meeting_id} className="rounded-xl border border-slate-200 bg-white">
            <button type="button" onClick={() => setOpen(isOpen ? null : m.meeting_id)} className="flex w-full flex-wrap items-baseline gap-x-3 gap-y-1 p-4 text-left">
              <span className="text-slate-400">{isOpen ? "▾" : "▸"}</span><span className="font-semibold">{m.title}</span><span className="text-sm text-slate-500">{thai(m.meeting_date)}</span>
              <span className="text-xs text-slate-500">ผู้เข้าร่วม {m.attendees.length} · งาน {done}/{m.tasks.length} เสร็จ</span>{late > 0 && <span className="rounded bg-red-100 px-1.5 text-xs text-red-700">เลยกำหนด {late}</span>}
            </button>
            {isOpen && <div className="space-y-3 border-t border-slate-100 p-4 text-sm">
              <div><span className="text-slate-500">ผู้เข้าร่วม:</span> {m.attendees.map(nameOf).join(", ")}</div>
              {m.decisions && <div><div className="text-slate-500">เรื่องที่ตัดสินใจ</div><div className="whitespace-pre-wrap rounded-md bg-slate-50 p-2">{m.decisions}</div></div>}
              {m.tasks.length > 0 && <div className="overflow-x-auto"><table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-500"><tr><th className="py-1">ใคร</th><th>ทำอะไร</th><th>ที่ไหน</th><th>ทำอย่างไร</th><th>กำหนดเสร็จ</th><th>สถานะ</th></tr></thead>
                <tbody>{m.tasks.map((t) => { const can = d.canManage || t.assignee === d.me, isLate = t.status !== "เสร็จ" && t.due_date < d.today; return (
                  <tr key={t.task_id} className={`border-t border-slate-100 align-top ${t.assignee === d.me ? "bg-brand-50/40" : ""}`}>
                    <td className="py-1.5 pr-2 whitespace-nowrap">{nameOf(t.assignee)}</td><td className="pr-2">{t.what}</td><td className="pr-2 text-slate-600">{t.place || "—"}</td><td className="pr-2 text-slate-600">{t.how || "—"}</td>
                    <td className={`pr-2 whitespace-nowrap ${isLate ? "font-medium text-red-700" : ""}`}>{thai(t.due_date)}{isLate && " ⚠"}</td>
                    <td>{can ? <select value={t.status} disabled={busy} onChange={(x) => setStatus(t, x.target.value)} aria-label={`สถานะ ${t.what}`} className={`rounded-md border-0 px-2 py-1 text-xs ${STATUS_CLS[t.status]}`}>{d.statuses.map((s) => <option key={s}>{s}</option>)}</select>
                      : <span className={`rounded-md px-2 py-1 text-xs ${STATUS_CLS[t.status]}`}>{t.status}</span>}</td>
                  </tr>); })}</tbody></table></div>}
              {d.canManage && <div className="flex gap-2"><button type="button" disabled={busy} onClick={() => setForm({ meeting_id: m.meeting_id, title: m.title, meeting_date: m.meeting_date, attendees: m.attendees, decisions: m.decisions, tasks: m.tasks.map((t) => ({ ...t })), updated_at: m.updated_at })} className={`${btn.secondary} !h-8 !px-3`}>✎ แก้ไข</button>
                <button type="button" disabled={busy} onClick={() => remove(m)} className="rounded-lg border border-red-300 px-3 text-sm text-red-700">🗑 ลบ</button></div>}
            </div>}
          </div>);
      })}
    </div>
  );
}
