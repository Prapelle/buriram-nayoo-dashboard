/** แผนงาน (ระบบทีม, 17/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts */
export const PLANS_TAB = "PLANS";
export const PLAN_TASKS_TAB = "PLAN_TASKS";
export const PLAN_COMMENTS_TAB = "PLAN_COMMENTS";
export const PLAN_COLUMNS = ["plan_id", "name", "start_date", "end_date", "status", "owner", "members", "phases", "goal_type", "goals", "event_name", "detail",
  "created_by", "created_at", "updated_by", "updated_at"];
export const PLAN_TASK_COLUMNS = ["task_id", "plan_id", "task_no", "title", "assignee", "due_date", "status", "done_day", "note", "created_at", "updated_by", "updated_at"];
export const PLAN_COMMENT_COLUMNS = ["comment_id", "plan_id", "task_id", "author", "body", "created_at"];
export const PLAN_DEFS = [
  { name: PLANS_TAB, headers: PLAN_COLUMNS },
  { name: PLAN_TASKS_TAB, headers: PLAN_TASK_COLUMNS },
  { name: PLAN_COMMENTS_TAB, headers: PLAN_COMMENT_COLUMNS },
];
