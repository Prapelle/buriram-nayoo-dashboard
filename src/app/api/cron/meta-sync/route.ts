import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-key";
import { metaConfig, previousMonth, runMetaSync } from "@/lib/meta-sync";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** เรียกจาก Cron ของ Worker เท่านั้น (worker.ts · ทุกวันที่ 1) — ดึงข้อมูล Facebook ของเดือนที่แล้ว */
export async function POST(req: Request) {
  if (!(await isCronRequest(req))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!metaConfig().ready) return NextResponse.json({ skipped: "META_ACCESS_TOKEN not set" });
  try { return NextResponse.json(await runMetaSync(previousMonth(), "cron")); }
  catch (e) { logError("/api/cron/meta-sync", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
