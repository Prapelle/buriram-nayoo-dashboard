import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-key";
import { runOneOnOneDaily } from "@/lib/one-on-one-service";
import { runPlansDaily } from "@/lib/plans-service";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** เรียกจาก Cron ของ Worker เท่านั้น (worker.ts · ทุกวัน 08:00 น. ไทย) — แจ้งเตือน 1:1: วันที่ 1 เชิญเพิ่มหัวข้อ · วันที่ 7 เตือนผู้บริหาร · ข้อตกลงใกล้ครบกำหนด
 *  + แผนงาน (17/12/2026): งานย่อยครบกำหนดพรุ่งนี้ · เพิ่งเลยกำหนด */
export async function POST(req: Request) {
  if (!(await isCronRequest(req))) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  try {
    const oneOnOne = await runOneOnOneDaily();
    const plans = await runPlansDaily().catch((e) => { logError("cron plans", e); return { error: e instanceof Error ? e.message : "error" }; });
    return NextResponse.json({ oneOnOne, plans });
  }
  catch (e) { logError("/api/cron/team-daily", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
