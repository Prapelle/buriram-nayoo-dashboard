import { requirePage } from "@/lib/page-guard";
import { EventsManager } from "@/components/EventsManager";
import { CompanySettings } from "@/components/CompanySettings";

/** ข้อมูลบริษัท (10/12/2026): อีเวนต์ (เอกสารบัญชี) + วันจัดงาน · วันหยุดบริษัท · สิ่งที่รอจากลูกค้า — Super Admin และ Admin แก้ได้ */
export default async function CompanySettingsPage() {
  await requirePage("/settings/company");
  return (
    <section className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">ข้อมูลบริษัท</h1>
        <p className="text-sm text-slate-500">อีเวนต์และวันจัดงาน · วันหยุดบริษัท · สิ่งที่รอจากลูกค้า — Super Admin และ Admin แก้ได้</p>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">อีเวนต์ (เอกสารบัญชี) และวันจัดอีเวนต์บริษัท</h2>
        <p className="mb-4 text-sm text-slate-600">รายการที่เลือกได้ในช่อง &quot;อีเวนต์&quot; ของเอกสารบัญชี · ใช้นับตัวชี้วัด ลูกค้าเข้าร่วมอีเวนต์ / ยอดขายอีเวนต์ / ค่าคอมจากดีลในอีเวนต์ · กด 📅 วันจัดงาน ใส่วันและสถานที่ แล้วอีเวนต์จะขึ้นในปฏิทินบริษัทให้ทุกคนเห็น</p>
        <EventsManager />
      </div>
      <CompanySettings />
    </section>
  );
}
