import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { AccError, addProduct, deleteProduct, listProducts, renameProduct, setProductGroup } from "@/lib/account-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof AccError) return NextResponse.json({ error: e.message, code: e.code, ...e.extra }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/account/products", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// Product (ชนิด Product กลาง): ดู / เพิ่ม / แก้ไข(เปลี่ยนชื่อ + รายละเอียด + กลุ่ม) = Super Admin, Admin, AE
// ลบ = ทุก Role ยกเว้น Observer (7/12/2026) — ลบได้เฉพาะ Product ที่ไม่ได้ใช้อยู่ (ไม่มีใน Developer / Home Builder / เอกสาร · ตรวจใน service)
export async function GET() {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await listProducts()); } catch (e) { return fail(e); }
}
export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae"]);
  if (!g.ok) return g.res;
  try { const b = (await req.json()) as { name?: string; detail?: string; group?: string }; return NextResponse.json(await addProduct(b.name, g.email, b.detail, b.group)); } catch (e) { return fail(e); }
}
export async function PATCH(req: Request) {
  const g = await requireRole(["admin", "ae"]);
  if (!g.ok) return g.res;
  try { const b = (await req.json()) as { from?: string; name?: string; detail?: string; group?: string };
    if (b.name === undefined && b.group !== undefined) return NextResponse.json(await setProductGroup(b.from, b.group, g.email)); // ระบุกลุ่ม (8/12/2026)
    return NextResponse.json(await renameProduct(b.from, b.name, g.email, b.detail)); } catch (e) { return fail(e); }
}
export async function DELETE(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await deleteProduct(((await req.json()) as { name?: string }).name, g.email)); } catch (e) { return fail(e); }
}
