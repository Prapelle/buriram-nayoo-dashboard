import { NextResponse } from "next/server";
import { requireRole } from "@/lib/guard";
import { deviceCount, publicKey, pushTo, subscribe, unsubscribe } from "@/lib/push-service";
import { logError } from "@/lib/log";

export const dynamic = "force-dynamic";

// โนติบนมือถือ (5/12/2026): GET = กุญแจสาธารณะ + จำนวนเครื่องที่เปิดไว้ · POST = เปิด / ปิด / ส่งทดสอบ บนเครื่องนี้
export async function GET() {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try { return NextResponse.json({ publicKey: await publicKey(), devices: await deviceCount(g.email) }); }
  catch (e) { logError("push.get", e); return NextResponse.json({ error: "โหลดไม่สำเร็จ" }, { status: 500 }); }
}

export async function POST(req: Request) {
  const g = await requireRole(["admin", "ae", "marketing", "production", "observer"]);
  if (!g.ok) return g.res;
  try {
    const b = (await req.json()) as { action?: string; sub?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }; endpoint?: string };
    if (b.action === "subscribe") {
      await subscribe(g.email, { endpoint: String(b.sub?.endpoint ?? ""), p256dh: String(b.sub?.keys?.p256dh ?? ""), auth: String(b.sub?.keys?.auth ?? "") }, req.headers.get("user-agent") ?? "");
      return NextResponse.json({ ok: true });
    }
    if (b.action === "unsubscribe") { await unsubscribe(g.email, String(b.endpoint ?? "")); return NextResponse.json({ ok: true }); }
    if (b.action === "test") {
      const sent = await pushTo([{ to: g.email, title: "ทดสอบการแจ้งเตือน NAYOO", body: "ถ้าเห็นข้อความนี้ แปลว่าโนติบนเครื่องนี้ใช้งานได้แล้ว", href: "/", tag: "test" }]);
      return NextResponse.json({ sent });
    }
    return NextResponse.json({ error: "action ไม่ถูกต้อง" }, { status: 400 });
  } catch (e) { logError("push.post", e); return NextResponse.json({ error: e instanceof Error ? e.message : "บันทึกไม่สำเร็จ" }, { status: 500 }); }
}
