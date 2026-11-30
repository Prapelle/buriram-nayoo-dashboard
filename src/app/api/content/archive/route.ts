import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { contentFail } from "@/lib/content-http";
import { archiveCard, getArchivedCard, listArchive, restoreCard } from "@/lib/content-service";

export const dynamic = "force-dynamic";

/** คลังงาน (30/11/2026): GET ?m=YYYY-MM&q=ข้อความ = รายการ · GET ?id= = การ์ด 1 ใบ — ทุก Role */
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try {
    const u = new URL(req.url).searchParams, id = u.get("id");
    return NextResponse.json(id ? await getArchivedCard(id) : await listArchive(u.get("m") ?? "", u.get("q") ?? ""));
  } catch (e) { return contentFail("/api/content/archive GET", e); }
}

/** ย้ายเข้าคลัง / นำกลับบอร์ด { action: "archive" | "restore", card_id } — คนที่แก้บอร์ดได้ */
export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "production"]);
  if (!g.ok) return g.res;
  try {
    const b = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, id = String(b.card_id ?? "");
    if (b.action === "archive") return NextResponse.json(await archiveCard(id, g.email));
    if (b.action === "restore") return NextResponse.json(await restoreCard(id, g.email));
    return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 422 });
  } catch (e) { return contentFail("/api/content/archive POST", e); }
}
