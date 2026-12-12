/**
 * ใส่ JD ทีม Fact digital (ผู้ใช้กำหนด 12/12/2026) — ตั้งค่าที่ใช้คู่กับ seed/jd/*.md (ไฟล์ข้อมูล: jd-seed-data.ts)
 * กติกา (ทำซ้ำได้):
 * - หา JD จากชื่อ (หรือชื่อเดิมใน TITLE_ALIASES) · ไม่มี = สร้างใหม่
 * - มีแล้วแต่ยังไม่มีข้อ = เติมข้อเข้า JD เดิม (เก็บการผูกคนเดิม) + ตั้งชื่อ/ประเภท/ตำแหน่ง/ลิงก์ตามเอกสาร
 * - มีข้ออยู่แล้ว = ข้ามและรายงาน · ยกเว้นชุดข้อเดิมที่ผู้ใช้สั่งให้แทน (REPLACE_LEGACY) และยังไม่มีใครส่งหลักฐาน/ประเมิน
 * - ผูกคนตามตาราง · ผูกไว้แล้ว (ยังไม่ปิด) = ข้าม · หาคนไม่เจอหรือเจอมากกว่า 1 = หยุดทั้งหมด ไม่เขียนอะไร
 */
import { parseImport, type ImportSection } from "./jd";
import { JD_SEED_DOCS, type JdSeedDoc } from "./jd-seed-data";

/** ชื่อ JD เดิมในฐานข้อมูล → ถือเป็น JD เดียวกับเอกสาร (ผู้ใช้เลือก: ใช้ JD เดิม เปลี่ยนเป็นชื่อในเอกสาร) */
export const SEED_TITLE_ALIASES: Record<string, string[]> = {
  "executive-assistant": ["Executive Assistant"],
  "ae-sell": ["AE คนต้องการขาย (AE Listing)"],
  "ae-buy": ["AE คนต้องการซื้อ (Sales)"],
};

/**
 * ชุดข้อเดิมที่ให้แทนด้วยเอกสาร (ผู้ใช้เลือก 12/12/2026) — แทนเฉพาะเมื่อข้อที่ใช้งานอยู่ตรงกับชุดนี้ทุกข้อ
 * (ถ้ามีคนแก้ข้อหลังจากนี้ จะไม่ถูกทับอีก) และยังไม่มีการส่งหลักฐาน/ประเมิน · ข้อเดิมปิดใช้ ไม่ลบ
 */
export const REPLACE_LEGACY: Record<string, string[]> = {
  "graphic-designer": [
    "ใช้ Photoshop, Illustrator, Canva คล่อง ส่งไฟล์ถูกขนาดทุกแพลตฟอร์ม",
    "ทำงานตาม CI ของแต่ละเพจได้โดยไม่ต้องแก้เรื่องสี ฟอนต์ สไตล์",
    "อ่าน brief แล้วถามกลับเมื่อไม่ชัด ก่อนเริ่มงาน",
    "เช็กคำผิด ราคา เบอร์โทร และชื่อโครงการก่อนส่งทุกชิ้น",
    "ส่งงานตรงเวลาโดยไม่ต้องตาม และแจ้งล่วงหน้าเมื่อจะช้า",
    "ทำภาพประกอบบทความที่อ่านง่าย ใช้ภาพน้อยแต่เข้าใจง่าย",
    "ทำ Motion graphic สั้นสำหรับโพสต์และโฆษณาได้",
    "เสนอไอเดียภาพหรือธีมแคมเปญเองอย่างน้อยเดือนละ 1 ครั้ง",
    "ถ่ายภาพหน้างานอีเวนต์และทรัพย์ได้ใช้งานได้",
    "ดูตัวเลข engagement ของงานตัวเอง แล้วปรับงานถัดไปได้",
  ],
};

/** ตารางการผูกคน (เดือนในเอกสารเป็น พ.ศ. → แปลงเป็น ค.ศ. ตอนใช้) */
export const SEED_JD_ASSIGNMENTS: { nick: string; jd_key: string; target_month_be: string }[] = [
  { nick: "ต้นสัก", jd_key: "content-creator", target_month_be: "" },
  { nick: "ต้นสัก", jd_key: "production-lead", target_month_be: "2570-06" },
  { nick: "คเชน", jd_key: "production-lead", target_month_be: "2570-06" },
  { nick: "คเชน", jd_key: "art-director", target_month_be: "2570-06" },
  { nick: "คเชน", jd_key: "graphic-designer", target_month_be: "" },
  { nick: "ออฟ", jd_key: "graphic-designer", target_month_be: "" },
  { nick: "น้อง", jd_key: "video-creator", target_month_be: "" },
  { nick: "บุ๋มบิ๋ม", jd_key: "admin-office", target_month_be: "" },
  { nick: "บุ๋มบิ๋ม", jd_key: "executive-assistant", target_month_be: "2570-03" },
  { nick: "พิม", jd_key: "sale-developer", target_month_be: "" },
  { nick: "พิม", jd_key: "sales-lead", target_month_be: "2570-12" },
  { nick: "Minta", jd_key: "sale-home-builder", target_month_be: "" },
  { nick: "นุ๊กนิก", jd_key: "ae-sell", target_month_be: "" },
  { nick: "จ๋า", jd_key: "ae-buy", target_month_be: "" },
];

/** "2570-06" → "2027-06" · ว่าง → ว่าง · ปีที่เป็น ค.ศ. อยู่แล้ว (< 2400) คงเดิม */
export function beMonthToCe(m: string): string {
  const s = String(m ?? "").trim();
  if (!s) return "";
  const x = s.match(/^(\d{4})-(\d{2})$/);
  if (!x) throw new Error(`เดือนไม่ถูกต้อง: ${s}`);
  const y = Number(x[1]);
  return `${y > 2400 ? y - 543 : y}-${x[2]}`;
}

export type SeedDocParsed = JdSeedDoc & { sections: ImportSection[]; total: number; baseline: number };
/** แยกข้อของทุกฉบับด้วยตัว parse เดียวกับปุ่ม "นำเข้าจากข้อความ" */
export const seedDocsParsed = (): SeedDocParsed[] => JD_SEED_DOCS.map((d) => {
  const sections = parseImport(d.text);
  return { ...d, sections, total: sections.reduce((n, s) => n + s.items.length, 0), baseline: sections.reduce((n, s) => n + (s.baseline ? s.items.length : 0), 0) };
});
