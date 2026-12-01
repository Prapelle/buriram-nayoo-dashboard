import { requirePage } from "@/lib/page-guard";
import { FollowBoard } from "@/components/FollowBoard";

export default async function FollowUpPage() {
  await requirePage("/follow-up");
  return (
    <section className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">งานต้องตาม</h1>
        <p className="text-sm text-slate-500">สำหรับ Admin office · กดปุ่มเมื่อทวง / ตามแล้ว ระบบนับเป็นผลงานในหน้า ประสิทธิภาพรายคน</p>
      </div>
      <FollowBoard />
    </section>
  );
}
