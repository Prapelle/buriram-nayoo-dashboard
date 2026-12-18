export type TabDef = { name: string; group: "system" | "marketing" | "manual"; headers: string[] };

import { SPECS, headersFromSpec } from "./import/specs";
import { SALES_LOG_COLUMNS, SALES_TX_COLUMNS } from "./sales/model";
import { DEV_COLUMNS, LOG_COLUMNS, CONTACT_COLUMNS, PRODUCT_COLUMNS } from "./developers";
import { DOC_COLUMNS, LINE_COLUMNS, PAYMENT_COLUMNS, FILE_COLUMNS, JOB_COLUMNS, CUSTOMER_COLUMNS } from "./account";

// แท็บ Google Ads รายละเอียดสร้างจาก spec เดียวกับตัว Import เพื่อให้คอลัมน์ตรงกันเสมอ
const gads = (id: string): TabDef => {
  const spec = SPECS.find((x) => x.id === id)!;
  return { name: spec.tab, group: "marketing", headers: headersFromSpec(spec) };
};

export const TABS: TabDef[] = [
  { name: "APP_USERS", group: "system", headers: ["user_id","email","display_name","role","active","created_at","updated_at","created_by"] },
  { name: "APP_CONFIG", group: "system", headers: ["config_key","config_value","description","updated_at"] },
  { name: "SERVICE_CATALOG", group: "system", headers: ["service_id","category","service_name","package_name","active","notes","created_at","updated_at"] },
  { name: "AREA_MAPPINGS", group: "system", headers: ["mapping_id","source_platform","source_name","area","confirmed","notes","updated_by","updated_at"] },
  { name: "IMPORT_BATCHES", group: "system", headers: ["batch_id","source","report_type","filename","file_sha256","report_start","report_end","comparison_start","comparison_end","area","uploaded_by","uploaded_at","status","rows_total","rows_inserted","rows_updated","rows_skipped","rows_invalid","drive_file_id","error_summary"] },
  { name: "IMPORT_ERRORS", group: "system", headers: ["error_id","batch_id","source_row_number","column_name","raw_value","error_code","message","created_at"] },
  { name: "AUDIT_LOG", group: "system", headers: ["audit_id","actor_email","action","entity_type","entity_id","timestamp","summary"] },

  { name: "FB_PAGE_POSTS", group: "marketing", headers: ["record_id","page_id","post_id","page_name","title","description","publish_time","permalink","post_type","metric_period_label","snapshot_date","views","reach","reactions_comments_shares","reactions","comments","shares","seconds_viewed","average_seconds_viewed","estimated_earnings_usd","ad_cpm_usd","ad_impressions","total_clicks","other_clicks","link_clicks","raw_json","row_key","source_batch_id","source_filename","imported_at",
    // Phase 1: เพิ่มต่อท้ายเท่านั้น (ไม่เปลี่ยนลำดับ/ชื่อคอลัมน์เดิม)
    "metric_date","metric_scope","duration_sec","caption_type","is_crosspost","is_share","languages","custom_labels","funded_content_status","data_comment"] },
  // Facebook Page ระดับเพจ รายวัน (Viewers / Link clicks) แบบยาว: หนึ่งแถว = ตัวชี้วัด × วัน (เพิ่ม 28/10/2026)
  // เป้าหมายรายเดือน (เพิ่ม 30/10/2026): หนึ่งแถวต่อเดือน แก้ได้ทุกเดือนที่หน้า ตั้งค่า → เป้าหมายรายเดือน
  // Developer (ลูกค้าโครงการหมู่บ้านที่ซื้อโฆษณา) — เพิ่ม 31/10/2026
  { name: "DEVELOPERS", group: "manual", headers: DEV_COLUMNS },
  { name: "DEVELOPER_PRODUCTS", group: "manual", headers: PRODUCT_COLUMNS },
  // ระบบบัญชี + Production (5/11/2026) — แท็บใหม่ทั้งหมด ไม่แตะแท็บเดิม
  { name: "ACC_DOCS", group: "manual", headers: DOC_COLUMNS },
  { name: "ACC_LINES", group: "manual", headers: LINE_COLUMNS },
  { name: "ACC_PAYMENTS", group: "manual", headers: PAYMENT_COLUMNS },
  { name: "ACC_FILES", group: "manual", headers: FILE_COLUMNS },
  { name: "ACC_CUSTOMERS", group: "manual", headers: CUSTOMER_COLUMNS }, // ผู้ติดต่อ/เบอร์/ที่อยู่/เลขผู้เสียภาษี ที่ระบบจำตามลูกค้า (5/11/2026)
  { name: "PRODUCTION_JOBS", group: "manual", headers: JOB_COLUMNS },
  { name: "DEVELOPER_STATUS_LOG", group: "manual", headers: LOG_COLUMNS },
  { name: "DEVELOPER_CONTACTS", group: "manual", headers: CONTACT_COLUMNS }, // ประวัติการติดต่อ โทร / Line / เจอหน้า (31/10/2026)
  { name: "MONTHLY_TARGETS", group: "manual", headers: ["month","ad_budget_thb","lead_target","notes","updated_by","updated_at","open_listing_target","exclusive_listing_target","sell_lead_target"] },
  { name: "FB_PAGE_INSIGHTS", group: "marketing", headers: ["record_id","metric","metric_date","value","row_key","raw_json","source_batch_id","source_filename","imported_at"] },
  { name: "META_ADS", group: "marketing", headers: ["record_id","report_start","report_end","ad_name","ad_delivery","attribution_setting","results","result_indicator","cost_per_results","ad_set_budget","ad_set_budget_type","amount_spent_thb","impressions","reach","facebook_likes","ends","bid","bid_type","last_significant_edit","quality_ranking","engagement_rate_ranking","conversion_rate_ranking","ad_set_name","results_initial","results_initial_indicator","area","row_key","raw_json","source_batch_id","imported_at","campaign_name","account_name","clicks_all","cpc_all","starts"] },
  { name: "GOOGLE_ADS_CAMPAIGNS", group: "marketing", headers: ["record_id","report_start","report_end","campaign_name","campaign_group_name","campaign_status","cost_thb","clicks","ctr_pct","area","row_key","raw_json","source_batch_id","imported_at"] },
  gads("gads_search_terms"),
  gads("gads_search_words"),
  gads("gads_keywords"),
  gads("gads_network"),
  gads("gads_age"),
  gads("gads_gender"),
  gads("gads_gender_age"),
  gads("gads_schedule_day"),
  gads("gads_schedule_hour"),
  gads("gads_schedule_day_hour"),
  gads("gads_opt_score"),
  gads("gads_changes"),
  gads("gads_devices"),
  gads("gads_time_series"),
  gads("gads_auction"),

  { name: "LINE_OA_MONTHLY", group: "manual", headers: ["record_id","report_month","friends_start","friends_end","new_friends","blocked_users","broadcast_count","messages_sent","messages_delivered","opens","clicks","new_chats","inquiries","leads","qualified_leads","campaign_activity","notes","created_by","created_at","updated_at"] },
  { name: "LEADS", group: "manual", headers: ["lead_id","lead_code","received_at","customer_name","company_name","phone","email","source_channel","campaign_name","utm_source","utm_medium","utm_campaign","area","service_category","service_interest","need_description","owner_email","status","contactable","last_contacted_at","next_follow_up_at","qualified_at","won_at","lost_reason","notes","created_by","created_at","updated_by","updated_at",
    // Phase 4: ต่อท้าย (ไม่เปลี่ยนชื่อ/ลำดับคอลัมน์เดิม)
    "need","buy_status","sell_status","property_type","property_condition","price_range","call_status","staff",
    // 30/10/2026: ต่อท้าย
    "line_id","interest",
    // 12/12/2026: เวลาติดตาม (ไม่บังคับ)
    "next_follow_up_time",
    // 18/12/2026: ราคาที่เสนอ, % commission, ระยะเวลาปิด / รับเงิน
    "offer_price","commission_pct","close_duration","payment_duration",
    // 18/12/2026: รายละเอียดทรัพย์ที่ยังไม่มี URL
    "property_note"] },
  { name: "LEAD_PROPERTIES", group: "manual", headers: ["property_id","lead_id","url","status","created_by","created_at","updated_by","updated_at"] }, // URL ทรัพย์ (nayoo.co) ต่อ Lead + สถานะ (4/11/2026)
  { name: "SALES", group: "manual", headers: ["sale_id","sale_code","lead_id","closing_date","revenue_date","customer_name","company_name","service_category","package_name","deal_value_thb","company_revenue_thb","direct_cost_thb","payment_status","source_channel","campaign_name","owner_email","notes","created_by","created_at","updated_by","updated_at","invoice_no"] },
  { name: "SALES_TRANSACTIONS", group: "manual", headers: SALES_TX_COLUMNS },
  { name: "SALES_IMPORT_LOG", group: "system", headers: SALES_LOG_COLUMNS },
  // Phase 5: Website Analytics (แยกจาก Social/Ads) — สรุปต่อช่วงรายงาน (GA4/กรอกเอง) หรือรายวัน (Search Console)
  { name: "WEBSITE_ANALYTICS", group: "marketing", headers: ["record_id","source","property","granularity","report_start","report_end","website_users","page_views","user_engagement_sec","avg_engagement_sec_per_user","event_count","key_events","total_revenue","pages_count","search_clicks","search_impressions","search_ctr_pct","search_position","notes","row_key","source_filename","source_batch_id","imported_at","updated_at",
    // GA4 Reports snapshot (ต่อท้าย)
    "new_users","sessions"] },
  // รายละเอียดตามมิติ (หน้า GA4 / หน้า คำค้น ประเทศ อุปกรณ์ ของ Search Console) ต่อช่วงรายงาน — N อันดับแรก + แถว (อื่น ๆ)
  { name: "WEBSITE_DIMENSIONS", group: "marketing", headers: ["record_id","source","property","report_start","report_end","dimension_type","dimension_value","views","user_engagement_sec","event_count","key_events","clicks","impressions","ctr_pct","position","row_key","source_filename","source_batch_id","imported_at",
    // GA4 Reports snapshot (ต่อท้าย)
    "users","sessions"] },
];

export const AREAS = ["buriram", "surin", "multi_province", "unknown"] as const;
