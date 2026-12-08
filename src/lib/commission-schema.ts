/** ค่าคอมรายเดือน (8/12/2026) — ตารางเกิดบน D1 · แยกไฟล์ไม่ให้ import วนกับ sheets.ts */
export const COMM_MONTHS_TAB = "COMM_MONTHS";
export const COMM_ITEMS_TAB = "COMM_ITEMS";
export const COMM_MONTH_COLUMNS = ["month", "status", "points", "approved_by", "approved_at", "locked_by", "locked_at", "updated_by", "updated_at"];
export const COMM_ITEM_COLUMNS = ["item_id", "month", "email", "kind", "base", "rate", "amount", "note", "payment_id", "doc_id", "doc_no", "receipt_id", "receipt_no", "root_id", "root_no", "adj_of", "adj_month", "locked_at"];
export const COMM_DEFS = [{ name: COMM_MONTHS_TAB, headers: COMM_MONTH_COLUMNS }, { name: COMM_ITEMS_TAB, headers: COMM_ITEM_COLUMNS }];
