import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { PerfError } from "@/lib/perf";
import { addWork, deleteWork, listWork, updateWork } from "@/lib/worklog";

export const dynamic = "force-dynamic";
// บันทึกงานจิปาถะ (2/12/2026): ทุก Role ที่ทำงาน (Observer ดูอย่างเดียว ไม่บันทึก)

function fail(e: unknown) {
  if (e instanceof PerfError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; }
  logError("/api/worklog", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await listWork(new URL(req.url).searchParams.get("month"), g)); } catch (e) { return fail(e); }
}

export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as Record<string, unknown>;
    if (b.action === "update") return NextResponse.json(await updateWork(String(b.log_id ?? ""), b, g.email));
    if (b.action === "delete") return NextResponse.json(await deleteWork(String(b.log_id ?? ""), g.email));
    return NextResponse.json(await addWork(b, g.email));
  } catch (e) { return fail(e); }
}
