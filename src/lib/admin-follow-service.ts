/**
 * หน้า "งานต้องตาม" ของ Admin office (2/12/2026)
 * - รายการ: ทวงชำระ (เอกสารครบกำหนดแล้วยังค้าง) · การ์ดที่รอลูกค้า · งานของทีมที่เลยกำหนด — คำนวณสดจากข้อมูลจริง (perf-admin.ts)
 * - กด "ทวงแล้ว / ตามลูกค้าแล้ว / ตามทีมแล้ว" = บันทึก ADMIN_FOLLOW_LOG (ใช้คิดคะแนน Admin office) · ตามทีม = แจ้งเตือนเจ้าของงานด้วย
 * - เห็น/กดได้: Super Admin · Admin · ผู้ที่มีตำแหน่ง Admin office
 */
import { writeAudit } from "./audit";
import { ADMIN_FOLLOW_COLUMNS, parsePositions, PerfError } from "./perf";
import { followList, type FollowItem } from "./perf-admin";
import { emailsOfStaff, notify } from "./notify-service";
import { appendRows, readTabs, toRow } from "./sheets";
import { normRole } from "./roles";

type Row = Record<string, string>;
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
const todayBkk = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
export const FOLLOW_KINDS = ["dunning", "customer", "team"] as const;
export type FollowKind = (typeof FOLLOW_KINDS)[number];

async function opt(names: string[]): Promise<Record<string, Row[]>> {
  const out: Record<string, Row[]> = {};
  await Promise.all(names.map(async (n) => { try { out[n] = (await readTabs([n]))[n]?.rows ?? []; } catch { out[n] = []; } }));
  return out;
}

/** ผู้ใช้คนนี้ทำงานหน้านี้ได้ไหม (Super Admin / Admin / ตำแหน่ง Admin office) */
async function canAct(email: string, role: string): Promise<boolean> {
  if (role === "super_admin" || role === "admin") return true;
  const t = await opt(["PERF_POSITIONS"]);
  return t.PERF_POSITIONS.some((r) => norm(r.user_email) === norm(email) && parsePositions(r.positions).includes("admin_office"));
}

async function current() {
  const t = await opt(["ACC_DOCS", "ACC_PAYMENTS", "CONTENT_CARDS", "CONTENT_WAITS", "CONTENT_HISTORY", "CONTENT_MEMBERS", "LEADS", "DEVELOPERS", "FOLLOWUP_LOG", "ADMIN_FOLLOW_LOG", "PERF_HOLIDAYS", "APP_USERS"]);
  const items = followList({
    today: todayBkk(), holidays: new Set(t.PERF_HOLIDAYS.map((h) => h.holiday_date).filter(Boolean)),
    docs: t.ACC_DOCS, payments: t.ACC_PAYMENTS, cards: t.CONTENT_CARDS, waits: t.CONTENT_WAITS, history: t.CONTENT_HISTORY, members: t.CONTENT_MEMBERS,
    leads: t.LEADS.filter((l) => l.lead_id), devs: t.DEVELOPERS.filter((d) => d.developer_id), followups: t.FOLLOWUP_LOG, logs: t.ADMIN_FOLLOW_LOG,
  });
  return { t, items };
}

export async function getFollowList(viewer: { email: string; role: string }) {
  if (!(await canAct(viewer.email, viewer.role))) throw new PerfError(403, "หน้านี้สำหรับ Admin office — ให้ Super Admin ตั้งตำแหน่งที่ ตั้งค่า → ตั้งเป้าประสิทธิภาพรายคน", "FORBIDDEN");
  const { t, items } = await current();
  const nameOf = (e: string) => { const u = t.APP_USERS.find((x) => norm(x.email) === norm(e)); return (u?.display_name || e.split("@")[0] || "").trim(); };
  const finance = ["super_admin", "admin", "ae"].includes(normRole(viewer.role) ?? "");
  return { today: todayBkk(), items: items.map((i): FollowItem => ({ ...i, ...(finance ? {} : { amount: undefined }), ...(i.last ? { last: { ...i.last, by: nameOf(i.last.by) } } : {}) })) };
}

export async function markFollow(input: { kind?: unknown; ref?: unknown; note?: unknown }, actor: { email: string; role: string }) {
  const kind = String(input.kind ?? "") as FollowKind, ref = String(input.ref ?? "").trim(), note = String(input.note ?? "").replace(/\s+/g, " ").trim();
  if (!FOLLOW_KINDS.includes(kind) || !ref) throw new PerfError(422, "รายการไม่ถูกต้อง", "VALIDATION");
  if (note.length > 300) throw new PerfError(422, "หมายเหตุยาวไม่เกิน 300 ตัวอักษร", "VALIDATION", { note: "ยาวเกิน" });
  if (!(await canAct(actor.email, actor.role))) throw new PerfError(403, "เฉพาะ Admin office / Admin", "FORBIDDEN");
  const { t, items } = await current();
  const it = items.find((x) => x.kind === kind && x.ref === ref);
  if (!it) throw new PerfError(404, "รายการนี้ไม่ต้องตามแล้ว (อาจเคลียร์ไปแล้ว) — โหลดหน้าใหม่", "NOT_FOUND");
  const now = new Date().toISOString(), today = todayBkk();
  const row = { log_id: crypto.randomUUID(), kind, ref, item_code: it.code, title: it.title.slice(0, 200), note, done_by: norm(actor.email), done_at: now, done_day: today };
  await appendRows("ADMIN_FOLLOW_LOG", [toRow(ADMIN_FOLLOW_COLUMNS, row)]);
  await writeAudit(actor.email, "admin_follow", kind, ref, `${{ dunning: "ทวงชำระ", customer: "ตามลูกค้า", team: "ตามทีม" }[kind]} ${it.code} ${it.title}${note ? ` · ${note}` : ""}`.slice(0, 900));
  // ตามทีม → แจ้งเตือนเจ้าของงาน (Staff ของ Lead / Developer · ผู้ร่วมงานในการ์ด Content)
  let notified = 0;
  if (kind === "team") {
    const users = t.APP_USERS.filter((u) => u.email && String(u.active).toUpperCase() === "TRUE");
    const to = ref.startsWith("content|")
      ? t.CONTENT_MEMBERS.filter((m) => m.card_id === ref.split("|")[1]).map((m) => norm(m.email))
      : it.owner.split(",").flatMap((s) => emailsOfStaff(users, s.trim()));
    notified = await notify([...new Set(to)].map((e) => ({ to: e, kind: "followup" as const, title: `Admin ตามงาน: ${it.code} ${it.title}`.slice(0, 300), body: note || `เลยกำหนดตั้งแต่ ${it.since}`, href: it.href, ref_type: "admin_follow", ref_id: ref })), actor.email);
  }
  return { ok: true, day: today, notified };
}
