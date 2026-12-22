import { batchGet, listTabs } from "./sheets";
import type { DashData, Row } from "./dashboard";
import { canonChannel, DEFAULT_EXCLUDED_PAGES } from "./dashboard";
import { isMktViewer, type Role } from "./roles";

/** อ่านเฉพาะคอลัมน์ที่ใช้ (ไม่อ่าน raw_json/ข้อความยาว/ข้อมูลส่วนบุคคล) ใช้ API 2 calls รวม */
const FIN_COLS = ["deal_value_thb", "company_revenue_thb", "direct_cost_thb"];
const wanted = (role: Role): Record<string, string[]> => ({
  META_ADS: ["report_start", "report_end", "ad_set_name", "amount_spent_thb", "area", "imported_at", "impressions", "reach", "results", "result_indicator"],
  GOOGLE_ADS_CAMPAIGNS: ["report_start", "report_end", "campaign_name", "cost_thb", "area", "imported_at", "clicks"],
  GOOGLE_ADS_TIME_SERIES: ["date", "cost_thb", "imported_at", "clicks", "impressions"],
  FB_PAGE_POSTS: ["page_id", "post_id", "page_name", "publish_time", "metric_date", "metric_scope", "snapshot_date", "reach", "link_clicks", "reactions_comments_shares", "reactions", "comments", "shares", "seconds_viewed", "imported_at", "views"],
  LINE_OA_MONTHLY: ["report_month", "new_friends", "friends_end", "inquiries", "leads"],
  LEADS: ["lead_id", "received_at", "source_channel", "campaign_name", "area", "service_category", "status", "qualified_at", "need", "buy_status", "sell_status", "call_status",
    "staff", "next_follow_up_at", "updated_at", "created_at", "lost_reason", "property_condition"], // + สนใจทรัพย์ มือ 1 / มือ 2 (2/12/2026) // 30/10/2026: ติดตาม / ผลงานรายพนักงาน / เหตุผลที่ไม่สำเร็จ (ไม่มีชื่อ/เบอร์ลูกค้า)
  SALES: ["closing_date", "revenue_date", "service_category", "source_channel", "campaign_name", "payment_status", ...(isMktViewer(role) ? [] : FIN_COLS)],
  APP_CONFIG: ["config_key", "config_value"],
  FB_PAGE_INSIGHTS: ["metric", "metric_date", "value", "imported_at"],
  MONTHLY_TARGETS: ["month", "ad_budget_thb", "lead_target", "notes"],
  WEBSITE_ANALYTICS: ["source", "property", "granularity", "report_start", "report_end", "website_users", "page_views", "user_engagement_sec", "avg_engagement_sec_per_user", "search_clicks", "search_impressions", "search_position", "imported_at", "new_users", "sessions"],
});

const OPTIONAL_TABS = ["WEBSITE_ANALYTICS", "FB_PAGE_INSIGHTS", "MONTHLY_TARGETS"];
/** only = อ่านเฉพาะแท็บที่ระบุ (+ APP_CONFIG) — หน้าที่ใช้ข้อมูลบางส่วน เช่น รายงาน Lead ไม่ต้องดึงสถิติโพสต์ 14,000+ แถว (ความเร็ว 22/12/2026) */
export async function fetchDashboardData(role: Role, only?: string[]): Promise<DashData> {
  const spec = wanted(role);
  let tabs = Object.keys(spec).filter((t) => !only || t === "APP_CONFIG" || only.includes(t));
  let headerRows: string[][][], webTabMissing = false;
  try { headerRows = await batchGet(tabs.map((t) => `'${t}'!1:1`)); }
  catch {
    // แท็บใหม่บางแท็บยังไม่ถูกสร้าง (ยังไม่ได้กด เตรียม Google Sheet หลังอัปเดต) → ตัดเฉพาะแท็บที่ไม่มี ส่วนอื่นยังใช้งานได้
    const have = new Set((await listTabs()).map((t) => t.title));
    tabs = tabs.filter((t) => !OPTIONAL_TABS.includes(t) || have.has(t)); webTabMissing = !have.has("WEBSITE_ANALYTICS");
    headerRows = await batchGet(tabs.map((t) => `'${t}'!1:1`));
  }
  const ranges: { tab: string; col: string; range: string }[] = [];
  const colLetter = (i: number) => { let n = i + 1, s = ""; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  tabs.forEach((t, i) => {
    const headers = headerRows[i][0] ?? [];
    for (const col of spec[t]) { const ix = headers.indexOf(col); if (ix >= 0) { const L = colLetter(ix); ranges.push({ tab: t, col, range: `'${t}'!${L}:${L}` }); } }
  });
  const cols = await batchGet(ranges.map((r) => r.range));
  const byTab: Record<string, Row[]> = {};
  for (const t of Object.keys(spec)) byTab[t] = []; // แท็บที่ไม่ได้อ่าน (only) = ว่าง
  for (const t of tabs) {
    const mine = ranges.map((r, i) => ({ r, vals: cols[i] })).filter((x) => x.r.tab === t);
    const n = Math.max(0, ...mine.map((x) => x.vals.length)) - 1;
    for (let i = 1; i <= n; i++) {
      const row: Row = {};
      for (const x of mine) row[x.r.col] = x.vals[i]?.[0] ?? "";
      if (Object.values(row).some((v) => v !== "")) byTab[t].push(row);
    }
  }
  const cfg = byTab.APP_CONFIG.find((r) => r.config_key === "excluded_fb_pages")?.config_value;
  const excludedPages = cfg !== undefined ? cfg.split("|").map((s) => s.trim()).filter(Boolean) : DEFAULT_EXCLUDED_PAGES;
  const lastImport = [...byTab.META_ADS, ...byTab.GOOGLE_ADS_CAMPAIGNS, ...byTab.GOOGLE_ADS_TIME_SERIES, ...byTab.FB_PAGE_POSTS]
    .map((r) => r.imported_at).filter(Boolean).sort().pop() ?? "";
  return {
    meta: byTab.META_ADS, google: byTab.GOOGLE_ADS_CAMPAIGNS, gtime: byTab.GOOGLE_ADS_TIME_SERIES, posts: byTab.FB_PAGE_POSTS,
    line: byTab.LINE_OA_MONTHLY, leads: byTab.LEADS.map((r) => ({ ...r, source_channel: canonChannel(r.source_channel) })), sales: byTab.SALES, excludedPages, lastImport,
    web: byTab.WEBSITE_ANALYTICS ?? [], webTabMissing, fbPage: byTab.FB_PAGE_INSIGHTS ?? [], targets: byTab.MONTHLY_TARGETS ?? [],
  };
}
