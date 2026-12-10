import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { AccError, listEvents, saveEventDetail, saveEvents } from "@/lib/account-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof AccError) return NextResponse.json({ error: e.message, code: e.code, ...e.extra }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/account/events", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// รายการอีเวนต์ของเอกสารบัญชี (8/12/2026): ดู = คนที่ออกเอกสารได้ · แก้รายการ = Super Admin, Admin
export async function GET() {
  const g = await requireRole(["admin", "ae"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await listEvents()); } catch (e) { return fail(e); }
}
export async function PUT(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  // body { events: [...] } = รายชื่อทั้งชุด (เดิม) · { detail: { name, start, end, location } } = วันจัดงาน / สถานที่ ของอีเวนต์หนึ่ง (10/12/2026)
  try { const b = (await req.json()) as { events?: unknown; detail?: Record<string, unknown> }; return NextResponse.json(b.detail ? await saveEventDetail(b.detail, g.email) : await saveEvents(b.events, g.email)); } catch (e) { return fail(e); }
}
