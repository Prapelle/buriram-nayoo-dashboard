import { CsvError, parseTable, type Table } from "../csv";
import { convert, detectSlashOrder, isIsoDate, parseMetricDate } from "./normalize";
import { SPECS, type Field, type Rec, type Spec } from "./specs";

export type Ctx = {
  filename: string;
  reportStart?: string; reportEnd?: string;
  comparisonStart?: string; comparisonEnd?: string;
  area: string;
  snapshotDate?: string;
};
export type ImportErr = { row: number; column: string; raw: string; code: string; message: string };
export type Status = "insert" | "update" | "skip" | "invalid";
export type Planned = { n: number; status: Status; rec?: Rec; existingRow?: number };
export type Existing = Map<string, { rowNumber: number; row: Record<string, string> }>;
export type Plan = {
  planned: Planned[];
  counts: { total: number; insert: number; update: number; skip: number; invalid: number };
  errors: ImportErr[];
  warnings: string[];
  /** คอลัมน์สำคัญที่ไม่มีในไฟล์ / ว่างทุกแถว (spec.important) */
  missing: { column: string; impact: string; empty: boolean }[];
  period: { start: string; end: string };
  /** สรุปของไฟล์ Facebook Page (ระดับ โพสต์ × วันที่ของสถิติ) */
  info?: { metric?: { daily: number; lifetime: number; posts: number; from: string; to: string; order: "MDY" | "DMY"; ambiguous: boolean; prePublishZero: number } };
};

/** คอลัมน์สถิติของ Facebook Page ที่ใช้ตัดสินว่าแถวนั้น "ไม่มีสถิติ" (ทุกค่าเป็น 0 หรือว่าง) */
export const FB_METRIC_COLS = ["reactions_comments_shares", "reactions", "comments", "shares", "seconds_viewed", "average_seconds_viewed", "estimated_earnings_usd", "ad_cpm_usd", "ad_impressions", "views", "reach", "total_clicks", "other_clicks", "link_clicks"];

export class PlanError extends Error {
  constructor(public code: string, message: string) { super(message); }
}

const norm = (h: string) => h.trim().toLowerCase();

/** signature ชุดแรก (หลัก แล้วจึงทางเลือก) ที่ header มีครบ */
function matchedSignature(s: Spec, have: Set<string>): string[] | undefined {
  return [s.signature, ...(s.altSignatures ?? [])].find((sig) => sig.every((h) => have.has(h)));
}
/** ตำแหน่งคอลัมน์ของ field: ชื่อหลักก่อน แล้วจึงชื่อทางเลือก */
function colOf(idx: Map<string, number>, f: Field): number | undefined {
  for (const n of [f.src, ...(f.alt ?? [])]) { const i = idx.get(norm(n)); if (i !== undefined) return i; }
  return undefined;
}

/** ตรวจประเภทไฟล์จาก header signature: ต้องมีครบทุกคอลัมน์ใน signature และ signature ยาวสุดชนะ */
export function detectSpec(headers: string[]): { spec?: Spec; ambiguous: Spec[] } {
  const have = new Set(headers.map(norm));
  const len = (s: Spec) => matchedSignature(s, have)?.length ?? 0;
  const hits = SPECS.filter((s) => len(s) > 0);
  if (!hits.length) return { ambiguous: [] };
  const max = Math.max(...hits.map(len));
  const top = hits.filter((s) => len(s) === max);
  return top.length === 1 ? { spec: top[0], ambiguous: [] } : { ambiguous: top };
}

const EN_MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const TH_MON = [["ม.ค", "มกรา"], ["ก.พ", "กุมภา"], ["มี.ค", "มีนา"], ["เม.ย", "เมษา"], ["พ.ค", "พฤษภา"], ["มิ.ย", "มิถุนา"], ["ก.ค", "กรกฎา"], ["ส.ค", "สิงหา"], ["ก.ย", "กันยา"], ["ต.ค", "ตุลา"], ["พ.ย", "พฤศจิกา"], ["ธ.ค", "ธันวา"]];
function ymd(y: number, m: number, d: number): string | null {
  if (y > 2400) y -= 543; // ปี พ.ศ.
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCMonth() === m - 1 ? t.toISOString().slice(0, 10) : null;
}
const monIdx = (w: string) => { const x = w.toLowerCase(); const e = EN_MON.findIndex((m) => x.startsWith(m)); if (e >= 0) return e + 1; const t = TH_MON.findIndex(([a, b]) => w.startsWith(a) || w.startsWith(b)); return t >= 0 ? t + 1 : 0; };

/** วันที่ทั้งหมดในข้อความ ตามลำดับที่พบ (รองรับ 2026_09_01 · 2026-09-01 · 2026.09.01 · 20260901 · Sep-01-2026 · Sep 1, 2026 · 1 Sep 2026 · 1 ต.ค. 2569) */
export function datesIn(text: string): string[] {
  const found: { at: number; d: string }[] = [];
  const add = (at: number, d: string | null) => { if (d && !found.some((f) => Math.abs(f.at - at) < 3)) found.push({ at, d }); };
  const pats: [RegExp, (m: RegExpMatchArray) => string | null][] = [
    [/(?<!\d)(\d{4})[_.\-/](\d{1,2})[_.\-/](\d{1,2})(?!\d)/g, (m) => ymd(+m[1], +m[2], +m[3])],
    [/(?<!\d)((?:20|25)\d{2})(\d{2})(\d{2})(?!\d)/g, (m) => ymd(+m[1], +m[2], +m[3])],
    [/(?<![a-z])([a-z]{3,9})[\s_\-.]*(\d{1,2})(?:st|nd|rd|th)?[\s_\-.,]+(\d{4})(?!\d)/gi, (m) => (monIdx(m[1]) ? ymd(+m[3], monIdx(m[1]), +m[2]) : null)],
    [/(?<!\d)(\d{1,2})[\s_\-.]*([a-z]{3,9}|[\u0E00-\u0E7F.]{3,12})[\s_\-.,]*(\d{4})(?!\d)/gi, (m) => (monIdx(m[2]) ? ymd(+m[3], monIdx(m[2]), +m[1]) : null)],
  ];
  for (const [re, f] of pats) for (const m of text.matchAll(re)) add(m.index ?? 0, f(m));
  return found.sort((a, b) => a.at - b.at).map((f) => f.d);
}

/** ช่วงวันที่จากชื่อไฟล์ (เป็นข้อเสนอแนะ ผู้ใช้ต้องยืนยัน): วันที่คู่แรก = ช่วงรายงาน · คู่ที่สอง = ช่วงเปรียบเทียบ · ไม่ครบคู่ = ไม่เดา */
export function periodsFromFilename(name: string): { start?: string; end?: string; cmpStart?: string; cmpEnd?: string } {
  const d = datesIn(name.replace(/\.[a-z0-9]+$/i, ""));
  const out: ReturnType<typeof periodsFromFilename> = {};
  if (d.length >= 2 && d[0] <= d[1]) { out.start = d[0]; out.end = d[1]; }
  if (d.length >= 4 && d[2] <= d[3]) { out.cmpStart = d[2]; out.cmpEnd = d[3]; }
  return out;
}

const SAME_EPS = 1e-9;
function same(a: string | number | undefined, b: string | number | undefined): boolean {
  const x = a === undefined ? "" : String(a), y = b === undefined ? "" : String(b);
  if (x === y) return true;
  if (x !== "" && y !== "" && !isNaN(Number(x)) && !isNaN(Number(y))) return Math.abs(Number(x) - Number(y)) < SAME_EPS;
  return false;
}

export function compareKeys(spec: Spec): string[] {
  const k = spec.fields.map((f) => f.key);
  if (spec.derive) k.push("hour_24");
  if (!spec.noArea) k.push("area");
  if (spec.period === "user") k.push("report_start", "report_end");
  if (spec.comparison) k.push("comparison_start", "comparison_end");
  return k;
}

export function parseInput(text: string): Table & { preamble?: string } {
  try { return reportTitleLayout(metaInsightsLayout(parseTable(text.replace(/^\uFEFF?sep=.\r?\n/i, "")))); }
  catch (e) { if (e instanceof CsvError) throw new PlanError(e.code, e.message); throw e; }
}

/**
 * รายงานที่มีบรรทัดหัวเรื่องก่อนตาราง (เช่น Google Ads "Campaign report" แล้วตามด้วย "October 1, 2026 - October 31, 2026")
 * → ข้ามบรรทัดหัวเรื่อง (สูงสุด 4 บรรทัด) ใช้แถวแรกที่มีหลายคอลัมน์เป็น header และเก็บข้อความหัวเรื่องไว้หาช่วงวันที่
 */
function reportTitleLayout(t: Table): Table & { preamble?: string } {
  if (t.headers.filter((h) => h !== "").length > 1) return t;
  // header = แถวแรกที่กว้างเท่าแถวที่กว้างที่สุดในช่วงต้นไฟล์ (บรรทัดวันที่ เช่น Sep 1, 2026 - Sep 30, 2026 ที่ไม่มีเครื่องหมายคำพูดอาจแตกเป็นหลายช่อง แต่แคบกว่าตาราง)
  const width = (cells: string[]) => cells.filter((c) => c.trim() !== "").length;
  const head = t.records.slice(0, 8).map((r) => width(r.cells)); const max = Math.max(0, ...head);
  const k = max >= 3 ? head.findIndex((w) => w === max) : -1;
  if (k > 4) return t;
  if (k < 0) return t;
  const pre = [t.headers.join(" "), ...t.records.slice(0, k).map((r) => r.cells.join(" "))].join(" ").trim();
  return { headers: t.records[k].cells.map((c) => c.trim()), records: t.records.slice(k + 1), preamble: pre };
}

/**
 * ไฟล์สถิติระดับเพจของ Meta Business Suite: บรรทัดแรกเป็นชื่อตัวชี้วัด (เช่น "Viewers") แล้วจึงเป็น Date, Primary
 * → ใช้ชื่อตัวชี้วัดเป็นชื่อคอลัมน์แทน "Primary" (เลขแถวในข้อความแจ้งเตือนเลื่อนไป 1 แถว)
 */
function metaInsightsLayout(t: Table): Table {
  const next = t.records[0]?.cells.map((c) => c.trim().toLowerCase());
  if (t.headers.length !== 1 || !t.headers[0] || next?.length !== 2 || next[0] !== "date" || next[1] !== "primary") return t;
  return { headers: [t.records[0].cells[0].trim(), t.headers[0]], records: t.records.slice(1).filter((r) => r.cells.some((c) => c.trim() !== "")) };
}

export function buildPlan(a: { spec: Spec; table: Table; ctx: Ctx; existing: Existing; areaMap: Map<string, string> }): Plan {
  const { spec, table, ctx, existing, areaMap } = a;
  const idx = new Map(table.headers.map((h, i) => [norm(h), i]));
  const missing = matchedSignature(spec, new Set(idx.keys())) ? [] : spec.signature.filter((h) => !idx.has(h));
  if (missing.length) throw new PlanError("MISSING_HEADERS", `ไฟล์ขาดคอลัมน์ที่จำเป็น: ${missing.join(", ")}`);

  if (spec.period === "user") {
    if (!ctx.reportStart || !ctx.reportEnd || !isIsoDate(ctx.reportStart) || !isIsoDate(ctx.reportEnd))
      throw new PlanError("PERIOD_REQUIRED", "กรุณาระบุช่วงวันที่รายงาน (วันเริ่ม/วันสิ้นสุด) ให้ถูกต้อง");
    if (ctx.reportStart > ctx.reportEnd) throw new PlanError("PERIOD_INVALID", "วันเริ่มต้องไม่หลังวันสิ้นสุด");
  }
  if (spec.comparison) {
    if (!ctx.comparisonStart || !ctx.comparisonEnd || !isIsoDate(ctx.comparisonStart) || !isIsoDate(ctx.comparisonEnd))
      throw new PlanError("PERIOD_REQUIRED", "รายงานนี้เทียบสองช่วง กรุณาระบุช่วงเปรียบเทียบให้ถูกต้อง");
  }
  if (spec.period === "snapshot" && (!ctx.snapshotDate || !isIsoDate(ctx.snapshotDate)))
    throw new PlanError("PERIOD_REQUIRED", "กรุณาระบุวันที่ส่งออกข้อมูล (snapshot)");

  const warnings: string[] = [];
  const known = new Set(spec.fields.flatMap((f) => [f.src, ...(f.alt ?? [])].map(norm)));
  const extra = table.headers.filter((h) => !known.has(norm(h)));
  if (extra.length) warnings.push(`คอลัมน์ที่ระบบยังไม่มีช่องเฉพาะ (เก็บไว้ใน raw_json): ${extra.join(", ")}`);
  const notInFile = spec.fields.filter((f) => colOf(idx, f) === undefined);
  const important = spec.important ?? {};
  const optionalMissing = notInFile.filter((f) => !(f.key in important)); // คอลัมน์สำคัญแสดงแยกในกล่องสีแดง (missing)
  if (optionalMissing.length) warnings.push(`ไม่พบคอลัมน์ในไฟล์ (เว้นว่างไว้): ${optionalMissing.map((f) => f.src).join(", ")}`);

  // ลำดับ วัน/เดือน ของคอลัมน์ Date ตรวจจากค่าทั้งไฟล์ (ไม่เดาทีละแถว)
  let dateOrder: "MDY" | "DMY" = "MDY";
  let dateAmbiguous = false;
  const labelField = spec.metricDate ? spec.fields.find((x) => x.key === spec.metricDate!.labelKey) : undefined;
  if (spec.metricDate && labelField) {
    const li = colOf(idx, labelField);
    const vals = li === undefined ? [] : table.records.map((r) => (r.cells[li] ?? "").trim());
    const o = detectSlashOrder(vals);
    if (o.conflict) throw new PlanError("DATE_FORMAT_CONFLICT", "คอลัมน์ Date มีทั้งรูปแบบ วัน/เดือน และ เดือน/วัน ในไฟล์เดียวกัน ตีความไม่ได้ กรุณาส่งออกไฟล์ใหม่");
    dateOrder = o.order; dateAmbiguous = o.ambiguous && vals.some((v) => /^\d{1,2}\/\d{1,2}\/\d{4}/.test(v));
    if (dateAmbiguous) warnings.push("วันที่ในคอลัมน์ Date ทุกค่ามีวันไม่เกิน 12 จึงแยก วัน/เดือน ไม่ได้ ระบบใช้รูปแบบ เดือน/วัน/ปี ตามไฟล์ของ Facebook — ตรวจช่วงวันที่ในพรีวิวก่อนยืนยัน");
  }

  const errors: ImportErr[] = [];
  const planned: Planned[] = [];
  const recs: { n: number; rec: Rec; baseKey: string }[] = [];
  let prePublishZero = 0;
  /** วันที่ของแถวที่ข้าม (ก่อนวันเผยแพร่ ไม่มีสถิติ) — ไฟล์ยังครอบคลุมวันนั้น ใช้คิดช่วงวันที่ของไฟล์ (1/12/2026) */
  const skippedDays: string[] = [];
  let summaryRows = 0;
  const blankIdx = (spec.summaryRowWhenBlank ?? []).map((k) => { const fl = spec.fields.find((x) => x.key === k); return fl ? colOf(idx, fl) : undefined; }).filter((i): i is number => i !== undefined);
  const totalPrefix = spec.summaryRowPrefix?.toLowerCase();

  for (const r of table.records) {
    // แถวสรุปยอดรวมของรายงาน (ชื่อทุกช่องว่าง แต่มีตัวเลขรวม) — ไม่นำเข้า ไม่งั้นยอดซ้ำ
    if (blankIdx.length && blankIdx.every((i) => !(r.cells[i] ?? "").trim()) && r.cells.some((c) => c.trim())) { summaryRows++; continue; }
    if (totalPrefix && (r.cells.find((c) => c.trim() !== "") ?? "").trim().toLowerCase().startsWith(totalPrefix)) { summaryRows++; continue; }
    const before = errors.length;
    if (r.cells.length > table.headers.length && r.cells.slice(table.headers.length).some((c) => c.trim() !== "")) {
      errors.push({ row: r.n, column: "(ทั้งแถว)", raw: "", code: "COLUMN_COUNT", message: `จำนวนคอลัมน์เกิน header (${r.cells.length} > ${table.headers.length}) ไฟล์อาจมี comma ที่ไม่อยู่ในเครื่องหมายคำพูด` });
    }
    const rec: Rec = {};
    for (const f of spec.fields) {
      const i = colOf(idx, f);
      const raw = i === undefined ? "" : (r.cells[i] ?? "");
      const c = convert(f.kind, raw);
      if ("err" in c) { errors.push({ row: r.n, column: f.src, raw: raw.slice(0, 200), code: c.code, message: c.err }); continue; }
      if (f.required && c.v === "") { errors.push({ row: r.n, column: f.src, raw: raw.slice(0, 200), code: "REQUIRED_BLANK", message: "ค่าที่จำเป็นเป็นค่าว่าง" }); continue; }
      rec[f.key] = c.v;
    }
    if (spec.metricDate && labelField && errors.length === before) {
      const label = String(rec[spec.metricDate.labelKey] ?? "");
      if (label === "") errors.push({ row: r.n, column: labelField.src, raw: "", code: "REQUIRED_BLANK", message: "ไม่มีวันที่ของสถิติ (Date)" });
      else if (/^lifetime$/i.test(label)) { rec.metric_date = ctx.snapshotDate!; rec.metric_scope = "lifetime"; }
      else {
        const d = parseMetricDate(label, dateOrder);
        if (!d) errors.push({ row: r.n, column: labelField.src, raw: label.slice(0, 200), code: "INVALID_DATE", message: `วันที่ของสถิติไม่ถูกต้อง: "${label}"` });
        else { rec.metric_date = d; rec.metric_scope = "daily"; }
      }
    }
    if (errors.length > before) { planned.push({ n: r.n, status: "invalid" }); continue; }
    // Facebook ใส่แถวของทุกวันในช่วงที่ส่งออก แม้วันก่อนโพสต์ถูกเผยแพร่: ข้ามเฉพาะแถวที่ "ก่อนวันเผยแพร่ และไม่มีสถิติเลย" (มีค่าใดค่าหนึ่งจะเก็บไว้)
    if (spec.metricDate && rec.metric_scope === "daily" && String(rec.metric_date) < String(rec.publish_time).slice(0, 10)
      && FB_METRIC_COLS.every((c) => rec[c] === undefined || rec[c] === "" || rec[c] === 0)) {
      planned.push({ n: r.n, status: "skip" }); prePublishZero++; skippedDays.push(String(rec.metric_date));
      continue;
    }

    if (spec.period === "user") { rec.report_start = ctx.reportStart!; rec.report_end = ctx.reportEnd!; }
    if (spec.comparison) { rec.comparison_start = ctx.comparisonStart!; rec.comparison_end = ctx.comparisonEnd!; }
    if (spec.period === "snapshot") rec.snapshot_date = ctx.snapshotDate!;
    if (spec.constants) Object.assign(rec, spec.constants);
    spec.derive?.(rec);
    const mapped = spec.areaMap ? areaMap.get(`${spec.areaMap.platform}|${String(rec[spec.areaMap.key] ?? "")}`) : undefined;
    if (!spec.noArea) rec.area = mapped ?? ctx.area;

    const parts = spec.period === "file" ? [rec.report_start, rec.report_end] : spec.period === "user"
      ? [spec.id, rec.report_start, rec.report_end, ...(spec.comparison ? [rec.comparison_start, rec.comparison_end] : [])] : [];
    const baseKey = [...parts, ...spec.keyFields.map((k) => String(rec[k] ?? ""))].join("|");

    // raw_json: เก็บทุกคอลัมน์ต้นฉบับ (ตัดค่ายาวเกิน 4,000 ตัวอักษรต่อช่อง ป้องกันเกินขีดจำกัดเซลล์)
    const raw: Record<string, string> = {};
    table.headers.forEach((h, i) => { if (spec.rawSkip?.includes(h)) return; const v = r.cells[i] ?? ""; raw[h] = v.length > 4000 ? v.slice(0, 4000) : v; });
    for (const [k, max] of Object.entries(spec.maxLen ?? {})) { const v = String(rec[k] ?? ""); if (v.length > max) rec[k] = v.slice(0, max) + "…"; }
    rec.raw_json = JSON.stringify(raw);
    recs.push({ n: r.n, rec, baseKey });
  }

  // คีย์ซ้ำในไฟล์
  const groups = new Map<string, number>();
  recs.forEach((x) => groups.set(x.baseKey, (groups.get(x.baseKey) ?? 0) + 1));
  const seen = new Map<string, number>();
  let ambiguousGroups = 0;
  groups.forEach((c) => { if (c > 1) ambiguousGroups++; });
  if (spec.ambiguousDuplicates && ambiguousGroups)
    warnings.push(`พบชื่อโฆษณาซ้ำในชุดโฆษณาเดียวกัน ${ambiguousGroups} กลุ่ม (ไม่มี Ad ID) ระบบแยกแยะด้วยลำดับในไฟล์ หากส่งออกใหม่แล้วลำดับเปลี่ยน แถวกลุ่มนี้อาจถูกจับคู่สลับกัน`);

  const cmpKeys = compareKeys(spec);
  if (summaryRows) warnings.push(`ข้าม ${summaryRows} แถวสรุปยอดรวมของรายงาน (เช่น แถว Total หรือแถวที่ไม่มีชื่อโฆษณา) — ไม่นำเข้าเพื่อไม่ให้ยอดซ้ำ`);
  const counts = { total: table.records.length - summaryRows, insert: 0, update: 0, skip: prePublishZero, invalid: planned.filter((x) => x.status === "invalid").length };
  for (const { n, rec, baseKey } of recs) {
    const occ = (seen.get(baseKey) ?? 0) + 1;
    seen.set(baseKey, occ);
    if (occ > 1 && !spec.ambiguousDuplicates) {
      errors.push({ row: n, column: spec.keyFields.join("+"), raw: baseKey.slice(0, 200), code: "DUPLICATE_IN_FILE", message: "ข้อมูลซ้ำกับแถวก่อนหน้าในไฟล์เดียวกัน" });
      planned.push({ n, status: "invalid" }); counts.invalid++;
      continue;
    }
    rec.row_key = spec.ambiguousDuplicates && (groups.get(baseKey) ?? 0) > 1 ? `${baseKey}#${occ}` : baseKey;
    const ex = existing.get(String(rec.row_key));
    if (!ex) { planned.push({ n, status: "insert", rec }); counts.insert++; continue; }
    const changed = cmpKeys.some((k) => !same(rec[k], ex.row[k]));
    if (changed) { planned.push({ n, status: "update", rec, existingRow: ex.rowNumber }); counts.update++; }
    else { planned.push({ n, status: "skip", rec, existingRow: ex.rowNumber }); counts.skip++; }
  }
  planned.sort((x, y) => x.n - y.n);

  const mdates = spec.metricDate ? recs.map((x) => String(x.rec.metric_date ?? "")).filter(Boolean).sort() : [];
  // ช่วงวันที่ของไฟล์รายวัน = ทุกวันที่อยู่ในไฟล์ รวมวันที่ข้ามเพราะยังไม่มีโพสต์ (ไม่งั้น "ขาด 1 พ.ย." ทั้งที่วันนั้นไม่มีโพสต์)
  const dailyDates = spec.metricDate ? [...recs.filter((x) => x.rec.metric_scope === "daily").map((x) => String(x.rec.metric_date ?? "")), ...skippedDays].filter(Boolean).sort() : [];
  const pdates = dailyDates.length ? dailyDates : mdates;
  let info: Plan["info"];
  if (spec.metricDate) {
    const ok = recs.map((x) => x.rec);
    const daily = ok.filter((r) => r.metric_scope === "daily").length, lifetime = ok.filter((r) => r.metric_scope === "lifetime").length;
    info = { metric: { daily, lifetime, posts: new Set(ok.map((r) => `${r.page_id}|${r.post_id}`)).size, from: mdates[0] ?? "", to: mdates[mdates.length - 1] ?? "", order: dateOrder, ambiguous: dateAmbiguous, prePublishZero } };
    if (prePublishZero) warnings.push(`ข้าม ${prePublishZero} แถวที่เป็นวันก่อนเผยแพร่โพสต์และไม่มีสถิติเลย (Facebook ใส่แถวว่างของทุกวันมาในไฟล์) — แถวก่อนวันเผยแพร่ที่มีสถิติจะถูกเก็บไว้`);
    const early = ok.filter((r) => r.metric_scope === "daily" && String(r.metric_date) < String(r.publish_time).slice(0, 10)).length;
    if (early) warnings.push(`${early} แถวมีสถิติก่อนวันเผยแพร่โพสต์ (เช่น โพสต์ตั้งเวลาหรือแก้ไขวันเผยแพร่) เก็บไว้ตามต้นฉบับ`);
    if (lifetime) warnings.push(`${lifetime} แถวมี Date = Lifetime: ใช้วันที่ส่งออก ${ctx.snapshotDate} เป็น metric_date และเป็นยอดสะสม ระบบจะไม่นำไปรวมกับยอดรายวัน`);
    if (daily && lifetime) warnings.push("ไฟล์นี้มีทั้งข้อมูลรายวันและ Lifetime ปนกัน ตรวจว่าเป็นไฟล์ที่ต้องการ");
  }
  const days = spec.dayKey ? recs.map((x) => String(x.rec[spec.dayKey!] ?? "")).filter(Boolean).sort() : [];
  const starts = [...recs.map((x) => String(x.rec.report_start ?? "")).filter(Boolean), ...days].sort();
  const ends = [...recs.map((x) => String(x.rec.report_end ?? "")).filter(Boolean), ...days].sort();
  // คอลัมน์สำคัญ: ไม่มีในไฟล์ หรือมีแต่ว่างทุกแถวที่นำเข้า
  const goodRecs = planned.filter((x) => x.rec && x.status !== "invalid").map((x) => x.rec!);
  const missingCols = spec.fields.filter((f) => f.key in important).flatMap((f) => {
    if (colOf(idx, f) === undefined) return [{ column: f.src, impact: important[f.key], empty: false }];
    if (goodRecs.length && goodRecs.every((r) => String(r[f.key] ?? "").trim() === "")) return [{ column: f.src, impact: important[f.key], empty: true }];
    return [];
  });
  return {
    planned, counts, errors, warnings, missing: missingCols,
    period: { start: starts[0] ?? pdates[0] ?? ctx.reportStart ?? "", end: ends[ends.length - 1] ?? pdates[pdates.length - 1] ?? ctx.reportEnd ?? "" },
    info,
  };
}
