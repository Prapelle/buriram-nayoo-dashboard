import { redirect } from "next/navigation";
import { auth } from "@/auth";
import Link from "next/link";
import { GoogleButton } from "@/components/GoogleButton";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await auth();
  if (session?.user?.role) redirect("/home");
  const { error } = await searchParams;

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="" width={64} height={64} className="mb-3 h-16 w-16" />
        <h1 className="text-[26px] font-bold tracking-tight">Buriram NAYOO</h1>
        <p className="text-sm text-slate-600">Marketing Dashboard — เฉพาะผู้ได้รับอนุญาต</p>
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          เข้าสู่ระบบไม่สำเร็จ หรืออีเมลนี้ยังไม่ได้รับสิทธิ์ กรุณาติดต่อ Admin
        </p>
      )}
      <GoogleButton />
      <p className="text-center text-xs text-slate-500"><Link href="/privacy" className="underline">นโยบายความเป็นส่วนตัว (Privacy Policy)</Link> · <Link href="/terms" className="underline">เงื่อนไขการใช้งาน (Terms)</Link></p>
    </main>
  );
}
