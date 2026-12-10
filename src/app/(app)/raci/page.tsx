import { requirePage } from "@/lib/page-guard";
import { RaciBoard } from "@/components/RaciBoard";

/** หน้าที่ของทีม (RACI) (ระบบทีม เฟส 3, 10/12/2026) — ทุก Role ดู · Super Admin แก้ (ตรวจที่ API) */
export default async function RaciPage() {
  await requirePage("/raci");
  return (
    <section className="max-w-none space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">หน้าที่ของทีม</h1>
        <p className="text-sm text-slate-500">ใครลงมือทำ (R) ใครรับผิดชอบผล (A) ใครให้ความเห็น (C) ใครรับทราบ (I) ของแต่ละงาน</p>
      </div>
      <RaciBoard />
    </section>
  );
}
