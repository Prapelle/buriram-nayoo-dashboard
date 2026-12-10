import { NextResponse } from "next/server";
import { logError } from "@/lib/log";
import { migratingResponse } from "@/lib/http-errors";
import { requireRole } from "@/lib/guard";
import { calendarFeed, CalendarError, cancelEvent, deleteNote, getEvent, myNotes, retryGoogle, saveEvent, saveNote, setNoteDone } from "@/lib/calendar-service";

export const dynamic = "force-dynamic";

function fail(e: unknown) {
  if (e instanceof CalendarError) return NextResponse.json({ error: e.message, code: e.code, fields: e.fields }, { status: e.status });
  { const mg = migratingResponse(e); if (mg) return mg; } logError("/api/calendar", e); return NextResponse.json({ error: e instanceof Error ? e.message : "unknown error" }, { status: 500 });
}

// ปฏิทินบริษัท (ระบบทีม เฟส 5A, 10/12/2026): ทุก Role ดูได้ (เห็นตามสิทธิ์ของแต่ละรายการ — กรองใน service)
// เขียน (นัด / โน้ต) = ทุก Role ยกเว้น Observer · แก้/ยกเลิกนัด = คนสร้างหรือ Super Admin · โน้ต = เจ้าของเท่านั้น (ตรวจใน service)
export async function GET(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  const q = new URL(req.url).searchParams, v = { email: g.email, role: g.role };
  try {
    if (q.get("event")) return NextResponse.json(await getEvent(v, q.get("event")!));
    if (q.get("notes")) return NextResponse.json(await myNotes(v, q.get("from") ?? "", q.get("to") ?? ""));
    return NextResponse.json(await calendarFeed(v, { from: q.get("from") ?? "", to: q.get("to") ?? "", view: q.get("view") ?? "", as: q.get("as") ?? "", layers: q.get("layers") ?? "" }));
  } catch (e) { return fail(e); }
}
// action: event_save · event_cancel · event_gcal_retry · note_save · note_done · note_delete
export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production"]);
  if (!g.ok) return g.res;
  const v = { email: g.email, role: g.role };
  try {
    const b = (await req.json()) as Record<string, unknown>;
    const id = String(b.id ?? "");
    switch (b.action) {
      case "event_save": return NextResponse.json(await saveEvent(v, (b.data ?? {}) as Record<string, unknown>, id || undefined));
      case "event_cancel": return NextResponse.json(await cancelEvent(v, id));
      case "event_gcal_retry": return NextResponse.json(await retryGoogle(v, id)); // เฟส 5B: ลองส่งเชิญ Google อีกครั้ง
      case "note_save": return NextResponse.json(await saveNote(v, (b.data ?? {}) as Record<string, unknown>, id || undefined, b.source === "production" ? "production" : "calendar"));
      case "note_done": return NextResponse.json(await setNoteDone(v, id, b.done === true));
      case "note_delete": return NextResponse.json(await deleteNote(v, id));
      default: return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
    }
  } catch (e) { return fail(e); }
}
