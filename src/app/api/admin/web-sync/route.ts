import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { lastWebSync, prevMonthBkk, runWebSync, testWeb, webConfig, WebSyncError } from "@/lib/website/google-sync";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

/** สถานะการดึงข้อมูล Website (GA4 / Search Console) อัตโนมัติ — Super Admin (17/12/2026) */
export async function GET() {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  const c = webConfig();
  return NextResponse.json({ configured: { sa: c.sa, ga4: !!c.ga4, gsc: !!c.gsc }, saEmail: c.sa ? c.email : "", defaultMonth: prevMonthBkk(), last: await lastWebSync() });
}

/** { action: "test" } ทดสอบการเชื่อมต่อ · { action: "run", month: "YYYY-MM" } ดึง + บันทึกตอนนี้ — Super Admin */
export async function POST(req: Request) {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  try {
    const b = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
    if (b.action === "test") return NextResponse.json(await testWeb());
    if (b.action === "run") return NextResponse.json(await runWebSync(String(b.month ?? prevMonthBkk()), g.email));
    return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 422 });
  } catch (e) {
    if (e instanceof WebSyncError) return NextResponse.json({ error: e.message, code: e.code }, { status: 422 });
    logError("/api/admin/web-sync", e);
    return NextResponse.json({ error: "เกิดข้อผิดพลาด ลองใหม่อีกครั้ง" }, { status: 500 });
  }
}
