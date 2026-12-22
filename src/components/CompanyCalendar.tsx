"use client";
import { LinkInput } from "@/components/LinkInput";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Notice, type Msg } from "./Toast";
import { btn } from "./PageHeader";

/**
 * ปฏิทินบริษัท (ระบบทีม เฟส 5A, 10/12/2026)
 * - ปฏิทินรวม / ของฉัน (จำในเบราว์เซอร์) · เปิดปิดชั้นข้อมูล · เดือน / สัปดาห์ / รายการ (มือถือเริ่มที่รายการ)
 * - กด ＋ ในวัน → นัดหมาย หรือ โน้ต (To-do) · Super Admin เลือก "ดูของ" ทีละคน
 * สิทธิ์ทั้งหมดตรวจที่ API — หน้านี้แสดงเฉพาะสิ่งที่ API ส่งมา
 */
export type Item = { id: string; layer: Layer; title: string; start: string; end: string; all_day: boolean; href: string; done: boolean; cancelled?: boolean; mine: boolean; sub?: string; meta?: Record<string, string> };
type Layer = "event" | "company" | "production" | "meeting" | "plan" | "client" | "oo" | "note";
type Person = { email: string; name: string };
type Feed = { from: string; to: string; today: string; me: string; canWrite: boolean; superAdmin: boolean; gcalEnabled?: boolean; people: Person[]; taggable: Person[]; items: Item[] };
type EventDetail = { event: Record<string, string> & { all_day: boolean; creator_name: string }; attendees: Person[]; canEdit: boolean };

export const LAYER_UI: Record<Layer, { label: string; icon: string; cls: string; dot: string }> = {
  event: { label: "นัดหมาย", icon: "📅", cls: "bg-indigo-50 text-indigo-900 border-indigo-200", dot: "bg-indigo-600" },
  company: { label: "อีเวนต์บริษัท", icon: "🎪", cls: "bg-rose-100 text-rose-900 border-rose-300 font-semibold", dot: "bg-rose-600" },
  production: { label: "งาน Production", icon: "🎬", cls: "bg-pink-50 text-pink-900 border-pink-200", dot: "bg-pink-500" },
  meeting: { label: "งานจากประชุม", icon: "✅", cls: "bg-amber-50 text-amber-900 border-amber-200", dot: "bg-amber-500" },
  plan: { label: "แผนงาน", icon: "🗂️", cls: "bg-sky-50 text-sky-900 border-sky-200", dot: "bg-sky-600" },
  client: { label: "นัดลูกค้า", icon: "🤝", cls: "bg-emerald-50 text-emerald-900 border-emerald-200", dot: "bg-emerald-600" },
  oo: { label: "1:1", icon: "💬", cls: "bg-violet-50 text-violet-900 border-violet-200", dot: "bg-violet-600" },
  note: { label: "โน้ต", icon: "📝", cls: "bg-yellow-50 text-yellow-900 border-yellow-300", dot: "bg-yellow-500" },
};
const LAYERS = Object.keys(LAYER_UI) as Layer[];
const KINDS = ["ประชุม", "อีเวนต์บริษัท", "นัดลูกค้า", "ลงพื้นที่", "ถ่ายงาน", "อื่นๆ"];
const GROUPS = ["ทุกคน", "ทีม Production", "ทีมขาย"];
const WD = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const inp = "w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm";
const pad = (n: number) => String(n).padStart(2, "0");
const addDays = (d: string, n: number) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const dow = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();
const monthLabel = (d: string) => new Intl.DateTimeFormat("th-TH", { month: "long", year: "numeric" }).format(new Date(d.slice(0, 7) + "-15T00:00:00Z"));
const dayLabel = (d: string) => new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "short" }).format(new Date(d + "T12:00:00Z"));
const timeOf = (s: string) => (s.length > 10 ? s.slice(11, 16) : "");
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ไม่มี storage */ } } };
async function api(url: string, body?: unknown) {
  const r = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error ?? `HTTP ${r.status}`), { fields: j.fields as Record<string, string> | undefined });
  return j;
}
/** วันทั้งหมดที่รายการครอบคลุม (นัดหลายวัน) */
const daysOf = (i: Item) => { const s = i.start.slice(0, 10), e = (i.end || i.start).slice(0, 10), out: string[] = []; for (let d = s; d <= e && out.length < 62; d = addDays(d, 1)) out.push(d); return out; };

function Chip({ i, onOpen, compact }: { i: Item; onOpen: (i: Item) => void; compact?: boolean }) {
  const ui = LAYER_UI[i.layer], t = i.all_day ? "" : timeOf(i.start);
  return (
    <button type="button" onClick={() => onOpen(i)} title={`${ui.label}: ${i.title}${i.sub ? ` · ${i.sub}` : ""}`}
      className={`block w-full rounded border px-1.5 py-0.5 text-left text-[11px] leading-snug ${ui.cls} ${i.done || i.cancelled ? "opacity-60" : ""}`}>
      <span className={`${compact ? "line-clamp-2" : ""} ${i.cancelled || i.done ? "line-through" : ""}`}><span aria-hidden>{ui.icon} </span>{t && <b>{t} </b>}{i.title}</span>
      {!compact && i.sub && <span className="block text-[10px] opacity-80">{i.sub}</span>}
    </button>);
}

// ── ฟอร์มโน้ต (ใช้ทั้งปฏิทินบริษัทและ Production Calendar) ──
const NOTE_VIS = [["private", "🔒 เฉพาะฉัน"], ["people", "👥 คนที่เลือก"], ["company", "🏢 ทั้งบริษัท"]] as const;
export function NoteDialog({ note, day, source, me, people, onClose, onSaved }: { note?: Item | null; day: string; source: "calendar" | "production"; me: string; people: Person[]; onClose: () => void; onSaved: (msg: string) => void }) {
  const [f, setF] = useState({ note_date: note ? note.start.slice(0, 10) : day, note_time: note && !note.all_day ? timeOf(note.start) : "", text: note?.title ?? "", remind_at: note?.meta?.remind_at ?? "",
    visibility: note?.meta?.visibility || "private", shared_with: (note?.meta?.shared_with ?? "").split(",").filter(Boolean) });
  const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  // แก้ได้เฉพาะเจ้าของโน้ต (คนที่ถูกแชร์ให้ / ผู้บริหาร อ่านอย่างเดียว)
  const readOnly = !!note && (note.meta?.owner ?? "") !== me;
  const go = async (body: unknown, msg: string) => { setBusy(true); setErr(""); try { await api("/api/calendar", body); onSaved(msg); } catch (e) { setErrs((e as { fields?: Record<string, string> }).fields ?? {}); setErr(e instanceof Error ? e.message : "ผิดพลาด"); } finally { setBusy(false); } };
  const e = (k: string) => (errs[k] ? <span role="alert" className="block text-xs text-red-600">⚠ {errs[k]}</span> : null);
  const others = people.filter((p) => p.email !== me);
  const toggle = (em: string) => setF({ ...f, shared_with: f.shared_with.includes(em) ? f.shared_with.filter((x) => x !== em) : [...f.shared_with, em] });
  return (
    <Modal title={note ? (readOnly ? "โน้ต" : "แก้โน้ต") : "โน้ต (To-do)"} onClose={onClose}>
      {readOnly ? (
        <div className="space-y-2 text-sm"><p className="whitespace-pre-wrap">{note!.title}</p><p className="text-xs text-slate-500">{note!.sub} · {dayLabel(note!.start.slice(0, 10))}{timeOf(note!.start) ? ` ${timeOf(note!.start)}` : ""} · อ่านได้อย่างเดียว (แก้ได้เฉพาะเจ้าของโน้ต)</p></div>
      ) : (<>
        <label className="block text-sm">ข้อความ *<textarea value={f.text} onChange={(x) => setF({ ...f, text: x.target.value })} rows={3} maxLength={1000} className={inp} autoFocus />{e("text")}</label>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-sm">วันที่<input type="date" value={f.note_date} onChange={(x) => setF({ ...f, note_date: x.target.value })} className={inp} />{e("note_date")}</label>
          <label className="text-sm">เวลา (ถ้ามี)<input type="time" value={f.note_time} onChange={(x) => setF({ ...f, note_time: x.target.value })} className={inp} />{e("note_time")}</label>
        </div>
        <label className="block text-sm">เตือนฉัน (ถ้ามี)<input type="datetime-local" value={f.remind_at} onChange={(x) => setF({ ...f, remind_at: x.target.value })} className={inp} />{e("remind_at")}</label>
        <fieldset className="space-y-2 text-sm">
          <legend className="mb-1">ใครเห็น</legend>
          <div className="flex flex-wrap gap-1.5">{NOTE_VIS.map(([k, l]) => (
            <button key={k} type="button" aria-pressed={f.visibility === k} onClick={() => setF({ ...f, visibility: k })} className={`rounded-full border px-3 py-1 text-xs ${f.visibility === k ? "border-brand-600 bg-brand-50 font-semibold text-brand-700" : "border-slate-300 text-slate-600"}`}>{l}</button>))}</div>
          {f.visibility === "people" && (
            <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-md border border-slate-200 p-2">{others.map((p) => (
              <label key={p.email} className={`flex cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${f.shared_with.includes(p.email) ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300"}`}>
                <input type="checkbox" className="sr-only" checked={f.shared_with.includes(p.email)} onChange={() => toggle(p.email)} />{f.shared_with.includes(p.email) ? "✓ " : ""}{p.name}</label>))}
            </div>)}
          {e("shared_with")}{e("visibility")}
          <p className="rounded-md bg-slate-50 px-2 py-1 text-xs text-slate-600">{f.visibility === "private" ? "🔒 เห็นเฉพาะคุณและผู้บริหาร" : f.visibility === "people" ? `👥 คุณ ผู้บริหาร และคนที่เลือก${f.shared_with.length ? ` (${f.shared_with.length} คน)` : ""} เห็น · คนที่เลือกได้แจ้งเตือน · แก้ได้เฉพาะคุณ` : "🏢 ทุกคนในบริษัทเห็น (ไม่แจ้งเตือน) · แก้ได้เฉพาะคุณ"}</p>
        </fieldset>
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => go({ action: "note_save", id: note?.id, data: f, source }, "บันทึกโน้ตแล้ว")} className={btn.primary}>บันทึก</button>
          {note && <button type="button" disabled={busy} onClick={() => go({ action: "note_done", id: note.id, done: !note.done }, note.done ? "เปิดโน้ตอีกครั้ง" : "ติ๊กเสร็จแล้ว")} className={btn.secondary}>{note.done ? "ยังไม่เสร็จ" : "✓ เสร็จแล้ว"}</button>}
          {note && <button type="button" disabled={busy} onClick={() => window.confirm("ลบโน้ตนี้?") && go({ action: "note_delete", id: note.id }, "ลบโน้ตแล้ว")} className="rounded-lg border border-red-300 px-3 text-sm text-red-700">ลบ</button>}
        </div>
      </>)}
    </Modal>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl bg-white p-4 shadow-xl sm:rounded-2xl">
        <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{title}</h2><button type="button" onClick={onClose} aria-label="ปิด" className="rounded px-2 text-xl text-slate-500">×</button></div>
        {children}
      </div>
    </div>);
}

// ── รายละเอียดนัด ──
export function EventView({ id, onClose, onEdit, onChanged }: { id: string; onClose: () => void; onEdit?: (d: EventDetail) => void; onChanged: (msg: string) => void }) {
  const [d, setD] = useState<EventDetail | null>(null); const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { void (async () => { try { setD(await api(`/api/calendar?event=${encodeURIComponent(id)}`)); } catch (e) { setErr(e instanceof Error ? e.message : "โหลดไม่สำเร็จ"); } })(); }, [id]);
  const cancel = async () => { if (!window.confirm("ยกเลิกนัดนี้? ผู้เข้าร่วมจะได้รับแจ้งเตือน")) return; setBusy(true); try { await api("/api/calendar", { action: "event_cancel", id }); onChanged("ยกเลิกนัดแล้ว · แจ้งผู้เข้าร่วมแล้ว"); } catch (e) { setErr(e instanceof Error ? e.message : "ผิดพลาด"); } finally { setBusy(false); } };
  const retry = async () => { setBusy(true); setErr(""); try { const r = await api("/api/calendar", { action: "event_gcal_retry", id }); if (r.gcal_sync === "failed") setErr("ยังส่งไม่สำเร็จ — ระบบจะลองซ้ำให้อัตโนมัติ"); setD(await api(`/api/calendar?event=${encodeURIComponent(id)}`)); } catch (e) { setErr(e instanceof Error ? e.message : "ผิดพลาด"); } finally { setBusy(false); } };
  const ev = d?.event, cancelled = ev?.status === "cancelled";
  return (
    <Modal title={ev ? ev.title : "นัดหมาย"} onClose={onClose}>
      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      {!d && !err && <p className="text-sm text-slate-500">กำลังโหลด…</p>}
      {ev && (
        <div className="space-y-2 text-sm">
          {cancelled && <p className="rounded bg-red-50 px-2 py-1 text-red-700">นัดนี้ถูกยกเลิกแล้ว</p>}
          <p className={cancelled ? "line-through" : ""}>🕑 {ev.all_day ? `${dayLabel(ev.start_at)}${ev.end_at !== ev.start_at ? ` – ${dayLabel(ev.end_at)}` : ""} (ทั้งวัน)` : `${dayLabel(ev.start_at.slice(0, 10))} ${timeOf(ev.start_at)}–${ev.end_at.slice(0, 10) !== ev.start_at.slice(0, 10) ? dayLabel(ev.end_at.slice(0, 10)) + " " : ""}${timeOf(ev.end_at)}`}</p>
          <p className="text-slate-600">{ev.kind}{ev.location ? ` · 📍 ${ev.location}` : ""} · {ev.visibility === "attendees" ? "🔒 เฉพาะคนที่ถูกแท็ก" : "ทั้งบริษัท"}</p>
          {(ev.gcal_sync === "failed" || ev.gcal_sync === "pending") && !cancelled && (
            <div className="flex flex-wrap items-center gap-2 rounded bg-amber-50 px-2 py-1 text-amber-800">⚠ ยังไม่ได้ส่งเชิญเข้า Google Calendar
              {d!.canEdit && <button type="button" disabled={busy} onClick={retry} className="rounded border border-amber-400 px-2 text-xs">ลองใหม่</button>}<span className="text-xs">(ระบบลองซ้ำให้อัตโนมัติ)</span></div>)}
          {ev.gcal_sync === "ok" && !cancelled && <p className="text-xs text-emerald-700">✓ ส่งเชิญเข้า Google Calendar จากอีเมลบริษัทแล้ว</p>}
          {ev.meet_url && <a href={ev.meet_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white">🎥 เข้าประชุมออนไลน์</a>}
          {ev.detail && <p className="whitespace-pre-wrap rounded bg-slate-50 p-2">{ev.detail}</p>}
          <p><span className="text-slate-500">ผู้เข้าร่วม:</span> {d!.attendees.map((a) => a.name).join(", ") || "—"}</p>
          <p className="text-xs text-slate-500">สร้างโดย {ev.creator_name}</p>
          {d!.canEdit && !cancelled && <div className="flex gap-2 pt-1">{onEdit && <button type="button" onClick={() => onEdit(d!)} className={btn.secondary}>✎ แก้ไข</button>}<button type="button" disabled={busy} onClick={cancel} className="rounded-lg border border-red-300 px-3 text-sm text-red-700">ยกเลิกนัด</button></div>}
        </div>)}
    </Modal>
  );
}

// ── ฟอร์มนัด ──
function EventForm({ init, people, gcal, onClose, onSaved }: { init: { id?: string; day: string; d?: EventDetail }; people: Person[]; gcal: boolean; onClose: () => void; onSaved: (msg: string, id: string) => void }) {
  const ev = init.d?.event;
  const [f, setF] = useState(() => ({
    title: ev?.title ?? "", kind: ev?.kind ?? "ประชุม", all_day: ev ? ev.all_day : false,
    sd: ev ? ev.start_at.slice(0, 10) : init.day, st: ev && !ev.all_day ? timeOf(ev.start_at) : "10:00",
    ed: ev ? ev.end_at.slice(0, 10) : init.day, et: ev && !ev.all_day ? timeOf(ev.end_at) : "11:00",
    location: ev?.location ?? "", detail: ev?.detail ?? "", visibility: ev?.visibility ?? "company", meet_url: ev?.meet_url ?? "", remind_minutes: ev?.remind_minutes || "60",
    attendees: init.d?.attendees.map((a) => a.email) ?? [] as string[], groups: [] as string[],
    invite_google: ev ? !!ev.gcal_sync && ev.gcal_sync !== "off" : false, online: ev ? ev.online === "y" : false,
  }));
  const [errs, setErrs] = useState<Record<string, string>>({}); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const e = (k: string) => (errs[k] ? <span role="alert" className="block text-xs text-red-600">⚠ {errs[k]}</span> : null);
  const save = async () => {
    setBusy(true); setErr("");
    const data = { title: f.title, kind: f.kind, all_day: f.all_day, start_at: f.all_day ? f.sd : `${f.sd}T${f.st}`, end_at: f.all_day ? f.ed : `${f.ed}T${f.et}`, location: f.location, detail: f.detail, visibility: f.visibility, meet_url: f.meet_url, remind_minutes: Number(f.remind_minutes), attendees: f.attendees, groups: f.groups, invite_google: gcal && f.invite_google, online: gcal && f.online };
    try { const r = await api("/api/calendar", { action: "event_save", id: init.id, data }); onSaved(`บันทึกนัดแล้ว${r.notified ? ` · แจ้งเตือน ${r.notified} คน` : ""}${r.gcal_sync === "ok" ? " · ส่งเชิญ Google Calendar แล้ว" : r.gcal_sync === "failed" ? " · ⚠ ยังส่งเชิญ Google ไม่สำเร็จ (ระบบจะลองซ้ำ)" : ""}`, r.event_id); }
    catch (x) { setErrs((x as { fields?: Record<string, string> }).fields ?? {}); setErr(x instanceof Error ? x.message : "ผิดพลาด"); } finally { setBusy(false); }
  };
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  return (
    <Modal title={init.id ? "แก้นัดหมาย" : "นัดหมายใหม่"} onClose={onClose}>
      <label className="block text-sm">ชื่อ *<input value={f.title} onChange={(x) => setF({ ...f, title: x.target.value })} maxLength={200} placeholder="เช่น ประชุมทีม Production / ออกกองถ่าย" className={inp} autoFocus />{e("title")}</label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">ประเภท<select value={f.kind} onChange={(x) => setF({ ...f, kind: x.target.value })} className={inp}>{KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label className="mt-6 inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={f.all_day} onChange={(x) => setF({ ...f, all_day: x.target.checked })} /> ทั้งวัน</label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">เริ่ม<input type="date" value={f.sd} onChange={(x) => setF({ ...f, sd: x.target.value, ed: x.target.value > f.ed ? x.target.value : f.ed })} className={inp} />{!f.all_day && <input type="time" value={f.st} onChange={(x) => setF({ ...f, st: x.target.value })} className={`${inp} mt-1`} aria-label="เวลาเริ่ม" />}{e("start_at")}</label>
        <label className="text-sm">จบ<input type="date" value={f.ed} onChange={(x) => setF({ ...f, ed: x.target.value })} className={inp} />{!f.all_day && <input type="time" value={f.et} onChange={(x) => setF({ ...f, et: x.target.value })} className={`${inp} mt-1`} aria-label="เวลาจบ" />}{e("end_at")}</label>
      </div>
      <label className="block text-sm">สถานที่<input value={f.location} onChange={(x) => setF({ ...f, location: x.target.value })} maxLength={300} className={inp} />{e("location")}</label>
      {gcal && (
        <div className="space-y-1 rounded-md bg-emerald-50 p-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.invite_google} onChange={(x) => setF({ ...f, invite_google: x.target.checked, online: x.target.checked ? f.online : false })} /> ส่งเชิญเข้า Google Calendar <span className="text-xs text-slate-500">(จากอีเมลบริษัท ถึงอีเมลของคนที่ถูกแท็ก)</span></label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.online} onChange={(x) => setF({ ...f, online: x.target.checked, invite_google: x.target.checked ? true : f.invite_google })} /> ออนไลน์ (Google Meet) <span className="text-xs text-slate-500">สร้างลิงก์ Meet ให้อัตโนมัติ</span></label>
        </div>)}
      <div className="text-sm">ลิงก์ประชุม (ถ้ามี)
        <div className="flex gap-2"><LinkInput value={f.meet_url} onChange={(v) => setF({ ...f, meet_url: v })} placeholder="https://meet.google.com/…" className={`${inp} min-w-0 flex-1`} /><a href="https://meet.new" target="_blank" rel="noopener noreferrer" className="whitespace-nowrap rounded-md border border-slate-300 px-2 py-1.5 text-xs">เปิด meet.new</a></div>{e("meet_url")}
      </div>
      <label className="block text-sm">รายละเอียด<textarea value={f.detail} onChange={(x) => setF({ ...f, detail: x.target.value })} rows={3} maxLength={3000} className={inp} />{e("detail")}</label>
      <fieldset className={`rounded-md border p-2 ${errs.attendees ? "border-red-500" : "border-slate-200"}`}>
        <legend className="px-1 text-sm">ใครต้องเข้า</legend>
        <div className="mb-1 flex flex-wrap gap-1">{GROUPS.map((g) => <button key={g} type="button" aria-pressed={f.groups.includes(g)} onClick={() => setF({ ...f, groups: toggle(f.groups, g) })} className={`rounded-full border px-2 py-0.5 text-xs ${f.groups.includes(g) ? "border-brand-600 bg-brand-600 text-white" : "border-slate-300"}`}>+ {g}</button>)}</div>
        <div className="flex flex-wrap gap-x-3 gap-y-1">{people.map((p) => <label key={p.email} className="inline-flex items-center gap-1 text-sm"><input type="checkbox" checked={f.attendees.includes(p.email)} onChange={() => setF({ ...f, attendees: toggle(f.attendees, p.email) })} />{p.name}</label>)}</div>
        {e("attendees")}{e("groups")}
      </fieldset>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm">ใครเห็น<select value={f.visibility} onChange={(x) => setF({ ...f, visibility: x.target.value })} className={inp}><option value="company">ทั้งบริษัท</option><option value="attendees">เฉพาะคนที่ถูกแท็ก</option></select></label>
        <label className="text-sm">เตือนก่อนเริ่ม<select value={f.remind_minutes} onChange={(x) => setF({ ...f, remind_minutes: x.target.value })} className={inp}>{[["0", "ไม่เตือน"], ["15", "15 นาที"], ["30", "30 นาที"], ["60", "1 ชั่วโมง"], ["120", "2 ชั่วโมง"], ["1440", "1 วัน"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>{e("remind_minutes")}</label>
      </div>
      <p className="text-xs text-slate-500">คนที่ถูกแท็กได้แจ้งเตือนในกระดิ่ง · เตือนอีกครั้ง 08:00 ของวันนัดและก่อนเริ่ม</p>
      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      <div className="flex gap-2"><button type="button" disabled={busy} onClick={save} className={btn.primary}>บันทึก</button><button type="button" onClick={onClose} className={btn.secondary}>ยกเลิก</button></div>
    </Modal>
  );
}

export function CompanyCalendar() {
  const [mode, setMode] = useState<"month" | "week" | "list">("month");
  const [view, setView] = useState<"all" | "mine">("all");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [anchor, setAnchor] = useState(""); const [asUser, setAsUser] = useState("");
  const [d, setD] = useState<Feed | null>(null); const [msg, setMsg] = useState<Msg>(null); const [loading, setLoading] = useState(false);
  const [addFor, setAddFor] = useState<string | null>(null); const [noteDlg, setNoteDlg] = useState<{ note?: Item; day: string } | null>(null);
  const [evView, setEvView] = useState<string | null>(null); const [evForm, setEvForm] = useState<{ id?: string; day: string; d?: EventDetail } | null>(null);
  const [company, setCompany] = useState<Item | null>(null);

  // ค่าเริ่มต้น: มือถือ = รายการ · จำมุมมอง/ชั้นในเบราว์เซอร์ · ?event= / ?date= จากลิงก์แจ้งเตือน
  useEffect(() => {
    const mobile = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
    const m = store.get("cal.mode"); setMode(m === "month" || m === "week" || m === "list" ? (mobile && m !== "list" ? "list" : m) : mobile ? "list" : "month");
    if (store.get("cal.view") === "mine") setView("mine");
    try { setHidden(new Set(JSON.parse(store.get("cal.hidden") || "[]"))); } catch { /* ค่าเสีย */ }
    const q = new URLSearchParams(window.location.search);
    const today = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    setAnchor(q.get("date") && /^\d{4}-\d{2}-\d{2}$/.test(q.get("date")!) ? q.get("date")! : today);
    if (q.get("event")) setEvView(q.get("event"));
  }, []);
  const setPref = (k: string, v: string) => store.set(k, v);

  const range = useMemo(() => {
    if (!anchor) return null;
    if (mode === "week") { const s = addDays(anchor, -dow(anchor)); return { from: s, to: addDays(s, 6) }; }
    const [y, m] = anchor.split("-").map(Number), first = `${y}-${pad(m)}-01`, last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    return mode === "month" ? { from: addDays(first, -dow(first)), to: addDays(last, 6 - dow(last)) } : { from: first, to: last };
  }, [anchor, mode]);

  const load = useCallback(async () => {
    if (!range) return;
    setLoading(true);
    try { setD(await api(`/api/calendar?from=${range.from}&to=${range.to}&view=${view}${asUser ? `&as=${encodeURIComponent(asUser)}` : ""}`)); }
    catch (e) { setMsg({ type: "error", text: e instanceof Error ? e.message : "โหลดไม่สำเร็จ" }); } finally { setLoading(false); }
  }, [range, view, asUser]);
  useEffect(() => { void load(); }, [load]);

  const shown = useMemo(() => (d?.items ?? []).filter((i) => !hidden.has(i.layer) && (!hidden.has("done") || !(i.done || i.cancelled))), [d, hidden]);
  const byDay = useMemo(() => { const m = new Map<string, Item[]>(); for (const i of shown) for (const x of daysOf(i)) (m.get(x) ?? m.set(x, []).get(x)!).push(i); for (const l of m.values()) l.sort((a, b) => Number(!a.all_day) - Number(!b.all_day) || a.start.localeCompare(b.start)); return m; }, [shown]);
  const open = (i: Item) => { if (i.layer === "company") setCompany(i); else if (i.layer === "event") setEvView(i.id); else if (i.layer === "note") setNoteDlg({ note: i, day: i.start.slice(0, 10) }); else if (i.href) window.location.href = i.href; };
  const done = (m: string) => { setMsg({ type: "ok", text: m }); setNoteDlg(null); setEvForm(null); setEvView(null); void load(); };
  const shift = (n: number) => setAnchor((a) => (mode === "week" ? addDays(a, 7 * n) : (() => { const [y, mo] = a.split("-").map(Number); const t = new Date(Date.UTC(y, mo - 1 + n, 1)); return t.toISOString().slice(0, 10); })()));
  const toggleLayer = (k: string) => { const n = new Set(hidden); if (n.has(k)) n.delete(k); else n.add(k); setHidden(n); setPref("cal.hidden", JSON.stringify([...n])); };
  const canAdd = !!d?.canWrite && !asUser;
  const addBtn = (day: string) => canAdd && <button type="button" onClick={() => setAddFor(day)} aria-label={`เพิ่มในวันที่ ${dayLabel(day)}`} className="rounded px-1 text-sm font-semibold leading-none text-brand-700 hover:bg-brand-100">＋</button>;

  if (!anchor || !range) return <p className="p-6 text-slate-500">กำลังโหลด…</p>;
  const today = d?.today ?? anchor;
  const days: string[] = []; for (let x = range.from; x <= range.to; x = addDays(x, 1)) days.push(x);
  const inMonth = (x: string) => x.slice(0, 7) === anchor.slice(0, 7);

  return (
    <div className="space-y-3">
      <Notice msg={msg} onClose={() => setMsg(null)} />
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 text-sm">
          {(["all", "mine"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); setPref("cal.view", v); }} className={`px-3 py-1.5 ${view === v ? "bg-brand-600 font-semibold text-white" : "bg-white"}`}>{v === "all" ? "ปฏิทินรวม" : "ของฉัน"}</button>)}
        </div>
        <div className="inline-flex overflow-hidden rounded-lg border border-slate-300 text-sm">
          {(["month", "week", "list"] as const).map((v) => <button key={v} type="button" aria-pressed={mode === v} onClick={() => { setMode(v); setPref("cal.mode", v); }} className={`px-3 py-1.5 ${mode === v ? "bg-slate-800 text-white" : "bg-white"}`}>{v === "month" ? "เดือน" : v === "week" ? "สัปดาห์" : "รายการ"}</button>)}
        </div>
        {d?.superAdmin && <label className="inline-flex items-center gap-1 text-sm">ดูของ<select value={asUser} onChange={(x) => setAsUser(x.target.value)} className="rounded-md border border-slate-300 px-2 py-1 text-sm"><option value="">ทุกคน</option>{d.people.map((p) => <option key={p.email} value={p.email}>{p.name}</option>)}</select></label>}
        {canAdd && <button type="button" onClick={() => setAddFor(today)} className={`${btn.primary} ml-auto !h-9`}>＋ เพิ่ม</button>}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {LAYERS.map((k) => <button key={k} type="button" aria-pressed={!hidden.has(k)} onClick={() => toggleLayer(k)} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${hidden.has(k) ? "border-slate-200 text-slate-400 line-through" : LAYER_UI[k].cls}`}><span aria-hidden>{LAYER_UI[k].icon}</span>{LAYER_UI[k].label}</button>)}
        <button type="button" aria-pressed={!hidden.has("done")} onClick={() => toggleLayer("done")} className={`rounded-full border px-2 py-0.5 text-xs ${hidden.has("done") ? "border-slate-200 text-slate-400 line-through" : "border-slate-300 text-slate-700"}`}>✓ งานที่เสร็จแล้ว</button>
      </div>
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => shift(-1)} aria-label="ก่อนหน้า" className="h-9 rounded-lg border border-slate-300 bg-white px-3">‹</button>
        <h2 className="min-w-40 text-center text-lg font-semibold">{mode === "week" ? `${dayLabel(range.from)} – ${dayLabel(range.to)}` : monthLabel(anchor)}</h2>
        <button type="button" onClick={() => shift(1)} aria-label="ถัดไป" className="h-9 rounded-lg border border-slate-300 bg-white px-3">›</button>
        <button type="button" onClick={() => setAnchor(today)} className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm">วันนี้</button>
        {loading && <span className="text-xs text-slate-400">กำลังโหลด…</span>}
      </div>

      {mode === "month" && (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium text-slate-600">{WD.map((w) => <div key={w} className="py-1.5">{w}</div>)}</div>
          <div className="grid grid-cols-7">
            {days.map((x) => { const its = byDay.get(x) ?? []; return (
              <div key={x} className={`group min-h-24 space-y-0.5 border-b border-r border-slate-100 p-1 sm:min-h-28 ${inMonth(x) ? "" : "bg-slate-50/70 text-slate-400"}`}>
                <div className="flex items-center justify-between text-xs"><span className={x === today ? "rounded-full bg-brand-600 px-1.5 font-bold text-white" : ""}>{Number(x.slice(8))}</span><span className="opacity-40 group-hover:opacity-100">{addBtn(x)}</span></div>
                {its.slice(0, 4).map((i) => <Chip key={i.layer + i.id + x} i={i} onOpen={open} compact />)}
                {its.length > 4 && <button type="button" onClick={() => { setAnchor(x); setMode("list"); }} className="text-[11px] text-sky-700 underline">+{its.length - 4} รายการ</button>}
              </div>); })}
          </div>
        </div>)}

      {mode === "week" && (
        <div className="grid gap-2 md:grid-cols-7">
          {days.map((x) => (
            <div key={x} className={`min-h-32 space-y-1 rounded-lg border bg-white p-2 ${x === today ? "border-brand-600" : "border-slate-200"}`}>
              <div className="flex items-center justify-between text-xs font-semibold"><span className={x === today ? "text-brand-700" : ""}>{dayLabel(x)}</span>{addBtn(x)}</div>
              {(byDay.get(x) ?? []).map((i) => <Chip key={i.layer + i.id} i={i} onOpen={open} />)}
            </div>))}
        </div>)}

      {mode === "list" && (() => {
        const ds = days.filter((x) => byDay.has(x));
        return ds.length ? (
          <div className="space-y-2">{ds.map((x) => (
            <section key={x} className="rounded-lg border border-slate-200 bg-white p-2">
              <div className={`mb-1 flex items-center text-sm font-semibold ${x === today ? "text-brand-700" : ""}`}>{dayLabel(x)}{x === today && " · วันนี้"}<span className="ml-auto">{addBtn(x)}</span></div>
              <div className="space-y-1">{(byDay.get(x) ?? []).map((i) => <Chip key={i.layer + i.id} i={i} onOpen={open} />)}</div>
            </section>))}</div>
        ) : <p className="rounded-lg border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">ไม่มีรายการในช่วงนี้{canAdd ? " — กด ＋ เพิ่ม" : ""}</p>;
      })()}

      {addFor && (
        <Modal title={`เพิ่มในวันที่ ${dayLabel(addFor)}`} onClose={() => setAddFor(null)}>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setEvForm({ day: addFor }); setAddFor(null); }} className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-left"><div className="text-2xl">📅</div><div className="font-semibold">นัดหมาย</div><div className="text-xs text-slate-600">แท็กคน · แจ้งเตือน</div></button>
            <button type="button" onClick={() => { setNoteDlg({ day: addFor }); setAddFor(null); }} className="rounded-xl border border-yellow-300 bg-yellow-50 p-4 text-left"><div className="text-2xl">📝</div><div className="font-semibold">โน้ต (To-do)</div><div className="text-xs text-slate-600">เลือกได้ว่าให้ใครเห็น</div></button>
          </div>
        </Modal>)}
      {company && (
        <Modal title={`🎪 ${company.title}`} onClose={() => setCompany(null)}>
          <div className="space-y-2 text-sm">
            <p>🗓 {dayLabel(company.start)}{company.end && company.end !== company.start ? ` – ${dayLabel(company.end)}` : ""}</p>
            {company.meta?.location && <p>📍 {company.meta.location}</p>}
            <p className="text-xs text-slate-500">อีเวนต์บริษัท · แก้วันจัดงาน / สถานที่ ได้ที่ ตั้งค่า → ตั้งค่าระบบ → อีเวนต์ (ผู้บริหาร)</p>
          </div>
        </Modal>)}
      {noteDlg && <NoteDialog note={noteDlg.note} day={noteDlg.day} source="calendar" me={d?.me ?? ""} people={d?.taggable ?? []} onClose={() => setNoteDlg(null)} onSaved={done} />}
      {evView && <EventView id={evView} onClose={() => setEvView(null)} onChanged={done} onEdit={(x) => { setEvView(null); setEvForm({ id: x.event.event_id, day: x.event.start_at.slice(0, 10), d: x }); }} />}
      {evForm && d && <EventForm init={evForm} people={d.taggable} gcal={!!d.gcalEnabled} onClose={() => setEvForm(null)} onSaved={(m) => done(m)} />}
    </div>
  );
}

/**
 * ใช้ใน Production Calendar: โน้ตของฉัน (ตาราง CAL_NOTES เดียวกับปฏิทินบริษัท — เพิ่มที่ไหนก็ขึ้นทั้งสองที่)
 * + นัดที่ฉันถูกแท็ก เมื่อเปิด "แสดงนัดหมาย" · คืน props สำหรับ ContentCalendar และหน้าต่างโน้ต/นัด
 */
export function useCalendarExtras(showEvents: boolean) {
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [items, setItems] = useState<Item[]>([]); const [me, setMe] = useState(""); const [canWrite, setCanWrite] = useState(false); const [people, setPeople] = useState<Person[]>([]);
  const [noteDlg, setNoteDlg] = useState<{ note?: Item; day: string } | null>(null); const [evView, setEvView] = useState<string | null>(null);
  const onRange = useCallback((from: string, to: string) => setRange((r) => (r && r.from === from && r.to === to ? r : { from, to })), []);
  const load = useCallback(async () => {
    if (!range) return;
    try {
      const f: Feed = await api(`/api/calendar?from=${range.from}&to=${range.to}&view=mine&layers=${showEvents ? "note,event" : "note"}`);
      setMe(f.me); setCanWrite(f.canWrite); setPeople(f.taggable ?? []); setItems(f.items.filter((i) => i.layer === "event" || (i.layer === "note" && i.mine)));
    } catch { setItems([]); }
  }, [range, showEvents]);
  useEffect(() => { void load(); }, [load]);
  const onExtra = (i: Item) => (i.layer === "note" ? setNoteDlg({ note: i, day: i.start.slice(0, 10) }) : setEvView(i.id));
  const done = () => { setNoteDlg(null); setEvView(null); void load(); };
  const dialogs = (<>
    {noteDlg && <NoteDialog note={noteDlg.note} day={noteDlg.day} source="production" me={me} people={people} onClose={() => setNoteDlg(null)} onSaved={done} />}
    {evView && <EventView id={evView} onClose={() => setEvView(null)} onChanged={done} />}
  </>);
  return { extras: items, onExtra, onRange, onAddNote: canWrite ? (day: string) => setNoteDlg({ day }) : undefined, dialogs, me };
}
