import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { alignRaciWithJd } from "@/lib/raci-service";
import { assign, getJdAdmin, importItems, JdError, removeItem, saveItem, saveTemplate, seedDefaults, seedFactDigitalJd, updateAssignment } from "@/lib/jd-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof JdError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/jd", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// ตั้งค่า JD (ระบบทีม เฟส 2, 10/12/2026): Super Admin เท่านั้น (ตรวจซ้ำใน service)
export async function GET() {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await getJdAdmin({ email: g.email, role: g.role })); } catch (e) { return fail(e); }
}
// action: template · import · item · item_remove · assign · assign_update · seed
export async function POST(req: Request) {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  const v = { email: g.email, role: g.role };
  try {
    const b = (await req.json()) as Record<string, unknown>;
    switch (b.action) {
      case "template": return NextResponse.json(await saveTemplate(v, b));
      case "import": return NextResponse.json(await importItems(v, String(b.jd_id ?? ""), String(b.text ?? ""), b.baseline_sections));
      case "item": return NextResponse.json(await saveItem(v, b));
      case "item_remove": return NextResponse.json(await removeItem(v, String(b.item_id ?? "")));
      case "assign": return NextResponse.json(await assign(v, String(b.user_email ?? ""), String(b.jd_id ?? ""), String(b.target_month ?? "")));
      case "assign_update": return NextResponse.json(await updateAssignment(v, String(b.assign_id ?? ""), { status: b.status, target_month: b.target_month }));
      case "seed": return NextResponse.json(await seedDefaults(v));
      case "seed_fact": { // ใส่ JD แล้วปรับ RACI ให้ตรงกับ JD (12/12/2026)
        const dryRun = b.dry_run === true, jd = await seedFactDigitalJd(v, { dryRun });
        return NextResponse.json({ ...jd, raci: await alignRaciWithJd(v, { dryRun }) });
      }
      default: return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
    }
  } catch (e) { return fail(e); }
}
