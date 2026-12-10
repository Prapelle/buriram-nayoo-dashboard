import { requirePage } from "@/lib/page-guard";
import { ManualView } from "@/components/ManualView";

/** คู่มือ: ทีมและปฏิทิน (ระบบทีม เฟส 6, 10/12/2026) — หน้าบุคคล · 1:1 · JD · RACI · พิชชิ่ง · ปฏิทิน */
export default async function TeamManualPage() {
  await requirePage("/calendar/manual");
  return <ManualView system="team" />;
}
