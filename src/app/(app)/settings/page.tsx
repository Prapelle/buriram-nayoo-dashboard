import { requirePage } from "@/lib/page-guard";
import { HealthCheck } from "@/components/HealthCheck";
import { UsersManager } from "@/components/UsersManager";
import { BackupGuide } from "@/components/BackupGuide";
import { ProdNoteCode } from "@/components/ProdNotes";
import { MetaSync } from "@/components/MetaSync";
import { WebSync } from "@/components/WebSync";
import Link from "next/link";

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
        <p className="mb-4 text-sm text-slate-600">ทุกคนต้องใส่รหัสนี้ก่อนดูรหัสผ่านในหน้า Production → Production note (เห็นได้ 5 นาที) · ระบบเก็บเป็นค่าแฮช ไม่มีใครอ่านรหัสนี้กลับได้ ลืมแล้วให้ตั้งใหม่</p>
        <ProdNoteCode />
      </div>
      <p className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm text-slate-600">อีเวนต์ (เอกสารบัญชี) · วันจัดอีเวนต์บริษัท · วันหยุดบริษัท · สิ่งที่รอจากลูกค้า ย้ายไปที่ <Link href="/settings/company" className="font-medium text-brand-700 underline">งาน Admin → ข้อมูลบริษัท</Link> (Admin แก้ได้)</p>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">ดึงข้อมูล Facebook อัตโนมัติ</h2>
        <p className="mb-4 text-sm text-slate-600">ทุกวัน 05:00 น. ระบบดึงข้อมูลตั้งแต่วันที่ 1 ของเดือนถึงเมื่อวาน (วันที่ 1 = เดือนที่แล้วครบเดือน): Facebook Ads (ระดับแอด · แทนที่ชุดของวันก่อน ยอดไม่นับซ้ำ) · โพสต์เพจที่ลงในเดือนนั้น (ยอดสะสม) · ผู้ชมเพจรายวัน แล้วนำเข้าเหมือนนำเข้า CSV (ดูได้ใน ประวัติการนำเข้า และลบทั้งชุดได้)</p>
        <MetaSync />
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-1 font-semibold">ดึงข้อมูล Website อัตโนมัติ (GA4 / Search Console)</h2>
        <p className="mb-4 text-sm text-slate-600">เดือนละครั้ง: วันที่ 3 เวลา 05:00 น. ระบบดึงข้อมูลเดือนที่แล้วครบเดือนจาก GA4 (ยอดผู้ใช้ · Page title · แหล่งที่มา · เมือง · รายหน้า) และ Search Console (รายวัน · หน้า · คำค้นหา · ประเทศ · อุปกรณ์) เฉพาะหน้าที่ URL มี "buriram" · บันทึกเหมือนนำเข้าไฟล์ — ไม่สำเร็จจะลองใหม่ทุกเช้าถึงวันที่ 7 · ข้อมูลที่ตรงกับไฟล์ที่เคยนำเข้าจะอัปเดตแถวเดิม ไม่นับซ้ำ</p>
        <WebSync />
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
