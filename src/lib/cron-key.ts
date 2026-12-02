/**
 * รหัสยืนยันว่าคำขอมาจาก Cron ของ Worker เอง (2/12/2026) — HMAC-SHA256(AUTH_SECRET, "nayoo-cron")
 * ไม่ต้องตั้งรหัสลับเพิ่ม · ใช้ทั้งใน worker.ts (ตอนตั้งเวลา) และ API ที่รับ
 */
export async function cronKey(secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return [...new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode("nayoo-cron")))].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function isCronRequest(req: Request): Promise<boolean> {
  const s = process.env.AUTH_SECRET ?? "", got = req.headers.get("x-cron-key") ?? "";
  if (s.length < 16 || got.length !== 64) return false;
  const want = await cronKey(s);
  let d = 0; for (let i = 0; i < 64; i++) d |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return d === 0;
}
