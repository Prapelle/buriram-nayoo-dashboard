import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import {
  addTopic, cancelOneOnOneDraft, createOneOnOne, getOneOnOne, OneOnOneError, personTimeline, saveOneOnOne, setAgreementStatus, setTopicDiscussed, teamOverview,
} from "@/lib/one-on-one-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof OneOnOneError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/people/one-on-one", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// 1:1 รายเดือน (ระบบทีม เฟส 1, 10/12/2026): ทุก Role เรียกได้ แต่ service ตรวจ people-guard ทุกครั้ง
// → เห็นเฉพาะ Super Admin และเจ้าตัว · Admin / admin_office / คนอื่น ได้ 403 · เขียนเนื้อหา = Super Admin
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  const q = new URL(req.url).searchParams, viewer = { email: g.email, role: g.role };
  try {
    if (q.get("overview")) return NextResponse.json(await teamOverview(viewer));
    const user = q.get("user") ?? "", month = q.get("month");
    return NextResponse.json(month ? await getOneOnOne(viewer, user, month) : await personTimeline(viewer, user));
  } catch (e) { return fail(e); }
}

// action: create · save (draft) · finish (บันทึกเสร็จ) · topic · topic_discussed · agreement_status
export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  const viewer = { email: g.email, role: g.role };
  try {
    const b = (await req.json()) as Record<string, unknown>;
    const user = String(b.user ?? ""), month = String(b.month ?? "");
    switch (b.action) {
      case "create": return NextResponse.json(await createOneOnOne(viewer, user, month));
      case "save": return NextResponse.json(await saveOneOnOne(viewer, user, month, (b.data ?? {}) as Record<string, unknown>, false));
      case "finish": return NextResponse.json(await saveOneOnOne(viewer, user, month, (b.data ?? {}) as Record<string, unknown>, true));
      case "cancel_draft": return NextResponse.json(await cancelOneOnOneDraft(viewer, user, month));
      case "topic": return NextResponse.json(await addTopic(viewer, user, b.text, month || undefined));
      case "topic_discussed": return NextResponse.json(await setTopicDiscussed(viewer, String(b.topic_id ?? ""), b.discussed === true));
      case "agreement_status": return NextResponse.json(await setAgreementStatus(viewer, String(b.agreement_id ?? ""), String(b.status ?? "")));
      default: return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
    }
  } catch (e) { return fail(e); }
}
