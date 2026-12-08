import { requirePage } from "@/lib/page-guard";
import { Meetings } from "@/components/Meetings";

export default async function MeetingsPage() {
  await requirePage("/meetings");
  return (
    <section className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">บันทึกประชุม</h1>
        <p className="text-sm text-slate-500">ทุกคนดูได้ · Admin office และ Super Admin สร้าง/แก้ · คนรับผิดชอบเปลี่ยนสถานะงานของตัวเองได้ · งานที่เลยกำหนดเข้าหน้า งานต้องตาม</p>
      </div>
      <Meetings />
    </section>
  );
}
