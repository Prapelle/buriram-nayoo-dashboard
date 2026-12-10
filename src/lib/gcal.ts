/**
 * Google Calendar ของบัญชีกลางบริษัท (ระบบทีม เฟส 5B, 10/12/2026) — ดัดแปลงจาก lily/gcal.js (insertEvent)
 * - ผู้ส่งนัด = บัญชี Google Workspace ของบริษัท (เช่น calendar@<โดเมน>) ผ่าน OAuth refresh token · scope calendar.events อย่างเดียว
 * - ใช้ event_id ของแดชบอร์ด (base32hex 26 ตัว) เป็น id ของนัดใน Google และเป็น requestId ของ Meet → ส่งซ้ำ = 409 ไม่สร้างซ้ำ
 * - conferenceDataVersion=1 ทุกครั้งที่สร้าง/แก้ · guestsCanModify=false · timeZone Asia/Bangkok
 * - ห้าม log token / secret (ข้อความ error ตัดเหลือแค่สถานะ + ข้อความของ Google)
 */
import { env } from "./env";

const API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const TZ = "Asia/Bangkok";

export class GcalError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export const gcalEnabled = () => !!env.gcal;

let cached: { token: string; exp: number; key: string } | null = null;
/** ล้างแคช access token (เทสต์ใช้) */
export const resetGcalToken = () => { cached = null; };
/** แลก refresh token เป็น access token · แคชในหน่วยความจำจนเหลือ 60 วินาทีก่อนหมดอายุ */
async function accessToken(): Promise<string> {
  const cfg = env.gcal;
  if (!cfg) throw new GcalError(0, "ยังไม่ได้ตั้งค่า Google Calendar");
  const key = cfg.clientId + cfg.refreshToken.slice(-6);
  if (cached && cached.key === key && cached.exp > Date.now() + 60e3) return cached.token;
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, refresh_token: cfg.refreshToken, grant_type: "refresh_token" }) });
  const j = (await r.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!r.ok || !j.access_token) throw new GcalError(r.status, `แลก token ไม่สำเร็จ (${r.status} ${j.error ?? ""})`.trim());
  cached = { token: j.access_token, exp: Date.now() + (j.expires_in ?? 3600) * 1000, key };
  return j.access_token;
}

export type GEvent = {
  id: string; title: string; allDay: boolean; start: string; end: string; // start/end = เวลาไทย "YYYY-MM-DD" หรือ "YYYY-MM-DDTHH:mm"
  location?: string; description?: string; attendees: { email: string; name?: string }[]; online: boolean;
};
const nextDay = (d: string) => { const t = new Date(d + "T00:00:00Z"); t.setUTCDate(t.getUTCDate() + 1); return t.toISOString().slice(0, 10); };
function bodyOf(ev: GEvent, withId: boolean) {
  return {
    ...(withId ? { id: ev.id } : {}), summary: ev.title,
    // ทั้งวัน: Google ใช้วันจบแบบไม่นับรวม → +1 วัน
    ...(ev.allDay ? { start: { date: ev.start }, end: { date: nextDay(ev.end || ev.start) } }
      : { start: { dateTime: `${ev.start}:00`, timeZone: TZ }, end: { dateTime: `${ev.end}:00`, timeZone: TZ } }),
    location: ev.location ?? "", description: ev.description ?? "",
    attendees: ev.attendees.map((a) => ({ email: a.email, ...(a.name ? { displayName: a.name } : {}) })),
    ...(ev.online ? { conferenceData: { createRequest: { requestId: ev.id, conferenceSolutionKey: { type: "hangoutsMeet" } } } } : {}),
    guestsCanModify: false, reminders: { useDefault: true },
  };
}
async function call(method: string, url: string, body?: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  const r = await fetch(url, { method, headers: { authorization: `Bearer ${await accessToken()}`, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: r.status, data };
}
const errMsg = (status: number, data: Record<string, unknown>) => `Google Calendar ${status}: ${String((data.error as { message?: string } | undefined)?.message ?? "").slice(0, 200)}`;
const meetOf = (d: Record<string, unknown>) => String(d.hangoutLink ?? "") || String(((d.conferenceData as { entryPoints?: { entryPointType?: string; uri?: string }[] } | undefined)?.entryPoints ?? []).find((e) => e.entryPointType === "video")?.uri ?? "");

export type GResult = { id: string; meetUrl: string; status: string };
/** สร้างนัด (ส่งอีเมลเชิญเมื่อมีผู้เข้าร่วม) · 409 = เคยสร้างแล้ว → แก้ด้วยข้อมูลล่าสุดแทน (ไม่สร้างซ้ำ) */
export async function insertEvent(ev: GEvent): Promise<GResult> {
  const q = new URLSearchParams({ sendUpdates: ev.attendees.length ? "all" : "none", conferenceDataVersion: "1" });
  const r = await call("POST", `${API}?${q}`, bodyOf(ev, true));
  if (r.status === 409) return patchEvent(ev);
  if (r.status < 200 || r.status >= 300) throw new GcalError(r.status, errMsg(r.status, r.data));
  return { id: String(r.data.id ?? ev.id), meetUrl: meetOf(r.data), status: String(r.data.status ?? "") };
}
/** แก้นัด (วันเวลา / สถานที่ / ผู้เข้าร่วม) · sendUpdates=all · ไม่พบใน Google (404/410) = สร้างใหม่ */
export async function patchEvent(ev: GEvent): Promise<GResult> {
  const q = new URLSearchParams({ sendUpdates: "all", conferenceDataVersion: "1" });
  const r = await call("PATCH", `${API}/${encodeURIComponent(ev.id)}?${q}`, { ...bodyOf(ev, false), status: "confirmed" });
  if (r.status === 404 || r.status === 410) {
    const c = await call("POST", `${API}?${new URLSearchParams({ sendUpdates: ev.attendees.length ? "all" : "none", conferenceDataVersion: "1" })}`, bodyOf(ev, true));
    if (c.status < 200 || c.status >= 300) throw new GcalError(c.status, errMsg(c.status, c.data));
    return { id: String(c.data.id ?? ev.id), meetUrl: meetOf(c.data), status: String(c.data.status ?? "") };
  }
  if (r.status < 200 || r.status >= 300) throw new GcalError(r.status, errMsg(r.status, r.data));
  return { id: String(r.data.id ?? ev.id), meetUrl: meetOf(r.data), status: String(r.data.status ?? "") };
}
/** ยกเลิกนัดใน Google (status = cancelled · แจ้งผู้เข้าร่วม) · ไม่มีอยู่แล้ว = ถือว่าสำเร็จ */
export async function cancelEvent(id: string): Promise<void> {
  const r = await call("PATCH", `${API}/${encodeURIComponent(id)}?${new URLSearchParams({ sendUpdates: "all" })}`, { status: "cancelled" });
  if (r.status === 404 || r.status === 410) return;
  if (r.status < 200 || r.status >= 300) throw new GcalError(r.status, errMsg(r.status, r.data));
}
