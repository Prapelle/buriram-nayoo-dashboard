import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { assess, JdError, personJd, submitEvidence } from "@/lib/jd-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof JdError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/people/jd", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// เช็กลิสต์ JD รายคน (ระบบทีม เฟส 2): ทุก Role เรียกได้ แต่ service ตรวจ people-guard — เห็นเฉพาะ Super Admin และเจ้าตัว
// ส่งหลักฐาน = เจ้าตัวเท่านั้น · ประเมินผ่าน/ยังไม่ผ่าน = Super Admin เท่านั้น
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await personJd({ email: g.email, role: g.role }, new URL(req.url).searchParams.get("user") ?? "")); } catch (e) { return fail(e); }
}
export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  const v = { email: g.email, role: g.role };
  try {
    const b = (await req.json()) as Record<string, unknown>;
    const a = String(b.assign_id ?? ""), i = String(b.item_id ?? "");
    if (b.action === "submit") return NextResponse.json(await submitEvidence(v, a, i, b.evidence));
    if (b.action === "assess") return NextResponse.json(await assess(v, a, i, String(b.result ?? ""), b.note));
    return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
  } catch (e) { return fail(e); }
}
