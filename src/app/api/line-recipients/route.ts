import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { logError } from "@/lib/log";
import { LineRecipientError, listRecipients, saveRecipient, unlinkRecipient } from "@/lib/line-recipients-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof LineRecipientError) return NextResponse.json({ error: e.message }, { status: e.status });
  logError("/api/line-recipients", e);
  return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// ผู้รับสรุปทีม (LINE OA Facty) — Super Admin เท่านั้น
export async function GET() {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await listRecipients()); } catch (e) { return fail(e); }
}

type Body = { action?: string; email?: unknown; sections?: unknown; active?: unknown };
export async function POST(req: Request) {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as Body;
    if (b.action === "save") return NextResponse.json(await saveRecipient(String(b.email ?? ""), b.sections, b.active, g.email));
    if (b.action === "unlink") { await unlinkRecipient(String(b.email ?? ""), g.email); return NextResponse.json({ ok: true }); }
    return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
  } catch (e) { return fail(e); }
}
