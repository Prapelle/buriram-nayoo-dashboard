import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { createFromLily, isLilyRequest, lilyDay } from "@/lib/calendar-external";

export const dynamic = "force-dynamic";

/**
 * รับนัดจาก LILY (ระบบทีม เฟส 5C, 10/12/2026) — ไม่ใช้คุกกี้ล็อกอิน · ยืนยันด้วย header x-nayoo-key = Secret NAYOO_CAL_KEY
 * ไม่มีคีย์ / คีย์ผิด / ยังไม่ตั้ง Secret = 401
 */
export async function POST(req: Request) {
  if (!(await isLilyRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body !== "object") return NextResponse.json({ error: "body ต้องเป็น JSON", code: "VALIDATION" }, { status: 400 });
    const r = await createFromLily(body, new URL(req.url).origin);
    return NextResponse.json(r.body, { status: r.status });
  } catch (e) { logError("/api/calendar/events/external", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
/** ?date=YYYY-MM-DD[&for=อีเมล] → นัดของวันนั้น (สรุปเช้า) */
export async function GET(req: Request) {
  if (!(await isLilyRequest(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const q = new URL(req.url).searchParams;
    const r = await lilyDay(q.get("date") ?? "", q.get("for") ?? "", new URL(req.url).origin);
    return NextResponse.json(r.body, { status: r.status });
  } catch (e) { logError("/api/calendar/events/external", e); return NextResponse.json({ error: e instanceof Error ? e.message : "error" }, { status: 500 }); }
}
