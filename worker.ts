/**
 * จุดเริ่มของ Worker (2/12/2026): เว็บ Next.js (OpenNext) + งานตั้งเวลา (Cron)
 * - fetch = เว็บตามเดิม
 * - scheduled = Cron ใน wrangler.jsonc: ทุกวัน 05:00 น. ไทย → /api/cron/meta-sync (17/12/2026) · ทุกวัน 08:00 → /api/cron/team-daily (10/12/2026)
 *   ยืนยันด้วย x-cron-key = HMAC(AUTH_SECRET) — คนนอกเรียกไม่ได้
 */
// @ts-ignore — ไฟล์นี้สร้างตอน build (opennextjs-cloudflare build)
import { default as handler } from "./.open-next/worker.js";
import { cronKey } from "./src/lib/cron-key";

type Env = { AUTH_SECRET?: string } & Record<string, unknown>;
type Ctx = { waitUntil(p: Promise<unknown>): void; passThroughOnException?(): void };

export default {
  fetch: handler.fetch,
  async scheduled(event: { cron?: string }, env: Env, ctx: Ctx) {
    if (!env.AUTH_SECRET) { console.error("cron: AUTH_SECRET missing"); return; }
    const key = await cronKey(env.AUTH_SECRET);
    // "0 22 * * *" = ดึง Meta ทุกวัน 05:00 น. (ต้นเดือน → เมื่อวาน) · "0 1 * * *" = งานรายวันของระบบทีม (แจ้งเตือน 1:1) (10/12/2026)
    // "*/15 * * * *" = เตือนนัด/โน้ตในปฏิทิน (เฟส 5A)
    const path = event?.cron === "0 1 * * *" ? "/api/cron/team-daily" : event?.cron === "*/15 * * * *" ? "/api/cron/calendar" : "/api/cron/meta-sync";
    const req = new Request(`https://cron.internal${path}`, { method: "POST", headers: { "x-cron-key": key } });
    ctx.waitUntil(Promise.resolve(handler.fetch(req, env, ctx)).then(async (r: Response) => console.log("cron", path, r.status, (await r.text()).slice(0, 2000))).catch((e: unknown) => console.error("cron failed", path, e)));
  },
};
