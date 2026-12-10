import { redirect } from "next/navigation";
import { requirePage } from "@/lib/page-guard";

// คำอธิบายตัวเลข รวมเข้า คู่มือนำเข้าข้อมูล (10/12/2026) — หน้าหัวข้อย่อย /settings/metrics/<id> ยังเปิดได้เหมือนเดิม
export default async function MetricsIndex() {
  await requirePage("/settings/metrics");
  redirect("/settings/import-guide#metrics");
}
