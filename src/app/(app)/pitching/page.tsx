import { requirePage } from "@/lib/page-guard";
import { Pitching } from "@/components/Pitching";

/** พิชชิ่ง (ระบบทีม เฟส 4, 10/12/2026) — Super Admin เท่านั้น (เมนู + API) */
export default async function PitchingPage() {
  await requirePage("/pitching");
  return (
    <section className="max-w-4xl space-y-4">
      <div><h1 className="text-[26px] font-bold tracking-tight">พิชชิ่ง</h1><p className="text-sm text-slate-500">สร้างรอบ เลือกผู้เสนอ ให้คะแนนตามเกณฑ์ · ปิดรอบแล้วคะแนนล็อก และผู้เสนอเห็นคะแนนของตัวเอง</p></div>
      <Pitching />
    </section>
  );
}
