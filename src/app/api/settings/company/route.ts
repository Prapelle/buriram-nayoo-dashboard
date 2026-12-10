import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { PerfError } from "@/lib/perf";
import { addHoliday, deleteHoliday, getCompanySettings, saveWaitKinds } from "@/lib/perf-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof PerfError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; }
  logError("/api/settings/company", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// ข้อมูลบริษัท (10/12/2026): วันหยุดบริษัท · สิ่งที่รอจากลูกค้า — Super Admin และ Admin (อีเวนต์ใช้ /api/account/events ซึ่ง Admin แก้ได้อยู่แล้ว)
export async function GET() {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await getCompanySettings()); } catch (e) { return fail(e); }
}

type Body = { action?: string; kinds?: unknown; date?: unknown; name?: unknown };
export async function POST(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as Body;
    switch (b.action) {
      case "wait_kinds": return NextResponse.json(await saveWaitKinds(b.kinds, g.email));
      case "holiday_add": return NextResponse.json(await addHoliday(b.date, b.name, g.email));
      case "holiday_delete": return NextResponse.json(await deleteHoliday(b.date, g.email));
      default: return NextResponse.json({ error: "action ไม่ถูกต้อง", code: "BAD_REQUEST" }, { status: 400 });
    }
  } catch (e) { return fail(e); }
}
