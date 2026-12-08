/** ต้นทุนงาน (8/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts */
export const COSTS_TAB = "JOB_COSTS";
export const COST_COLUMNS = ["cost_id", "root_id", "doc_no", "description", "payee_type", "payee_name", "amount", "cost_date", "file_name", "file_mime", "file_size", "file_key", "created_by", "created_at"];
export const COST_DEFS = [{ name: COSTS_TAB, headers: COST_COLUMNS }];
