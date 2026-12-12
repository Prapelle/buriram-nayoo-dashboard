/**
 * เช็กลิสต์ JD (ระบบทีม เฟส 2, 10/12/2026) — ฟังก์ชันล้วน ๆ (ไม่แตะฐานข้อมูล)
 * - นำเข้าจากข้อความ: บรรทัดละข้อ · "#" = section · รองรับ "- [ ] ข้อความ"
 * - แก้ข้อที่มีการประเมินแล้ว = ข้อใหม่ (prev_item_id → ข้อเดิม) + ขึ้น version · ผลประเมินของข้อเดิมยังอยู่และนับต่อ
 * - baseline = ต้องผ่านก่อนเลื่อนตำแหน่ง
 */
export type Row = Record<string, string>;
export const JD_KINDS = ["current", "promotion"] as const;
export const JD_KIND_LABEL: Record<string, string> = { current: "ตำแหน่งปัจจุบัน", promotion: "เลื่อนตำแหน่ง" };
export const ASSIGN_STATUS = ["in_progress", "passed", "closed"] as const;
export const ASSIGN_STATUS_LABEL: Record<string, string> = { in_progress: "กำลังประเมิน", passed: "ผ่านแล้ว", closed: "ปิด" };
export const PROGRESS_STATUS = ["not_started", "submitted", "passed", "not_yet"] as const;
export type ProgressStatus = (typeof PROGRESS_STATUS)[number];
export const PROGRESS_LABEL: Record<ProgressStatus, string> = { not_started: "ยังไม่เริ่ม", submitted: "ส่งหลักฐานแล้ว รอประเมิน", passed: "ผ่าน", not_yet: "ยังไม่ผ่าน" };
export const MAX_ITEM = 1000;
export const MAX_EVIDENCE = 2000;
export const MAX_IMPORT_LINES = 500;

export const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
export const yes = (v: unknown) => ["y", "yes", "true", "1"].includes(lc(v));
export const isMonth = (m: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

// ── นำเข้าจากข้อความ ──
export type ImportSection = { section: string; items: string[]; baseline: boolean };
/** section ที่ขึ้นต้นด้วย "A" / "กลุ่ม A" / มีคำว่า baseline หรือ พื้นฐาน → ค่าเริ่มต้นเป็น baseline (JD ชุดใหม่: กลุ่ม A = baseline) */
export const defaultBaseline = (section: string) => /^(?:กลุ่ม\s*|group\s*)?A(?![A-Za-z0-9ก-๙])/i.test(section.trim()) || /baseline|พื้นฐาน/i.test(section);
const ITEM_PREFIX = /^(?:[-*•]\s*(?:\[[ xX✓]?\]\s*)?|\[[ xX✓]?\]\s*|\d+[.)]\s+)/;
/** ป้าย [baseline] ท้ายชื่อ section (12/12/2026) = ทุกข้อใน section นั้นเป็น baseline · ตัดป้ายออกจากชื่อ section */
const BASELINE_TAG = /\s*\[baseline\]\s*$/i;
/**
 * แยกข้อความเป็น section → ข้อ · บรรทัดว่างข้าม · ข้อก่อน section แรกอยู่ใน section ""
 * ถ้าข้อความมีป้าย [baseline] อย่างน้อย 1 section: ป้ายเป็นตัวตัดสิน (section ที่ไม่มีป้าย = ไม่ใช่ baseline)
 * ถ้าไม่มีป้ายเลย: ใช้ค่าเริ่มต้นเดิม (defaultBaseline)
 */
export function parseImport(text: string): ImportSection[] {
  const out: (ImportSection & { tagged: boolean })[] = [];
  let cur: (ImportSection & { tagged: boolean }) | null = null;
  const lines = String(text ?? "").replace(/\r\n?/g, "\n").split("\n");
  for (const raw of lines) {
    const line = raw.replace(/ /g, " ").trim();
    if (!line) continue;
    if (line.startsWith("#")) {
      const full = clean(line.replace(/^#+/, "")), tagged = BASELINE_TAG.test(full), name = clean(full.replace(BASELINE_TAG, ""));
      cur = { section: name, items: [], baseline: defaultBaseline(name), tagged }; out.push(cur); continue;
    }
    const item = clean(line.replace(ITEM_PREFIX, ""));
    if (!item) continue;
    if (!cur) { cur = { section: "", items: [], baseline: false, tagged: false }; out.push(cur); }
    cur.items.push(item);
  }
  const anyTag = out.some((s) => s.tagged);
  return out.filter((s) => s.items.length || s.section).map(({ section, items, baseline, tagged }) => ({ section, items, baseline: anyTag ? tagged : baseline }));
}

// ── ความคืบหน้า ──
export type ItemProgress = {
  item_id: string; section: string; text: string; baseline: boolean; sort_order: number;
  status: ProgressStatus; evidence: string; note: string; submitted_at: string; assessed_at: string;
  /** ผลมาจากข้อฉบับก่อน (ข้อความเดิมตอนประเมิน) — ว่าง = ประเมินข้อนี้โดยตรง */
  from_text: string;
};
export type AssignProgress = { total: number; passed: number; baselineTotal: number; baselinePassed: number; baselineOk: boolean; pct: number; items: ItemProgress[] };

/** ข้อที่ใช้งานอยู่ของ JD เรียงตาม sort_order */
export const activeItems = (items: Row[], jdId: string) => items.filter((i) => i.item_id && i.jd_id === jdId && yes(i.active)).sort((a, b) => Number(a.sort_order) - Number(b.sort_order));

/** ความคืบหน้าของการผูก 1 รายการ: ข้อที่ไม่มีผลของตัวเอง ใช้ผลล่าสุดของข้อฉบับก่อน (ตาม prev_item_id) */
export function progressOf(assignId: string, jdId: string, items: Row[], progress: Row[]): AssignProgress {
  const byItem = new Map(items.map((i) => [i.item_id, i]));
  const mine = new Map(progress.filter((p) => p.assign_id === assignId && p.item_id).map((p) => [p.item_id, p]));
  const list = activeItems(items, jdId).map((it): ItemProgress => {
    let p = mine.get(it.item_id), from = "", cur: Row | undefined = it;
    for (let hop = 0; !p && cur?.prev_item_id && hop < 50; hop++) {
      cur = byItem.get(cur.prev_item_id); if (!cur) break;
      p = mine.get(cur.item_id); if (p) from = cur.text;
    }
    const status = (PROGRESS_STATUS as readonly string[]).includes(p?.status ?? "") ? (p!.status as ProgressStatus) : "not_started";
    return { item_id: it.item_id, section: it.section, text: it.text, baseline: yes(it.baseline), sort_order: Number(it.sort_order) || 0,
      status, evidence: p?.evidence ?? "", note: p?.note ?? "", submitted_at: p?.submitted_at ?? "", assessed_at: p?.assessed_at ?? "", from_text: from && from !== it.text ? from : "" };
  });
  const passed = list.filter((x) => x.status === "passed").length, base = list.filter((x) => x.baseline);
  const baselinePassed = base.filter((x) => x.status === "passed").length;
  return { total: list.length, passed, baselineTotal: base.length, baselinePassed, baselineOk: base.length > 0 && baselinePassed === base.length, pct: list.length ? Math.round((passed / list.length) * 100) : 0, items: list };
}

/** เหลืออีกกี่เดือนถึงเดือนเป้าหมาย (เดือนเป้าหมายนับรวม: เดือนเดียวกัน = 0) · ไม่มีเป้า = null */
export function monthsLeft(target: string, nowMonth: string): number | null {
  if (!isMonth(target) || !isMonth(nowMonth)) return null;
  const [ty, tm] = target.split("-").map(Number), [ny, nm] = nowMonth.split("-").map(Number);
  return (ty - ny) * 12 + (tm - nm);
}

/** ข้อนี้มีการประเมิน/ส่งหลักฐานแล้วหรือยัง (มีแล้ว = แก้ข้อความต้องขึ้นฉบับใหม่) */
export const itemTouched = (itemId: string, progress: Row[]) => progress.some((p) => p.item_id === itemId && p.status && p.status !== "not_started");

export function validateItemText(v: unknown): string {
  const t = clean(v);
  if (!t) throw Object.assign(new Error("ใส่ข้อความของข้อ"), { field: "text" });
  if (t.length > MAX_ITEM) throw Object.assign(new Error(`ยาวเกิน ${MAX_ITEM} ตัวอักษร`), { field: "text" });
  return t;
}
export function validateEvidence(v: unknown): string {
  const t = String(v ?? "").replace(/\r\n?/g, "\n").trim();
  if (!t) throw Object.assign(new Error("ใส่หลักฐาน (ข้อความหรือลิงก์)"), { field: "evidence" });
  if (t.length > MAX_EVIDENCE) throw Object.assign(new Error(`หลักฐานยาวเกิน ${MAX_EVIDENCE} ตัวอักษร`), { field: "evidence" });
  return t;
}

/** ข้อมูลตั้งต้น (ผู้ใช้กำหนด 10/12/2026) — สร้าง JD เปล่าตามชื่อแล้วผูกคน · เนื้อหาข้อผู้ใช้วางผ่านปุ่มนำเข้าเอง · เดือน = ค.ศ. */
export const SEED_TEMPLATES: { title: string; kind: "current" | "promotion"; position_key: string }[] = [
  { title: "หัวหน้าทีม Production", kind: "promotion", position_key: "production" },
  { title: "Art director", kind: "promotion", position_key: "production" },
  { title: "Graphic designer", kind: "current", position_key: "production" },
  { title: "Video creator", kind: "current", position_key: "production" },
  { title: "Executive Assistant", kind: "promotion", position_key: "admin_office" },
  { title: "หัวหน้าทีมขาย", kind: "promotion", position_key: "sale_developer" },
  { title: "Sale home builder", kind: "current", position_key: "sale_home_builder" },
  { title: "AE คนต้องการขาย (AE Listing)", kind: "current", position_key: "ae_sell" },
  { title: "AE คนต้องการซื้อ (Sales)", kind: "current", position_key: "ae_buy" },
  { title: "นักศึกษาฝึกงานการตลาด", kind: "current", position_key: "" },
];
/**
 * ชื่อ JD เดิมก่อนเติมวงเล็บ (11/12/2026) — ใช้จับคู่ JD ที่สร้างไว้แล้วในฐานข้อมูลด้วยชื่อเก่า (ไม่แก้ข้อมูลเดิม)
 * ถ้าต้องการให้ชื่อในฐานข้อมูลเป็นชื่อใหม่ ให้ Super Admin แก้ชื่อเองที่ ตั้งค่า → JD
 */
export const JD_TITLE_ALIASES: Record<string, string[]> = {
  "AE คนต้องการขาย (AE Listing)": ["AE คนต้องการขาย"],
  "AE คนต้องการซื้อ (Sales)": ["AE คนต้องการซื้อ"],
  "Executive Assistant": ["ผู้ช่วยผู้บริหาร (Executive Assistant)"], // ชื่อใหม่จาก seed/jd (12/12/2026)
};
/** ชื่อทั้งหมดที่ถือว่าเป็น JD เดียวกัน (ตัวพิมพ์เล็ก) — ชื่อใหม่ก่อน แล้วชื่อเก่า */
export const jdTitleKeys = (title: string): string[] => [title, ...(JD_TITLE_ALIASES[title] ?? [])].map((x) => x.trim().toLowerCase());
export const SEED_ASSIGNMENTS: { nick: string; title: string; target_month: string }[] = [
  { nick: "ต้นสัก", title: "หัวหน้าทีม Production", target_month: "2027-06" },
  { nick: "คเชน", title: "หัวหน้าทีม Production", target_month: "2027-06" },
  { nick: "คเชน", title: "Art director", target_month: "2027-06" },
  { nick: "คเชน", title: "Graphic designer", target_month: "" },
  { nick: "ออฟ", title: "Graphic designer", target_month: "" },
  { nick: "น้อง", title: "Video creator", target_month: "" },
  { nick: "บุ๋มบิ๋ม", title: "Executive Assistant", target_month: "2027-03" },
  { nick: "พิม", title: "หัวหน้าทีมขาย", target_month: "2027-12" },
  { nick: "Minta", title: "Sale home builder", target_month: "" },
  { nick: "นุ๊กนิก", title: "AE คนต้องการขาย (AE Listing)", target_month: "" },
  { nick: "จ๋า", title: "AE คนต้องการซื้อ (Sales)", target_month: "" },
  { nick: "กิว", title: "นักศึกษาฝึกงานการตลาด", target_month: "2027-02" },
];
