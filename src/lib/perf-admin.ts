/**
 * ตัวชี้วัด Admin office (2/12/2026) — ฟังก์ชันล้วน ๆ ไม่แตะฐานข้อมูล (ทดสอบง่าย)
 * คิดเป็น "ทั้งออฟฟิศ": ทุกคนที่มีตำแหน่ง Admin office ได้ตัวเลขชุดเดียวกัน
 *
 * รหัสรายการ (ref) ใน ADMIN_FOLLOW_LOG:
 *   dunning  → `${root_id}|${due_date}`             (สายเอกสาร + วันครบกำหนดของใบล่าสุด)
 *   customer → wait_id                              (ช่วงรอลูกค้าของการ์ด Content)
 *   team     → `lead|${id}|${due}` · `developer|…` · `home_builder|…` · `content|${card_id}|${เวลาที่เข้าขั้น}`
 */
import { AUTO_STATUS, bkkDay } from "./developers";
import { payableOf, round2 } from "./account";
import { addWorkdays, isWorkday, waitSummary, type WaitRow } from "./workdays";

type Row = Record<string, string>;
export type AdminInput = {
  month: string; today: string; holidays: ReadonlySet<string>;
  docs: Row[]; payments: Row[]; cards: Row[]; waits: Row[]; history: Row[]; members?: Row[];
  leads: Row[]; devs: Row[]; followups: Row[]; logs: Row[];
  meetingTasks?: Row[]; // งานจากบันทึกประชุม (meetingTaskRows) — เลยกำหนดแล้วยังไม่เสร็จ = งานที่ต้องตาม (8/12/2026)
  agreements?: Row[]; // ข้อตกลง 1:1 ที่ติ๊ก share_to_team (sharedAgreementRows) — แสดงแค่เนื้องาน + วันเสร็จ ไม่บอกว่ามาจาก 1:1 (10/12/2026)
};
export type AdminResult = { actuals: Record<string, number | null>; detail: Record<string, string> };

const DOC_ORDER = ["quotation", "billing", "invoice", "receipt"];
/** ขั้นของบอร์ด Content ที่ไม่วัดการค้าง (รอนานโดยออกแบบ) + CONTENT PLANS (ผู้ใช้กำหนด 2/12/2026: ยังไม่นับเวลา) */
export const TEAM_FREE_STAGES = new Set(["IDEA", "CONTENT PLANS", "SCHEDULED", "PUBLISHED", "รอครบเพื่อทำรายงาน", "ส่งให้ลูกค้าแล้ว"]);
const STALE_DAYS = 3, CUSTOMER_DAYS = 3, FOLLOW_DAYS = 1;
const LEAD_TERMINAL: Record<string, string[]> = { sell_status: ["ขายแล้ว", "ยกเลิก", "บ้านไม่พร้อมขาย"], call_status: ["ซื้อสำเร็จ", "ไม่สนใจ", "กู้ไม่ผ่าน", "ยกเลิก"] };
const REPORT_OPEN = new Set(["รอครบเพื่อทำรายงาน", "กำลังทำรายงาน", "รายงานเสร็จแล้ว"]);
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);
const nextDay = (d: string) => { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
const monthEnd = (m: string) => { const x = new Date(m + "-01T00:00:00Z"); x.setUTCMonth(x.getUTCMonth() + 1); x.setUTCDate(0); return x.toISOString().slice(0, 10); };
/** วันทำการแรกตั้งแต่วันนี้ (วันนี้เป็นวันทำการ = วันนี้ · อาทิตย์/วันหยุด = วันทำการถัดไป) */
const firstWorkday = (d: string, hol: ReadonlySet<string>) => (isWorkday(d, hol) ? d : addWorkdays(d, 1, hol));
const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null);

/** วันแรกที่การ์ดถือว่า "ค้างขั้น" = วันถัดจากวันทำการ (ที่ไม่ได้รอลูกค้า) วันที่ 4 นับจากวันเข้าขั้น */
export function staleDayOf(start: string, waited: ReadonlySet<string>, hol: ReadonlySet<string>): string {
  let d = start, n = 0;
  for (let i = 0; i < 400; i++) { if (isWorkday(d, hol) && !waited.has(d)) n++; d = nextDay(d); if (n > STALE_DAYS) return d; }
  return d;
}

/** ประวัติการตาม: ref → วันที่กดครั้งแรก / ครั้งล่าสุด */
function logIndex(logs: Row[], kind: string) {
  const first = new Map<string, Row>(), last = new Map<string, Row>();
  for (const l of logs) {
    if (l.kind !== kind || !l.ref || !l.done_day) continue;
    const f = first.get(l.ref); if (!f || l.done_day < f.done_day) first.set(l.ref, l);
    const z = last.get(l.ref); if (!z || String(l.done_at) > String(z.done_at)) last.set(l.ref, l);
  }
  return { first, last };
}

// ── ข้อมูลกลางที่ทั้งตัวคำนวณรายเดือนและหน้า "งานต้องตาม" ใช้ ──

/** สายเอกสารที่ต้องเก็บเงิน: ใบล่าสุด (ไม่ยกเลิก ไม่ใช่ใบเสร็จ) ที่มีวันครบกำหนด · ใบเสนอราคานับเมื่อลูกค้าตกลงแล้ว · ใบวางบิล/แจ้งหนี้ไม่นับแบบร่าง */
export function billChains(docs: Row[], payments: Row[]) {
  const chains = new Map<string, Row[]>();
  for (const d of docs) if (d.doc_id && d.status !== "cancelled" && d.doc_type !== "receipt") { const k = d.root_id || d.doc_id; (chains.get(k) ?? chains.set(k, []).get(k)!).push(d); }
  const paysOf = new Map<string, Row[]>();
  for (const p of payments) if (p.payment_id) { const k = p.root_id || p.doc_id; (paysOf.get(k) ?? paysOf.set(k, []).get(k)!).push(p); }
  const out: { root: string; doc: Row; due: string; payable: number; pays: Row[] }[] = [];
  for (const [root, ds] of chains) {
    const doc = [...ds].sort((a, b) => DOC_ORDER.indexOf(b.doc_type) - DOC_ORDER.indexOf(a.doc_type) || String(b.doc_no).localeCompare(String(a.doc_no)))[0];
    const due = String(doc.due_date ?? "").slice(0, 10);
    if (!isDay(due)) continue;
    if (doc.doc_type === "quotation" ? !["approved", "paid_partial"].includes(doc.status) : doc.status === "draft") continue;
    out.push({ root, doc, due, payable: payableOf(doc), pays: paysOf.get(root) ?? [] });
  }
  return out;
}
const paidBy = (pays: Row[], day: string) => round2(pays.filter((p) => String(p.paid_at ?? "").slice(0, 10) <= day).reduce((s, p) => s + Number(p.amount || 0), 0));

type TeamItem = { ref: string; kind: "lead" | "developer" | "home_builder" | "content" | "meeting" | "agreement"; id: string; code: string; title: string; staff: string; overdueDay: string; deadline: string; clearedDay: string; href: string };
/** งานของทีมที่เลยกำหนด (ทั้งที่จบแล้วและยังค้าง) · clearedDay = วันที่เจ้าของงานลงมือ/ย้ายการ์ด ("" = ยังค้าง) */
export function teamItems(inp: Pick<AdminInput, "today" | "holidays" | "leads" | "devs" | "followups" | "cards" | "waits" | "history" | "members" | "meetingTasks" | "agreements">): TeamItem[] {
  const { today, holidays: hol } = inp, out: TeamItem[] = [];
  // Lead / Developer / Home Builder: วันนัดติดต่อครั้งถัดไป (due) ผ่านไปโดยยังไม่ลงมือ → เลยกำหนดตั้งแต่วันถัดไป
  const fu = new Map<string, Row>();
  for (const f of inp.followups) { if (!f.item_id || !f.due_day || !f.done_day) continue; const k = `${f.kind}|${f.item_id}|${f.due_day}`, ex = fu.get(k); if (!ex || f.done_day < ex.done_day) fu.set(k, f); }
  const leadBy = new Map(inp.leads.map((l) => [l.lead_id, l])), devBy = new Map(inp.devs.map((d) => [d.developer_id, d]));
  const meta = (kind: string, id: string) => {
    if (kind === "lead") { const l = leadBy.get(id); return { code: l?.lead_code ?? "", title: l?.customer_name ?? "", href: `/work/leads?view=${encodeURIComponent(id)}` }; }
    const d = devBy.get(id); return { code: d?.dev_code ?? "", title: d?.company_name || d?.project_main || "", href: `${kind === "home_builder" ? "/work/home-builders" : "/work/developers"}?view=${encodeURIComponent(id)}` };
  };
  const push = (kind: "lead" | "developer" | "home_builder", id: string, due: string, staff: string, done: string) => {
    const overdueDay = nextDay(due), deadline = addWorkdays(overdueDay, FOLLOW_DAYS, hol);
    out.push({ ref: `${kind}|${id}|${due}`, kind, id, ...meta(kind, id), staff, overdueDay, deadline, clearedDay: done });
  };
  for (const f of fu.values()) if (f.done_day > f.due_day) push(f.kind as "lead", f.item_id, f.due_day, f.staff ?? "", f.done_day);
  for (const l of inp.leads) {
    const due = bkkDay(l.next_follow_up_at); if (!l.lead_id || !isDay(due) || due >= today || fu.has(`lead|${l.lead_id}|${due}`)) continue;
    const sf = l.need === "ขาย" ? "sell_status" : "call_status"; if ((LEAD_TERMINAL[sf] ?? []).includes(l[sf] ?? "")) continue;
    push("lead", l.lead_id, due, l.staff ?? "", "");
  }
  for (const d of inp.devs) {
    if (d.kind && d.kind !== "home_builder" && d.kind !== "developer") continue; // ร้านค้า / บุคคล / อื่นๆ ไม่มีงานติดตามขาย
    const due = bkkDay(d.next_follow_up_at), kind = d.kind === "home_builder" ? "home_builder" : "developer";
    if (!d.developer_id || !isDay(due) || due >= today || d.status === "ไม่ให้เข้าพบ" || AUTO_STATUS.includes(d.status) || fu.has(`${kind}|${d.developer_id}|${due}`)) continue;
    push(kind, d.developer_id, due, d.staff ?? "", "");
  }
  // การ์ด Content: ค้างขั้นเดียวเกิน 3 วันทำการ (ไม่นับวันที่รอลูกค้า · ไม่นับ IDEA / CONTENT PLANS / ขั้นที่รอนานโดยออกแบบ)
  const waited = new Map<string, Set<string>>();
  for (const w of inp.waits) {
    if (!w.card_id) continue; const s = waited.get(w.card_id) ?? waited.set(w.card_id, new Set()).get(w.card_id)!;
    let d = bkkDay(w.started_at); const stop = w.ended_at ? bkkDay(w.ended_at) : today;
    for (let i = 0; d && d < stop && i < 400; i++) { s.add(d); d = nextDay(d); }
  }
  const cardBy = new Map(inp.cards.map((c) => [c.card_id, c])), byCard = new Map<string, Row[]>(), memOf = new Map<string, string[]>();
  for (const m of inp.members ?? []) if (m.card_id) (memOf.get(m.card_id) ?? memOf.set(m.card_id, []).get(m.card_id)!).push(m.display_name || m.email || "");
  for (const h of inp.history) if (h.card_id && h.to_stage) (byCard.get(h.card_id) ?? byCard.set(h.card_id, []).get(h.card_id)!).push(h);
  for (const [cardId, list] of byCard) {
    const card = cardBy.get(cardId); if (!card || card.archived_at) continue;
    list.sort((a, b) => String(a.at).localeCompare(String(b.at)));
    list.forEach((h, i) => {
      if (TEAM_FREE_STAGES.has(h.to_stage)) return;
      const next = list[i + 1];
      if (!next && card.stage !== h.to_stage) return; // ประวัติไม่ตรงกับสถานะปัจจุบัน ข้ามกันนับผิด
      const start = bkkDay(h.at), end = next ? bkkDay(next.at) : "";
      const overdueDay = staleDayOf(start, waited.get(cardId) ?? new Set(), hol);
      if (overdueDay > today || (end && end < overdueDay)) return; // ยังไม่ถึง / ย้ายทันก่อนค้าง
      out.push({ ref: `content|${cardId}|${h.at}`, kind: "content", id: cardId, code: card.card_code ?? "", title: `${card.title ?? ""} (${h.to_stage})`, staff: [...new Set(memOf.get(cardId) ?? [])].filter(Boolean).join(", "), overdueDay, deadline: addWorkdays(overdueDay, FOLLOW_DAYS, hol), clearedDay: end, href: `/production/content?card=${encodeURIComponent(cardId)}` });
    });
  }
  // งานจากบันทึกประชุม (8/12/2026): วันกำหนดเสร็จผ่านไปโดยยังไม่เสร็จ → เลยกำหนดตั้งแต่วันถัดไป · เสร็จหลังกำหนด = clearedDay วันที่กดเสร็จ
  for (const t of inp.meetingTasks ?? []) {
    const due = String(t.due_date ?? "").slice(0, 10), done = t.status === "เสร็จ" ? String(t.done_day ?? "") || due : "";
    if (!t.task_id || !isDay(due) || due >= today || (done && done <= due)) continue;
    const overdueDay = nextDay(due);
    // งานย่อยของแผนงาน (17/12/2026) ใช้ช่องทางเดียวกัน: ref_kind = "plan" · href / code มากับแถว
    out.push({ ref: `${t.ref_kind || "meeting"}|${t.task_id}|${due}`, kind: "meeting", id: t.task_id, code: t.code || "ประชุม", title: `${t.what ?? ""} (${t.meeting_title ?? ""})`, staff: t.assignee_name || t.assignee || "", overdueDay, deadline: addWorkdays(overdueDay, FOLLOW_DAYS, hol), clearedDay: done, href: t.href || `/meetings?id=${encodeURIComponent(t.meeting_id ?? "")}` });
  }
  // ข้อตกลงที่แชร์ให้ทีม (ระบบทีม 1:1, 10/12/2026): กติกาเดียวกับงานจากประชุม · ไม่ลิงก์ไปบันทึก 1:1 (คนตามงานเปิดไม่ได้)
  for (const a of inp.agreements ?? []) {
    const due = String(a.due_date ?? "").slice(0, 10), done = a.status === "done" ? String(a.done_day ?? "") || due : "";
    if (!a.agreement_id || !isDay(due) || due >= today || (done && done <= due)) continue;
    const overdueDay = nextDay(due);
    out.push({ ref: `agreement|${a.agreement_id}|${due}`, kind: "agreement", id: a.agreement_id, code: "งาน", title: a.what ?? "", staff: a.assignee_name || a.assignee || "", overdueDay, deadline: addWorkdays(overdueDay, FOLLOW_DAYS, hol), clearedDay: done, href: "/follow-up" });
  }
  return out;
}

// ── ตัวคำนวณรายเดือน ──

export function computeAdmin(inp: AdminInput): AdminResult {
  const { month, today, holidays: hol } = inp;
  const actuals: Record<string, number | null> = {}, detail: Record<string, string> = {};
  const set = (key: string, n: number, d: number, unit = "รายการ") => { actuals[key] = pct(n, d); detail[key] = d ? `${n}/${d} ${unit}` : `ไม่มี${unit}ในเดือนนี้`; };
  // วันหมดเวลาของรายการ (deadline) อยู่ในเดือนนี้ · ยังไม่หมดเวลาและยังไม่ทำ = ยังไม่นับ
  const judge = (deadline: string, ok: boolean) => deadline.slice(0, 7) === month && (ok || deadline < today);

  // A1 ยืนยันชำระ + ใบเสร็จ ภายใน 1 วันทำการหลังวันที่ลูกค้าโอน
  let rn = 0, rd = 0;
  for (const p of inp.payments) {
    if (!p.payment_id || bkkDay(p.confirmed_at).slice(0, 7) !== month) continue;
    const paid = String(p.paid_at ?? "").slice(0, 10); if (!isDay(paid)) continue;
    rd++; if (p.receipt_doc_id && bkkDay(p.confirmed_at) <= addWorkdays(paid, FOLLOW_DAYS, hol)) rn++;
  }
  set("admin_office.receipt", rn, rd, "การชำระ");

  // A2 ทวงถาม ภายใน 1 วันทำการหลังวันครบกำหนด (หรือได้รับเงินครบภายในเวลานั้น)
  const dun = logIndex(inp.logs, "dunning").first;
  let dn = 0, dd = 0;
  for (const c of billChains(inp.docs, inp.payments)) {
    if (paidBy(c.pays, c.due) >= c.payable) continue; // ชำระครบก่อนครบกำหนด ไม่ต้องทวง
    const deadline = addWorkdays(c.due, FOLLOW_DAYS, hol), log = dun.get(`${c.root}|${c.due}`);
    const ok = (!!log && log.done_day <= deadline) || paidBy(c.pays, deadline) >= c.payable;
    if (!judge(deadline, ok)) continue;
    dd++; if (ok) dn++;
  }
  set("admin_office.dunning", dn, dd, "เอกสาร");

  // B1 / B2 รายงานส่งลูกค้า (ทั้งออฟฟิศ)
  const waitsOf = new Map<string, WaitRow[]>();
  for (const w of inp.waits) if (w.card_id) (waitsOf.get(w.card_id) ?? waitsOf.set(w.card_id, []).get(w.card_id)!).push({ card_id: w.card_id, kind: w.kind, started_day: bkkDay(w.started_at), ended_day: w.ended_at ? bkkDay(w.ended_at) : "" });
  const dueEff = (c: Row) => (c.report_due_date ? waitSummary(c, waitsOf.get(c.card_id) ?? [], today, hol).reportDueEff : "");
  let on = 0, od = 0;
  for (const c of inp.cards) {
    if (!c.card_id || c.stage !== "ส่งให้ลูกค้าแล้ว" || String(c.report_sent_at ?? "").slice(0, 7) !== month || !c.report_due_date) continue;
    od++; if (c.report_sent_at <= dueEff(c)) on++;
  }
  set("admin_office.report_ontime", on, od, "รายงาน");
  if (month > today.slice(0, 7)) { actuals["admin_office.report_overdue"] = null; detail["admin_office.report_overdue"] = "ยังไม่ถึงเดือนนี้"; }
  else {
    const check = month === today.slice(0, 7) ? today : monthEnd(month); // เดือนที่ผ่านแล้ว = ณ วันสุดท้ายของเดือน
    let n = 0;
    for (const c of inp.cards) {
      if (!c.card_id || !c.report_due_date) continue;
      const sent = String(c.report_sent_at ?? "").slice(0, 10);
      if (sent ? sent <= check : !REPORT_OPEN.has(c.stage)) continue;
      const due = dueEff(c); if (due && due < check) n++;
    }
    actuals["admin_office.report_overdue"] = n; detail["admin_office.report_overdue"] = `ณ ${check}`;
  }

  // C1 ตามลูกค้า: การ์ดเริ่มรอลูกค้า → ภายใน 3 วันทำการต้องกด ตามลูกค้าแล้ว หรือลูกค้าตอบ
  const cus = logIndex(inp.logs, "customer").first;
  let cn = 0, cd = 0;
  for (const w of inp.waits) {
    if (!w.wait_id || !w.started_at) continue;
    const start = bkkDay(w.started_at), deadline = addWorkdays(start, CUSTOMER_DAYS, hol), ended = w.ended_at ? bkkDay(w.ended_at) : "", log = cus.get(w.wait_id);
    const ok = (!!ended && ended <= deadline) || (!!log && log.done_day <= deadline);
    if (!judge(deadline, ok)) continue;
    cd++; if (ok) cn++;
  }
  set("admin_office.customer_follow", cn, cd, "การรอลูกค้า");

  // C2 ตามทีม: งานที่เลยกำหนด → ภายใน 1 วันทำการต้องกด ตามทีมแล้ว · เจ้าของงานเคลียร์เองภายในเวลานั้น = ไม่นับ
  const team = logIndex(inp.logs, "team").first;
  let tn = 0, td = 0;
  for (const it of teamItems(inp)) {
    if (it.clearedDay && it.clearedDay <= firstWorkday(it.overdueDay, hol)) continue; // เจ้าของงานเคลียร์เองภายในวันแรกที่เลยกำหนด = ไม่นับ (ตกลง 1/12/2026)
    const log = team.get(it.ref), ok = !!log && log.done_day <= it.deadline;
    if (!judge(it.deadline, ok)) continue;
    td++; if (ok) tn++;
  }
  set("admin_office.team_follow", tn, td, "รายการ");
  return { actuals, detail };
}

/** ค่าเฉลี่ยคะแนนบริหารข้อมูลของทีม (ทุกคน × ทุกตัวชี้วัด data_mgmt ที่มีค่า) · ไม่มีเลย = null */
export function teamDataAvg(actuals: Record<string, Record<string, number | null>>, users: { email: string; positions: string[] }[]): number | null {
  const vals: number[] = [];
  for (const u of users) for (const p of u.positions) {
    if (p === "admin_office") continue;
    const v = actuals[u.email]?.[`${p}.data_mgmt`]; if (v !== null && v !== undefined) vals.push(v);
  }
  return vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null;
}

// ── หน้า "งานต้องตาม" (สถานะ ณ วันนี้) ──

export type FollowItem = { kind: "dunning" | "customer" | "team"; ref: string; code: string; title: string; owner: string; since: string; deadline: string; href: string; amount?: number; last?: { by: string; day: string } };
export function followList(inp: Omit<AdminInput, "month">): FollowItem[] {
  const { today, holidays: hol } = inp, out: FollowItem[] = [];
  const lastOf = (kind: string) => logIndex(inp.logs, kind).last;
  const lastBy = (m: Map<string, Row>, ref: string) => { const l = m.get(ref); return l ? { by: l.done_by, day: l.done_day } : undefined; };
  const dun = lastOf("dunning");
  for (const c of billChains(inp.docs, inp.payments)) {
    const left = round2(c.payable - paidBy(c.pays, "9999-12-31"));
    if (left <= 0 || c.due > today) continue;
    const ref = `${c.root}|${c.due}`;
    out.push({ kind: "dunning", ref, code: c.doc.doc_no ?? "", title: c.doc.customer_name || c.doc.job_title || "", owner: c.doc.seller_name ?? "", since: c.due, deadline: addWorkdays(c.due, FOLLOW_DAYS, hol), href: `/account/${encodeURIComponent(c.doc.doc_id)}`, amount: left, last: lastBy(dun, ref) });
  }
  const cus = lastOf("customer"), cardBy = new Map(inp.cards.map((c) => [c.card_id, c]));
  for (const w of inp.waits) {
    if (!w.wait_id || w.ended_at || !w.started_at) continue;
    const c = cardBy.get(w.card_id); if (!c || c.archived_at) continue;
    const start = bkkDay(w.started_at);
    out.push({ kind: "customer", ref: w.wait_id, code: c.card_code ?? "", title: `${c.title ?? ""} · ${w.kind || "รอลูกค้า"}`, owner: c.customer_name ?? "", since: start, deadline: addWorkdays(start, CUSTOMER_DAYS, hol), href: `/production/content?card=${encodeURIComponent(c.card_id)}`, last: lastBy(cus, w.wait_id) });
  }
  const team = lastOf("team");
  for (const it of teamItems(inp)) {
    if (it.clearedDay) continue; // เจ้าของงานเคลียร์แล้ว
    out.push({ kind: "team", ref: it.ref, code: it.code, title: it.title, owner: it.staff, since: it.overdueDay, deadline: it.deadline, href: it.href, last: lastBy(team, it.ref) });
  }
  return out.sort((a, b) => Number(!!a.last) - Number(!!b.last) || a.since.localeCompare(b.since));
}
