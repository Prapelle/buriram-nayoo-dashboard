import { canEditContent } from "@/lib/roles";
import { requirePage } from "@/lib/page-guard";
import { auth } from "@/auth";
import { PageHeader } from "@/components/PageHeader";
import { ProductionTabs } from "@/components/ProductionTabs";
import { ContentBoard } from "@/components/ContentBoard";

export default async function ContentPage() {
  const role = await requirePage("/production/content");
  const me = (await auth())?.user?.email ?? "";
  return (
    <section className="max-w-[1600px] space-y-4">
      <PageHeader crumb="Production" title="บอร์ด Content" sub="ผลิต Content ตั้งแต่ไอเดียถึงเผยแพร่ แล้วต่อด้วยรายงานลูกค้า (เฉพาะงานขาย) · เปิด Job แล้วการ์ดสร้างให้ตามจำนวนโพสต์ของ Product" />
      <ProductionTabs active="content" role={role} />
      <ContentBoard canDelete={role === "super_admin" || role === "ae"} readOnly={!canEditContent(role)} me={me}
        canComment={role !== "observer"} canModerate={role === "super_admin" || role === "admin"} />
    </section>
  );
}
