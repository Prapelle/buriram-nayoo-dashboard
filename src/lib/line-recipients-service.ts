import { getD1, type D1Like } from "./d1";
import { LC_TAB, LINK_CODE_MINUTES, LR_DDL, LR_KEYS, LR_SECTIONS, LR_TAB, factyAddUrl, factyQrUrl, parseLrSections } from "./line-recipients";
import { parsePositions, positionLabel } from "./perf";

/** ผู้รับสรุปทีมทาง LINE — ดูคำอธิบายใน line-recipients.ts */
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,200}\.[^\s@]{2,20}$/;

export class LineRecipientError extends Error { constructor(public status: number, msg: string) { super(msg); } }

const ready = new WeakSet<object>();
async function db(): Promise<D1Like> {
  const d = await getD1();
  if (!d) throw new LineRecipientError(503, "ต้องใช้ฐานข้อมูล D1");
  if (!ready.has(d)) { await d.batch(LR_DDL.map((s) => d.prepare(s))); ready.add(d); }
  return d;
}
async function rows<T>(d: D1Like, sql: string, ...args: unknown[]): Promise<T[]> {
  try { return (await d.prepare(sql).bind(...args).all<T>()).results; } catch { return []; }
}

type RecRow = { email: string; line_user_id: string | null; line_name: string; sections: string; active: number; followed: number; linked_at: string };
type UserRow = { email: string; display_name: string; role: string; active: string };

export type RecipientView = {
  email: string; name: string; role: string; positions: string[];
  linked: boolean; lineName: string; followed: boolean; linkedAt: string;
  sections: string[]; active: boolean; inUsers: boolean;
};

/** ทุกคนที่ active ใน APP_USERS + คนที่มีแถวผู้รับอยู่แล้ว (เช่น ย้ายมาจาก LILY แต่ถูกปิดผู้ใช้ไปแล้ว) */
export async function listRecipients(): Promise<{ sections: { key: string; label: string }[]; recipients: RecipientView[]; addUrl: string | null }> {
  const d = await db();
  const [users, recs, pos] = await Promise.all([
    rows<UserRow>(d, `SELECT email, display_name, role, active FROM "APP_USERS"`),
    rows<RecRow>(d, `SELECT email, line_user_id, line_name, sections, active, followed, linked_at FROM "${LR_TAB}"`),
    rows<{ user_email: string; positions: string }>(d, `SELECT user_email, positions FROM "PERF_POSITIONS"`),
  ]);
  const recBy = new Map(recs.map((r) => [norm(r.email), r]));
  const posBy = new Map(pos.map((p) => [norm(p.user_email), parsePositions(p.positions).map(positionLabel)]));
  const seen = new Set<string>();
  const out: RecipientView[] = [];
  const add = (email: string, u: UserRow | null) => {
    const e = norm(email); if (!e || seen.has(e)) return; seen.add(e);
    const r = recBy.get(e);
    out.push({
      email: e, name: (u?.display_name || e.split("@")[0]).trim(), role: u?.role ?? "", positions: posBy.get(e) ?? [],
      linked: !!r?.line_user_id, lineName: r?.line_name ?? "", followed: r ? !!Number(r.followed) : true, linkedAt: r?.linked_at ?? "",
      sections: parseLrSections(r?.sections), active: r ? !!Number(r.active) : false, inUsers: !!u,
    });
  };
  for (const u of users) if (String(u.active).toUpperCase() === "TRUE") add(u.email, u);
  for (const r of recs) add(r.email, null);
  out.sort((a, b) => Number(b.inUsers) - Number(a.inUsers) || a.name.localeCompare(b.name, "th"));
  return { sections: [...LR_SECTIONS], recipients: out, addUrl: factyAddUrl(process.env.FACTY_LINE_ID) };
}

/** Super Admin ติ๊กหัวข้อ / เปิด-หยุดส่ง (ยังไม่ผูก LINE ก็ตั้งไว้ก่อนได้ ผูกเมื่อไหร่เริ่มได้รับ) */
export async function saveRecipient(email: string, sections: unknown, active: unknown, by: string, now = new Date()) {
  const e = norm(email);
  if (!EMAIL_RE.test(e)) throw new LineRecipientError(400, "อีเมลไม่ถูกต้อง");
  if (!Array.isArray(sections) || sections.some((k) => typeof k !== "string" || !LR_KEYS.includes(k))) throw new LineRecipientError(400, "หัวข้อไม่ถูกต้อง");
  const list = LR_KEYS.filter((k) => (sections as string[]).includes(k));
  const d = await db();
  const known = (await rows<{ n: number }>(d, `SELECT COUNT(*) AS n FROM "APP_USERS" WHERE lower(email) = ?`, e))[0]?.n
    || (await rows<{ n: number }>(d, `SELECT COUNT(*) AS n FROM "${LR_TAB}" WHERE email = ?`, e))[0]?.n;
  if (!known) throw new LineRecipientError(404, "ไม่พบผู้ใช้นี้ใน Dashboard");
  const on = active === true ? 1 : 0;
  await d.prepare(`INSERT INTO "${LR_TAB}" (email, sections, active, updated_at, updated_by) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(email) DO UPDATE SET sections = excluded.sections, active = excluded.active, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
    .bind(e, list.join(","), on, now.toISOString(), norm(by)).run();
  return { email: e, sections: list, active: !!on };
}

/** ยกเลิกการผูก LINE (เช่น พนักงานเปลี่ยนเครื่อง/บัญชี LINE) — การตั้งหัวข้อยังอยู่ */
export async function unlinkRecipient(email: string, by: string, now = new Date()) {
  const d = await db();
  const r = await d.prepare(`UPDATE "${LR_TAB}" SET line_user_id = NULL, line_name = '', linked_at = '', updated_at = ?, updated_by = ? WHERE email = ?`)
    .bind(now.toISOString(), norm(by), norm(email)).run();
  if (!r.meta.changes) throw new LineRecipientError(404, "คนนี้ยังไม่ได้ผูก LINE");
}

/** สถานะของตัวเอง (ปุ่ม "เชื่อม LINE") */
export async function myLineStatus(email: string) {
  const d = await db();
  const r = (await rows<RecRow>(d, `SELECT email, line_user_id, line_name, sections, active, followed, linked_at FROM "${LR_TAB}" WHERE email = ?`, norm(email)))[0];
  return { linked: !!r?.line_user_id, lineName: r?.line_name ?? "", followed: r ? !!Number(r.followed) : true, sections: parseLrSections(r?.sections), active: r ? !!Number(r.active) : false, addUrl: factyAddUrl(process.env.FACTY_LINE_ID), qrUrl: factyQrUrl(process.env.FACTY_LINE_ID) };
}

/** สร้างรหัส 6 หลัก อายุ 10 นาที (สร้างใหม่ = รหัสเก่าของคนนี้ใช้ไม่ได้) */
export async function createLinkCode(email: string, now = new Date()) {
  const e = norm(email);
  const d = await db();
  const nowIso = now.toISOString();
  const expires = new Date(now.getTime() + LINK_CODE_MINUTES * 60000).toISOString();
  await d.batch([
    d.prepare(`DELETE FROM "${LC_TAB}" WHERE email = ? OR expires_at < ?`).bind(e, nowIso),
  ]);
  for (let i = 0; i < 6; i++) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
    const code = String(n).padStart(6, "0");
    const r = await d.prepare(`INSERT OR IGNORE INTO "${LC_TAB}" (code, email, expires_at, created_at) VALUES (?, ?, ?, ?)`).bind(code, e, expires, nowIso).run();
    if (r.meta.changes) return { code, expiresAt: expires, addUrl: factyAddUrl(process.env.FACTY_LINE_ID) };
  }
  throw new LineRecipientError(503, "สร้างรหัสไม่สำเร็จ ลองใหม่อีกครั้ง");
}
