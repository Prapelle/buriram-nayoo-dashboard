import { canEditMarketing } from "@/lib/roles";
import { requirePage } from "@/lib/page-guard";
import { TargetsManager } from "@/components/TargetsManager";
import { CompanyTargets } from "@/components/CompanyTargets";

// ตั้งเป้าหมายบริษัท (17/12/2026 เปลี่ยนชื่อจาก เป้าหมายรายเดือน): เป้ารายได้ทั้งปี (Super Admin / Admin) + งบโฆษณาและเป้า Lead รายเดือน (ของเดิม)
export default async function TargetsPage() {
  const role = await requirePage("/settings/targets");
  const finance = role === "super_admin" || role === "admin";
  return (
    <section className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">ตั้งเป้าหมายบริษัท</h1>
        <p className="text-sm text-slate-500">{finance ? "เป้ารายได้ทั้งปี + " : ""}งบโฆษณาและเป้า Lead รายเดือน · เป้ารายคนอยู่ที่ ทีม → ตั้งเป้าประสิทธิภาพรายคน</p>
      </div>
      {finance && <CompanyTargets />}
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">งบโฆษณาและเป้า Lead รายเดือน</h2>
        <p className="text-sm text-slate-500">ตั้งงบโฆษณาและเป้าจำนวน Lead แยกแต่ละเดือน (เปลี่ยนได้ทุกเดือน) · หน้า ภาพรวมการตลาด จะแสดงยอดจริงเทียบกับเป้า</p>
        <TargetsManager canEdit={canEditMarketing(role)} />
      </div>
    </section>
  );
}
