/**
 * รับนัดจาก LILY (ระบบทีม เฟส 5C, 10/12/2026)
 * - ยืนยันด้วยคีย์ลับใน header `x-nayoo-key` (แบบเดียวกับ cron) = Secret `NAYOO_CAL_KEY` ของ Worker · ไม่ตั้ง/สั้นเกิน = ปิด (401 ทุกคำขอ)
 * - ใช้ service เดียวกับฟอร์มในแดชบอร์ด (saveEvent): แจ้งเตือนกระดิ่ง + Google/Meet ตามเฟส 5B
 * - request_id กันสร้างซ้ำ: event_id = base32hex ของ SHA-256(request_id) → ส่งซ้ำได้นัดเดิมกลับไป
 * - attendees: ชื่อเล่น | อีเมล | กลุ่ม ("ทุกคน" / "ทีม Production" / "ทีมขาย") · ชื่อที่หาไม่เจอ = ไม่สร้างนัด ตอบ unmatched
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { GROUPS, isDay, lc, yes } from "./calendar";
import { CalendarError, getEvent, saveEvent } from "./calendar-service";
import { CAL_ATTENDEES_TAB, CAL_EVENTS_TAB } from "./calendar-schema";
import { staffNameOf } from "./perf";
import { normRole } from "./roles";
import { readTabs } from "./sheets";
import { emailOfNick, nickOfEmail } from "./team-nicknames";

const isActive = (v: unknown) => ["TRUE", "1", "YES"].includes(String(v ?? "").toUpperCase());
const MIN_KEY = 24;

async function sha(s: string): Promise<Uint8Array> { return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))); }
/** ตรวจคีย์แบบเวลาคงที่ (เทียบ hash ไม่เทียบตัวอักษรตรง ๆ) */
export async function isLilyRequest(req: Request): Promise<boolean> {
  const want = (process.env.NAYOO_CAL_KEY ?? "").trim(), got = (req.headers.get("x-nayoo-key") ?? "").trim();
  if (want.length < MIN_KEY || !got) return false;
  const [a, b] = await Promise.all([sha(want), sha(got)]);
  let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

/** event_id จาก request_id: base32hex ตัวเล็ก 26 ตัว (ใช้เป็น id ของ Google ได้) */
export async function eventIdFor(requestId: string): Promise<string> {
  const b = (await sha(`lily:${requestId}`)).slice(0, 17), A = "0123456789abcdefghijklmnopqrstuv";
  let bits = 0, val = 0, out = "";
  for (const x of b) { val = ((val << 8) | x) & 0xffff; bits += 8; while (bits >= 5 && out.length < 26) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  return out.slice(0, 26);
}

/** เวลา: "YYYY-MM-DD" · "YYYY-MM-DDTHH:mm" (เวลาไทย) · ISO ที่มีโซน → แปลงเป็นเวลาไทย */
export function toBkk(v: unknown, allDay: boolean): string {
  const s = String(v ?? "").trim();
  if (!s) return "";
  if (allDay) return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : "";
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) return s.slice(0, 16);
  const ms = Date.parse(s);
  return Number.isNaN(ms) ? s : new Date(ms + 7 * 3600e3).toISOString().slice(0, 16);
}

type User = { email: string; name: string; role: string; display: string };
/** จับคู่ชื่อที่ LILY ส่งมา → อีเมล / กลุ่ม · ไม่เจอ = unmatched */
export function resolveAttendees(raw: unknown, users: User[]): { emails: string[]; groups: string[]; unmatched: string[] } {
  const list = (Array.isArray(raw) ? raw : []).map((x) => String(x ?? "").trim()).filter(Boolean);
  const emails = new Set<string>(), groups = new Set<string>(), unmatched: string[] = [];
  const byEmail = new Map(users.map((u) => [u.email, u]));
  const groupOf = (n: string) => Object.keys(GROUPS).find((g) => lc(g) === lc(n) || lc(g).replace(/\s/g, "") === lc(n).replace(/\s/g, "")) ?? (/^(ทีมคอนเท้น|ทีมคอนเทนต์|ทีม content|production)$/i.test(n) ? "ทีม Production" : /^(ทีมเซลล์|sales?)$/i.test(n) ? "ทีมขาย" : /^(ทุกคน|ทั้งทีม|all|everyone)$/i.test(n) ? "ทุกคน" : undefined);
  for (const n of list) {
    const g = groupOf(n);
    if (g) { groups.add(g); continue; }
    const e = byEmail.has(lc(n)) ? lc(n) : emailOfNick(n) ?? users.find((u) => lc(u.display) === lc(n) || lc(u.name) === lc(n))?.email;
    if (e && byEmail.has(e)) emails.add(e); else unmatched.push(n);
  }
  return { emails: [...emails], groups: [...groups], unmatched };
}

async function users(): Promise<User[]> {
  const t = await readTabs(["APP_USERS"]);
  return t.APP_USERS.rows.filter((u) => u.email && isActive(u.active) && normRole(u.role) !== "observer")
    .map((u) => ({ email: lc(u.email), name: nickOfEmail(u.email) ?? staffNameOf(u), role: normRole(u.role) ?? "", display: String(u.display_name ?? "") }));
}

export type ExternalResult = { status: number; body: Record<string, unknown> };
/** POST: สร้างนัดจาก LILY */
export async function createFromLily(input: Record<string, unknown>, origin: string): Promise<ExternalResult> {
  const requestId = String(input.request_id ?? "").trim();
  if (!requestId || requestId.length > 200) return { status: 422, body: { error: "ต้องมี request_id (ไม่เกิน 200 ตัวอักษร)", code: "VALIDATION" } };
  if (!(await getD1())) return { status: 409, body: { error: "ปฏิทินต้องใช้ฐานข้อมูล D1", code: "NO_D1" } };
  const us = await users();
  const creator = us.find((u) => u.email === lc(input.created_by_email));
  if (!creator) return { status: 422, body: { error: "created_by_email ต้องเป็นผู้ใช้ในระบบที่ใช้งานอยู่ (ไม่ใช่ Observer)", code: "VALIDATION" } };
  const viewer = { email: creator.email, role: creator.role };
  const eventId = await eventIdFor(requestId), url = `${origin}/calendar?event=${eventId}`;
  // ส่งซ้ำ: คืนนัดเดิม (ไม่สร้าง ไม่แจ้งเตือนซ้ำ)
  const t = await readTabs([CAL_EVENTS_TAB, CAL_ATTENDEES_TAB]);
  const existing = t[CAL_EVENTS_TAB].rows.find((e) => e.event_id === eventId);
  if (existing) return { status: 200, body: { ...(await out(viewer, eventId, url)), duplicate: true } };
  const r = resolveAttendees(input.attendees, us);
  if (r.unmatched.length) return { status: 422, body: { error: `ไม่รู้จักชื่อ: ${r.unmatched.join(", ")}`, code: "UNMATCHED", unmatched: r.unmatched } };
  const allDay = input.all_day === true || yes(input.all_day);
  const online = input.online === true || yes(input.online);
  const data = {
    title: input.title, kind: input.kind || "ประชุม", all_day: allDay, start_at: toBkk(input.start_at, allDay), end_at: toBkk(input.end_at, allDay),
    location: input.location ?? "", detail: input.detail ?? "", visibility: input.visibility === "attendees" ? "attendees" : "company",
    attendees: r.emails, groups: r.groups, online, invite_google: online || input.invite_google === true || yes(input.invite_google), meet_url: input.meet_url ?? "",
  };
  try {
    await saveEvent(viewer, data, undefined, { eventId, linkType: "lily", linkId: requestId });
  } catch (e) {
    if (e instanceof CalendarError) return { status: e.status, body: { error: e.message, code: e.code, fields: e.fields } };
    throw e;
  }
  await writeAudit(creator.email, "cal_event_lily", "cal_event", eventId, `สร้างนัดจาก LILY (request_id ${requestId})`.slice(0, 900));
  return { status: 200, body: await out(viewer, eventId, url) };
}
async function out(viewer: { email: string; role: string }, id: string, url: string) {
  const e = await getEvent({ email: viewer.email, role: "super_admin" }, id) as unknown as { event: Record<string, string> & { all_day: boolean }; attendees: { email: string; name: string }[] };
  return { event_id: id, title: e.event.title, start_at: e.event.start_at, end_at: e.event.end_at, all_day: e.event.all_day, meet_url: e.event.meet_url, gcal_sync: e.event.gcal_sync, attendees: e.attendees, url };
}

/** GET ?date= : นัดของวันนั้น (สรุปเช้าของ LILY) · นัดทั้งบริษัท + นัดเฉพาะคนที่ for_email เกี่ยวข้อง · ไม่รวมนัดที่ยกเลิก */
export async function lilyDay(date: string, forEmail: string, origin: string): Promise<ExternalResult> {
  if (!isDay(date)) return { status: 422, body: { error: "date ต้องเป็น YYYY-MM-DD", code: "VALIDATION" } };
  if (!(await getD1())) return { status: 409, body: { error: "ปฏิทินต้องใช้ฐานข้อมูล D1", code: "NO_D1" } };
  const t = await readTabs([CAL_EVENTS_TAB, CAL_ATTENDEES_TAB, "APP_USERS"]), me = lc(forEmail);
  const name = (e: string) => { const u = t.APP_USERS.rows.find((x) => lc(x.email) === lc(e)); return nickOfEmail(e) ?? (u ? staffNameOf(u) : e); };
  const events = t[CAL_EVENTS_TAB].rows.filter((e) => e.event_id && e.status !== "cancelled" && e.start_at.slice(0, 10) <= date && (e.end_at || e.start_at).slice(0, 10) >= date).flatMap((e) => {
    const att = t[CAL_ATTENDEES_TAB].rows.filter((a) => a.event_id === e.event_id).map((a) => lc(a.user_email));
    if (e.visibility === "attendees" && !(me && (att.includes(me) || lc(e.created_by) === me))) return [];
    return [{ event_id: e.event_id, title: e.title, kind: e.kind, all_day: yes(e.all_day), start_at: e.start_at, end_at: e.end_at, location: e.location, meet_url: e.meet_url, attendees: att.map((x) => ({ email: x, name: name(x) })), url: `${origin}/calendar?event=${e.event_id}` }];
  }).sort((a, b) => Number(!a.all_day) - Number(!b.all_day) || a.start_at.localeCompare(b.start_at));
  await writeAudit("lily", "cal_lily_read", "calendar", date, `LILY อ่านนัดวันที่ ${date} (${events.length} นัด)`);
  return { status: 200, body: { date, events } };
}
