import { requirePage } from "@/lib/page-guard";
import { Commission } from "@/components/Commission";

export default async function CommissionPage() {
  await requirePage("/commission");
  return (
    <section className="max-w-6xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">ค่าคอม</h1>
        <p className="text-sm text-slate-500">คำนวณรายเดือนจากเงินที่รับจริง · ร่าง → อนุมัติ (Admin / Super Admin) → ล็อก (Super Admin) · พนักงานเห็นเฉพาะของตัวเอง</p>
      </div>
      <Commission />
    </section>
  );
}
