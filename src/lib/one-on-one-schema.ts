/** 1:1 รายเดือน (ระบบทีม เฟส 1, 10/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts */
export const OO_TAB = "ONE_ON_ONES";
export const OO_TOPICS_TAB = "ONE_ON_ONE_TOPICS";
export const OO_AGREEMENTS_TAB = "ONE_ON_ONE_AGREEMENTS";
export const OO_COLUMNS = ["oo_id", "user_email", "month", "meeting_date", "mood", "went_well", "to_improve", "blockers", "ideas", "kpi_snapshot", "open_tasks_snapshot", "status", "created_by", "created_at", "updated_by", "updated_at"];
export const OO_TOPIC_COLUMNS = ["topic_id", "user_email", "month", "text", "added_by", "created_at", "discussed"];
export const OO_AGREEMENT_COLUMNS = ["agreement_id", "oo_id", "user_email", "what", "due_date", "share_to_team", "status", "done_at", "updated_by", "updated_at"];
export const OO_DEFS = [{ name: OO_TAB, headers: OO_COLUMNS }, { name: OO_TOPICS_TAB, headers: OO_TOPIC_COLUMNS }, { name: OO_AGREEMENTS_TAB, headers: OO_AGREEMENT_COLUMNS }];
export const OO_TABS = OO_DEFS.map((d) => d.name);
