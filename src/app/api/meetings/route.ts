import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { deleteMeeting, listMeetings, MeetingError, saveMeeting, setTaskStatus } from "@/lib/meetings-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof MeetingError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/meetings", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// บันทึกประชุม (8/12/2026): ดู = ทุก Role · สร้าง/แก้/ลบ = Super Admin หรือตำแหน่ง Admin office (ตรวจใน service)
// เปลี่ยนสถานะงาน = คนรับผิดชอบ หรือ Admin office / Super Admin
export async function GET() {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await listMeetings({ email: g.email, role: g.role })); } catch (e) { return fail(e); }
}
export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await saveMeeting((await req.json()) as Record<string, unknown>, { email: g.email, role: g.role })); } catch (e) { return fail(e); }
}
export async function PATCH(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  try { const b = (await req.json()) as { task_id?: string; status?: string }; return NextResponse.json(await setTaskStatus(String(b.task_id ?? ""), String(b.status ?? ""), { email: g.email, role: g.role })); } catch (e) { return fail(e); }
}
export async function DELETE(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await deleteMeeting(new URL(req.url).searchParams.get("id") ?? "", { email: g.email, role: g.role })); } catch (e) { return fail(e); }
}
