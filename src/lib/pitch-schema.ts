/** คะแนนพิชชิ่ง (ระบบทีม เฟส 4, 10/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts
 * PITCH_SCORES: criterion_key "_comment" = คอมเมนต์รวมของผู้เสนอคนนั้น (score ว่าง) */
export const PITCH_ROUNDS_TAB = "PITCH_ROUNDS";
export const PITCH_ENTRIES_TAB = "PITCH_ENTRIES";
export const PITCH_SCORES_TAB = "PITCH_SCORES";
export const PITCH_ROUND_COLUMNS = ["round_id", "title", "brief", "related_project", "pitch_date", "criteria", "status", "created_by", "created_at"];
export const PITCH_ENTRY_COLUMNS = ["entry_id", "round_id", "presenter_email", "idea_title", "file_link", "note", "submitted_at"];
export const PITCH_SCORE_COLUMNS = ["score_id", "entry_id", "judge_email", "criterion_key", "score", "comment", "scored_at"];
export const PITCH_DEFS = [{ name: PITCH_ROUNDS_TAB, headers: PITCH_ROUND_COLUMNS }, { name: PITCH_ENTRIES_TAB, headers: PITCH_ENTRY_COLUMNS }, { name: PITCH_SCORES_TAB, headers: PITCH_SCORE_COLUMNS }];
export const PITCH_TABS = PITCH_DEFS.map((d) => d.name);
