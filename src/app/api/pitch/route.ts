import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { closeRound, decision, getRound, listRounds, PitchError, saveEntry, saveRound, saveScores } from "@/lib/pitch-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof PitchError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/pitch", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// พิชชิ่ง (ระบบทีม เฟส 4, 10/12/2026): Super Admin เท่านั้น (ตรวจซ้ำใน service) · ปิดรอบแล้วแก้คะแนนไม่ได้ (LOCKED)
export async function GET(req: Request) {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  const q = new URL(req.url).searchParams, v = { email: g.email, role: g.role };
  try {
    if (q.get("decision")) return NextResponse.json(await decision(v, { jd_id: q.get("jd_id") ?? "", from: q.get("from") ?? "", to: q.get("to") ?? "", people: q.get("people") ?? "" }));
    if (q.get("round")) return NextResponse.json(await getRound(v, q.get("round")!));
    return NextResponse.json(await listRounds(v));
  } catch (e) { return fail(e); }
}
// action: round_save · entry_save · scores_save · round_close
export async function POST(req: Request) {
  const g = await requireRole(["super_admin"]);
  if (!g.ok) return g.res;
  const v = { email: g.email, role: g.role };
  try {
    const b = (await req.json()) as Record<string, unknown>;
    const id = String(b.id ?? "");
    switch (b.action) {
      case "round_save": return NextResponse.json(await saveRound(v, (b.data ?? {}) as Record<string, unknown>, id || undefined));
      case "entry_save": return NextResponse.json(await saveEntry(v, id, (b.data ?? {}) as Record<string, unknown>));
      case "scores_save": return NextResponse.json(await saveScores(v, id, (b.data ?? {}) as Record<string, unknown>));
      case "round_close": return NextResponse.json(await closeRound(v, id));
      default: return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
    }
  } catch (e) { return fail(e); }
}
