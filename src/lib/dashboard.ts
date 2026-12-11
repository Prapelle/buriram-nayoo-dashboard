import { excludePages, pageMetric, summarizeFb, VIEWERS_REMARK } from "./fbmetrics";
import type { Role } from "./roles";
import { isContactedCall, normCall, isQualifiedLead, isPotentialLead, POTENTIAL_TARGET_PCT, isSellerLead, isWalkIn, CALL_SOLD, SELL_SOLD, BUY_NEEDS, BUY_STATUS, SELL_NEEDS, SELL_STATUS } from "./lead-options";
import { COMPARE_LABEL, compareRange, type CompareMode, type DRange } from "./compare";
import { thDate } from "./thdate";

export type Row = Record<string, string>;
export type DashData = {
  meta: Row[]; google: Row[]; gtime: Row[]; posts: Row[]; line: Row[]; leads: Row[]; sales: Row[];
  excludedPages: string[]; lastImport: string;
  /** Phase 5: แท็บ WEBSITE_ANALYTICS (ว่าง/undefined ถ้ายังไม่ได้เตรียม Sheet) */
  web?: Row[]; webTabMissing?: boolean;
  /** แท็บ FB_PAGE_INSIGHTS: Viewers / Link clicks รายวันระดับเพจ (metric, metric_date, value) */
  fbPage?: Row[];
  /** แท็บ MONTHLY_TARGETS: งบ / เป้า Lead รายเดือน */
  targets?: Row[];
};
export type Filters = { from?: string; to?: string; channel?: string; campaign?: string; area?: string; service?: string };

// ช่องทาง (31/10/2026): ลูกค้ามาจากโฆษณา = Facebook Ads · ทักเอง = Facebook Message / Facebook Comment · TikTok กับ YouTube แยกกัน
export const CHANNELS = ["Facebook Ads", "Facebook Message", "Facebook Comment", "Google Ads", "Website/SEO", "LINE OA", "TikTok", "YouTube", "Event/Home Expo", "Referral", "Other", "Unknown"];
/** ช่องทางที่ไม่อยู่ในรายการ (เช่น ชื่อเดิม Facebook Organic / TikTok/YouTube หรือค่าว่าง) นับเป็น Unknown (1/11/2026 ผู้ใช้สั่งลบชื่อช่องทางเก่า) — ไม่แก้ค่าใน Sheet */
export const ALL_CHANNELS = CHANNELS;
export const canonChannel = (c: unknown) => { const v = String(c ?? "").trim(); return CHANNELS.includes(v) ? v : "Unknown"; };
export const channelLabel = (c: string) => c;
export const SERVICES = ["Product", "Project", "Event"];
export const PIPELINE = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"];
/** คนต้องการขายที่เดินหน้าแล้ว (สนใจขายขึ้นไป ไม่รวม บ้านไม่พร้อมขาย / ยกเลิก) */
const SELL_ACTIVE = ["สนใจขาย", "นัดทำสัญญา", "เซ็นสัญญา", "สัญญาเปิด", "ขายแล้ว"];
export const DEFAULT_EXCLUDED_PAGES = ["BAAN Prompt Community - Buriram&Surin"];
const PAID_CHANNELS = ["Facebook Ads", "Google Ads"];
// สถิติ Facebook Page (Organic) อยู่ในตัวกรองช่องทาง Facebook Message / Comment
const CH: Record<"meta" | "google" | "posts" | "line", string[]> = { meta: ["Facebook Ads"], google: ["Google Ads"], posts: ["Facebook Message", "Facebook Comment"], line: ["LINE OA"] };

export type KpiState = "value" | "pending" | "excluded" | "restricted" | "na";
export type Kpi = { key: string; label: string; fmt: "thb" | "int" | "pct" | "sec"; value: number | null; state: KpiState; note?: string; /** มีค่าแต่ข้อมูลไม่ครบ: เหตุผล */ incomplete?: string;
  /** Phase 7: ค่าช่วงเปรียบเทียบ (undefined = ไม่เปรียบเทียบ, null = ไม่มีข้อมูล) */ prev?: number | null; prevLabel?: string; prevIncomplete?: string; prevBlocked?: string };
export type Dashboard = {
  groups: { title: string; items: Kpi[] }[];
  charts: {
    spendByChannel: { label: string; value: number }[] | null;
    leadsByChannel: { label: string; value: number }[] | null;
    pipelineBuy: { label: string; value: number }[] | null;
    pipelineSell: { label: string; value: number }[] | null;
    /** Qualified Leads (Call Status = รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน) แยกตามช่องทางของ Lead */
    leadQualByChannel: { label: string; value: number }[] | null;
    /** แยกฝั่ง (1/11/2026) */ leadsByChannelBuy: { label: string; value: number }[] | null; leadsByChannelSell: { label: string; value: number }[] | null;
    qualByChannelBuy: { label: string; value: number }[] | null; qualByChannelSell: { label: string; value: number }[] | null;
    /** Phase 6: Lead แยกตาม Buy Status (ซื้อ/เช่า/สร้าง) และ Sell Status (ขาย) */
    buyStatus: { label: string; value: number }[] | null;
    sellStatus: { label: string; value: number }[] | null;
    lineGrowth: { month: string; newFriends: number | null; friendsEnd: number | null }[] | null;
    monthly: { month: string; meta: number; google: number }[] | null;
    daily: { date: string; cost: number }[] | null;
  };
  notes: string[]; warnings: string[];
  dataRange: { start: string; end: string } | null;
  lastImport: string;
  unknownAreaRows: number;
  hasAnyData: boolean;
};

/** นับ Lead ตามสถานะของกลุ่ม Need · ไม่มีสถานะ = "(ยังไม่ระบุสถานะ)" · แสดงทุกสถานะตามลำดับ (รวมที่เป็น 0) */
export function statusChart(leads: Row[], needs: string[], key: string, order: string[]) {
  const mine = leads.filter((r) => needs.includes(r.need ?? ""));
  if (!mine.length) return null;
  const out = order.map((s) => ({ label: s, value: mine.filter((r) => r[key] === s).length }));
  const none = mine.filter((r) => !order.includes(r[key] ?? "")).length;
  return none ? [...out, { label: "(ยังไม่ระบุสถานะ)", value: none }] : out;
}

export const num = (v: unknown): number | null => {
  const s = String(v ?? "").trim();
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};
const day = (v: string) => String(v ?? "").slice(0, 10);
const sumOf = (rows: Row[], k: string): { sum: number; n: number } => {
  let sum = 0, n = 0;
  for (const r of rows) { const x = num(r[k]); if (x !== null) { sum += x; n++; } }
  return { sum: Math.round(sum * 100) / 100, n };
};
const inRange = (d: string, f: Filters) => d !== "" && (!f.from || d >= f.from) && (!f.to || d <= f.to);
const overlaps = (r: Row, f: Filters) => (!f.to || r.report_start <= f.to) && (!f.from || r.report_end >= f.from);
const areaOf = (r: Row) => (r.area || "unknown");

function overlapWarning(rows: Row[], label: string): string | null {
  const pairs = [...new Set(rows.map((r) => `${r.report_start}|${r.report_end}`))].map((p) => p.split("|"));
  for (let i = 0; i < pairs.length; i++) for (let j = i + 1; j < pairs.length; j++)
    if (pairs[i][0] <= pairs[j][1] && pairs[j][0] <= pairs[i][1])
      return `${label}: พบรายงานที่ช่วงวันที่ทับซ้อนกันแต่ไม่เหมือนกัน (${pairs[i].join("–")} กับ ${pairs[j].join("–")}) ยอดอาจถูกนับซ้ำ ควรนำเข้ารายงานที่ไม่ทับช่วงกัน`;
  return null;
}

function kpi(key: string, label: string, fmt: Kpi["fmt"], value: number | null, state?: KpiState, note?: string, incomplete?: string): Kpi {
  return { key, label, fmt, value, state: state ?? (value === null ? "pending" : "value"), note, incomplete };
}

// ---------- ความครบถ้วนของข้อมูลโฆษณา (Phase 2) ----------
export type Span = [string, string];
export const addDays = (d: string, n: number) => new Date(Date.parse(d + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export const dmyS = (d: string) => thDate(d);
/** รวมช่วงวันที่ของรายงาน (ช่วงที่ติดกัน/ทับกันรวมเป็นช่วงเดียว) */
export function mergeSpans(rows: Row[]): Span[] {
  const sp = rows.map((r) => [r.report_start, r.report_end] as Span).filter(([a, b]) => a && b).sort((x, y) => x[0].localeCompare(y[0]));
  const out: Span[] = [];
  for (const [a, b] of sp) {
    const last = out[out.length - 1];
    if (last && a <= addDays(last[1], 1)) { if (b > last[1]) last[1] = b; } else out.push([a, b]);
  }
  return out;
}
/** ช่วงใน [from,to] ที่ไม่มีรายงานครอบคลุม */
export function gapsIn(spans: Span[], from: string, to: string): Span[] {
  const gaps: Span[] = []; let cur = from;
  for (const [a, b] of spans) {
    if (b < cur) continue; if (a > to) break;
    if (a > cur) gaps.push([cur, addDays(a, -1) < to ? addDays(a, -1) : to]);
    cur = addDays(b, 1) > cur ? addDays(b, 1) : cur; if (cur > to) break;
  }
  if (cur <= to) gaps.push([cur, to]);
  return gaps;
}
export const fmtGaps = (g: Span[]) => g.map(([a, b]) => (a === b ? dmyS(a) : `${dmyS(a)}–${dmyS(b)}`)).join(", ");

export function computeDashboard(data: DashData, f: Filters, role: Role): Dashboard {
  const notes: string[] = [];
  const warnings: string[] = [];
  const chOk = (c: keyof typeof CH) => !f.channel || CH[c].includes(f.channel);
  const excluded = (c: keyof typeof CH) => !chOk(c);

  // ---- ตัวกรองต่อชุดข้อมูล ----
  const metaAll = data.meta, googleAll = data.google;
  let partial = false;
  const pickAds = (rows: Row[], campaignKey: string) => rows.filter((r) => {
    if (!overlaps(r, f)) return false;
    if (f.area && areaOf(r) !== f.area) return false;
    if (f.campaign && r[campaignKey] !== f.campaign) return false;
    if ((f.from && r.report_start < f.from) || (f.to && r.report_end > f.to)) partial = true;
    return true;
  });
  const meta = chOk("meta") ? pickAds(metaAll, "ad_set_name") : [];
  const google = chOk("google") ? pickAds(googleAll, "campaign_name") : [];
  if (partial) warnings.push("รายงานโฆษณาเป็นยอดรวมทั้งช่วงของรายงาน (ไม่แบ่งรายวัน) ช่วงที่เลือกตัดผ่านช่วงของรายงาน ตัวเลขจึงเป็นยอดเต็มของรายงานที่ทับช่วงนั้น");

  // Facebook Page: สถิติกรองตามวันที่ของสถิติ (metric_date) ส่วนจำนวนโพสต์นับตามวันเผยแพร่ (publish_time) — ดู lib/fbmetrics.ts
  const { kept: postsAll, excludedPosts } = excludePages(data.posts, data.excludedPages);
  const fb = summarizeFb(chOk("posts") ? postsAll : [], { from: f.from, to: f.to });
  const fbT = fb.basis === "lifetime" ? fb.lifetime : fb.daily;
  // Viewers / Link clicks ระดับเพจรายวัน (ถ้านำเข้าไว้) ใช้แทนผลรวมรายโพสต์ — Facebook เปลี่ยน Reach ของเพจเป็น Viewers
  const pgViewers = chOk("posts") ? pageMetric(data.fbPage ?? [], "viewers", { from: f.from, to: f.to }) : null;
  const pgClicks = chOk("posts") ? pageMetric(data.fbPage ?? [], "link_clicks", { from: f.from, to: f.to }) : null;

  const monthOf = (d: string) => d.slice(0, 7);
  const line = chOk("line") ? data.line.filter((r) => {
    const m = String(r.report_month).slice(0, 7);
    return m && (!f.from || m >= f.from.slice(0, 7)) && (!f.to || m <= f.to.slice(0, 7));
  }) : [];

  // Total Leads นับ lead_id ไม่ซ้ำ (แถวซ้ำจากการแก้ใน Sheet/ส่งออกหลายครั้งไม่ถูกนับซ้ำ) ตามวันที่รับ Lead
  const seenLead = new Set<string>(); let leadNoId = 0;
  const leadsAll = data.leads.filter((r) => { if (!r.lead_id) { leadNoId++; return false; } if (seenLead.has(r.lead_id)) return false; seenLead.add(r.lead_id); return true; });
  if (leadNoId) warnings.push(`Leads: ${leadNoId} แถวในแท็บ LEADS ไม่มี lead_id จึงไม่ถูกนับ`);
  const leadFilter = (r: Row) => (!f.channel || r.source_channel === f.channel) && (!f.campaign || r.campaign_name === f.campaign)
    && (!f.area || areaOf(r) === f.area) && (!f.service || r.service_category === f.service);
  const leads = leadsAll.filter((r) =>
    ((!f.from && !f.to) || inRange(day(r.received_at), f))
    && (!f.channel || r.source_channel === f.channel) && (!f.campaign || r.campaign_name === f.campaign)
    && (!f.area || areaOf(r) === f.area) && (!f.service || r.service_category === f.service));

  // ---- KPI ----
  const mSum = sumOf(meta, "amount_spent_thb"), gSum = sumOf(google, "cost_thb");
  const metaV = mSum.n ? mSum.sum : null, googleV = gSum.n ? gSum.sum : null;
  const paidTotal = metaV === null && googleV === null ? null : Math.round(((metaV ?? 0) + (googleV ?? 0)) * 100) / 100;
  // ความครบถ้วน: ทั้งสองแพลตฟอร์ม (ที่อยู่ในตัวกรอง) ต้องมีรายงานครอบคลุมช่วงเดียวกัน ถ้าไม่ครบแสดง "ข้อมูลไม่ครบ" ไม่ใช่ 0
  const included = [["Meta Ads", chOk("meta"), meta] as const, ["Google Ads", chOk("google"), google] as const].filter(([, ok]) => ok);
  const missingReasons: string[] = [];
  if (paidTotal !== null) {
    const allRows = included.flatMap(([, , rows]) => rows);
    const span = mergeSpans(allRows);
    const from = f.from ?? span[0]?.[0] ?? "", to = f.to ?? span[span.length - 1]?.[1] ?? "";
    for (const [name, , rows] of included) {
      if (!rows.length) { if (!f.campaign) missingReasons.push(`ไม่มีข้อมูล ${name} ในช่วงนี้`); continue; }
      if (f.campaign) continue; // ตัวกรองแคมเปญเลือกแคมเปญของแพลตฟอร์มเดียวโดยตั้งใจ
      const g = gapsIn(mergeSpans(rows), from, to);
      if (g.length) missingReasons.push(`${name} ไม่มีรายงานช่วง ${fmtGaps(g)}`);
    }
  }
  const paidIncomplete = missingReasons.length ? missingReasons.join(" · ") : undefined;
  const paidNote = included.length === 2 ? "Meta Ads Spend + Google Ads Campaign Spend (ไม่รวมรายงาน Google Ads รายละเอียด และไม่รวม Facebook Page)" : `เฉพาะ ${included.map(([n]) => n).join(", ")} ตามตัวกรองช่องทาง`;

  const lineNew = sumOf(line, "new_friends"), lineInq = sumOf(line, "inquiries"), lineLeads = sumOf(line, "leads");

  // Qualified Lead (31/10/2026): คนต้องการขาย = เซ็นสัญญา / สัญญาเปิด / ขายแล้ว · คนต้องการซื้อ = Call Status รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน
  const qualified = (r: Row) => isQualifiedLead(r);
  const leadsTotal = leads.length;
  // ช่วงเวลาของ CPL: ใช้ช่วงที่เลือก หรือถ้าไม่ได้เลือก ใช้ช่วงของรายงานโฆษณาที่นำมาคิด เพื่อให้ค่าโฆษณาและ Lead เป็นช่วงเดียวกัน
  const adSpan = mergeSpans([...meta, ...google]);
  const cplFrom = f.from ?? adSpan[0]?.[0], cplTo = f.to ?? adSpan[adSpan.length - 1]?.[1];
  // CPL ทุกตัวนับเฉพาะคนต้องการซื้อ / เช่า / สร้าง (1/11/2026 ผู้ใช้กำหนด — โฆษณายิงหาคนซื้อ)
  const cplLeads = leadsAll.filter((r) => leadFilter(r) && !isSellerLead(r) && cplFrom !== undefined && cplTo !== undefined && day(r.received_at) >= cplFrom && day(r.received_at) <= cplTo);
  const leadsQ = leads.filter(qualified).length;
  const paidLeads = leads.filter((r) => PAID_CHANNELS.includes(r.source_channel));
  const paidLeadsQ = paidLeads.filter(qualified).length;
  const contacted = leads.filter(qualified);
  const sellLeads = leads.filter((r) => isSellerLead(r)), buyLeads = leads.filter((r) => !isSellerLead(r));


  const ex = (key: string, label: string, fmt: Kpi["fmt"], c: keyof typeof CH, v: number | null, note?: string) =>
    excluded(c) ? kpi(key, label, fmt, null, "excluded") : kpi(key, label, fmt, v, undefined, note);

  // CPL: ค่าใช้จ่ายและ Lead ต้องเป็นช่วงเวลาเดียวกัน · Lead = 0 → N/A · ข้อมูลไม่ครบ → แสดงสถานะ ไม่แสดง 0
  const cplPeriod = cplFrom && cplTo ? `${dmyS(cplFrom)}–${dmyS(cplTo)}` : "";
  const cplBlock = f.service ? "ตัวกรอง Service ใช้กับ Lead เท่านั้น ค่าโฆษณาไม่ได้แยกตามบริการ จึงคำนวณ CPL ไม่ได้" : undefined;
  const cplIncomplete = [paidIncomplete, partial ? "รายงานโฆษณาบางรายการครอบคลุมเกินช่วงที่เลือก ค่าโฆษณาจึงมากกว่าช่วงของ Lead" : undefined].filter(Boolean).join(" · ") || undefined;
  // CPL เป็น N/A เพราะไม่มี Lead ในช่วงของค่าโฆษณา: บอกให้ชัดว่าค่าโฆษณามีถึงวันไหน และ Lead ที่มีอยู่รับหลัง/ก่อนช่วงนั้น
  const outside = leads.filter((r) => !isSellerLead(r) && !cplLeads.includes(r)).length;
  const noLeadWhy = !f.from && cplTo
    ? `ค่าโฆษณามีช่วง ${cplPeriod} · Lead ที่รับในช่วงนั้น = 0 (หารด้วย 0 ไม่ได้)${outside ? ` · มี ${outside} Lead แต่รับนอกช่วงที่มีค่าโฆษณา — นำเข้ารายงานโฆษณาของช่วงเดียวกับ Lead ก่อน` : ""}`
    : `Lead ที่รับช่วง ${cplPeriod} = 0 (หารด้วย 0 ไม่ได้)`;
  const cplKpi = (key: string, label: string, base: Row[], what: string): Kpi => {
    const formula = `Total Paid Media Spend ÷ ${what}`;
    if (paidTotal === null) return kpi(key, label, "thb", null, included.length ? "pending" : "na", `${formula} · ไม่มีค่าโฆษณาในเงื่อนไขนี้`);
    if (cplBlock) return kpi(key, label, "thb", null, "na", cplBlock);
    if (!base.length) return kpi(key, label, "thb", null, "na", `${formula} · ${cplLeads.length ? `ไม่มี Lead ในช่วง ${cplPeriod} (หารด้วย 0 ไม่ได้)` : noLeadWhy}`);
    return kpi(key, label, "thb", Math.round((paidTotal / base.length) * 100) / 100, undefined, `${formula} · ฐาน ${base.length} Lead ที่รับ ${cplPeriod} (ช่วงเดียวกับค่าโฆษณา)`, cplIncomplete);
  };
  const cplAdsBase = cplLeads.filter((r) => PAID_CHANNELS.includes(r.source_channel));
  /** CPL แยกช่องทางโฆษณา (31/10/2026): ค่าโฆษณาของแพลตฟอร์ม ÷ Lead ช่องทางเดียวกัน ช่วงเดียวกัน */
  const cplCh = (key: string, label: string, src: "meta" | "google", spend: number | null, channel: string): Kpi => {
    const formula = `${src === "meta" ? "Meta Ads Spend" : "Google Ads Spend"} ÷ Lead คนต้องการซื้อ ช่องทาง ${channel}`;
    if (excluded(src)) return kpi(key, label, "thb", null, "excluded", `${formula} · ไม่รวมในตัวกรองช่องทางนี้`);
    if (spend === null) return kpi(key, label, "thb", null, "pending", `${formula} · ยังไม่มีรายงานโฆษณาในช่วงนี้`);
    if (cplBlock) return kpi(key, label, "thb", null, "na", cplBlock);
    const base = cplLeads.filter((r) => r.source_channel === channel);
    if (!base.length) return kpi(key, label, "thb", null, "na", `${formula} · ${cplLeads.length ? `Lead ช่องทาง ${channel} ที่รับช่วง ${cplPeriod} = 0 (หารด้วย 0 ไม่ได้)` : noLeadWhy}`);
    return kpi(key, label, "thb", Math.round((spend / base.length) * 100) / 100, undefined, `${formula} · ฐาน ${base.length} Lead ที่รับ ${cplPeriod}`, cplIncomplete);
  };

  const groups: Dashboard["groups"] = [
    { title: "ค่าโฆษณา", items: [
      ex("meta", "Meta Ads Spend", "thb", "meta", metaV),
      ex("google", "Google Ads Campaign Spend", "thb", "google", googleV, "จาก Campaign Report เท่านั้น"),
      kpi("paid", "Total Paid Media Spend", "thb", paidTotal, undefined, paidNote, paidIncomplete),
    ] },
    { title: "Facebook Page", items: [
      ex("posts", "จำนวน Facebook Posts (ที่เผยแพร่ในช่วง)", "int", "posts", fb.publishedPosts || null, `นับตามวันเผยแพร่${excludedPosts ? ` · ไม่รวม ${excludedPosts} โพสต์จากเพจที่ตัดออก` : ""}`),
      ex("engagement", "Reactions + Comments + Shares", "int", "posts", fbT.reactions_comments_shares, fb.basis === "daily" ? `ผลรวมรายวันตามวันที่ของสถิติ ${fb.daily.from} ถึง ${fb.daily.to}` : "ยอดสะสม (Lifetime) ณ วันส่งออก ล่าสุดของแต่ละโพสต์"),
      pgViewers && !excluded("posts")
        ? kpi("reach", "Facebook Viewers (แทน Reach)", "int", pgViewers.sum, undefined, `${VIEWERS_REMARK} · ผลรวม Viewers รายวันระดับเพจ ${pgViewers.cover} (คนเดียวกันต่างวันนับซ้ำ ไม่ใช่ Unique)`, pgViewers.incomplete)
        : ex("reach", fb.basis === "daily" ? "ผลรวม Reach รายวันของโพสต์" : "ผลรวม Reach ของโพสต์", "int", "posts", fbT.reach,
          fb.basis === "daily" ? "รวม Reach ของแต่ละวัน ไม่ใช่ Unique Reach ของช่วงเวลา" : "ยอดสะสม (Lifetime) ณ วันส่งออก ไม่ใช่ Unique Page Reach"),
      pgClicks && !excluded("posts")
        ? kpi("clicks", "Facebook Link Clicks", "int", pgClicks.sum, undefined, `Link clicks รายวันระดับเพจ ${pgClicks.cover}`, pgClicks.incomplete)
        : ex("clicks", "Facebook Link Clicks", "int", "posts", fbT.link_clicks, fbT.link_clicks !== null ? `มีข้อมูล ${fbT.filledPosts.link_clicks} จาก ${fbT.posts} โพสต์ (ที่เหลือไม่มีข้อมูล ไม่ใช่ 0)` : undefined),
    ] },
    { title: "LINE OA", items: [
      ex("line_new", "LINE OA New Friends", "int", "line", lineNew.n ? lineNew.sum : null),
      ex("line_inq", "LINE OA Inquiries", "int", "line", lineInq.n ? lineInq.sum : null),
      ex("line_leads", "LINE OA Leads", "int", "line", lineLeads.n ? lineLeads.sum : null),
    ] },
    { title: "Leads", items: [
      kpi("leads", "Total Leads", "int", leadsAll.length ? leadsTotal : null, undefined, "นับ lead_id ไม่ซ้ำ ตามวันที่รับ Lead ในช่วงที่เลือก"),
      kpi("qualified", "Qualified Leads (รวม)", "int", leadsAll.length ? leadsQ : null, undefined, "รวมทั้ง 2 ฝั่ง — ดูแยกที่การ์ดคนต้องการซื้อ / คนต้องการขาย"),
      kpi("leads_buy", "Leads คนต้องการซื้อ / เช่า / สร้าง", "int", leadsAll.length ? buyLeads.length : null, undefined, "Need = ซื้อ / เช่า / สร้าง (และ Lead ที่ยังไม่ระบุ Need)"),
      kpi("qualified_buy", "Qualified คนต้องการซื้อ", "int", leadsAll.length ? buyLeads.filter(qualified).length : null, undefined, "Call Status = รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน (ติดต่อได้แล้วยังไม่นับ)"),
      kpi("potential", "Potential Leads", "int", leadsAll.length ? buyLeads.filter((r) => isPotentialLead(r)).length : null, undefined, "คนต้องการซื้อ / เช่า / สร้าง ที่ Call Status = ติดต่อได้แล้ว / รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน"),
      kpi("potential_pct", "% Potential", "pct", leadsAll.length && buyLeads.length ? Math.round((buyLeads.filter((r) => isPotentialLead(r)).length / buyLeads.length) * 1000) / 10 : null, leadsAll.length && !buyLeads.length ? "na" : undefined,
        `Potential ÷ Lead คนต้องการซื้อ / เช่า / สร้าง ที่รับ × 100 · เป้า ${POTENTIAL_TARGET_PCT}%`),
      kpi("leads_sell", "Leads คนต้องการขาย", "int", leadsAll.length ? sellLeads.length : null, undefined, "Need = ขาย"),
      kpi("qualified_sell", "Qualified คนต้องการขาย", "int", leadsAll.length ? sellLeads.filter(qualified).length : null, undefined, "สถานะการขาย = เซ็นสัญญา / สัญญาเปิด / ขายแล้ว"),
    ] },
    { title: "ประสิทธิภาพ (ไม่ใช่ ROI เชิงสาเหตุ)", items: [
      cplKpi("cpl", "CPL (Lead จากโฆษณา)", cplAdsBase, "Lead คนต้องการซื้อ จาก Facebook Ads + Google Ads"),
      cplKpi("cpl_all", "CPL (Lead ทั้งหมด)", cplLeads, "Lead คนต้องการซื้อ ทุกช่องทาง"),
      cplCh("cpl_meta", "CPL Facebook Ads", "meta", metaV, "Facebook Ads"),
      cplCh("cpl_google", "CPL Google Ads", "google", googleV, "Google Ads"),
      cplKpi("cplq", "Cost per Qualified Lead", cplAdsBase.filter(qualified), "Qualified Lead คนต้องการซื้อ จากโฆษณา (Call Status รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน)"),
      cplKpi("cppl", "Cost per Potential Lead", cplAdsBase.filter((r) => isPotentialLead(r)), "Potential Lead คนต้องการซื้อ จากโฆษณา (Call Status ติดต่อได้แล้ว / รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน)"),
      cplKpi("cpsv", "Cost per Walk in", cplLeads.filter((r) => isWalkIn(r)), "Walk in ทุกช่องทาง (คนต้องการซื้อที่ Call Status = เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน)"),
    ] },
  ];

  // ---- กราฟ ----
  const spendByChannel = [
    ...(metaV !== null ? [{ label: "Meta Ads", value: metaV }] : []),
    ...(googleV !== null ? [{ label: "Google Ads", value: googleV }] : []),
  ];
  /** Pipeline แบบสะสม (1/11/2026): แต่ละขั้นนับ Lead ที่ผ่านขั้นนั้นมาแล้ว ขั้นถัดไปจึงไม่มากกว่าขั้นก่อนหน้า · ใช้นิยามเดียวกับการ์ด Qualified */
  const funnelOf = (rows: Row[], steps: [string, (r: Row) => boolean][]) => steps.map(([label, keep]) => ({ label, value: rows.filter(keep).length }));
  /** Qualified ตามช่องทาง: แสดงทุกช่องทางที่มี Lead ในฝั่งนั้น (Qualified 0 ก็แสดง) เรียงมากไปน้อย */
  const qualBy = (rows: Row[]) => countBy(rows, "source_channel").map((x) => ({ label: x.label, value: rows.filter((r) => (r.source_channel || "Unknown") === x.label && qualified(r)).length })).sort((a, b) => b.value - a.value);
  const countBy = (rows: Row[], k: string, order?: string[]) => {
    const m = new Map<string, number>(); rows.forEach((r) => m.set(r[k] || "Unknown", (m.get(r[k] || "Unknown") ?? 0) + 1));
    const keys = order ? order.filter((o) => m.has(o)) : [...m.keys()].sort((a, b) => (m.get(b)! - m.get(a)!));
    return keys.map((label) => ({ label, value: m.get(label)! }));
  };
  const months = new Map<string, { meta: number; google: number }>();
  const addM = (rows: Row[], k: string, f2: "meta" | "google") => rows.forEach((r) => {
    const v = num(r[k]); if (v === null) return;
    const m = monthOf(r.report_start); const cur = months.get(m) ?? { meta: 0, google: 0 }; cur[f2] += v; months.set(m, cur);
  });
  addM(meta, "amount_spent_thb", "meta"); addM(google, "cost_thb", "google");
  const monthly = [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, v]) => ({ month, meta: Math.round(v.meta * 100) / 100, google: Math.round(v.google * 100) / 100 }));
  const spanning = [...meta, ...google].some((r) => monthOf(r.report_start) !== monthOf(r.report_end));
  if (spanning) notes.push("มีรายงานที่คร่อมหลายเดือน กราฟรายเดือนนับยอดเข้าเดือนที่รายงานเริ่ม");

  const dailyMap = new Map<string, number>();
  if (chOk("google") && !f.campaign && !f.area) for (const r of data.gtime) {
    const d = r.date; const c = num(r.cost_thb);
    if (d && c !== null && ((!f.from && !f.to) || inRange(d, f))) dailyMap.set(d, c);
  }
  const daily = [...dailyMap].sort(([a], [b]) => a.localeCompare(b)).map(([date, cost]) => ({ date, cost }));

  const lineGrowth = line.length ? [...line].sort((a, b) => String(a.report_month).localeCompare(String(b.report_month))).map((r) => ({
    month: String(r.report_month).slice(0, 7), newFriends: num(r.new_friends), friendsEnd: num(r.friends_end),
  })) : null;

  // ---- หมายเหตุตัวกรอง / คำเตือน ----
  if (f.area) notes.push("ตัวกรอง Area ใช้กับข้อมูลโฆษณาและ Leads เท่านั้น (Facebook Page, LINE OA, Sales ไม่มีค่า Area)");
  if (f.campaign) notes.push("ตัวกรอง Campaign ใช้กับโฆษณา (Google: ชื่อแคมเปญ, Meta: ชื่อ Ad set), Leads และ Sales เท่านั้น");
  if (f.service) notes.push("ตัวกรอง Service Category ใช้กับ Leads และ Sales เท่านั้น");
  if (f.channel) notes.push(`ตัวกรองช่องทาง "${f.channel}": ข้อมูลของช่องทางอื่นถูกซ่อนไว้`);
  if (fb.basis === "daily" && fb.lifetimeOnlyPosts) notes.push(`Facebook: ${fb.lifetimeOnlyPosts} โพสต์มีแต่ยอดสะสม (Lifetime) จึงไม่รวมในยอดรายวัน`);
  if (fb.basis !== "none") notes.push(fb.basis === "daily" ? "Facebook Page: ตัวเลขสถิติกรองตามวันที่ของสถิติ (metric_date) ส่วนจำนวนโพสต์กรองตามวันเผยแพร่" : "Facebook Page: ใช้ยอดสะสม (Lifetime) ล่าสุดของแต่ละโพสต์ ไม่รวมยอดของหลายวันส่งออก");
  if (excludedPosts) notes.push(`ไม่รวมเพจ Facebook ที่ตัดออก: ${data.excludedPages.join(", ")} (ตั้งค่าที่แท็บ APP_CONFIG คีย์ excluded_fb_pages)`);
  for (const w of [overlapWarning(metaAll, "Meta Ads"), overlapWarning(googleAll, "Google Ads Campaign")]) if (w) warnings.push(w);

  const unknownAreaRows = [...metaAll, ...googleAll].filter((r) => areaOf(r) === "unknown").length;
  const allDates = [...metaAll, ...googleAll].flatMap((r) => [r.report_start, r.report_end]).filter(Boolean).sort();
  const hasAnyData = metaAll.length + googleAll.length + data.posts.length + data.line.length + data.leads.length + data.sales.length > 0;

  return {
    groups, notes, warnings, lastImport: data.lastImport, unknownAreaRows, hasAnyData,
    dataRange: allDates.length ? { start: allDates[0], end: allDates[allDates.length - 1] } : null,
    charts: {
      spendByChannel: spendByChannel.length ? spendByChannel : null,
      leadsByChannel: leadsTotal ? countBy(leads, "source_channel") : null,
      leadsByChannelBuy: buyLeads.length ? countBy(buyLeads, "source_channel") : null,
      leadsByChannelSell: sellLeads.length ? countBy(sellLeads, "source_channel") : null,
      qualByChannelBuy: buyLeads.length ? qualBy(buyLeads) : null,
      qualByChannelSell: sellLeads.length ? qualBy(sellLeads) : null,
      pipelineBuy: buyLeads.length ? funnelOf(buyLeads, [["Lead ที่รับ", () => true], ["ติดต่อได้แล้วขึ้นไป", (r) => isContactedCall(r.call_status)], ["Qualified", qualified], ["Walk in", (r) => isWalkIn(r)], ["ซื้อสำเร็จ", (r) => normCall(r.call_status) === CALL_SOLD]]) : null,
      pipelineSell: sellLeads.length ? funnelOf(sellLeads, [["Lead ที่รับ", () => true], ["สนใจขายขึ้นไป", (r) => SELL_ACTIVE.includes(r.sell_status)], ["Qualified (สัญญา + ขายแล้ว)", qualified], ["ขายแล้ว", (r) => r.sell_status === SELL_SOLD]]) : null,
      leadQualByChannel: leadsAll.length ? ALL_CHANNELS.map((c) => ({ label: channelLabel(c), value: contacted.filter((r) => r.source_channel === c).length })).filter((x) => x.value > 0 || leads.some((r) => r.source_channel === x.label)) : null,
      buyStatus: statusChart(leads, BUY_NEEDS, "buy_status", BUY_STATUS),
      sellStatus: statusChart(leads, SELL_NEEDS, "sell_status", SELL_STATUS),
      lineGrowth, monthly: monthly.length ? monthly : null, daily: daily.length ? daily : null,
    },
  };
}

/**
 * Phase 7: คำนวณช่วงเปรียบเทียบ (ปีก่อน / ช่วงก่อนหน้า) ด้วย computeDashboard ตัวเดิมและตัวกรองเดิม แล้วจับคู่ KPI ตาม key
 * - ต้องเลือกช่วงวันที่ก่อน (ไม่เลือก = ข้อมูลทุกช่วงเวลา เปรียบเทียบไม่ได้)
 * - อัตราส่วน % ไม่คิด % เปลี่ยนแปลงซ้อน (ปัจจุบันไม่มี KPI แบบ %) · ยอดสะสม Lifetime ของ Facebook เทียบข้ามช่วงไม่ได้
 */
export function computeDashboardCompared(data: DashData, f: Filters, role: Role, mode?: CompareMode): { dash: Dashboard; prevRange: DRange | null; note?: string } {
  const dash = computeDashboard(data, f, role);
  if (!mode) return { dash, prevRange: null };
  if (!f.from || !f.to) return { dash, prevRange: null, note: "เลือกวันที่ ตั้งแต่ และ ถึง ก่อน จึงจะเปรียบเทียบได้" };
  const c = compareRange({ from: f.from, to: f.to }, mode);
  const prev = computeDashboard(data, { ...f, from: c.range.from, to: c.range.to }, role);
  const pk = new Map(prev.groups.flatMap((g) => g.items).map((k) => [k.key, k]));
  const L = COMPARE_LABEL[mode];
  const groups = dash.groups.map((g) => ({ ...g, items: g.items.map((k): Kpi => {
    if (k.state !== "value") return k;
    const p = pk.get(k.key);
    if (k.fmt === "pct") return { ...k, prevLabel: L, prev: null, prevBlocked: "เป็นอัตราส่วน ดูค่าของแต่ละช่วงแทน % เปลี่ยนแปลง" };
    if (/Lifetime/.test(`${k.note ?? ""} ${p?.note ?? ""}`)) return { ...k, prevLabel: L, prev: null, prevBlocked: "เป็นยอดสะสม (Lifetime) เทียบข้ามช่วงเวลาไม่ได้" };
    return { ...k, prevLabel: L, prev: p && p.state === "value" ? p.value : null, prevIncomplete: p?.state === "value" ? p.incomplete : undefined };
  }) }));
  return { dash: { ...dash, groups }, prevRange: c.range, note: c.note };
}
