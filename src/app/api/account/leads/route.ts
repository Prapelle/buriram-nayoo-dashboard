import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { AccError, listCommissionLeads } from "@/lib/account-service";

export const dynamic = "force-dynamic";

/** รายชื่อ Lead ผู้ซื้อ / ผู้ขาย ให้เลือกในบรรทัดค่าคอมมิชชัน (8/12/2026) — คนที่ออกเอกสารได้ */
export async function GET() {
  const g = await requireRole(["admin", "ae"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await listCommissionLeads()); } catch (e) {
    if (e instanceof AccError) return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
    { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/account/leads", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
  }
}
