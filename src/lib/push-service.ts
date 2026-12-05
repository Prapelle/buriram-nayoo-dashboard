import { getD1, metaGetAll, metaSet, type D1Like } from "./d1";
import { logError } from "./log";
import { generateVapid, sendPush, type PushSub, type VapidKeys } from "./webpush";

/**
 * โนติบนมือถือ (Web Push, 5/12/2026) — ส่งทุกการแจ้งเตือนที่เข้ากระดิ่งในเว็บ ไปเด้งที่เครื่องของผู้รับด้วย
 * - แต่ละคนกด "เปิดแจ้งเตือนบนเครื่องนี้" ได้หลายเครื่อง → เก็บในตาราง PUSH_SUBS (1 แถว = 1 เครื่อง)
 * - กุญแจ VAPID สร้างเองอัตโนมัติครั้งแรก เก็บใน _meta (ไม่ต้องตั้ง secret เพิ่ม) · ถ้าลบกุญแจ ทุกเครื่องต้องกดเปิดใหม่
 * - เครื่องที่เลิกรับแล้ว (404/410) ลบออกเอง · ส่งไม่สำเร็จไม่กระทบการบันทึกงานหลัก
 */
const TAB = "PUSH_SUBS";
const META_KEY = "push_vapid";
const SUBJECT = "mailto:noreply@buriramnayoo.com";
const norm = (s: unknown) => String(s ?? "").trim().toLowerCase();

const ready = new WeakSet<object>();
async function db(): Promise<D1Like | null> {
  const d = await getD1(); if (!d) return null;
  if (!ready.has(d)) {
    await d.batch([
      d.prepare(`CREATE TABLE IF NOT EXISTS "${TAB}" (endpoint TEXT PRIMARY KEY, user_email TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, ua TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL, last_ok TEXT NOT NULL DEFAULT '')`),
      d.prepare(`CREATE INDEX IF NOT EXISTS "idx_${TAB}_user" ON "${TAB}" (user_email)`),
      d.prepare("CREATE TABLE IF NOT EXISTS _meta (key TEXT PRIMARY KEY, value TEXT NOT NULL DEFAULT '')"),
    ]);
    ready.add(d);
  }
  return d;
}

let keysCache: VapidKeys | null = null;
async function vapid(d: D1Like): Promise<VapidKeys> {
  if (keysCache) return keysCache;
  const raw = (await metaGetAll(d))[META_KEY];
  if (raw) { keysCache = JSON.parse(raw) as VapidKeys; return keysCache; }
  const k = await generateVapid();
  await d.prepare("INSERT OR IGNORE INTO _meta (key, value) VALUES (?, ?)").bind(META_KEY, JSON.stringify(k)).run(); // 2 เครื่องสร้างพร้อมกัน → ใช้ของคนแรก
  keysCache = JSON.parse((await metaGetAll(d))[META_KEY]) as VapidKeys;
  return keysCache;
}

export async function publicKey(): Promise<string | null> { const d = await db(); return d ? (await vapid(d)).publicKey : null; }

export async function subscribe(email: string, sub: PushSub, ua: string) {
  const d = await db(); if (!d) throw new Error("ต้องใช้ฐานข้อมูล D1");
  if (!/^https:\/\//.test(sub.endpoint) || !sub.p256dh || !sub.auth) throw new Error("ข้อมูลการสมัครไม่ถูกต้อง");
  await d.prepare(`INSERT INTO "${TAB}" (endpoint, user_email, p256dh, auth, ua, created_at) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET user_email = excluded.user_email, p256dh = excluded.p256dh, auth = excluded.auth, ua = excluded.ua`)
    .bind(sub.endpoint, norm(email), sub.p256dh, sub.auth, ua.slice(0, 200), new Date().toISOString()).run();
}
export async function unsubscribe(email: string, endpoint: string) {
  const d = await db(); if (!d) return;
  await d.prepare(`DELETE FROM "${TAB}" WHERE endpoint = ? AND user_email = ?`).bind(endpoint, norm(email)).run();
}
export async function deviceCount(email: string) {
  const d = await db(); if (!d) return 0;
  return (await d.prepare(`SELECT COUNT(*) AS n FROM "${TAB}" WHERE user_email = ?`).bind(norm(email)).all<{ n: number }>()).results[0]?.n ?? 0;
}

export type PushMsg = { to: string; title: string; body?: string; href: string; id?: string; tag?: string };

/** ส่งโนติไปทุกเครื่องของผู้รับ · ใส่จำนวนที่ยังไม่อ่านไว้ทำตัวเลขบนไอคอนแอป */
export async function pushTo(msgs: PushMsg[]): Promise<number> {
  if (!msgs.length) return 0;
  const d = await db(); if (!d) return 0;
  const emails = [...new Set(msgs.map((m) => norm(m.to)))];
  const ph = emails.map(() => "?").join(",");
  const subs = (await d.prepare(`SELECT endpoint, user_email, p256dh, auth FROM "${TAB}" WHERE user_email IN (${ph})`).bind(...emails).all<PushSub & { user_email: string }>()).results;
  if (!subs.length) return 0;
  const unread = new Map<string, number>();
  try {
    const r = await d.prepare(`SELECT user_email, COUNT(*) AS n FROM "NOTIFICATIONS" WHERE read_at = '' AND user_email IN (${ph}) GROUP BY user_email`).bind(...emails).all<{ user_email: string; n: number }>();
    for (const x of r.results) unread.set(norm(x.user_email), Number(x.n));
  } catch { /* ยังไม่มีตาราง — ไม่ใส่ตัวเลข */ }
  const keys = await vapid(d), now = new Date().toISOString();
  const dead: string[] = [], ok: string[] = [];
  let sent = 0;
  await Promise.all(msgs.flatMap((m) => subs.filter((s) => norm(s.user_email) === norm(m.to)).map(async (s) => {
    try {
      const st = await sendPush(s, { title: m.title, body: m.body ?? "", href: m.href, id: m.id ?? "", tag: m.tag ?? m.id ?? "", badge: unread.get(norm(m.to)) ?? 0 }, keys, SUBJECT);
      if (st === 404 || st === 410) dead.push(s.endpoint);
      else if (st >= 200 && st < 300) { ok.push(s.endpoint); sent++; }
      else console.warn("push status", st, new URL(s.endpoint).host);
    } catch (e) { logError("push.send", e); }
  })));
  const stmts = [...new Set(dead)].map((e) => d.prepare(`DELETE FROM "${TAB}" WHERE endpoint = ?`).bind(e))
    .concat([...new Set(ok)].map((e) => d.prepare(`UPDATE "${TAB}" SET last_ok = ? WHERE endpoint = ?`).bind(now, e)));
  if (stmts.length) await d.batch(stmts);
  return sent;
}

/** ส่งเบื้องหลัง (ไม่ให้การบันทึกงานรอ) · นอก Cloudflare (เช่น เทสต์) จะรอจนเสร็จ */
export async function pushLater(msgs: PushMsg[]) {
  const p = pushTo(msgs).catch((e) => { logError("push", e); return 0; });
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const ctx = getCloudflareContext().ctx as { waitUntil?: (p: Promise<unknown>) => void } | undefined;
    if (ctx?.waitUntil) { ctx.waitUntil(p); return; }
  } catch { /* ไม่ได้รันบน Cloudflare */ }
  await p;
}
