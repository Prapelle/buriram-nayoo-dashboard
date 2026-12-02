import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { lastMetaSync, metaConfig, MetaError, previousMonth, runMetaSync, testMeta } from "@/lib/meta-sync";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** สถานะการดึงข้อมูล Meta อัตโนมัติ — Super Admin */
export async function GET() {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  const c = metaConfig();
  return NextResponse.json({ configured: { token: c.ready, ads: !!c.ads, page: !!c.page }, version: c.ver, defaultMonth: previousMonth(), last: await lastMetaSync() });
}

/** { action: "test" } ทดสอบการเชื่อมต่อ · { action: "run", month: "YYYY-MM" } ดึง + นำเข้าตอนนี้ — Super Admin */
export async function POST(req: Request) {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  try {
    const b = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
    if (b.action === "test") return NextResponse.json(await testMeta());
    if (b.action === "run") return NextResponse.json(await runMetaSync(String(b.month ?? previousMonth()), g.email));
    return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 422 });
  } catch (e) {
    if (e instanceof MetaError) return NextResponse.json({ error: e.message, code: e.code }, { status: 422 });
    logError("/api/admin/meta-sync", e);
    return NextResponse.json({ error: "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง" }, { status: 500 });
  }
}
