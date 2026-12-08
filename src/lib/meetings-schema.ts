/** บันทึกประชุม (8/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts */
export const MEETINGS_TAB = "MEETINGS";
export const MEETING_TASKS_TAB = "MEETING_TASKS";
export const MEETING_COLUMNS = ["meeting_id", "title", "meeting_date", "attendees", "decisions", "created_by", "created_at", "updated_by", "updated_at"];
export const MEETING_TASK_COLUMNS = ["task_id", "meeting_id", "task_no", "assignee", "what", "place", "how", "due_date", "status", "done_day", "created_at", "updated_by", "updated_at"];
export const MEETING_DEFS = [{ name: MEETINGS_TAB, headers: MEETING_COLUMNS }, { name: MEETING_TASKS_TAB, headers: MEETING_TASK_COLUMNS }];
