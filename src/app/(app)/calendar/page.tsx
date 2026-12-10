import { requirePage } from "@/lib/page-guard";
import { CompanyCalendar } from "@/components/CompanyCalendar";

/** ปฏิทินบริษัท (ระบบทีม เฟส 5A, 10/12/2026) — ทุก Role เปิดได้ · เห็นแต่ละรายการตามสิทธิ์ (ตรวจที่ API) */
export default async function CalendarPage() {
  await requirePage("/calendar");
  return (
    <section className="max-w-6xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">ปฏิทินบริษัท</h1>
        <p className="text-sm text-slate-500">นัดหมาย · งาน Production · งานจากประชุม · นัดลูกค้า · 1:1 · โน้ตส่วนตัว รวมในที่เดียว</p>
      </div>
      <CompanyCalendar />
    </section>
  );
}
