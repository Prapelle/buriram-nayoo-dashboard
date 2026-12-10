import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { personPitch, PitchError } from "@/lib/pitch-service";

export const dynamic = "force-dynamic";

// คะแนนพิชชิ่งรายคน (ระบบทีม เฟส 4): ทุก Role เรียกได้ แต่ service ตรวจ people-guard — Super Admin หรือเจ้าตัว (เฉพาะรอบที่ปิดแล้ว)
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await personPitch({ email: g.email, role: g.role }, new URL(req.url).searchParams.get("user") ?? "")); }
  catch (e) {
    if (e instanceof PitchError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/people/pitch", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
  }
}
