import { requirePage } from "@/lib/page-guard";
import { LineRecipients } from "@/components/LineRecipients";

export default async function LineRecipientsPage() {
  await requirePage("/settings/line-recipients");
  return (
    <section className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">ผู้รับสรุปทีม (LINE)</h1>
        <p className="text-sm text-slate-500">LINE OA &quot;Facty&quot; ส่งสรุปงานตอนเช้าให้แต่ละคนตามหัวข้อที่ติ๊กไว้ · ย้ายมาจาก LILY</p>
      </div>
      <LineRecipients />
    </section>
  );
}
