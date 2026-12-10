import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { requirePage } from "@/lib/page-guard";
import { isSuperAdmin, normEmail } from "@/lib/people-guard";
import { TeamOverview } from "@/components/TeamOverview";

/** หน้าบุคคล (ระบบทีม): Super Admin เห็นรายชื่อทีม · คนอื่นถูกส่งไปหน้าของตัวเอง (ข้อมูลตรวจซ้ำที่ API) */
export default async function PeoplePage() {
  const role = await requirePage("/people");
  const email = normEmail((await auth())?.user?.email);
  if (!isSuperAdmin({ email, role })) redirect(`/people/${encodeURIComponent(email)}`);
  return (
    <section className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">หน้าบุคคล</h1>
        <p className="text-sm text-slate-500">เห็นเฉพาะผู้บริหาร · พนักงานเห็นเฉพาะหน้าของตัวเอง · กดชื่อเพื่อเปิด 1:1</p>
      </div>
      <TeamOverview />
    </section>
  );
}
