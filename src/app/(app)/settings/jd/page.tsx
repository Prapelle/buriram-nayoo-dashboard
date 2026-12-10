import { requirePage } from "@/lib/page-guard";
import { JdSettings } from "@/components/JdSettings";

/** ตั้งค่า → เช็กลิสต์ JD (ระบบทีม เฟส 2, 10/12/2026) — Super Admin เท่านั้น (เมนู + API) */
export default async function JdSettingsPage() {
  await requirePage("/settings/jd");
  return (
    <section className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">เช็กลิสต์ JD</h1>
        <p className="text-sm text-slate-500">แม่แบบ JD แยกจากคนที่ถูกประเมิน · คนหนึ่งผูกได้หลาย JD · แก้ข้อที่ประเมินแล้วระบบขึ้นฉบับใหม่ ผลประเมินเดิมไม่หาย · เห็นเฉพาะผู้บริหาร</p>
      </div>
      <JdSettings />
    </section>
  );
}
