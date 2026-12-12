import { requirePage } from "@/lib/page-guard";
import { WorkLogPage } from "@/components/WorkLog";

export default async function WorklogPage() {
  await requirePage("/misc-work");
  return (
    <section className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">งานจิปาถะ</h1>
        <p className="text-sm text-slate-500">งานนอกการ์ดที่บันทึกจากปุ่ม &quot;+ บันทึกงาน&quot; ข้างกระดิ่งแจ้งเตือน · ไม่นำมาคิดคะแนน</p>
      </div>
      <WorkLogPage />
    </section>
  );
}
