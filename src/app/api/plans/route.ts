import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { PlanError, addTaskComment, deletePlan, listPlans, listTaskComments, savePlan, setPlanTaskStatus } from "@/lib/plans-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof PlanError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; }
  logError("/api/plans", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// แผนงาน (17/12/2026): ทุก Role ดู · สร้าง/แก้/ลบ = Super Admin / Admin (ตรวจใน service) · สถานะงาน = คนรับผิดชอบ · คอมเมนต์ = ทุก Role ยกเว้น Observer
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try {
    const task = new URL(req.url).searchParams.get("comments");
    return NextResponse.json(task ? await listTaskComments(task) : await listPlans(g));
  } catch (e) { return fail(e); }
}

type Body = { action?: string; plan?: Record<string, unknown>; id?: unknown; task_id?: unknown; status?: unknown; body?: unknown };
export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as Body;
    switch (b.action) {
      case "save": return NextResponse.json(await savePlan(b.plan ?? {}, g));
      case "delete": return NextResponse.json(await deletePlan(String(b.id ?? ""), g));
      case "task_status": return NextResponse.json(await setPlanTaskStatus(String(b.task_id ?? ""), String(b.status ?? ""), g));
      case "comment": return NextResponse.json(await addTaskComment(String(b.task_id ?? ""), b.body, g));
      default: return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
    }
  } catch (e) { return fail(e); }
}
