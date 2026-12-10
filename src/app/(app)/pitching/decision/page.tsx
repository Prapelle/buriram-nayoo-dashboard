import { requirePage } from "@/lib/page-guard";
import { PitchDecision } from "@/components/Pitching";

/** สรุปตัดสิน (ระบบทีม เฟส 4) — Super Admin: JD baseline · พิชชิ่ง 30% · ผลงาน 70% */
export default async function PitchDecisionPage() {
  await requirePage("/pitching/decision");
  return (
    <section className="max-w-5xl space-y-4">
      <div><h1 className="text-[26px] font-bold tracking-tight">สรุปตัดสินเลื่อนตำแหน่ง</h1><p className="text-sm text-slate-500">เทียบผู้เข้าชิง: ผ่าน JD baseline หรือยัง · คะแนนพิชชิ่งเฉลี่ย · คะแนนผลงานเฉลี่ยรายเดือนจากหน้าประสิทธิภาพรายคน</p></div>
      <PitchDecision />
    </section>
  );
}
