import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { requirePage } from "@/lib/page-guard";
import { isSuperAdmin, normEmail } from "@/lib/people-guard";
import { getPerfSettings } from "@/lib/perf-service";
import { positionLabel } from "@/lib/perf";

/** หน้าบุคคล (ระบบทีม): Super Admin เห็นรายชื่อทีม · คนอื่นถูกส่งไปหน้าของตัวเอง — ตาราง 1:1 / JD เพิ่มในเฟส 1–2 */
export default async function PeoplePage() {
  const role = await requirePage("/people");
  const email = normEmail((await auth())?.user?.email);
  const viewer = { email, role };
  if (!isSuperAdmin(viewer)) redirect(`/people/${encodeURIComponent(email)}`);
  let users: { email: string; name: string; positions: string[] }[] = [];
  let error = "";
  try { users = (await getPerfSettings()).users; } catch (e) { error = e instanceof Error ? e.message : "โหลดรายชื่อไม่สำเร็จ"; }
  return (
    <section className="max-w-4xl space-y-4">
      <div>
        <h1 className="text-[26px] font-bold tracking-tight">หน้าบุคคล</h1>
        <p className="text-sm text-slate-500">เห็นเฉพาะผู้บริหาร · พนักงานเห็นเฉพาะหน้าของตัวเอง · สถานะ 1:1 / ข้อตกลง / JD จะเพิ่มในเฟสถัดไป</p>
      </div>
      {error ? <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">{error}</p> : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {users.map((u) => (
            <li key={u.email}>
              <Link href={`/people/${encodeURIComponent(u.email)}`} prefetch={false} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50">
                <span className="font-medium">{u.name}</span>
                <span className="text-xs text-slate-500">{u.positions.length ? u.positions.map(positionLabel).join(" · ") : "ยังไม่ได้ตั้งตำแหน่ง"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
