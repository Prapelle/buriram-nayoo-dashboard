import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { requirePage } from "@/lib/page-guard";
import { canViewPerson, isSuperAdmin, normEmail } from "@/lib/people-guard";
import { getPerfSettings } from "@/lib/perf-service";
import { positionLabel } from "@/lib/perf";
import { OneOnOne } from "@/components/OneOnOne";

/** แท็บในหน้าบุคคล — เปิดตามเฟสที่ทำเสร็จ (JD = เฟส 2 · คะแนนพิชชิ่ง = เฟส 4 · หน้าที่ = เฟส 3) */
const TABS = [{ key: "1on1", label: "1:1", live: true }, { key: "jd", label: "เช็กลิสต์ JD", live: false }, { key: "pitch", label: "คะแนนพิชชิ่ง", live: false }, { key: "raci", label: "หน้าที่", live: false }].filter((t) => t.live);

/** หน้าของแต่ละคน: Super Admin หรือเจ้าตัวเท่านั้น (คนอื่น → หน้าของตัวเอง) */
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const role = await requirePage("/people");
  const viewer = { email: normEmail((await auth())?.user?.email), role };
  let target = "";
  try { target = normEmail(decodeURIComponent((await params).id)); } catch { /* id เสีย → ไปหน้าของตัวเอง */ }
  if (!canViewPerson(viewer, target)) redirect(`/people/${encodeURIComponent(viewer.email)}`);
  let name = target, positions: string[] = [];
  try { const u = (await getPerfSettings()).users.find((x) => x.email === target); if (u) { name = u.name; positions = u.positions.map(positionLabel); } } catch { /* แสดงอีเมลแทน */ }
  return (
    <section className="max-w-4xl space-y-4">
      <div>
        {isSuperAdmin(viewer) && <Link href="/people" prefetch={false} className="text-sm text-brand-700 underline">← รายชื่อทีม</Link>}
        <h1 className="break-all text-[26px] font-bold tracking-tight">{name}</h1>
        <p className="text-sm text-slate-500">{positions.length ? positions.join(" · ") + " · " : ""}ข้อมูลในหน้านี้เห็นเฉพาะเจ้าตัวและผู้บริหาร</p>
      </div>
      <nav aria-label="แท็บ" className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => <span key={t.key} aria-current="page" className="whitespace-nowrap border-b-2 border-brand-600 px-3 py-2 text-sm font-semibold text-brand-700">{t.label}</span>)}
      </nav>
      <OneOnOne email={target} />
    </section>
  );
}
