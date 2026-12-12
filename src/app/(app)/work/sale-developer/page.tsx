import { canDelete, canEditSales } from "@/lib/roles";
import { requirePage } from "@/lib/page-guard";
import { DevBoard } from "@/components/DevBoard";

export default async function SaleDeveloperPage() {
  const role = await requirePage("/work/sale-developer");
  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">Sale developer</h1>
        <p className="text-sm text-slate-500">ติดตามการขายโฆษณาให้โครงการหมู่บ้าน ตาม Status · การ์ดมาจากหน้า Developer · เข้าถึงได้เฉพาะ Super Admin, Admin และ AE</p>
      </div>
      <DevBoard readOnly={!canEditSales(role)} canDelete={canDelete(role)} />
    </section>
  );
}
