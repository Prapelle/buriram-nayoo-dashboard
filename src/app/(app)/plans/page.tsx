import { requirePage } from "@/lib/page-guard";
import { PlansBoard } from "@/components/PlansBoard";

export const dynamic = "force-dynamic";

// แผนงาน (ระบบทีม, 17/12/2026)
export default async function PlansPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage("/plans");
  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : "";
  return (
    <section className="max-w-7xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">แผนงาน</h1>
        <p className="text-sm text-slate-500">แผนงานภายในของทีม · ทุกคนดูได้ · Super Admin / Admin สร้างและแก้ · คนรับผิดชอบอัปเดตงานของตัวเอง · แจ้งเตือนผ่านกระดิ่งและโนติบนเครื่อง</p>
      </div>
      <PlansBoard initialId={id} />
    </section>
  );
}
