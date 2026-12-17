import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-key";
import { metaConfig, runMetaSync, yesterdayBkk } from "@/lib/meta-sync";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** เรียกจาก Cron ของ Worker เท่านั้น (worker.ts · ทุกวัน 05:00 น.) — ดึงข้อมูล Facebook ของเดือนของเมื่อวาน ตั้งแต่วันที่ 1 ถึงเมื่อวาน (วันที่ 1 = เดือนที่แล้วครบเดือน) */
export async function POST(req: Request) {
  if (!(await isCronRequest(req))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!metaConfig().ready) return NextResponse.json({ skipped: "META_ACCESS_TOKEN not set" });
  try { const y = yesterdayBkk(); return NextResponse.json(await runMetaSync(y.slice(0, 7), "cron", y)); }
  catch (e) { logError("/api/cron/meta-sync", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
