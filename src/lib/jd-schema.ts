/** เช็กลิสต์ JD รายตำแหน่ง (ระบบทีม เฟส 2, 10/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts
 * แยก "แม่แบบ JD" (JD_TEMPLATES + JD_ITEMS) ออกจาก "คนที่ถูกประเมิน" (JD_ASSIGNMENTS + JD_PROGRESS)
 * JD_ITEMS.prev_item_id (เพิ่มจากสเปก): ข้อที่ถูกแก้หลังมีการประเมิน = ข้อใหม่ที่ชี้กลับไปข้อเดิม (ข้อเดิม active = n) */
export const JD_TEMPLATES_TAB = "JD_TEMPLATES";
export const JD_ITEMS_TAB = "JD_ITEMS";
export const JD_ASSIGNMENTS_TAB = "JD_ASSIGNMENTS";
export const JD_PROGRESS_TAB = "JD_PROGRESS";
export const JD_TEMPLATE_COLUMNS = ["jd_id", "title", "kind", "position_key", "version", "active", "source_link", "updated_by", "updated_at"];
export const JD_ITEM_COLUMNS = ["item_id", "jd_id", "section", "text", "sort_order", "baseline", "active", "prev_item_id"];
export const JD_ASSIGNMENT_COLUMNS = ["assign_id", "user_email", "jd_id", "target_month", "status", "created_by", "created_at"];
export const JD_PROGRESS_COLUMNS = ["progress_id", "assign_id", "item_id", "status", "evidence", "submitted_by", "submitted_at", "assessed_by", "assessed_at", "note"];
export const JD_DEFS = [
  { name: JD_TEMPLATES_TAB, headers: JD_TEMPLATE_COLUMNS }, { name: JD_ITEMS_TAB, headers: JD_ITEM_COLUMNS },
  { name: JD_ASSIGNMENTS_TAB, headers: JD_ASSIGNMENT_COLUMNS }, { name: JD_PROGRESS_TAB, headers: JD_PROGRESS_COLUMNS },
];
export const JD_TABS = JD_DEFS.map((d) => d.name);
