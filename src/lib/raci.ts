/**
 * หน้าที่ของทีม (RACI) (ระบบทีม เฟส 3, 10/12/2026) — ฟังก์ชันล้วน ๆ + ข้อมูลตั้งต้น
 * หน้าอ้างอิงอย่างเดียว ระบบยังไม่บังคับอะไร · คอลัมน์เป็นรายคน (Production แยก ต้นสัก คเชน ออฟ น้อง)
 * R = ลงมือทำ · A = รับผิดชอบผลสุดท้าย (ควรมีคนเดียว) · C = ให้ความเห็น · I = รับทราบ · R/A = ทำเองและรับผิดชอบเอง
 */
export type Row = Record<string, string>;
export const RACI_CODES = ["R", "A", "C", "I", "R/A"] as const;
export type RaciCode = (typeof RACI_CODES)[number];
export const RACI_LABEL: Record<RaciCode, string> = { R: "ลงมือทำ", A: "รับผิดชอบผลสุดท้าย", C: "ให้ความเห็น", I: "รับทราบ", "R/A": "ทำและรับผิดชอบเอง" };
/** วนรหัสเมื่อกดช่อง: ว่าง → R → A → C → I → ว่าง (R/A → C) */
const CYCLE = ["", "R", "A", "C", "I"];
export const nextCode = (code: string) => (code === "R/A" ? "C" : CYCLE[(CYCLE.indexOf(code) + 1) % CYCLE.length] ?? "R");
export const isCode = (v: string) => v === "" || (RACI_CODES as readonly string[]).includes(v);
export const hasR = (code: string) => code === "R" || code === "R/A";
export const hasA = (code: string) => code === "A" || code === "R/A";
export const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** เตือน (ไม่บล็อก): ไม่มี R · A ไม่เท่ากับ 1 */
export function rowWarnings(codes: string[]): string[] {
  const w: string[] = [];
  if (!codes.some(hasR)) w.push("ไม่มีคนลงมือทำ (R)");
  const a = codes.filter(hasA).length;
  if (a !== 1) w.push(a === 0 ? "ไม่มีคนรับผิดชอบผล (A)" : `มีคนรับผิดชอบผล (A) ${a} คน — ควรมีคนเดียว`);
  return w;
}

/** ข้อมูลตั้งต้น (ผู้ใช้ยืนยันแล้ว 10/12/2026) — ช่องว่าง = ไม่มีรหัส · หัวคอลัมน์เป็นชื่อเล่น (team-nicknames.ts) */
export const RACI_SEED_CSV = `group,name,ผู้บริหาร,ต้นสัก,คเชน,ออฟ,น้อง,บุ๋มบิ๋ม,พิม,นุ๊กนิก,จ๋า,Minta
Production,วางแผน Content รายเดือน (NAYOO),A,R,C,C,C,,C,C,C,C
Production,เขียนแคปชัน / สคริปต์,A,R,I,I,,,,,,
Production,ออกแบบกราฟิก NAYOO,A,C,R,R,,,,,,
Production,กราฟิก CRC,A,,R,R,,,,,,
Production,ถ่าย / ตัดต่อวิดีโอ,A,C,C,C,R,,C,C,C,C
Production,ตรวจงานรอบแรกก่อนส่งอนุมัติ,A,R,R,,,,,,,
Production,ตั้งเวลาโพสต์ + ใส่ Post ID ในการ์ด,A,R,,,,I,,,,
Production,รายงานผลให้ลูกค้าโครงการ,A,C,,,,R,I,,,I
Lead และงานขาย,เอา Lead เข้าถัง เช้า-เย็น,A,,,,,R,,I,I,
Lead และงานขาย,โทร Lead ผู้ซื้อ และพาชม,A,,,,,,,,R,
Lead และงานขาย,มือ 1 นอก Event: ขอ % จากโครงการ,A,,,,,,R,,C,
Lead และงานขาย,มือ 2 ที่ยังไม่มีในระบบ: หาทรัพย์และขอ %,A,,,,,,,R,C,
Lead และงานขาย,รับทรัพย์ฝากขาย ทำสัญญา อัปเดตข้อมูลทรัพย์,A,,,,,I,,R,I,
Lead และงานขาย,ขาย Top deal / Product ให้โครงการหมู่บ้าน,A,,,,,I,R,,,
Lead และงานขาย,ขาย Top deal / Product ให้บริษัทรับสร้างบ้าน,A,,,,,I,C,,,R
Lead และงานขาย,ส่งรูป โลโก้ โปรโมชันของลูกค้าให้ Production,A,I,I,,,C,R,,,R
Lead และงานขาย,ต่อสัญญา Product ใกล้หมดอายุ,A,,,,,C,R,,,R
Lead และงานขาย,อัปเดตสถานะ Kanban ไม่ให้ค้างเกิน 3 วัน,A,,,,,C,R,R,R,R
Admin office / EA,ใบเสนอราคา,A,,,,,R,C,C,C,C
Admin office / EA,ยืนยันชำระ ออกใบเสร็จ ทวงถาม,A,,,,,R,I,I,I,I
Admin office / EA,นำเข้าข้อมูลโฆษณาและ Sales report เข้าแดชบอร์ด,A,,,,,R,,,,
Admin office / EA,จดบันทึกประชุม + ตามงานที่ได้จากประชุม,A,I,I,I,I,R,I,I,I,I
Admin office / EA,สรุป KPI รายเดือนให้ผู้บริหาร,A,,,,,R,,,,
Admin office / EA,ตัดคะแนน Leader board,A,,,,,R,I,,,I
Admin office / EA,ยิงโฆษณาและคุมงบ,R/A,C,,,,I,,,,`;

/** หน้าที่ใช้ทำงานนั้น (ใส่เท่าที่หาหน้าตรงได้ ที่เหลือเว้นว่าง) */
export const RACI_SEED_LINKS: Record<string, string> = {
  "วางแผน Content รายเดือน (NAYOO)": "/production/content", "เขียนแคปชัน / สคริปต์": "/production/content", "ออกแบบกราฟิก NAYOO": "/production/content",
  "กราฟิก CRC": "/production/content", "ถ่าย / ตัดต่อวิดีโอ": "/production/content", "ตรวจงานรอบแรกก่อนส่งอนุมัติ": "/production/content",
  "ตั้งเวลาโพสต์ + ใส่ Post ID ในการ์ด": "/production/content", "รายงานผลให้ลูกค้าโครงการ": "/production/reports",
  "เอา Lead เข้าถัง เช้า-เย็น": "/work/leads", "โทร Lead ผู้ซื้อ และพาชม": "/work/buyer-leads", "มือ 1 นอก Event: ขอ % จากโครงการ": "/work/sale-developer",
  "มือ 2 ที่ยังไม่มีในระบบ: หาทรัพย์และขอ %": "/work/seller-leads", "รับทรัพย์ฝากขาย ทำสัญญา อัปเดตข้อมูลทรัพย์": "/work/seller-leads",
  "ขาย Top deal / Product ให้โครงการหมู่บ้าน": "/work/sale-developer", "ขาย Top deal / Product ให้บริษัทรับสร้างบ้าน": "/work/sale-home-builder",
  "ส่งรูป โลโก้ โปรโมชันของลูกค้าให้ Production": "/production/content", "ต่อสัญญา Product ใกล้หมดอายุ": "/account/products",
  "ใบเสนอราคา": "/account", "ยืนยันชำระ ออกใบเสร็จ ทวงถาม": "/account", "นำเข้าข้อมูลโฆษณาและ Sales report เข้าแดชบอร์ด": "/dashboard/import",
  "จดบันทึกประชุม + ตามงานที่ได้จากประชุม": "/meetings", "สรุป KPI รายเดือนให้ผู้บริหาร": "/staff-performance", "ยิงโฆษณาและคุมงบ": "/dashboard/facebook-ads",
};

export type SeedRow = { group: string; name: string; cells: { nick: string; code: string }[] };
export function parseSeed(csv = RACI_SEED_CSV): SeedRow[] {
  const [head, ...lines] = csv.trim().split("\n");
  const nicks = head.split(",").slice(2);
  return lines.map((l) => {
    const f = l.split(",");
    if (f.length !== nicks.length + 2) throw new Error(`RACI seed: จำนวนช่องไม่ครบ — ${l}`);
    return { group: f[0], name: f[1], cells: nicks.map((nick, i) => ({ nick, code: f[i + 2].trim() })).filter((c) => c.code) };
  });
}
