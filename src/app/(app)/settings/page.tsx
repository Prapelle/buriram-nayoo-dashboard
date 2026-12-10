import { requirePage } from "@/lib/page-guard";
import { HealthCheck } from "@/components/HealthCheck";
import { UsersManager } from "@/components/UsersManager";
import { BackupGuide } from "@/components/BackupGuide";
import { ProdNoteCode } from "@/components/ProdNotes";
import { MetaSync } from "@/components/MetaSync";
import { EventsManager } from "@/components/EventsManager";

export default async function SettingsPage() {
  await requirePage("/settings");
  return (
    <section className="max-w-3xl space-y-6">
      <h1 className="text-[26px] font-bold tracking-tight">ตั้งค่า</h1>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">สมาชิกและสิทธิ์</h2>
        <p className="mb-4 text-sm text-slate-600">เพิ่มสมาชิกด้วยอีเมล Google แล้วเลือก Role · ข้อมูลเก็บในแท็บ APP_USERS ของ Google Sheet</p>
        <UsersManager />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">รหัสเปิดดูรหัสผ่าน (Production note)</h2>
        <p className="mb-4 text-sm text-slate-600">ทุกคนต้องใส่รหัสนี้ก่อนดูรหัสผ่านในหน้า ตั้งค่า → Production note (เห็นได้ 5 นาที) · ระบบเก็บเป็นค่าแฮช ไม่มีใครอ่านรหัสนี้กลับได้ ลืมแล้วให้ตั้งใหม่</p>
        <ProdNoteCode />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">อีเวนต์ (เอกสารบัญชี)</h2>
        <p className="mb-4 text-sm text-slate-600">รายการที่เลือกได้ในช่อง "อีเวนต์" ของเอกสารบัญชี · ใช้นับตัวชี้วัด ลูกค้าเข้าร่วมอีเวนต์ / ยอดขายอีเวนต์ / ค่าคอมจากดีลในอีเวนต์ · ใส่วันจัดงาน (และสถานที่) แล้วอีเวนต์จะขึ้นในปฏิทินบริษัทให้ทุกคนเห็น</p>
        <EventsManager />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">ดึงข้อมูล Facebook อัตโนมัติ</h2>
        <p className="mb-4 text-sm text-slate-600">ทุกวันที่ 1 เวลา 08:00 น. ระบบดึง Facebook Ads (ระดับแอด) · โพสต์เพจที่ลงในเดือนที่แล้ว (ยอดสะสม) · ผู้ชมเพจรายวัน แล้วนำเข้าเหมือนนำเข้า CSV (ดูได้ใน ประวัติการนำเข้า และลบทั้งชุดได้)</p>
        <MetaSync />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">สำรองข้อมูล</h2>
        <p className="mb-4 text-sm text-slate-600">วิธีสำรอง / กู้คืนข้อมูลบน Cloudflare D1</p>
        <BackupGuide />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">ตรวจสอบระบบ</h2>
        <p className="mb-4 text-sm text-slate-600">เช็กว่า Secrets ครบ เชื่อมต่อ Google Sheets ได้ แท็บและผู้ใช้พร้อม (ไม่แสดงค่าลับ)</p>
        <HealthCheck />
      </div>
    </section>
  );
}
