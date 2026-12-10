import { auth } from "@/auth";
import { requirePage } from "@/lib/page-guard";
import { PerfReport } from "@/components/PerfReport";
import { DutyList } from "@/components/RaciBoard";
import { dutiesOf } from "@/lib/raci-service";

export default async function PerformancePage() {
  await requirePage("/staff-performance");
  // กล่อง "หน้าที่ของคุณ" (ระบบทีม เฟส 3, 10/12/2026): งานที่เป็น R / A ในหน้าที่ของทีม — โหลดไม่ได้ = ไม่แสดงกล่อง
  const duties = await dutiesOf(String((await auth())?.user?.email ?? ""));
  return (
    <section className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">ประสิทธิภาพรายคน</h1>
        <p className="text-sm text-slate-500">ผลงานรายเดือนเทียบเป้าหมาย · นับอัตโนมัติจากการย้ายการ์ดในแต่ละบอร์ด ไม่ต้องกดนับเอง</p>
      </div>
      {duties.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer text-sm font-semibold">หน้าที่ของคุณ ({duties.length} งาน) <a href="/raci" className="ml-2 text-xs font-normal text-brand-700 underline">ดูตารางทั้งทีม</a></summary>
          <div className="mt-3"><DutyList duties={duties} /></div>
        </details>)}
      <PerfReport />
    </section>
  );
}
