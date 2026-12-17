import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-key";
import { cronWebSync, webConfig } from "@/lib/website/google-sync";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** เรียกจาก Cron ของ Worker เท่านั้น (worker.ts · ทุกวัน 05:00 น. คู่กับ meta-sync) — ดึง Website เดือนที่แล้วครบเดือน ช่วงวันที่ 3–7 จนสำเร็จ (17/12/2026) */
export async function POST(req: Request) {
  if (!(await isCronRequest(req))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!webConfig().ready) return NextResponse.json({ skipped: "GA4_PROPERTY_ID / GSC_SITE_URL not set" });
  try { return NextResponse.json(await cronWebSync()); }
  catch (e) { logError("/api/cron/web-sync", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
