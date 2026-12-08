import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { PerfError } from "@/lib/perf";
import { CommError, exportCsv, getCommission, savePoints, saveRates, setStatus } from "@/lib/commission-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof CommError || e instanceof PerfError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/commission", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// ค่าคอมรายเดือน (8/12/2026): ทุก Role ดูได้ (เห็นเฉพาะของตัวเอง · Super Admin / Admin เห็นทุกคน — กรองใน service)
// GET ?month=YYYY-MM · GET ?month=…&format=csv (Admin+) · POST { action: approve|unapprove|lock|unlock|points|rates }
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try {
    const q = new URL(req.url).searchParams, viewer = { email: g.email, role: g.role };
    if (q.get("format") === "csv") {
      const f = await exportCsv(q.get("month") ?? "", viewer);
      return new Response(f.body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${f.name}"`, "cache-control": "private, no-store" } });
    }
    return NextResponse.json(await getCommission(q.get("month") ?? undefined, viewer));
  } catch (e) { return fail(e); }
}

export async function POST(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as { action?: string; month?: string; points?: unknown; rates?: unknown };
    const viewer = { email: g.email, role: g.role };
    if (b.action === "points") return NextResponse.json(await savePoints(String(b.month ?? ""), b.points, viewer));
    if (b.action === "rates") return NextResponse.json(await saveRates(b.rates, viewer));
    return NextResponse.json(await setStatus(String(b.month ?? ""), String(b.action ?? ""), viewer));
  } catch (e) { return fail(e); }
}
