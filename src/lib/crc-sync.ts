/**
 * ส่งโพสต์งาน CRC ไปเว็บ crc-marketing-dashboard (30/11/2026)
 * - การ์ดที่ติดแท็ก CRC + อยู่ช่อง PUBLISHED + มี Facebook Post ID → ส่ง Post ID · ชื่องาน · วันที่ลง · รหัสการ์ด
 * - แก้ชื่อ / วันที่ / Post ID → ส่งอัปเดต · ย้ายออกจาก PUBLISHED / เอาแท็กออก / ลบการ์ด → ส่งคำสั่งเอาออก
 * - วิธีทำ: เทียบ "สิ่งที่ควรอยู่ที่ CRC" กับที่ส่งสำเร็จล่าสุด (ตาราง CRC_SYNC) แล้วส่งเฉพาะส่วนต่างในคำขอเดียว
 *   ส่งไม่สำเร็จ (CRC ล่ม / ยังไม่ตั้งค่า) → ไม่บันทึกว่าส่งแล้ว รอบหน้าส่งใหม่เอง (เรียกตอนแก้การ์ด และตอนเปิดบอร์ดทุก 5 นาที)
 * - ยืนยันตัวตนด้วย HMAC-SHA256 ของ "timestamp.body" ด้วยรหัสลับร่วม (CRC_SYNC_SECRET ฝั่งนี้ = NAYOO_SYNC_SECRET ฝั่ง CRC)
 * ตั้งค่าใน Cloudflare: CRC_SYNC_URL (เช่น https://crc-marketing-dashboard.xxx.workers.dev) · CRC_SYNC_SECRET (Secret)
 */
import { isTrue, type Rec } from "./content";
import { getD1 } from "./d1";
import { logError } from "./log";
import { appendRows, atomicWrite, patchById, readTab, toRow } from "./sheets";

import { CRC_SYNC_COLUMNS, CRC_SYNC_TAB } from "./crc-sync-schema";
export const CRC_ENDPOINT = "/api/integrations/nayoo-posts";

const bkkDay = (iso: string) => { const t = Date.parse(iso || ""); return Number.isFinite(t) ? new Date(t + 7 * 3600_000).toISOString().slice(0, 10) : ""; };
export type CrcPost = { card_id: string; card_code: string; post_id: string; title: string; published_date: string };

/** การ์ดไหนควรอยู่ที่ CRC และข้อมูลที่ส่ง */
export function desiredPosts(cards: Rec[]): CrcPost[] {
  return cards.filter((c) => c.card_id && isTrue(c.crc_tag) && c.stage === "PUBLISHED" && c.post_id)
    .map((c) => ({ card_id: c.card_id, card_code: c.card_code, post_id: c.post_id, title: c.title, published_date: bkkDay(c.published_at) || c.planned_date || "" }));
}
const hashOf = (p: CrcPost) => JSON.stringify([p.card_code, p.post_id, p.title, p.published_date]);

/** ส่วนต่างที่ต้องส่ง: upsert = ใหม่/เปลี่ยน · remove = เคยส่งแต่ไม่ควรอยู่แล้ว (หรือเปลี่ยน Post ID → เอาอันเดิมออก) */
export function diffPosts(want: CrcPost[], sent: Rec[]) {
  const prev = new Map(sent.filter((r) => r.card_id).map((r) => [r.card_id, r]));
  const upsert = want.filter((p) => prev.get(p.card_id)?.hash !== hashOf(p));
  const wantIds = new Map(want.map((p) => [p.card_id, p]));
  const remove = [...prev.values()].filter((r) => !wantIds.has(r.card_id) || wantIds.get(r.card_id)!.post_id !== r.post_id).map((r) => ({ card_id: r.card_id, post_id: r.post_id }));
  return { upsert, remove };
}

const enc = new TextEncoder();
export async function signBody(secret: string, ts: string, body: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${ts}.${body}`)))].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function crcConfig() {
  const url = (process.env.CRC_SYNC_URL ?? "").trim().replace(/\/+$/, ""), secret = process.env.CRC_SYNC_SECRET ?? "";
  return url && /^https:\/\//.test(url) && secret.length >= 32 ? { url, secret } : null;
}

type Fetcher = (url: string, init: RequestInit) => Promise<Response>;
let fetcher: Fetcher = (u, i) => fetch(u, i);
export function setCrcFetchForTest(f: Fetcher | null) { fetcher = f ?? ((u, i) => fetch(u, i)); }
let lastRun = 0;
export function resetCrcThrottleForTest() { lastRun = 0; }

export type SyncResult = { status: "off" | "no_d1" | "nothing" | "sent" | "error" | "skipped"; upsert?: number; remove?: number; error?: string };

/**
 * ส่งส่วนต่างไป CRC · best-effort: ไม่โยน error (งานบนบอร์ดต้องไม่ล้มเพราะ CRC)
 * @param cards การ์ดทั้งหมด (ถ้ามีอยู่แล้ว ไม่ต้องอ่านใหม่) · @param throttleMs ไม่ทำซ้ำภายในเวลานี้ (ใช้ตอนเปิดบอร์ด)
 */
export async function syncCrcPosts(opts: { cards?: Rec[]; throttleMs?: number } = {}): Promise<SyncResult> {
  const cfg = crcConfig();
  if (!cfg) return { status: "off" };
  if (opts.throttleMs && Date.now() - lastRun < opts.throttleMs) return { status: "skipped" };
  lastRun = Date.now();
  try {
    if (!(await getD1())) return { status: "no_d1" };
    const cards = opts.cards ?? (await readTab("CONTENT_CARDS")).rows;
    const sent = (await readTab(CRC_SYNC_TAB)).rows;
    const { upsert, remove } = diffPosts(desiredPosts(cards), sent);
    if (!upsert.length && !remove.length) return { status: "nothing" };
    const body = JSON.stringify({ upsert, remove }), ts = String(Math.floor(Date.now() / 1000));
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 8000);
    let res: Response;
    try {
      res = await fetcher(cfg.url + CRC_ENDPOINT, { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", "x-nayoo-timestamp": ts, "x-nayoo-signature": await signBody(cfg.secret, ts, body) }, body });
    } finally { clearTimeout(timer); }
    if (!res.ok) throw new Error(`CRC ตอบ HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
    // บันทึกว่าส่งแล้ว (เฉพาะหลัง CRC ตอบสำเร็จ)
    const now = new Date().toISOString(), have = new Set(sent.map((r) => r.card_id));
    const ops = [];
    for (const r of remove) if (!upsert.some((p) => p.card_id === r.card_id)) ops.push({ deleteWhere: CRC_SYNC_TAB, col: "card_id", value: r.card_id });
    if (ops.length) await atomicWrite(ops);
    const fresh = upsert.filter((p) => !have.has(p.card_id));
    for (const p of upsert.filter((x) => have.has(x.card_id))) await patchById(CRC_SYNC_TAB, "card_id", p.card_id, { post_id: p.post_id, hash: hashOf(p), synced_at: now });
    if (fresh.length) await appendRows(CRC_SYNC_TAB, fresh.map((p) => toRow(CRC_SYNC_COLUMNS, { card_id: p.card_id, post_id: p.post_id, hash: hashOf(p), synced_at: now })));
    return { status: "sent", upsert: upsert.length, remove: remove.length };
  } catch (e) {
    lastRun = 0; // ล้มเหลว → ให้ลองใหม่ได้ทันทีรอบถัดไป
    logError("crc-sync", e);
    return { status: "error", error: e instanceof Error ? e.message : String(e) };
  }
}
