import { requirePage } from "@/lib/page-guard";
import { PageHeader } from "@/components/PageHeader";
import { ProductionTabs } from "@/components/ProductionTabs";
import { JobCosts } from "@/components/JobCosts";

export default async function CostsPage() {
  const role = await requirePage("/production/costs");
  return (
    <section className="max-w-6xl space-y-4">
      <PageHeader crumb="Production" title="ต้นทุนงาน / GP" sub="เลือกใบเสนอราคา แล้วใส่ต้นทุนได้หลายรายการ · GP = ยอดรับเงินแล้วของบรรทัดกลุ่ม Production (หลังหักส่วนลด ก่อน VAT) − ต้นทุนรวม" />
      <ProductionTabs active="costs" role={role} />
      <JobCosts />
    </section>
  );
}
