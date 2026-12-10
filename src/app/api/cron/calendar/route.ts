import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-key";
import { runCalendarReminders } from "@/lib/calendar-service";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** เรียกจาก Cron ของ Worker เท่านั้น (worker.ts · ทุก 15 นาที) — เตือนก่อนนัด (08:00 ของวันนัด + ก่อนเริ่ม) และโน้ตที่ตั้งเวลาเตือน */
export async function POST(req: Request) {
  if (!(await isCronRequest(req))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  try { return NextResponse.json(await runCalendarReminders()); }
  catch (e) { logError("/api/cron/calendar", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
