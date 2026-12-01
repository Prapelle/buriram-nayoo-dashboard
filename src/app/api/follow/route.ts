import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { PerfError } from "@/lib/perf";
import { getFollowList, markFollow } from "@/lib/admin-follow-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof PerfError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; }
  logError("/api/follow", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// งานต้องตาม (Admin office · 2/12/2026): Super Admin / Admin / ผู้ที่มีตำแหน่ง Admin office (ตรวจใน service)
export async function GET() {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await getFollowList(g)); } catch (e) { return fail(e); }
}

export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await markFollow((await req.json()) as Record<string, unknown>, g)); } catch (e) { return fail(e); }
}
