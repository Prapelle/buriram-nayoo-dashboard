import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-key";
import { retryFailedGoogle, runCalendarReminders } from "@/lib/calendar-service";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** เรียกจาก Cron ของ Worker เท่านั้น (worker.ts · ทุก 15 นาที) — เตือนก่อนนัด (08:00 ของวันนัด + ก่อนเริ่ม) · โน้ตที่ตั้งเวลาเตือน · ลองส่ง Google Calendar ซ้ำ */
export async function POST(req: Request) {
  if (!(await isCronRequest(req))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  // + ลองส่งเชิญ Google Calendar ซ้ำสำหรับนัดที่ล้มเหลว (เฟส 5B)
  try { return NextResponse.json({ ...(await runCalendarReminders()), gcal: await retryFailedGoogle() }); }
  catch (e) { logError("/api/cron/calendar", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
