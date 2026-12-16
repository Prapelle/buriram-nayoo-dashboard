import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { logError } from "@/lib/log";
import { LineRecipientError, createLinkCode, myLineStatus } from "@/lib/line-recipients-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof LineRecipientError) return NextResponse.json({ error: e.message }, { status: e.status });
  logError("/api/line-link", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// เชื่อม LINE ของตัวเองกับ OA Facty: GET = สถานะ · POST = ขอรหัส 6 หลัก (อายุ 10 นาที)
export async function GET() {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await myLineStatus(g.email)); } catch (e) { return fail(e); }
}

export async function POST() {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await createLinkCode(g.email)); } catch (e) { return fail(e); }
}
