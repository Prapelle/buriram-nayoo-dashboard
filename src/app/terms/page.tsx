import Link from "next/link";

// เงื่อนไขการใช้งาน — หน้าสาธารณะ (ไม่ต้องล็อกอิน) ใช้เป็น Terms of Service URL ของ Google OAuth consent screen (10/12/2026)
export const metadata = { title: "เงื่อนไขการใช้งาน — Buriram NAYOO Dashboard" };
export const dynamic = "force-static";

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-6 text-lg font-semibold">{children}</h2>;

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-3 p-6 text-sm leading-relaxed text-slate-700">
      <h1 className="text-[26px] font-bold tracking-tight text-slate-900">เงื่อนไขการใช้งาน (Terms of Service)</h1>
      <p className="text-slate-500">Buriram NAYOO Marketing Dashboard · มีผลตั้งแต่ 10 ธันวาคม 2026</p>

      <H>1. ผู้ใช้งาน</H>
      <p>ระบบนี้เป็นเครื่องมือภายในของบุรีรัมย์น่าอยู่ (Fact digital) สำหรับพนักงานและผู้ที่ผู้ดูแลระบบเพิ่มสิทธิ์ไว้แล้วเท่านั้น การเข้าสู่ระบบด้วยบัญชี Google ถือว่ายอมรับเงื่อนไขนี้และ <Link href="/privacy" className="underline">นโยบายความเป็นส่วนตัว</Link></p>

      <H>2. การใช้งานที่อนุญาต</H>
      <ul className="list-disc space-y-1 pl-5">
        <li>ใช้เพื่องานของบริษัทเท่านั้น ได้แก่ งานการตลาด งานขาย งานบัญชี งาน Production นัดหมายและการติดตามงานของทีม</li>
        <li>ห้ามเปิดเผยข้อมูลลูกค้า ข้อมูลรายคน หรือข้อมูลธุรกิจในระบบให้บุคคลภายนอก</li>
        <li>ห้ามใช้บัญชีของผู้อื่น และห้ามพยายามเข้าถึงข้อมูลที่ไม่ได้รับสิทธิ์</li>
      </ul>

      <H>3. ปฏิทินและการส่งเชิญ</H>
      <p>นัดหมายที่เลือก "ส่งเชิญเข้า Google Calendar" จะถูกสร้างในปฏิทินของบัญชีกลางของบริษัท และส่งอีเมลเชิญถึงอีเมลที่ใช้เข้าสู่ระบบของผู้ที่ถูกแท็ก ผู้สร้างนัดรับผิดชอบความถูกต้องของรายละเอียดนัด</p>

      <H>4. ความพร้อมใช้งานและการเปลี่ยนแปลง</H>
      <p>บริษัทอาจปรับปรุง เปลี่ยนแปลง หรือหยุดให้บริการบางส่วนของระบบได้ และอาจระงับสิทธิ์ผู้ใช้ที่ใช้งานผิดเงื่อนไข ระบบให้บริการตามสภาพ (as is) โดยไม่มีการรับประกันว่าจะไม่หยุดชะงัก</p>

      <H>5. ติดต่อ</H>
      <p>สอบถามหรือขอยกเลิกสิทธิ์ได้ที่ผู้ดูแลระบบ (อีเมลที่แสดงในหน้าขอสิทธิ์ของ Google)</p>

      <hr className="my-6" />
      <div lang="en" className="space-y-2 text-slate-600">
        <h2 className="text-base font-semibold text-slate-800">Summary (English)</h2>
        <p>Buriram NAYOO Marketing Dashboard is an internal business tool for authorized staff of Buriram NAYOO (Fact digital) only. By signing in you agree to use it solely for company work, to keep customer and business data confidential, and not to access data beyond your assigned role. Team events created with &quot;Send Google Calendar invitation&quot; are created in the company&apos;s shared calendar account and invitations are sent to the tagged staff members&apos; sign-in emails. The service is provided as is and may change or be suspended at any time. See also our Privacy Policy.</p>
      </div>
      <p className="pt-4"><Link href="/login" className="underline">← เข้าสู่ระบบ</Link> · <Link href="/privacy" className="underline">นโยบายความเป็นส่วนตัว (Privacy Policy)</Link></p>
    </main>
  );
}
