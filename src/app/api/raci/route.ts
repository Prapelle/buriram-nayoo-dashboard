import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { dutiesOf, getRaci, RaciError, setCell } from "@/lib/raci-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof RaciError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/raci", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// หน้าที่ของทีม (RACI) (ระบบทีม เฟส 3, 10/12/2026): ทุก Role อ่าน · แก้ = Super Admin เท่านั้น (ตรวจซ้ำใน service)
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  const user = new URL(req.url).searchParams.get("user"); // ?user= → งานที่คนนั้นเป็น R / A (RACI ทุกคนอ่านได้อยู่แล้ว)
  try { return NextResponse.json(user ? { duties: await dutiesOf(user) } : await getRaci({ email: g.email, role: g.role })); } catch (e) { return fail(e); }
}
export async function POST(req: Request) {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as Record<string, unknown>;
    return NextResponse.json(await setCell({ email: g.email, role: g.role }, String(b.task_id ?? ""), String(b.user_email ?? ""), String(b.code ?? ""), String(b.effective_date ?? "")));
  } catch (e) { return fail(e); }
}
