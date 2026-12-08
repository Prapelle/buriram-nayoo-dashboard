import { logError } from "@/lib/log";
import { NextResponse } from "next/server";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { AccError } from "@/lib/account-service";
import { addCost, deleteCost, getCostJob, listCostJobs, openCostFile } from "@/lib/job-cost-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof AccError) return NextResponse.json({ error: e.message, code: e.code, ...e.extra }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/production/costs", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// ต้นทุนงาน + GP (8/12/2026): ดู / บันทึก / ลบ = Super Admin, Admin
// GET            → ภาพรวมทุกงาน + รายการใบให้เลือก
// GET ?doc=id    → รายละเอียดงาน (ต้นทุน + GP)
// GET ?file=id   → เปิดไฟล์แนบของรายการต้นทุน
export async function GET(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try {
    const q = new URL(req.url).searchParams;
    const fileId = q.get("file"), doc = q.get("doc");
    if (fileId) {
      const f = await openCostFile(fileId);
      return new Response(f.body, { headers: { "content-type": f.mime, "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`, "x-content-type-options": "nosniff", "cache-control": "private, no-store" } });
    }
    return NextResponse.json(doc ? await getCostJob(doc) : await listCostJobs());
  } catch (e) { return fail(e); }
}

/** เพิ่มรายการต้นทุน (multipart: doc_id, description, payee_type, payee_name, amount, cost_date, file?) */
export async function POST(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try {
    const fd = await req.formData();
    const s = (k: string) => String(fd.get(k) ?? "");
    const f = fd.get("file");
    const file = f && typeof f === "object" && "arrayBuffer" in f && (f as File).size ? { name: (f as File).name, type: (f as File).type, data: await (f as File).arrayBuffer() } : undefined;
    return NextResponse.json(await addCost(s("doc_id"), { description: s("description"), payee_type: s("payee_type"), payee_name: s("payee_name"), amount: s("amount"), cost_date: s("cost_date") }, g.email, file));
  } catch (e) { return fail(e); }
}

/** ลบรายการต้นทุน: DELETE ?id=cost_id */
export async function DELETE(req: Request) {
  const g = await requireRole(["admin"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json(await deleteCost(new URL(req.url).searchParams.get("id") ?? "", g.email)); } catch (e) { return fail(e); }
}
