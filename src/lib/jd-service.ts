/**
 * เช็กลิสต์ JD (ระบบทีม เฟส 2, 10/12/2026) — บริการฝั่ง Server
 * สิทธิ์ (ตรวจที่นี่ ไม่พึ่งเมนู):
 * - Super Admin: สร้าง/แก้ JD · นำเข้าข้อ · ผูกคน · ประเมิน ผ่าน / ยังไม่ผ่าน
 * - เจ้าตัว: อ่านของตัวเอง · ส่งหลักฐาน (ติ๊กผ่านเองไม่ได้)
 * - Admin, ตำแหน่ง admin_office และคนอื่น: ไม่เห็น
 */
import { writeAudit } from "./audit";
import { getD1 } from "./d1";
import { notify } from "./notify-service";
import {
  JD_ASSIGNMENT_COLUMNS, JD_ASSIGNMENTS_TAB, JD_ITEM_COLUMNS, JD_ITEMS_TAB, JD_PROGRESS_COLUMNS, JD_PROGRESS_TAB, JD_TEMPLATE_COLUMNS, JD_TEMPLATES_TAB,
} from "./jd-schema";
import {
  activeItems, ASSIGN_STATUS, isMonth, itemTouched, jdTitleKeys, JD_KINDS, lc, monthsLeft, parseImport, progressOf, SEED_ASSIGNMENTS, SEED_TEMPLATES,
  validateEvidence, validateItemText, yes, type Row,
} from "./jd";
import { isSelf, isSuperAdmin, PeopleAccessError, requireSelf, requireSuperAdmin, requireViewPerson } from "./people-guard";
import { POSITION_KEYS, staffNameOf } from "./perf";
import { normRole } from "./roles";
import { atomicWrite, readTabs, toRow, type AtomicOp } from "./sheets";
import { emailOfNick } from "./team-nicknames";
import type { NotifInput } from "./notify";

export class JdError extends Error {
  constructor(public status: number, message: string, public code: string, public fields?: Record<string, string>) { super(message); }
}
type Tab = { headers: string[]; rows: Row[] };
type V = { email: string; role: string };
const isActive = (v: unknown) => ["TRUE", "1", "YES"].includes(String(v ?? "").toUpperCase());
const nowMonth = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 7);
const personHref = (email: string) => `/people/${encodeURIComponent(lc(email))}?tab=jd`;
function guard(fn: () => void) { try { fn(); } catch (e) { if (e instanceof PeopleAccessError) throw new JdError(e.status, e.message, e.code); throw e; } }
const fieldErr = (e: unknown): never => { const x = e as Error & { field?: string }; throw new JdError(422, x.message, "VALIDATION", x.field ? { [x.field]: x.message } : undefined); };

const COLS: Record<string, string[]> = { [JD_TEMPLATES_TAB]: JD_TEMPLATE_COLUMNS, [JD_ITEMS_TAB]: JD_ITEM_COLUMNS, [JD_ASSIGNMENTS_TAB]: JD_ASSIGNMENT_COLUMNS, [JD_PROGRESS_TAB]: JD_PROGRESS_COLUMNS };
async function load(): Promise<Record<string, Tab>> {
  if (!(await getD1())) throw new JdError(409, "เช็กลิสต์ JD ต้องใช้ฐานข้อมูล D1 — ผูก D1 (binding DB) แล้ว Deploy ใหม่", "NO_D1");
  const t = await readTabs([...Object.keys(COLS), "APP_USERS"]);
  for (const [n, h] of Object.entries(COLS)) if (!t[n].headers.length) t[n] = { headers: h, rows: [] };
  return t;
}
const users = (t: Record<string, Tab>) => t.APP_USERS.rows.filter((u) => u.email && isActive(u.active)).map((u) => ({ email: lc(u.email), name: staffNameOf(u), role: normRole(u.role) ?? "" }));
const templateOf = (t: Record<string, Tab>, jdId: string) => t[JD_TEMPLATES_TAB].rows.find((x) => x.jd_id === jdId);
/** JD นี้มีการส่งหลักฐาน/ประเมินแล้วหรือยัง (มี = เปลี่ยนโครงสร้างต้องขึ้น version) */
const jdTouched = (t: Record<string, Tab>, jdId: string) => {
  const ids = new Set(t[JD_ITEMS_TAB].rows.filter((i) => i.jd_id === jdId).map((i) => i.item_id));
  return t[JD_PROGRESS_TAB].rows.some((p) => ids.has(p.item_id) && p.status && p.status !== "not_started");
};
const bumpOp = (t: Record<string, Tab>, tpl: Row, actor: string, now: string): AtomicOp =>
  ({ update: JD_TEMPLATES_TAB, idCol: "jd_id", id: tpl.jd_id, values: toRow(t[JD_TEMPLATES_TAB].headers, { ...tpl, version: String((Number(tpl.version) || 1) + 1), updated_by: actor, updated_at: now }) });
const touchOp = (t: Record<string, Tab>, tpl: Row, actor: string, now: string): AtomicOp =>
  ({ update: JD_TEMPLATES_TAB, idCol: "jd_id", id: tpl.jd_id, values: toRow(t[JD_TEMPLATES_TAB].headers, { ...tpl, updated_by: actor, updated_at: now }) });

// ── หน้า /settings/jd (Super Admin) ──
export async function getJdAdmin(viewer: V) {
  guard(() => requireSuperAdmin(viewer));
  const t = await load(), us = users(t);
  const nameOf = (e: string) => us.find((u) => u.email === lc(e))?.name ?? e;
  return {
    templates: t[JD_TEMPLATES_TAB].rows.filter((x) => x.jd_id).sort((a, b) => a.title.localeCompare(b.title, "th")).map((x) => ({
      jd_id: x.jd_id, title: x.title, kind: x.kind, position_key: x.position_key, version: Number(x.version) || 1, active: yes(x.active), source_link: x.source_link, updated_at: x.updated_at,
      touched: jdTouched(t, x.jd_id),
      items: activeItems(t[JD_ITEMS_TAB].rows, x.jd_id).map((i) => ({ item_id: i.item_id, section: i.section, text: i.text, baseline: yes(i.baseline), sort_order: Number(i.sort_order) || 0, touched: itemTouched(i.item_id, t[JD_PROGRESS_TAB].rows) })),
    })),
    assignments: t[JD_ASSIGNMENTS_TAB].rows.filter((a) => a.assign_id).map((a) => ({ assign_id: a.assign_id, user_email: a.user_email, name: nameOf(a.user_email), jd_id: a.jd_id, target_month: a.target_month, status: a.status })),
    users: us.filter((u) => u.role !== "observer"),
    positions: POSITION_KEYS,
  };
}

export async function saveTemplate(viewer: V, input: Record<string, unknown>) {
  guard(() => requireSuperAdmin(viewer));
  const title = String(input.title ?? "").replace(/\s+/g, " ").trim(), kind = String(input.kind ?? ""), pos = String(input.position_key ?? "").trim(), link = String(input.source_link ?? "").trim();
  const errors: Record<string, string> = {};
  if (!title) errors.title = "ใส่ชื่อ JD"; else if (title.length > 200) errors.title = "ยาวเกิน 200 ตัวอักษร";
  if (!(JD_KINDS as readonly string[]).includes(kind)) errors.kind = "เลือกประเภท";
  if (pos && !POSITION_KEYS.includes(pos)) errors.position_key = "ตำแหน่งไม่ถูกต้อง";
  if (link && !/^https?:\/\//i.test(link)) errors.source_link = "ลิงก์ต้องขึ้นต้นด้วย http(s)://";
  if (Object.keys(errors).length) throw new JdError(422, "ข้อมูลไม่ครบหรือไม่ถูกต้อง", "VALIDATION", errors);
  const t = await load(), id = String(input.jd_id ?? ""), now = new Date().toISOString(), actor = lc(viewer.email);
  const prev = id ? templateOf(t, id) : undefined;
  if (id && !prev) throw new JdError(404, "ไม่พบ JD นี้", "NOT_FOUND");
  if (t[JD_TEMPLATES_TAB].rows.some((x) => x.jd_id !== id && lc(x.title) === lc(title))) throw new JdError(409, "มี JD ชื่อนี้แล้ว", "DUPLICATE", { title: "ชื่อซ้ำ" });
  const rec: Row = { ...Object.fromEntries(JD_TEMPLATE_COLUMNS.map((c) => [c, ""])), ...(prev ?? {}), jd_id: prev?.jd_id ?? crypto.randomUUID(), title, kind, position_key: pos, source_link: link,
    version: prev?.version || "1", active: input.active === false ? "n" : "y", updated_by: actor, updated_at: now };
  await atomicWrite([prev ? { update: JD_TEMPLATES_TAB, idCol: "jd_id", id: rec.jd_id, values: toRow(t[JD_TEMPLATES_TAB].headers, rec) } : { insert: JD_TEMPLATES_TAB, rows: [toRow(t[JD_TEMPLATES_TAB].headers, rec)] }]);
  await writeAudit(actor, prev ? "jd_template_update" : "jd_template_create", "jd_template", rec.jd_id, prev ? `แก้ JD ${prev.title} → ${title} (${kind}${rec.active === "n" ? " · ปิดใช้" : ""})` : `สร้าง JD ${title} (${kind})`);
  return { jd_id: rec.jd_id };
}

/** นำเข้าข้อจากข้อความ (ต่อท้ายข้อที่มีอยู่) · baselineSections = ชื่อ section ที่ทุกข้อเป็น baseline */
export async function importItems(viewer: V, jdId: string, text: string, baselineSections: unknown) {
  guard(() => requireSuperAdmin(viewer));
  const sections = parseImport(text);
  const count = sections.reduce((n, s) => n + s.items.length, 0);
  if (!count) throw new JdError(422, "ไม่พบข้อในข้อความ (บรรทัดละข้อ · บรรทัดขึ้นต้นด้วย # = section)", "VALIDATION", { text: "ไม่มีข้อ" });
  if (count > 500) throw new JdError(422, "นำเข้าได้ครั้งละไม่เกิน 500 ข้อ", "VALIDATION", { text: "มากเกินไป" });
  for (const s of sections) for (const i of s.items) if (i.length > 1000) throw new JdError(422, `ข้อยาวเกิน 1,000 ตัวอักษร: ${i.slice(0, 40)}…`, "VALIDATION", { text: "ยาวเกิน" });
  const base = new Set((Array.isArray(baselineSections) ? baselineSections : []).map((x) => String(x)));
  const t = await load(), tpl = templateOf(t, jdId);
  if (!tpl) throw new JdError(404, "ไม่พบ JD นี้", "NOT_FOUND");
  const now = new Date().toISOString(), actor = lc(viewer.email);
  let order = Math.max(0, ...activeItems(t[JD_ITEMS_TAB].rows, jdId).map((i) => Number(i.sort_order) || 0));
  const rows = sections.flatMap((s) => s.items.map((text) => ({ item_id: crypto.randomUUID(), jd_id: jdId, section: s.section, text, sort_order: String(++order), baseline: base.has(s.section) ? "y" : "n", active: "y", prev_item_id: "" })));
  await atomicWrite([{ insert: JD_ITEMS_TAB, rows: rows.map((r) => toRow(t[JD_ITEMS_TAB].headers, r)) }, jdTouched(t, jdId) ? bumpOp(t, tpl, actor, now) : touchOp(t, tpl, actor, now)]);
  await writeAudit(actor, "jd_import", "jd_template", jdId, `นำเข้า ${rows.length} ข้อ (${sections.length} section · baseline ${rows.filter((r) => r.baseline === "y").length}) เข้า ${tpl.title}`);
  return { added: rows.length, sections: sections.map((s) => ({ section: s.section, items: s.items.length, baseline: base.has(s.section) })) };
}

/** เพิ่ม/แก้ข้อเดียว · ข้อที่มีการส่งหลักฐาน/ประเมินแล้ว = สร้างข้อใหม่ (ชี้กลับข้อเดิม) + ขึ้น version · ข้อเดิมยังอยู่ (active = n) */
export async function saveItem(viewer: V, input: Record<string, unknown>) {
  guard(() => requireSuperAdmin(viewer));
  let text: string; try { text = validateItemText(input.text); } catch (e) { return fieldErr(e); }
  const t = await load(), itemId = String(input.item_id ?? ""), jdId = String(input.jd_id ?? "");
  const prev = itemId ? t[JD_ITEMS_TAB].rows.find((i) => i.item_id === itemId && yes(i.active)) : undefined;
  if (itemId && !prev) throw new JdError(404, "ไม่พบข้อนี้ (อาจถูกแก้ไปแล้ว) กรุณาโหลดใหม่", "NOT_FOUND");
  const tpl = templateOf(t, prev?.jd_id ?? jdId);
  if (!tpl) throw new JdError(404, "ไม่พบ JD นี้", "NOT_FOUND");
  const section = String(input.section ?? prev?.section ?? "").replace(/\s+/g, " ").trim().slice(0, 200), baseline = input.baseline === undefined ? yes(prev?.baseline) : input.baseline === true || yes(input.baseline);
  const now = new Date().toISOString(), actor = lc(viewer.email), H = t[JD_ITEMS_TAB].headers;
  if (prev && prev.text === text && prev.section === section && yes(prev.baseline) === baseline) return { item_id: prev.item_id, versioned: false };
  const order = prev?.sort_order ?? String(Math.max(0, ...activeItems(t[JD_ITEMS_TAB].rows, tpl.jd_id).map((i) => Number(i.sort_order) || 0)) + 1);
  const versioned = !!prev && itemTouched(prev.item_id, t[JD_PROGRESS_TAB].rows);
  const fresh = { item_id: crypto.randomUUID(), jd_id: tpl.jd_id, section, text, sort_order: order, baseline: baseline ? "y" : "n", active: "y", prev_item_id: versioned ? prev!.item_id : "" };
  const ops: AtomicOp[] = versioned
    ? [{ update: JD_ITEMS_TAB, idCol: "item_id", id: prev!.item_id, values: toRow(H, { ...prev!, active: "n" }) }, { insert: JD_ITEMS_TAB, rows: [toRow(H, fresh)] }, bumpOp(t, tpl, actor, now)]
    : prev ? [{ update: JD_ITEMS_TAB, idCol: "item_id", id: prev.item_id, values: toRow(H, { ...prev, section, text, baseline: fresh.baseline }) }, touchOp(t, tpl, actor, now)]
      : [{ insert: JD_ITEMS_TAB, rows: [toRow(H, fresh)] }, jdTouched(t, tpl.jd_id) ? bumpOp(t, tpl, actor, now) : touchOp(t, tpl, actor, now)];
  await atomicWrite(ops);
  const id = versioned || !prev ? fresh.item_id : prev.item_id;
  await writeAudit(actor, prev ? (versioned ? "jd_item_version" : "jd_item_update") : "jd_item_create", "jd_item", id,
    (prev ? `${tpl.title}: "${prev.text}" → "${text}"${versioned ? ` (ขึ้นฉบับ ${(Number(tpl.version) || 1) + 1} · ข้อเดิมเก็บไว้)` : ""}` : `${tpl.title}: เพิ่มข้อ "${text}"`).slice(0, 900));
  return { item_id: id, versioned };
}

/** เอาข้อออก: ปิดใช้ (active = n) ไม่ลบ · มีการประเมินแล้ว = ขึ้น version */
export async function removeItem(viewer: V, itemId: string) {
  guard(() => requireSuperAdmin(viewer));
  const t = await load(), it = t[JD_ITEMS_TAB].rows.find((i) => i.item_id === itemId && yes(i.active));
  if (!it) throw new JdError(404, "ไม่พบข้อนี้", "NOT_FOUND");
  const tpl = templateOf(t, it.jd_id)!, now = new Date().toISOString(), actor = lc(viewer.email);
  await atomicWrite([{ update: JD_ITEMS_TAB, idCol: "item_id", id: itemId, values: toRow(t[JD_ITEMS_TAB].headers, { ...it, active: "n" }) }, jdTouched(t, it.jd_id) ? bumpOp(t, tpl, actor, now) : touchOp(t, tpl, actor, now)]);
  await writeAudit(actor, "jd_item_remove", "jd_item", itemId, `${tpl.title}: เอาข้อ "${it.text}" ออก`.slice(0, 900));
  return { removed: itemId };
}

/** ผูก JD กับคน (คนเดียวผูกได้หลาย JD · JD เดียวกันกับคนเดิมซ้ำไม่ได้ ถ้ายังไม่ปิด) */
export async function assign(viewer: V, userRaw: string, jdId: string, targetMonth: string) {
  guard(() => requireSuperAdmin(viewer));
  const user = lc(userRaw), tm = String(targetMonth ?? "").trim();
  if (tm && !isMonth(tm)) throw new JdError(422, "เดือนเป้าหมายไม่ถูกต้อง (YYYY-MM)", "VALIDATION", { target_month: "เดือนไม่ถูกต้อง" });
  const t = await load();
  if (!users(t).some((u) => u.email === user)) throw new JdError(404, "ไม่พบผู้ใช้นี้", "NOT_FOUND", { user_email: "ไม่พบ" });
  const tpl = templateOf(t, jdId); if (!tpl) throw new JdError(404, "ไม่พบ JD นี้", "NOT_FOUND");
  if (t[JD_ASSIGNMENTS_TAB].rows.some((a) => lc(a.user_email) === user && a.jd_id === jdId && a.status !== "closed")) throw new JdError(409, "ผูก JD นี้กับคนนี้แล้ว", "DUPLICATE");
  const rec = { assign_id: crypto.randomUUID(), user_email: user, jd_id: jdId, target_month: tm, status: "in_progress", created_by: lc(viewer.email), created_at: new Date().toISOString() };
  await atomicWrite([{ insert: JD_ASSIGNMENTS_TAB, rows: [toRow(t[JD_ASSIGNMENTS_TAB].headers, rec)] }]);
  await writeAudit(viewer.email, "jd_assign", "jd_assignment", rec.assign_id, `ผูก ${tpl.title} กับ ${user}${tm ? ` · เป้าหมาย ${tm}` : ""}`);
  return { assign_id: rec.assign_id };
}

export async function updateAssignment(viewer: V, assignId: string, input: { status?: unknown; target_month?: unknown }) {
  guard(() => requireSuperAdmin(viewer));
  const t = await load(), a = t[JD_ASSIGNMENTS_TAB].rows.find((x) => x.assign_id === assignId);
  if (!a) throw new JdError(404, "ไม่พบการผูก JD นี้", "NOT_FOUND");
  const status = input.status === undefined ? a.status : String(input.status), tm = input.target_month === undefined ? a.target_month : String(input.target_month).trim();
  if (!(ASSIGN_STATUS as readonly string[]).includes(status)) throw new JdError(422, "สถานะไม่ถูกต้อง", "VALIDATION");
  if (tm && !isMonth(tm)) throw new JdError(422, "เดือนเป้าหมายไม่ถูกต้อง", "VALIDATION", { target_month: "เดือนไม่ถูกต้อง" });
  await atomicWrite([{ update: JD_ASSIGNMENTS_TAB, idCol: "assign_id", id: assignId, values: toRow(t[JD_ASSIGNMENTS_TAB].headers, { ...a, status, target_month: tm }) }]);
  await writeAudit(viewer.email, "jd_assign_update", "jd_assignment", assignId, `${a.user_email} ${templateOf(t, a.jd_id)?.title ?? a.jd_id}: ${a.status}/${a.target_month || "-"} → ${status}/${tm || "-"}`);
  return { assign_id: assignId, status, target_month: tm };
}

// ── รายคน (แท็บ JD ในหน้าบุคคล + 1:1) ──
function personJdFrom(t: Record<string, Tab>, target: string) {
  const now = nowMonth();
  return t[JD_ASSIGNMENTS_TAB].rows.filter((a) => a.assign_id && lc(a.user_email) === target).map((a) => {
    const tpl = templateOf(t, a.jd_id);
    const p = progressOf(a.assign_id, a.jd_id, t[JD_ITEMS_TAB].rows, t[JD_PROGRESS_TAB].rows);
    return { assign_id: a.assign_id, jd_id: a.jd_id, title: tpl?.title ?? "(JD ถูกลบ)", kind: tpl?.kind ?? "", version: Number(tpl?.version) || 1, source_link: tpl?.source_link ?? "",
      target_month: a.target_month, months_left: monthsLeft(a.target_month, now), status: a.status, ...p };
  }).sort((a, b) => Number(a.status === "closed") - Number(b.status === "closed") || a.title.localeCompare(b.title, "th"));
}
export async function personJd(viewer: V, targetRaw: string) {
  const target = lc(targetRaw);
  guard(() => requireViewPerson(viewer, target));
  const t = await load();
  return { canAssess: isSuperAdmin(viewer), isSelf: isSelf(viewer, target), month: nowMonth(), assignments: personJdFrom(t, target) };
}
/** สำหรับ 1:1 (ผู้เรียกตรวจสิทธิ์แล้ว): ข้อที่ยังไม่ผ่านของ JD ที่กำลังประเมิน */
export async function pendingJdItems(email: string) {
  if (!(await getD1())) return [];
  const t = await load();
  return personJdFrom(t, lc(email)).filter((a) => a.status === "in_progress").map((a) => ({ assign_id: a.assign_id, title: a.title, passed: a.passed, total: a.total, baselineOk: a.baselineOk,
    items: a.items.filter((i) => i.status !== "passed").map((i) => ({ item_id: i.item_id, section: i.section, text: i.text, baseline: i.baseline, status: i.status, evidence: i.evidence })) })).filter((a) => a.total > 0);
}
/** % ความคืบหน้ารวมของคน (JD ที่กำลังประเมิน) — ไม่มี = null */
export function jdPctOf(t: Record<string, Tab>, email: string): number | null {
  const list = personJdFrom(t, lc(email)).filter((a) => a.status === "in_progress" && a.total > 0);
  const total = list.reduce((n, a) => n + a.total, 0);
  return total ? Math.round((list.reduce((n, a) => n + a.passed, 0) / total) * 100) : null;
}
export async function jdPctAll(): Promise<Map<string, number | null>> {
  const out = new Map<string, number | null>();
  try { if (!(await getD1())) return out; const t = await load(); for (const e of new Set(t[JD_ASSIGNMENTS_TAB].rows.map((a) => lc(a.user_email)))) out.set(e, jdPctOf(t, e)); } catch { /* ยังไม่มีตาราง */ }
  return out;
}

const findCell = (t: Record<string, Tab>, assignId: string, itemId: string) => {
  const a = t[JD_ASSIGNMENTS_TAB].rows.find((x) => x.assign_id === assignId);
  const it = a ? t[JD_ITEMS_TAB].rows.find((i) => i.item_id === itemId && i.jd_id === a.jd_id && yes(i.active)) : undefined;
  return { a, it, p: t[JD_PROGRESS_TAB].rows.find((x) => x.assign_id === assignId && x.item_id === itemId) };
};
const upsert = (t: Record<string, Tab>, p: Row | undefined, rec: Row): AtomicOp => (p ? { update: JD_PROGRESS_TAB, idCol: "progress_id", id: p.progress_id, values: toRow(t[JD_PROGRESS_TAB].headers, rec) } : { insert: JD_PROGRESS_TAB, rows: [toRow(t[JD_PROGRESS_TAB].headers, rec)] });

/** พนักงานส่งหลักฐาน (ข้อความหรือลิงก์) → submitted · แจ้ง Super Admin · ข้อที่ผ่านแล้วส่งซ้ำไม่ได้ */
export async function submitEvidence(viewer: V, assignId: string, itemId: string, evidenceRaw: unknown) {
  let evidence: string; try { evidence = validateEvidence(evidenceRaw); } catch (e) { return fieldErr(e); }
  const t = await load(), { a, it, p } = findCell(t, assignId, itemId);
  if (!a || !it || !(isSuperAdmin(viewer) || isSelf(viewer, a.user_email))) throw new JdError(404, "ไม่พบข้อนี้", "NOT_FOUND");
  guard(() => requireSelf(viewer, a.user_email)); // ส่งหลักฐานได้เฉพาะเจ้าตัว
  if (a.status !== "in_progress") throw new JdError(409, "JD นี้ปิดการประเมินแล้ว", "CLOSED");
  const cur = progressOf(assignId, a.jd_id, t[JD_ITEMS_TAB].rows, t[JD_PROGRESS_TAB].rows).items.find((x) => x.item_id === itemId);
  if (cur?.status === "passed") throw new JdError(409, "ข้อนี้ผ่านแล้ว", "ALREADY_PASSED");
  const now = new Date().toISOString(), me = lc(viewer.email);
  const rec: Row = { ...Object.fromEntries(JD_PROGRESS_COLUMNS.map((c) => [c, ""])), ...(p ?? {}), progress_id: p?.progress_id ?? crypto.randomUUID(), assign_id: assignId, item_id: itemId, status: "submitted", evidence, submitted_by: me, submitted_at: now };
  await atomicWrite([upsert(t, p, rec)]);
  await writeAudit(me, "jd_submit", "jd_progress", rec.progress_id, `ส่งหลักฐาน "${it.text}"`.slice(0, 900));
  const tpl = templateOf(t, a.jd_id), name = users(t).find((u) => u.email === me)?.name ?? me;
  const supers = users(t).filter((u) => u.role === "super_admin").map((u) => u.email);
  await notify(supers.map((to): NotifInput => ({ to, kind: "jd", title: `${name} ส่งหลักฐาน JD: ${it.text}`.slice(0, 300), body: tpl?.title ?? "", href: personHref(me), ref_type: "jd_progress", ref_id: rec.progress_id })), me);
  return { status: "submitted" };
}

/** Super Admin ประเมิน ผ่าน / ยังไม่ผ่าน (ไม่ต้องรอพนักงานส่ง ทำระหว่าง 1:1 ได้) · แจ้งพนักงาน */
export async function assess(viewer: V, assignId: string, itemId: string, result: string, noteRaw: unknown) {
  guard(() => requireSuperAdmin(viewer));
  if (result !== "passed" && result !== "not_yet") throw new JdError(422, "เลือก ผ่าน หรือ ยังไม่ผ่าน", "VALIDATION");
  const note = String(noteRaw ?? "").replace(/\r\n?/g, "\n").trim();
  if (note.length > 1000) throw new JdError(422, "หมายเหตุยาวเกิน 1,000 ตัวอักษร", "VALIDATION", { note: "ยาวเกิน" });
  const t = await load(), { a, it, p } = findCell(t, assignId, itemId);
  if (!a || !it) throw new JdError(404, "ไม่พบข้อนี้ (อาจถูกแก้ไปแล้ว) กรุณาโหลดใหม่", "NOT_FOUND");
  const now = new Date().toISOString(), me = lc(viewer.email);
  const rec: Row = { ...Object.fromEntries(JD_PROGRESS_COLUMNS.map((c) => [c, ""])), ...(p ?? {}), progress_id: p?.progress_id ?? crypto.randomUUID(), assign_id: assignId, item_id: itemId, status: result, assessed_by: me, assessed_at: now, note };
  await atomicWrite([upsert(t, p, rec)]);
  await writeAudit(me, "jd_assess", "jd_progress", rec.progress_id, `${a.user_email} "${it.text}": ${p?.status || "not_started"} → ${result}${note ? ` · ${note}` : ""}`.slice(0, 900));
  await notify([{ to: lc(a.user_email), kind: "jd", title: `JD: ${result === "passed" ? "ผ่าน" : "ยังไม่ผ่าน"} — ${it.text}`.slice(0, 300), body: note.slice(0, 500), href: personHref(a.user_email), ref_type: "jd_progress", ref_id: rec.progress_id }], me);
  return { status: result };
}

// ── ข้อมูลตั้งต้น ──
/** สร้าง JD เปล่าตามชื่อ + ผูกคนตามตาราง (ทำซ้ำได้: ข้ามที่มีอยู่แล้ว) */
export async function seedDefaults(viewer: V) {
  guard(() => requireSuperAdmin(viewer));
  const t = await load(), now = new Date().toISOString(), actor = lc(viewer.email), us = new Set(users(t).map((u) => u.email));
  const byTitle = new Map(t[JD_TEMPLATES_TAB].rows.filter((x) => x.jd_id).map((x) => [lc(x.title), x.jd_id]));
  const newT: Row[] = [];
  // JD ที่สร้างไว้แล้วด้วยชื่อเก่า (ก่อนเติมวงเล็บ 11/12/2026) ถือว่าเป็น JD เดียวกัน — ไม่สร้างซ้ำ และไม่แก้ชื่อในข้อมูลเดิม
  for (const s of SEED_TEMPLATES) { const hit = jdTitleKeys(s.title).find((k) => byTitle.has(k)); if (hit && hit !== lc(s.title)) byTitle.set(lc(s.title), byTitle.get(hit)!); }
  for (const s of SEED_TEMPLATES) if (!byTitle.has(lc(s.title))) { const r = { jd_id: crypto.randomUUID(), title: s.title, kind: s.kind, position_key: s.position_key, version: "1", active: "y", source_link: "", updated_by: actor, updated_at: now }; newT.push(r); byTitle.set(lc(s.title), r.jd_id); }
  const newA: Row[] = [], skipped: string[] = [];
  for (const s of SEED_ASSIGNMENTS) {
    const email = emailOfNick(s.nick), jdId = byTitle.get(lc(s.title))!;
    if (!email || !us.has(email)) { skipped.push(`${s.nick} (ไม่พบผู้ใช้)`); continue; }
    if ([...t[JD_ASSIGNMENTS_TAB].rows, ...newA].some((a) => lc(a.user_email) === email && a.jd_id === jdId && a.status !== "closed")) continue;
    newA.push({ assign_id: crypto.randomUUID(), user_email: email, jd_id: jdId, target_month: s.target_month, status: "in_progress", created_by: actor, created_at: now });
  }
  const ops: AtomicOp[] = [];
  if (newT.length) ops.push({ insert: JD_TEMPLATES_TAB, rows: newT.map((r) => toRow(t[JD_TEMPLATES_TAB].headers, r)) });
  if (newA.length) ops.push({ insert: JD_ASSIGNMENTS_TAB, rows: newA.map((r) => toRow(t[JD_ASSIGNMENTS_TAB].headers, r)) });
  if (ops.length) { await atomicWrite(ops); await writeAudit(actor, "jd_seed", "jd_template", "seed", `ข้อมูลตั้งต้น JD: สร้าง ${newT.length} ชุด · ผูก ${newA.length} รายการ${skipped.length ? ` · ข้าม ${skipped.join(", ")}` : ""}`); }
  return { templates: newT.length, assignments: newA.length, skipped };
}

// ── ใส่ JD ทีม Fact digital จาก seed/jd/*.md (12/12/2026) ──
export type FactSeedRow = { jd_key: string; title: string; action: "created" | "filled" | "replaced" | "skipped"; reason: string; total: number; baseline: number; people: string[]; newAssignments: string[] };
/**
 * ใส่ JD ตามไฟล์ seed/jd (ใช้ตัว parse เดียวกับปุ่มนำเข้า) + ผูกคนตามตาราง — ทำซ้ำได้ (กติกาดู jd-seed.ts)
 * dryRun = แสดงผลที่จะเกิดโดยไม่เขียน · ทุกการเขียนเรียก writeAudit (ผู้กด = Super Admin)
 */
export async function seedFactDigitalJd(viewer: V, opts: { dryRun?: boolean } = {}) {
  guard(() => requireSuperAdmin(viewer));
  const { seedDocsParsed, SEED_TITLE_ALIASES, REPLACE_LEGACY, SEED_JD_ASSIGNMENTS, beMonthToCe } = await import("./jd-seed");
  const t = await load(), now = new Date().toISOString(), actor = lc(viewer.email);
  const TT = t[JD_TEMPLATES_TAB], TI = t[JD_ITEMS_TAB], TA = t[JD_ASSIGNMENTS_TAB];
  const docs = seedDocsParsed();

  // 1) หาอีเมลจากชื่อเล่นใน APP_USERS — ไม่เจอ/เจอหลายคน = หยุดก่อนเขียนอะไร
  const active = t.APP_USERS.rows.filter((u) => u.email && isActive(u.active));
  const emailByNick = new Map<string, string>(), problems: string[] = [];
  for (const nick of new Set(SEED_JD_ASSIGNMENTS.map((a) => a.nick))) {
    const mapped = emailOfNick(nick);
    const hits = [...new Set(active.filter((u) => lc(u.email) === mapped || lc(u.display_name) === lc(nick)).map((u) => lc(u.email)))];
    if (hits.length === 1) emailByNick.set(nick, hits[0]);
    else problems.push(hits.length ? `${nick}: เจอ ${hits.length} คน (${hits.join(", ")})` : `${nick}: ไม่พบใน APP_USERS`);
  }
  if (problems.length) throw new JdError(409, `หาผู้ใช้จากชื่อเล่นไม่ได้ — ยังไม่ได้เขียนอะไร: ${problems.join(" · ")}`, "USER_MATCH");
  for (const a of SEED_JD_ASSIGNMENTS) if (!docs.some((d) => d.jd_key === a.jd_key)) throw new JdError(500, `ตารางผูกคนอ้าง JD ที่ไม่มีไฟล์: ${a.jd_key}`, "SEED_CONFIG");

  // 2) วางแผนทีละ JD
  const ops: AtomicOp[] = [], audits: [string, string, string, string][] = [], report: FactSeedRow[] = [];
  const claimed = new Set<string>();
  const findTpl = (d: (typeof docs)[number]) => {
    for (const name of [d.title, ...(SEED_TITLE_ALIASES[d.jd_key] ?? [])]) {
      const hit = TT.rows.find((x) => x.jd_id && lc(x.title) === lc(name) && !claimed.has(x.jd_id));
      if (hit) return hit;
    }
    return undefined;
  };
  const jdIdByKey = new Map<string, string>();
  for (const d of docs) {
    let tpl = findTpl(d);
    const items = tpl ? activeItems(TI.rows, tpl.jd_id) : [];
    const touched = tpl ? jdTouched(t, tpl.jd_id) : false;
    const legacy = REPLACE_LEGACY[d.jd_key];
    const isLegacy = (legacy ?? []).some((set) => items.length === set.length && items.every((i) => set.includes(i.text)));
    const row: FactSeedRow = { jd_key: d.jd_key, title: d.title, action: "skipped", reason: "", total: d.total, baseline: d.baseline, people: [], newAssignments: [] };
    const clash = TT.rows.find((x) => x.jd_id && x.jd_id !== tpl?.jd_id && lc(x.title) === lc(d.title));
    let action: FactSeedRow["action"];
    if (!tpl) action = "created";
    else if (!items.length) action = "filled";
    else if (isLegacy && !touched) action = "replaced";
    else action = "skipped";
    if (action !== "skipped" && action !== "created" && clash) { action = "skipped"; row.reason = `มี JD ชื่อ "${d.title}" อีกชุดอยู่แล้ว`; }

    if (action === "skipped") {
      if (!row.reason) row.reason = touched ? "มีข้อและมีการประเมินแล้ว — ไม่ทับ" : `มีข้ออยู่แล้ว ${items.length} ข้อ`;
      if (tpl) { claimed.add(tpl.jd_id); jdIdByKey.set(d.jd_key, tpl.jd_id); row.title = tpl.title; row.total = items.length; row.baseline = items.filter((i) => yes(i.baseline)).length; }
    } else {
      const rec: Row = { ...Object.fromEntries(JD_TEMPLATE_COLUMNS.map((c) => [c, ""])), ...(tpl ?? {}), jd_id: tpl?.jd_id ?? crypto.randomUUID(), title: d.title, kind: d.kind, position_key: d.position_key,
        source_link: d.source_link, version: tpl?.version || "1", active: "y", updated_by: actor, updated_at: now };
      ops.push(tpl ? { update: JD_TEMPLATES_TAB, idCol: "jd_id", id: rec.jd_id, values: toRow(TT.headers, rec) } : { insert: JD_TEMPLATES_TAB, rows: [toRow(TT.headers, rec)] });
      if (action === "replaced") for (const i of items) ops.push({ update: JD_ITEMS_TAB, idCol: "item_id", id: i.item_id, values: toRow(TI.headers, { ...i, active: "n" }) });
      let order = action === "filled" || action === "created" ? 0 : Math.max(0, ...items.map((i) => Number(i.sort_order) || 0));
      const rows = d.sections.flatMap((s) => s.items.map((text) => ({ item_id: crypto.randomUUID(), jd_id: rec.jd_id, section: s.section, text, sort_order: String(++order), baseline: s.baseline ? "y" : "n", active: "y", prev_item_id: "" })));
      ops.push({ insert: JD_ITEMS_TAB, rows: rows.map((r) => toRow(TI.headers, r)) });
      const renamed = tpl && tpl.title !== d.title ? ` (เปลี่ยนชื่อจาก ${tpl.title})` : "";
      row.reason = action === "created" ? "สร้างใหม่" : action === "filled" ? `เติมข้อเข้า JD เดิม${renamed}` : `แทนข้อเดิม ${items.length} ข้อ (ปิดใช้ ไม่ลบ)`;
      audits.push([action === "created" ? "jd_template_create" : "jd_template_update", "jd_template", rec.jd_id,
        `ใส่ JD ทีม Fact digital: ${d.title}${renamed} · ${action === "created" ? "สร้างใหม่" : action === "filled" ? "เติมข้อ" : `แทนข้อเดิม ${items.length} ข้อ`} · ${d.total} ข้อ (baseline ${d.baseline}) · ${d.kind}${d.position_key ? ` · ${d.position_key}` : ""}`]);
      audits.push(["jd_import", "jd_template", rec.jd_id, `นำเข้า ${rows.length} ข้อ (${d.sections.length} section · baseline ${d.baseline}) เข้า ${d.title} จาก seed/jd/${d.jd_key}.md`]);
      claimed.add(rec.jd_id); jdIdByKey.set(d.jd_key, rec.jd_id);
    }
    row.action = action;
    report.push(row);
  }

  // 3) ผูกคน
  const newA: Row[] = [];
  for (const a of SEED_JD_ASSIGNMENTS) {
    const email = emailByNick.get(a.nick)!, jdId = jdIdByKey.get(a.jd_key)!, tm = beMonthToCe(a.target_month_be), r = report.find((x) => x.jd_key === a.jd_key)!;
    r.people.push(a.nick);
    if ([...TA.rows, ...newA].some((x) => lc(x.user_email) === email && x.jd_id === jdId && x.status !== "closed")) continue;
    const rec = { assign_id: crypto.randomUUID(), user_email: email, jd_id: jdId, target_month: tm, status: "in_progress", created_by: actor, created_at: now };
    newA.push(rec); r.newAssignments.push(a.nick);
    audits.push(["jd_assign", "jd_assignment", rec.assign_id, `ผูก ${r.title} กับ ${email}${tm ? ` · เป้าหมาย ${tm}` : ""} (ใส่ JD ทีม Fact digital)`]);
  }
  if (newA.length) ops.push({ insert: JD_ASSIGNMENTS_TAB, rows: newA.map((r) => toRow(TA.headers, r)) });

  const summary = { dryRun: !!opts.dryRun, rows: report, totals: { total: report.reduce((n, r) => n + r.total, 0), baseline: report.reduce((n, r) => n + r.baseline, 0), people: report.reduce((n, r) => n + r.people.length, 0), newAssignments: newA.length, written: report.filter((r) => r.action !== "skipped").length } };
  if (opts.dryRun || !ops.length) return summary;
  await atomicWrite(ops);
  for (const [action, type, id, text] of audits) await writeAudit(actor, action, type, id, text.slice(0, 900));
  return summary;
}
