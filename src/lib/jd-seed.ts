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

/**
 * ปรับ RACI ให้ตรงกับ JD (ผู้ใช้กำหนด 12/12/2026) — ใช้คู่กับปุ่ม "ใส่ JD ทีม Fact digital"
 * - งานใหม่ใช้รหัสคงที่ (ทำซ้ำไม่เกิดซ้ำ) · ข้ามถ้ามีงานชื่อเดียวกันอยู่แล้ว
 * - เปลี่ยนรหัสเฉพาะช่องที่ยังเป็นค่าเดิม (from) — ถ้ามีคนแก้ช่องนั้นไปแล้ว จะข้ามและรายงาน ไม่ทับ
 * ชื่อ "ผู้บริหาร" = ปาร์ค (ดู team-nicknames)
 */
export const RACI_JD_NEW_TASKS: { task_id: string; group: string; name: string; sort_order: string; cells: Record<string, string> }[] = [
  { task_id: "raci-jd-20261212-01", group: "Production", name: "เขียนบรีฟให้กราฟิกและวิดีโอ", sort_order: "2.5", cells: { "ผู้บริหาร": "A", "ต้นสัก": "R", "คเชน": "I", "ออฟ": "I", "น้อง": "I" } },
  { task_id: "raci-jd-20261212-02", group: "Production", name: "อัปเดตสถานะการ์ดในบอร์ด Content", sort_order: "7.5", cells: { "ผู้บริหาร": "A", "ต้นสัก": "R" } },
  { task_id: "raci-jd-20261212-03", group: "Admin office / EA", name: "จัดเก็บเอกสาร สัญญา และไฟล์ให้เป็นระบบ", sort_order: "22.5", cells: { "ผู้บริหาร": "A", "บุ๋มบิ๋ม": "R" } },
];
export const RACI_JD_CELL_CHANGES: { task: string; nick: string; from: string; to: string; why: string }[] = [
  { task: "รายงานผลให้ลูกค้าโครงการ", nick: "พิม", from: "I", to: "R", why: "เป็นหน้าที่ Sale developer" },
  { task: "รายงานผลให้ลูกค้าโครงการ", nick: "Minta", from: "I", to: "R", why: "เป็นหน้าที่ Sale home builder" },
  { task: "รายงานผลให้ลูกค้าโครงการ", nick: "บุ๋มบิ๋ม", from: "R", to: "C", why: "ย้ายไปให้คนขาย" },
  { task: "สรุป KPI รายเดือนให้ผู้บริหาร", nick: "ผู้บริหาร", from: "A", to: "R/A", why: "ก่อนบุ๋มบิ๋มขึ้น EA ปาร์คทำเอง" },
  { task: "สรุป KPI รายเดือนให้ผู้บริหาร", nick: "บุ๋มบิ๋ม", from: "R", to: "I", why: "ก่อนขึ้น EA ปาร์คทำเอง" },
];
