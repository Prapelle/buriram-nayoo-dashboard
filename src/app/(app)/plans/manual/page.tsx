import { requirePage } from "@/lib/page-guard";
import { ManualView } from "@/components/ManualView";

/** คู่มือ: แผนงาน (17/12/2026) — ดูแผน · สร้างแผน · เป้า 4 แบบ · อัปเดตงานย่อย · ผูกการ์ด Production · ปฏิทินและแจ้งเตือน */
export default async function PlansManualPage() {
  await requirePage("/plans/manual");
  return <ManualView system="plans" />;
}
