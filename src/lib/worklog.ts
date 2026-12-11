/**
 * บันทึกงานจิปาถะ (2/12/2026) — ปุ่ม "+ บันทึกงาน" ข้างกระดิ่งแจ้งเตือน · ทุกตำแหน่งใช้ได้ · ไม่นำมาคิดคะแนน
 * กติกา: ลงวันที่ย้อนหลังได้ไม่เกิน 3 วัน · แก้/ลบได้เฉพาะรายการของตัวเอง ภายใน 3 วันนับจากวันที่บันทึก (11/12/2026 · เดิมเฉพาะวันนี้) หลังจากนั้นล็อก
 * Super Admin ลบรายการของทุกคนได้ทุกเมื่อ (ลบเท่านั้น ไม่แก้ข้อมูลของคนอื่น)
 * Super Admin / Admin เห็นของทุกคน · คนอื่นเห็นเฉพาะของตัวเอง
 */
import { writeAudit } from "./audit";
import { PerfError, WORK_LOG_COLUMNS } from "./perf";
import { appendRows, deleteWhere, readTabs, toRow, updateById } from "./sheets";

export const WORK_CATEGORIES = ["ประสานงาน", "จัดซื้อ / เบิกของ", "เอกสารทั่วไป", "ต้อนรับ / รับสาย", "อื่น ๆ"];
export const BACKDATE_DAYS = 3;
/** แก้/ลบรายการของตัวเองได้ถึงวันที่บันทึก + EDIT_DAYS (เช่น บันทึก 11/12 → ได้ถึงสิ้นวัน 14/12 เวลาไทย) */
export const EDIT_DAYS = 3;
type Row = Record<string, string>;
const TAB = "WORK_LOG";
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
export const todayBkk = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
const bkkDay = (iso: string) => new Date(Date.parse(iso) + 7 * 3600_000).toISOString().slice(0, 10);
const addDays = (d: string, n: number) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

/** ตรวจข้อมูล (ฟังก์ชันล้วน) */
export function validateWork(raw: Record<string, unknown>, today: string): { ok: true; value: { work_day: string; category: string; detail: string; minutes: string } } | { ok: false; errors: Record<string, string> } {
  const e: Record<string, string> = {};
  const work_day = String(raw.work_day ?? "").trim() || today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(work_day) || work_day > today || work_day < addDays(today, -BACKDATE_DAYS)) e.work_day = `เลือกวันที่ได้ตั้งแต่ ${BACKDATE_DAYS} วันก่อนถึงวันนี้`;
  const category = String(raw.category ?? "").trim();
  if (!WORK_CATEGORIES.includes(category)) e.category = "เลือกประเภทงาน";
  const detail = String(raw.detail ?? "").replace(/\s+/g, " ").trim();
  if (!detail || detail.length > 200) e.detail = "ใส่รายละเอียด 1–200 ตัวอักษร";
  const m = String(raw.minutes ?? "").trim();
  if (m && !(/^\d+$/.test(m) && Number(m) >= 1 && Number(m) <= 600)) e.minutes = "เวลา 1–600 นาที (หรือเว้นว่าง)";
  return Object.keys(e).length ? { ok: false, errors: e } : { ok: true, value: { work_day, category, detail, minutes: m } };
}
/** แก้/ลบได้ไหม: ต้องเป็นของตัวเอง และวันนี้ยังไม่เกินวันที่บันทึก + EDIT_DAYS (เวลาไทย) */
export const canEditWork = (r: Row, email: string, today: string) => {
  if (norm(r.user_email) !== norm(email) || !r.created_at || Number.isNaN(Date.parse(r.created_at))) return false;
  const d = bkkDay(r.created_at);
  return today >= d && today <= addDays(d, EDIT_DAYS);
};
/** ลบได้ไหม: Super Admin ลบได้ทุกรายการ · คนอื่นตามกติกาแก้ไข */
export const canDeleteWork = (r: Row, viewer: { email: string; role: string }, today: string) => viewer.role === "super_admin" || canEditWork(r, viewer.email, today);

async function load(): Promise<{ headers: string[]; rows: Row[] }> {
  try { const t = (await readTabs([TAB]))[TAB]; if (!t?.headers.includes("log_id")) throw new Error("missing"); return t; }
  catch { throw new PerfError(409, "ฐานข้อมูล D1 ยังไม่พร้อม — บันทึกงานอยู่บน D1", "DB_NOT_READY"); }
}
const bad = (errors: Record<string, string>) => new PerfError(422, Object.values(errors)[0] ?? "ข้อมูลไม่ถูกต้อง", "VALIDATION", errors);

export async function listWork(monthRaw: string | null, viewer: { email: string; role: string }) {
  const month = /^\d{4}-\d{2}$/.test(String(monthRaw ?? "")) ? String(monthRaw) : todayBkk().slice(0, 7);
  const all = viewer.role === "super_admin" || viewer.role === "admin", today = todayBkk();
  const [t, users] = await Promise.all([load(), readTabs(["APP_USERS"]).then((x) => x.APP_USERS?.rows ?? []).catch(() => [] as Row[])]);
  const nameOf = (e: string) => { const u = users.find((x) => norm(x.email) === norm(e)); return (u?.display_name || e.split("@")[0] || "").trim(); };
  const items = t.rows.filter((r) => r.log_id && String(r.work_day).slice(0, 7) === month && (all || norm(r.user_email) === norm(viewer.email)))
    .sort((a, b) => (b.work_day + b.created_at).localeCompare(a.work_day + a.created_at))
    .map((r) => ({ log_id: r.log_id, user_email: norm(r.user_email), name: nameOf(r.user_email), work_day: r.work_day, category: r.category, detail: r.detail, minutes: r.minutes, editable: canEditWork(r, viewer.email, today), deletable: canDeleteWork(r, viewer, today) }));
  return { month, today, canSeeAll: all, categories: WORK_CATEGORIES, backdate: BACKDATE_DAYS, editDays: EDIT_DAYS, items };
}

export async function addWork(raw: Record<string, unknown>, actor: string) {
  const v = validateWork(raw, todayBkk()); if (!v.ok) throw bad(v.errors);
  const t = await load(), now = new Date().toISOString();
  const rec = { log_id: crypto.randomUUID(), user_email: norm(actor), ...v.value, created_at: now, updated_at: now };
  await appendRows(TAB, [toRow(t.headers.length ? t.headers : WORK_LOG_COLUMNS, rec)]);
  return { item: rec };
}

export async function updateWork(id: string, raw: Record<string, unknown>, actor: string) {
  const t = await load(), r = t.rows.find((x) => x.log_id === id);
  if (!r) throw new PerfError(404, "ไม่พบรายการ", "NOT_FOUND");
  if (!canEditWork(r, actor, todayBkk())) throw new PerfError(403, `แก้ได้เฉพาะรายการของตัวเอง ภายใน ${EDIT_DAYS} วันนับจากวันที่บันทึก`, "LOCKED");
  const v = validateWork(raw, todayBkk()); if (!v.ok) throw bad(v.errors);
  await updateById(TAB, t.headers, "log_id", id, toRow(t.headers, { ...r, ...v.value, updated_at: new Date().toISOString() }));
  return { ok: true };
}

export async function deleteWork(id: string, viewer: { email: string; role: string }) {
  const t = await load(), r = t.rows.find((x) => x.log_id === id);
  if (!r) throw new PerfError(404, "ไม่พบรายการ", "NOT_FOUND");
  if (!canDeleteWork(r, viewer, todayBkk())) throw new PerfError(403, `ลบได้เฉพาะรายการของตัวเอง ภายใน ${EDIT_DAYS} วันนับจากวันที่บันทึก`, "LOCKED");
  await deleteWhere(TAB, "log_id", id);
  const other = norm(r.user_email) !== norm(viewer.email) ? ` (ของ ${norm(r.user_email)} · ลบโดย Super Admin)` : "";
  await writeAudit(norm(viewer.email), "work_log_delete", "work_log", id, `ลบบันทึกงาน${other} ${r.work_day} ${r.category}: ${r.detail}`.slice(0, 900));
  return { ok: true };
}
