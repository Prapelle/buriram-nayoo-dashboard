/** ปฏิทินบริษัท (ระบบทีม เฟส 5A, 10/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts
 * คอลัมน์ตามสเปก + ต่อท้าย: CAL_EVENTS.remind_minutes (เตือนก่อนเริ่มกี่นาที ค่าเริ่มต้น 60)
 * · CAL_ATTENDEES.remind_morning_at / remind_before_at (กันส่งเตือนซ้ำแยกสองแบบ — notified_at = เวลาที่แจ้งว่าถูกแท็ก)
 * · CAL_NOTES.reminded_at (กันแจ้งเตือนโน้ตซ้ำ)
 * · CAL_NOTES.visibility (private = เฉพาะฉัน · people = คนที่เลือก · company = ทั้งบริษัท) / shared_with (อีเมลคั่นด้วย ,) — แชร์โน้ต 11/12/2026 */
export const CAL_EVENTS_TAB = "CAL_EVENTS";
export const CAL_ATTENDEES_TAB = "CAL_ATTENDEES";
export const CAL_NOTES_TAB = "CAL_NOTES";
export const CAL_EVENT_COLUMNS = ["event_id", "title", "kind", "all_day", "start_at", "end_at", "location", "detail", "visibility", "link_type", "link_id", "online", "meet_url", "gcal_event_id", "gcal_sync", "status", "created_by", "created_at", "updated_by", "updated_at", "remind_minutes"];
export const CAL_ATTENDEE_COLUMNS = ["event_id", "user_email", "added_by", "added_at", "notified_at", "remind_morning_at", "remind_before_at"];
export const CAL_NOTE_COLUMNS = ["note_id", "owner_email", "note_date", "note_time", "text", "done", "done_at", "remind_at", "source", "created_at", "updated_at", "reminded_at", "visibility", "shared_with"];
export const CAL_DEFS = [{ name: CAL_EVENTS_TAB, headers: CAL_EVENT_COLUMNS }, { name: CAL_ATTENDEES_TAB, headers: CAL_ATTENDEE_COLUMNS }, { name: CAL_NOTES_TAB, headers: CAL_NOTE_COLUMNS }];
export const CAL_TABS = CAL_DEFS.map((d) => d.name);
