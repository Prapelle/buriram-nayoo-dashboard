/**
 * ผู้รับสรุปทีมทาง LINE (OA "Facty") — ย้ายการตั้งค่ามาจาก LILY (17/12/2026) · ค่าคงที่ล้วน ใช้ได้ทั้ง server และหน้าเว็บ
 * - Dashboard เก็บว่าใครได้หัวข้อไหน (LINE_RECIPIENTS) · worker ของ LILY อ่านตารางนี้จาก D1 ตรงแล้วส่ง digest 08:30
 * - ผูก LINE ด้วยรหัส 6 หลัก (LINE_LINK_CODES): พนักงานกด "เชื่อม LINE" ใน Dashboard → ส่งรหัสใน OA Facty → worker ผูก userId
 *   (ใช้รหัสแทนการพิมพ์อีเมล กันคนพิมพ์อีเมลคนอื่นแล้วรับสรุปงานแทน)
 * - worker ของ LILY เขียนได้เฉพาะ 2 ตารางนี้ (ผูก/เลิกเป็นเพื่อน) ตารางอื่นอ่านอย่างเดียว · DDL ต้องตรงกับ team-link.js ใน repo lily
 */
export const LR_TAB = "LINE_RECIPIENTS";
export const LC_TAB = "LINE_LINK_CODES";

export const LR_SECTIONS = [
  { key: "seller", label: "Seller" },
  { key: "buyer", label: "Buyer" },
  { key: "developer", label: "Sale developer" },
  { key: "builder", label: "Home builder" },
  { key: "production", label: "Production" },
] as const;
export const LR_KEYS: string[] = LR_SECTIONS.map((s) => s.key);
export const parseLrSections = (v: unknown): string[] => { const have = new Set(String(v ?? "").split(",").map((x) => x.trim())); return LR_KEYS.filter((k) => have.has(k)); };

export const LINK_CODE_MINUTES = 10;
export const LINK_CODE_RE = /^\d{6}$/;

export const LR_DDL = [
  `CREATE TABLE IF NOT EXISTS "${LR_TAB}" (email TEXT PRIMARY KEY, line_user_id TEXT UNIQUE, line_name TEXT NOT NULL DEFAULT '', sections TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, followed INTEGER NOT NULL DEFAULT 1, linked_at TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL DEFAULT '', updated_by TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS "${LC_TAB}" (code TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
];

/** รูป QR แอดเพื่อน OA Facty (บริการ QR ของ LINE) — ไม่ได้ตั้ง FACTY_LINE_ID = null */
export const factyQrUrl = (basicId: string | undefined | null): string | null => {
  const id = String(basicId ?? "").trim().replace(/^@/, "");
  if (!/^[0-9a-z._-]{3,40}$/i.test(id)) return null;
  return `https://qr-official.line.me/sid/L/${encodeURIComponent(id)}.png`;
};
/** ลิงก์แอดเพื่อน OA Facty จาก Basic ID (เช่น @123abcd) — ไม่ได้ตั้ง = null */
export const factyAddUrl = (basicId: string | undefined | null): string | null => {
  const id = String(basicId ?? "").trim();
  if (!/^@?[0-9a-z._-]{3,40}$/i.test(id)) return null;
  return `https://line.me/R/ti/p/${encodeURIComponent(id.startsWith("@") ? id : `@${id}`)}`;
};
