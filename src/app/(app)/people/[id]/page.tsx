import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { requirePage } from "@/lib/page-guard";
import { canViewPerson, isSuperAdmin, normEmail } from "@/lib/people-guard";

/** หน้าของแต่ละคน: Super Admin หรือเจ้าตัวเท่านั้น (คนอื่น → หน้าของตัวเอง) · แท็บ 1:1 / JD / พิชชิ่ง / หน้าที่ เปิดตามเฟส */
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const role = await requirePage("/people");
  const viewer = { email: normEmail((await auth())?.user?.email), role };
  let target = "";
  try { target = normEmail(decodeURIComponent((await params).id)); } catch { /* id เสีย → ไปหน้าของตัวเอง */ }
  if (!canViewPerson(viewer, target)) redirect(`/people/${encodeURIComponent(viewer.email)}`);
  return (
    <section className="max-w-4xl space-y-4">
      <div>
        {isSuperAdmin(viewer) && <Link href="/people" prefetch={false} className="text-sm text-brand-700 underline">← รายชื่อทีม</Link>}
        <h1 className="break-all text-[26px] font-bold tracking-tight">{target}</h1>
        <p className="text-sm text-slate-500">ข้อมูลในหน้านี้เห็นเฉพาะเจ้าตัวและผู้บริหาร</p>
      </div>
      <p className="rounded-md border border-dashed border-slate-300 p-4 text-sm text-slate-500">แท็บ 1:1 · เช็กลิสต์ JD · คะแนนพิชชิ่ง · หน้าที่ จะเปิดใช้ตามเฟสที่ทำเสร็จ</p>
    </section>
  );
}
