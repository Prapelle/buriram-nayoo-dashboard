/** หน้าที่ของทีม (RACI) (ระบบทีม เฟส 3, 10/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts */
export const RACI_TASKS_TAB = "RACI_TASKS";
export const RACI_CELLS_TAB = "RACI_CELLS";
export const RACI_LOG_TAB = "RACI_LOG";
export const RACI_TASK_COLUMNS = ["task_id", "group", "name", "sort_order", "link_path", "metric_key", "note", "active", "updated_by", "updated_at"];
export const RACI_CELL_COLUMNS = ["task_id", "user_email", "code", "updated_by", "updated_at"];
export const RACI_LOG_COLUMNS = ["log_id", "task_id", "user_email", "from_code", "to_code", "effective_date", "changed_by", "changed_at"];
export const RACI_DEFS = [{ name: RACI_TASKS_TAB, headers: RACI_TASK_COLUMNS }, { name: RACI_CELLS_TAB, headers: RACI_CELL_COLUMNS }, { name: RACI_LOG_TAB, headers: RACI_LOG_COLUMNS }];
export const RACI_TABS = RACI_DEFS.map((d) => d.name);
