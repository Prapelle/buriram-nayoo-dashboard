import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { CompanyTargetError, getYearTargets, saveYearTargets, yearRevenue } from "@/lib/company-targets-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof CompanyTargetError) return NextResponse.json({ error: e.message, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; }
  logError("/api/company-targets", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}
const thisYear = () => String(new Date(Date.now() + 7 * 3600_000).getUTCFullYear());

// เป้ารายได้บริษัททั้งปี + ยอดรับจริง (ข้อมูลการเงิน): Super Admin และ Admin
export async function GET(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try {
    const year = new URL(req.url).searchParams.get("year") || thisYear();
    const [targets, revenue] = await Promise.all([getYearTargets(year), yearRevenue(year)]);
    return NextResponse.json({ targets, revenue });
  } catch (e) { return fail(e); }
}

export async function POST(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as Record<string, unknown>;
    return NextResponse.json({ targets: await saveYearTargets(String(b.year ?? ""), b, g.email, typeof b.updated_at_seen === "string" ? b.updated_at_seen : undefined) });
  } catch (e) { return fail(e); }
}
