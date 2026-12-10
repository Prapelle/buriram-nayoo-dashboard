/**
 * ชื่อเล่นทีม → อีเมลใน APP_USERS (ผู้ใช้ยืนยัน 10/12/2026) — ใช้กับข้อมูลตั้งต้น JD (เฟส 2) · RACI (เฟส 3) · รับนัดจาก LILY (เฟส 5C)
 * display_name ใน APP_USERS เป็นภาษาอังกฤษ (Jar, Shane ...) จึงเก็บชื่อเล่นภาษาไทยที่ทีมเรียกกันไว้ที่นี่
 * เพิ่มคนใหม่: ต่อท้ายรายการ (aliases = ชื่ออื่นที่ใช้เรียก ไม่สนตัวพิมพ์เล็กใหญ่)
 */
export type TeamNick = { nick: string; email: string; aliases: string[] };

export const TEAM_NICKNAMES: TeamNick[] = [
  { nick: "ผู้บริหาร", email: "jsuparkit@gmail.com", aliases: ["ปาร์ค", "Park", "Initial Admin"] },
  { nick: "ต้นสัก", email: "tonsak.surinnayoo@gmail.com", aliases: ["tonsak"] },
  { nick: "คเชน", email: "kachen.surinnayoo@gmail.com", aliases: ["Shane", "เชน"] },
  { nick: "ออฟ", email: "anusid.buriramnayoo@gmail.com", aliases: ["Aof"] },
  { nick: "น้อง", email: "jurawansrinual@gmail.com", aliases: ["Nong"] },
  { nick: "บุ๋มบิ๋ม", email: "peerasudanayoo@gmail.com", aliases: ["Bumbim"] },
  { nick: "พิม", email: "chnikarnpim.buriramnayoo@gmail.com", aliases: ["Pim"] },
  { nick: "นุ๊กนิก", email: "nooknick.nayoo@gmail.com", aliases: ["Nooknick"] },
  { nick: "จ๋า", email: "porntip.buriramnayoo@gmail.com", aliases: ["Jar"] },
  { nick: "Minta", email: "hatailuk.surinnayoo@gmail.com", aliases: ["มินตา"] },
  { nick: "กิว", email: "changyom.work@gmail.com", aliases: ["Gyu"] }, // นักศึกษาฝึกงาน (จบ 5 ก.พ. 2570) ไม่มีตำแหน่งใน PERF_POSITIONS
];

const key = (v: unknown) => String(v ?? "").trim().toLowerCase();

/** หาอีเมลจากชื่อเล่น / ชื่ออื่น / อีเมล — ไม่เจอคืน null */
export function emailOfNick(name: unknown): string | null {
  const k = key(name);
  if (!k) return null;
  const hit = TEAM_NICKNAMES.find((t) => key(t.nick) === k || key(t.email) === k || t.aliases.some((a) => key(a) === k));
  return hit?.email ?? null;
}

/** ชื่อเล่นของอีเมล (ใช้เป็นหัวคอลัมน์ RACI ฯลฯ) — ไม่เจอคืน null */
export const nickOfEmail = (email: unknown) => TEAM_NICKNAMES.find((t) => key(t.email) === key(email))?.nick ?? null;
