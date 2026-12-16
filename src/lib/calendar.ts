/**
 * ปฏิทินบริษัท (ระบบทีม เฟส 5A, 10/12/2026) — ฟังก์ชันล้วน ๆ (ไม่แตะฐานข้อมูล)
 * เวลาเก็บเป็นเวลาไทยแบบไม่มีโซน: ทั้งวัน = "YYYY-MM-DD" · มีเวลา = "YYYY-MM-DDTHH:mm" (Asia/Bangkok ไม่มีเวลาออมแสง)
 */
export type Row = Record<string, string>;
export const EVENT_KINDS = ["ประชุม", "อีเวนต์บริษัท", "นัดลูกค้า", "ลงพื้นที่", "ถ่ายงาน", "อื่นๆ"] as const;
export const VISIBILITY = ["company", "attendees"] as const;
export const LAYERS = ["event", "company", "production", "meeting", "plan", "client", "oo", "note"] as const;
export type Layer = (typeof LAYERS)[number];
export const LAYER_LABEL: Record<Layer, string> = { event: "นัดหมาย", company: "อีเวนต์บริษัท", production: "งาน Production", meeting: "งานจากประชุม", plan: "แผนงาน", client: "นัดลูกค้า", oo: "1:1", note: "โน้ต" };
/** กลุ่มสำหรับแท็ก (จากตำแหน่งใน PERF_POSITIONS) */
export const GROUPS = { "ทุกคน": null, "ทีม Production": ["production"], "ทีมขาย": ["ae_sell", "ae_buy", "sale_developer", "sale_home_builder"] } as const;
export type GroupName = keyof typeof GROUPS;
export const DEFAULT_REMIND_MINUTES = 60;
export const MORNING_HOUR = 8;
export const MAX_RANGE_DAYS = 100;

export const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
export const yes = (v: unknown) => ["y", "yes", "true", "1"].includes(lc(v));
export const isDay = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d + "T00:00:00Z")) && new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
export const isTime = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
export const todayBkk = (now = Date.now()) => new Date(now + 7 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d: string, n: number) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
/** "YYYY-MM-DD" หรือ "YYYY-MM-DDTHH:mm" (เวลาไทย) → ms */
export const bkkMs = (v: string) => Date.parse(`${v.length === 10 ? v + "T00:00" : v}:00+07:00`);
/** วันที่ไทยของค่าใด ๆ (วันที่ล้วน / เวลาไทย / ISO timestamp) */
export const dayOf = (v: string) => (!v ? "" : /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v) ? v.slice(0, 10) : todayBkk(Date.parse(v)));

/** รหัสนัด: base32hex ตัวเล็ก (a–v, 0–9) ยาว 26 ตัว = 128 บิตสุ่ม — ใช้เป็น id ของ Google Calendar ได้ (เฟส 5B) */
export function newEventId(): string {
  const b = crypto.getRandomValues(new Uint8Array(16)), A = "0123456789abcdefghijklmnopqrstuv";
  let bits = 0, val = 0, out = "";
  for (const x of b) { val = (val << 8) | x; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += A[(val << (5 - bits)) & 31];
  return out;
}
export const isEventId = (s: string) => /^[a-v0-9]{26}$/.test(s);

export type EventInput = { title: string; kind: string; all_day: boolean; start_at: string; end_at: string; location: string; detail: string; visibility: "company" | "attendees"; meet_url: string; attendees: string[]; groups: string[]; remind_minutes: number;
  /** เฟส 5B: ส่งเชิญเข้า Google Calendar จากบัญชีบริษัท · ออนไลน์ = สร้างลิงก์ Meet (ต้องส่งเชิญด้วย) */ invite_google: boolean; online: boolean };
/** ตรวจฟอร์มนัด (all_day: start/end = วันที่ · มีเวลา: start/end = วันที่+เวลา) */
export function validateEvent(input: Record<string, unknown>): { ok: true; v: EventInput } | { ok: false; errors: Record<string, string> } {
  const s = (k: string) => String(input[k] ?? "").replace(/\r\n?/g, "\n").trim();
  const errors: Record<string, string> = {};
  const all_day = input.all_day === true || yes(input.all_day);
  const v: EventInput = { title: s("title").replace(/\s+/g, " "), kind: s("kind") || "ประชุม", all_day, start_at: s("start_at"), end_at: s("end_at"), location: s("location"), detail: s("detail"),
    visibility: s("visibility") === "attendees" ? "attendees" : "company", meet_url: s("meet_url"),
    attendees: [...new Set((Array.isArray(input.attendees) ? input.attendees : []).map(lc).filter(Boolean))],
    groups: [...new Set((Array.isArray(input.groups) ? input.groups : []).map((x) => String(x)).filter(Boolean))],
    remind_minutes: input.remind_minutes === undefined || input.remind_minutes === "" ? DEFAULT_REMIND_MINUTES : Number(input.remind_minutes),
    online: input.online === true || yes(input.online), invite_google: input.invite_google === true || yes(input.invite_google) || input.online === true || yes(input.online) };
  if (!v.title) errors.title = "ใส่ชื่อนัด"; else if (v.title.length > 200) errors.title = "ยาวเกิน 200 ตัวอักษร";
  if (!(EVENT_KINDS as readonly string[]).includes(v.kind)) errors.kind = "เลือกประเภท";
  const okStart = all_day ? isDay(v.start_at) : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.start_at) && isDay(v.start_at.slice(0, 10)) && isTime(v.start_at.slice(11));
  if (!okStart) errors.start_at = all_day ? "เลือกวันที่" : "เลือกวันและเวลาเริ่ม";
  if (!v.end_at) v.end_at = all_day ? v.start_at : okStart ? new Date(bkkMs(v.start_at) + 3600e3 + 7 * 3600e3).toISOString().slice(0, 16) : "";
  const okEnd = all_day ? isDay(v.end_at) : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.end_at) && isDay(v.end_at.slice(0, 10)) && isTime(v.end_at.slice(11));
  if (!okEnd) errors.end_at = all_day ? "วันที่จบไม่ถูกต้อง" : "เวลาจบไม่ถูกต้อง";
  else if (okStart && (all_day ? v.end_at < v.start_at : bkkMs(v.end_at) <= bkkMs(v.start_at))) errors.end_at = "ต้องหลังเวลาเริ่ม";
  if (v.location.length > 300) errors.location = "ยาวเกิน 300 ตัวอักษร";
  if (v.detail.length > 3000) errors.detail = "ยาวเกิน 3,000 ตัวอักษร";
  if (v.meet_url && !/^https:\/\/\S+$/i.test(v.meet_url)) errors.meet_url = "ลิงก์ต้องขึ้นต้นด้วย https://";
  if (v.groups.some((g) => !(g in GROUPS))) errors.groups = "กลุ่มไม่ถูกต้อง";
  if (!Number.isInteger(v.remind_minutes) || v.remind_minutes < 0 || v.remind_minutes > 1440) errors.remind_minutes = "0–1440 นาที";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, v };
}

export type NoteVisibility = "private" | "people" | "company";
export const NOTE_VISIBILITY: Record<NoteVisibility, string> = { private: "เฉพาะฉัน", people: "คนที่เลือก", company: "ทั้งบริษัท" };
export type NoteInput = { note_date: string; note_time: string; text: string; remind_at: string; visibility: NoteVisibility; shared_with: string[] };
/** ใครเห็นโน้ต (นอกจาก Super Admin): null = ทุกคน · รายชื่อ = เจ้าของ + คนที่แชร์ให้ */
export function noteAudience(n: Row): string[] | null {
  const o = lc(n.owner_email);
  if (n.visibility === "company") return null;
  if (n.visibility === "people") return [o, ...splitEmails(n.shared_with).filter((e) => e !== o)];
  return [o];
}
export const splitEmails = (v: string | undefined) => [...new Set(String(v ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean))];
export function validateNote(input: Record<string, unknown>): { ok: true; v: NoteInput } | { ok: false; errors: Record<string, string> } {
  const s = (k: string) => String(input[k] ?? "").replace(/\r\n?/g, "\n").trim();
  const vis = s("visibility") || "private";
  const shared = Array.isArray(input.shared_with) ? [...new Set((input.shared_with as unknown[]).map((e) => String(e ?? "").trim().toLowerCase()).filter(Boolean))] : [];
  const v: NoteInput = { note_date: s("note_date"), note_time: s("note_time"), text: s("text"), remind_at: s("remind_at"), visibility: (vis in NOTE_VISIBILITY ? vis : "private") as NoteVisibility, shared_with: vis === "people" ? shared : [] };
  const errors: Record<string, string> = {};
  if (!(vis in NOTE_VISIBILITY)) errors.visibility = "เลือกว่าใครเห็น";
  if (vis === "people" && !shared.length) errors.shared_with = "เลือกคนที่จะให้เห็นอย่างน้อย 1 คน";
  if (shared.length > 50) errors.shared_with = "เลือกได้ไม่เกิน 50 คน";
  if (!isDay(v.note_date)) errors.note_date = "เลือกวันที่";
  if (v.note_time && !isTime(v.note_time)) errors.note_time = "เวลาไม่ถูกต้อง";
  if (!v.text) errors.text = "ใส่ข้อความ"; else if (v.text.length > 1000) errors.text = "ยาวเกิน 1,000 ตัวอักษร";
  if (v.remind_at && !(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v.remind_at) && isDay(v.remind_at.slice(0, 10)) && isTime(v.remind_at.slice(11)))) errors.remind_at = "เวลาเตือนไม่ถูกต้อง";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, v };
}

/** แตกกลุ่มเป็นอีเมล: positions = อีเมล → ตำแหน่ง · members = ผู้ใช้ที่แท็กได้ */
export function expandGroups(groups: string[], members: string[], positions: Map<string, string[]>): string[] {
  const out = new Set<string>();
  for (const g of groups) {
    const want = GROUPS[g as GroupName];
    for (const e of members) if (want === null || (want ?? []).some((p) => (positions.get(e) ?? []).includes(p))) out.add(e);
  }
  return [...out];
}

/** มีอะไรเปลี่ยนที่ต้องแจ้งผู้เข้าร่วม (วันเวลา / สถานที่ / ลิงก์ประชุม) */
export function changedFields(prev: Row, next: Row): string[] {
  const out: string[] = [];
  if (prev.start_at !== next.start_at || prev.end_at !== next.end_at || prev.all_day !== next.all_day) out.push("วันเวลา");
  if ((prev.location ?? "") !== (next.location ?? "")) out.push("สถานที่");
  if ((prev.meet_url ?? "") !== (next.meet_url ?? "")) out.push("ลิงก์ประชุม");
  return out;
}

/** ข้อความเวลาแบบสั้นสำหรับแจ้งเตือน */
export function whenText(ev: Row): string {
  const th = (d: string) => { const [y, m, dd] = d.split("-").map(Number); return `${dd}/${m}/${(y + 543) % 100}`; };
  if (yes(ev.all_day)) return ev.end_at && ev.end_at !== ev.start_at ? `${th(ev.start_at)}–${th(ev.end_at)} (ทั้งวัน)` : `${th(ev.start_at)} (ทั้งวัน)`;
  const sd = ev.start_at.slice(0, 10), ed = (ev.end_at || ev.start_at).slice(0, 10);
  return `${th(sd)} ${ev.start_at.slice(11)}–${ed !== sd ? th(ed) + " " : ""}${(ev.end_at || ev.start_at).slice(11)}`;
}

// ── เตือนก่อนนัด (cron ทุก 15 นาที) ──
export type Reminder = { event_id: string; user_email: string; type: "morning" | "before" };
/**
 * - morning: 08:00 ของวันนัด (ส่งเมื่อ now ≥ 08:00 ของวันนั้น และนัดยังไม่เริ่ม/ยังไม่จบวัน)
 * - before: ก่อนเริ่ม remind_minutes นาที (นัดที่มีเวลาเท่านั้น · ส่งเมื่อถึงเวลาและยังไม่เริ่ม)
 * ส่งแล้วบันทึกเวลาไว้ที่ remind_morning_at / remind_before_at ไม่ส่งซ้ำ (เลื่อนนัด = ล้างค่าให้เตือนใหม่)
 */
export function dueReminders(now: number, events: Row[], attendees: Row[]): Reminder[] {
  const today = todayBkk(now), out: Reminder[] = [];
  const byEvent = new Map<string, Row[]>();
  for (const a of attendees) if (a.event_id) (byEvent.get(a.event_id) ?? byEvent.set(a.event_id, []).get(a.event_id)!).push(a);
  for (const ev of events) {
    if (!ev.event_id || ev.status === "cancelled" || !ev.start_at) continue;
    const allDay = yes(ev.all_day), start = bkkMs(ev.start_at), day = ev.start_at.slice(0, 10);
    const morning = bkkMs(`${day}T${String(MORNING_HOUR).padStart(2, "0")}:00`);
    const mins = ev.remind_minutes === "" || ev.remind_minutes === undefined ? DEFAULT_REMIND_MINUTES : Number(ev.remind_minutes);
    for (const a of byEvent.get(ev.event_id) ?? []) {
      if (day === today && now >= morning && (allDay || now < start) && !a.remind_morning_at) out.push({ event_id: ev.event_id, user_email: lc(a.user_email), type: "morning" });
      if (!allDay && mins > 0 && now >= start - mins * 60e3 && now < start && !a.remind_before_at) out.push({ event_id: ev.event_id, user_email: lc(a.user_email), type: "before" });
    }
  }
  return out;
}
/** โน้ตที่ถึงเวลาเตือน (ยังไม่เสร็จ · ยังไม่เตือน) */
export const dueNotes = (now: number, notes: Row[]) => notes.filter((n) => n.note_id && n.remind_at && !n.reminded_at && !yes(n.done) && bkkMs(n.remind_at) <= now);

// ── รายการในปฏิทิน ──
export type CalItem = {
  id: string; layer: Layer; title: string; start: string; end: string; all_day: boolean; href: string; done: boolean; cancelled?: boolean;
  /** คนที่เกี่ยวข้อง (ใช้กับ "ของฉัน" และ "ดูของ") */ involved: string[];
  /** null = ทุกคนเห็น · รายชื่อ = เห็นเฉพาะคนในรายการ (+ Super Admin) */ visibleTo: string[] | null;
  sub?: string; meta?: Record<string, string>;
};
/** กรองตามสิทธิ์และมุมมอง · Super Admin เห็นทุกอย่าง · as = Super Admin เลือกดูของคนหนึ่ง */
export function filterItems(items: CalItem[], opts: { me: string; superAdmin: boolean; view: "all" | "mine"; as?: string; layers?: Layer[] }): CalItem[] {
  const me = lc(opts.me), as = opts.superAdmin && opts.as ? lc(opts.as) : "";
  const layerOk = (i: CalItem) => !opts.layers || opts.layers.includes(i.layer);
  return items.filter((i) => {
    if (!layerOk(i)) return false;
    if (as) return i.involved.includes(as);
    const visible = opts.superAdmin || i.visibleTo === null || i.visibleTo.includes(me);
    if (!visible) return false;
    return opts.view === "mine" ? i.involved.includes(me) : true;
  });
}

/** แปลงนาทีเป็นข้อความอ่านง่าย: 45 → "45 นาที" · 60 → "1 ชั่วโมง" · 90 → "1 ชั่วโมง 30 นาที" · 1440 → "24 ชั่วโมง" (16/12/2026) */
export function minutesText(n: number): string {
  const m = Math.max(0, Math.round(Number(n) || 0)), h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} ชั่วโมง${r ? ` ${r} นาที` : ""}` : `${r} นาที`;
}
