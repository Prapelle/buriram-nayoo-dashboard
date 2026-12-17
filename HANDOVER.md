# HANDOVER — Buriram NAYOO Marketing Dashboard

ส่งมอบ: 27/10/2026 · เว็บ: https://buriram-nayoo-dashboard.jsuparkit.workers.dev · โค้ด: GitHub `Prapelle/buriram-nayoo-dashboard` (branch `main` → Cloudflare deploy อัตโนมัติ)
เอกสารที่เกี่ยวข้อง: `SETUP.md` (ติดตั้ง) · `OPERATIONS.md` (งานประจำ) · `ACCEPTANCE.md` (ผลรับงานรอบแรก) · `DEVELOPMENT_STATUS.md` (บันทึกรายเฟสแบบละเอียด)

---

## 1. สรุปสถานะ (Definition of Done)

สถานะ: ✅ ผ่าน · ⚠️ ผ่านบางส่วน/มีเงื่อนไข · ⛔ ไม่ได้ทำ (ระบุเหตุผล)
"เว็บจริง" = ผู้ใช้ตรวจบนเว็บที่ deploy แล้ว · "อัตโนมัติ" = ชุดทดสอบ 623 รายการ (รวม HTTP Integration กับ production build)

| ข้อกำหนด | สถานะ | หลักฐาน |
|---|---|---|
| ฟังก์ชันเดิมทั้ง 4 Tasks ยังทำงาน | ✅ | อัตโนมัติ (e2e/sales/security ไม่มี Regression) · เว็บจริง Phase 1–4 |
| Facebook Page CSV นำเข้าได้ และใช้ Metric Date ถูกต้อง | ✅ | Phase 1 · เว็บจริง (เพิ่ม 120 / ข้าม 270) |
| ไม่มี Facebook Post Metrics ซ้ำจากการ Import | ✅ | คีย์ page_id+post_id+metric_date · นำเข้าซ้ำ +0 (อัตโนมัติ + HTTP) |
| Facebook Ads Action Names สม่ำเสมอโดยไม่เปลี่ยนข้อมูลดิบ | ✅ | Phase 3 · เว็บจริง · ค่าดิบใน Sheet และ `result_indicator_raw` |
| Total Paid Media Spend รวมถูกต้องไม่ซ้ำ | ✅ | ฿66,372.36 = Meta + Google Campaign · เว็บจริง |
| Total Leads ใช้ lead_id และ Lead Date | ✅ | Phase 2 · Phase 8 แก้ไฟล์สรุปรายเดือนให้นับไม่ซ้ำด้วย |
| CPL คำนวณจากช่วงเวลาเดียวกัน | ✅ | CPL 2 ตัว (จาก Ads / ทั้งหมด) · N/A เมื่อหาร 0 |
| Lead Management ฟิลด์และ Status Logic ครบ | ✅ | Phase 4 · เว็บจริง |
| Website Analytics รองรับการนำเข้า | ✅ (มีเงื่อนไข) | Phase 5 (28/10/2026): GA4 หน้าและหน้าจอ + Search Console ทั้งชุด + กรอกเอง · **Website Users มาจากไฟล์ GA4 Reports snapshot** (ถ้าไม่มี snapshot ของช่วงนั้นจึงกรอกเอง) · ทดสอบกับไฟล์จริงและในเบราว์เซอร์จริง · ยังไม่ได้ทดสอบบนเว็บที่ deploy |
| Marketing Performance Dashboard ใช้ข้อมูลจริง | ✅ | Phase 6 · เว็บจริง · ส่วน Website/Search Console เพิ่มใน Phase 5 |
| Google Ads KPI ไม่ใช้ Total Paid Media Spend | ✅ | CPC = Google Spend ÷ Clicks แหล่งเดียวกัน (ทดสอบแล้ว) |
| Website Metrics ไม่ถูกอ้างว่าเกิดจาก Paid Ads | ✅ | หมายเหตุ Attribution บนหน้า · แยกกลุ่ม Website (GA4) / Google Search (Organic) / เทียบ Google Ads |
| YoY คำนวณและจัดการ Missing Data ถูกต้อง | ✅ | Phase 7 · เว็บจริง · ข้อมูลปีก่อนจริงยังไม่มี |
| Export ทำงานได้จริง | ⚠️ | อัตโนมัติ + ดาวน์โหลดผ่าน HTTP ผ่าน · **ผู้ใช้ยังไม่ได้ยืนยันบนเว็บจริงหลัง Phase 8** |
| Google Sheets ยังเป็นฐานข้อมูลหลัก | ✅ | ไม่มีฐานข้อมูลอื่น |
| Looker Studio Compatibility | ⛔ | **ตัดออกจากขอบเขต** ตามการตัดสินใจของผู้ใช้ (ข้อ G) — ไม่ได้ตรวจ |
| ไม่ลบ/เขียนทับข้อมูลเดิมโดยไม่ได้รับอนุญาต | ✅ | Schema เพิ่มคอลัมน์ต่อท้ายเท่านั้น · การลบมีเฉพาะ "ลบ Lead" ที่ผู้ใช้กดยืนยัน · ข้อมูลม็อกอัปผู้ใช้ลบเอง |
| ทดสอบการทำงานร่วมกันทุกโมดูล | ✅ | Phase 9 + Phase 5: 358/358 (Looker อยู่นอกขอบเขต) |
| รายงานสถานะการทดสอบตรงไปตรงมา | ✅ | ทุกเฟสแยก Passed / Failed / Not Tested |

---

## 2. Schema ปัจจุบัน (Google Sheets)

กฎ: ระบบสร้างแท็บ/คอลัมน์ที่ขาดผ่านปุ่ม **ตั้งค่า → เตรียม Google Sheet** เท่านั้น · เพิ่มคอลัมน์ต่อท้าย ไม่เปลี่ยนชื่อหรือลำดับคอลัมน์เดิม · ไม่ลบข้อมูล

| แท็บ | กลุ่ม | จำนวนคอลัมน์ | คอลัมน์ที่เพิ่มใน Master Prompt |
|---|---|---|---|
| `APP_USERS` | system | 8 | — |
| `APP_CONFIG` | system | 4 | — |
| `SERVICE_CATALOG` | system | 8 | — |
| `AREA_MAPPINGS` | system | 8 | — |
| `IMPORT_BATCHES` | system | 20 | — |
| `IMPORT_ERRORS` | system | 8 | — |
| `AUDIT_LOG` | system | 7 | — |
| `FB_PAGE_POSTS` | marketing | 40 | `metric_date`, `metric_scope`, `duration_sec`, `caption_type`, `is_crosspost`, `is_share`, `languages`, `custom_labels`, `funded_content_status`, `data_comment` |
| `META_ADS` | marketing | 30 | — |
| `GOOGLE_ADS_CAMPAIGNS` | marketing | 14 | — |
| `GOOGLE_ADS_SEARCH_TERMS` | marketing | 13 | — |
| `GOOGLE_ADS_SEARCH_WORDS` | marketing | 14 | — |
| `GOOGLE_ADS_KEYWORDS` | marketing | 16 | — |
| `GOOGLE_ADS_NETWORK` | marketing | 12 | — |
| `GOOGLE_ADS_AGE` | marketing | 11 | — |
| `GOOGLE_ADS_GENDER` | marketing | 11 | — |
| `GOOGLE_ADS_GENDER_AGE` | marketing | 12 | — |
| `GOOGLE_ADS_SCHEDULE_DAY` | marketing | 10 | — |
| `GOOGLE_ADS_SCHEDULE_HOUR` | marketing | 11 | — |
| `GOOGLE_ADS_SCHEDULE_DAY_HOUR` | marketing | 12 | — |
| `GOOGLE_ADS_OPT_SCORE` | marketing | 10 | — |
| `GOOGLE_ADS_CAMPAIGN_CHANGES` | marketing | 18 | — |
| `GOOGLE_ADS_DEVICES` | marketing | 12 | — |
| `GOOGLE_ADS_TIME_SERIES` | marketing | 13 | — |
| `GOOGLE_ADS_AUCTION_INSIGHTS` | marketing | 19 | — |
| `LINE_OA_MONTHLY` | manual | 20 | — |
| `LEADS` | manual | 37 | `need`, `buy_status`, `sell_status`, `property_type`, `property_condition`, `price_range`, `call_status`, `staff` |
| `SALES` | manual | 22 | — |
| `SALES_TRANSACTIONS` | manual | 37 | — |
| `SALES_IMPORT_LOG` | system | 20 | — |
| `WEBSITE_ANALYTICS` | marketing | 26 | **แท็บใหม่ (Phase 5)** · +new_users, sessions (28/10/2026) |
| `WEBSITE_DIMENSIONS` | marketing | 21 | **แท็บใหม่ (Phase 5)** · +users, sessions (28/10/2026) |
| `FB_PAGE_INSIGHTS` | marketing | 9 | **แท็บใหม่ (28/10/2026)** Viewers / Link clicks รายวันระดับเพจ (metric × วัน) |
| `MONTHLY_TARGETS` | manual | 6 | **แท็บใหม่ (30/10/2026)** งบโฆษณา + เป้า Lead หนึ่งแถวต่อเดือน |
| `DEVELOPERS` / `DEVELOPER_PRODUCTS` / `DEVELOPER_STATUS_LOG` | manual | — | **แท็บใหม่ (31/10/2026)** ลูกค้าโครงการหมู่บ้าน · Product ที่ขาย · ประวัติ Status สำหรับรายงาน |

| ไฟล์ส่งออก | กลุ่ม | ระดับข้อมูล (grain) | สิทธิ์ |
|---|---|---|---|
| `facebook_page_posts.csv` | การตลาด | หนึ่งแถวต่อ โพสต์ (page_id × post_id) × วันที่ของสถิติ (metric_date) | admin, marketing |
| `facebook_ads.csv` | การตลาด | หนึ่งแถวต่อ ad_set_name × ad_name ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_campaigns.csv` | การตลาด | หนึ่งแถวต่อ campaign_name × campaign_group_name ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_search_terms.csv` | การตลาด | หนึ่งแถวต่อ search_term ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_search_words.csv` | การตลาด | หนึ่งแถวต่อ word ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_keywords.csv` | การตลาด | หนึ่งแถวต่อ keyword × match_type ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_network.csv` | การตลาด | หนึ่งแถวต่อ network ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_age.csv` | การตลาด | หนึ่งแถวต่อ age_range ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_gender.csv` | การตลาด | หนึ่งแถวต่อ gender ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_gender_age.csv` | การตลาด | หนึ่งแถวต่อ gender × age_range ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_schedule_day.csv` | การตลาด | หนึ่งแถวต่อ day ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_schedule_hour.csv` | การตลาด | หนึ่งแถวต่อ start_hour ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_schedule_day_hour.csv` | การตลาด | หนึ่งแถวต่อ day × start_hour ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_opt_score.csv` | การตลาด | หนึ่งแถวต่อ campaign_name ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_campaign_changes.csv` | การตลาด | หนึ่งแถวต่อ campaign_name × ad_group_name ต่อช่วงรายงาน (report_start–report_end) พร้อมช่วงเปรียบเทียบ | admin, marketing |
| `google_ads_devices.csv` | การตลาด | หนึ่งแถวต่อ device ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `google_ads_time_series.csv` | การตลาด | หนึ่งแถวต่อ date (รายวัน) | admin, marketing |
| `google_ads_auction_insights.csv` | การตลาด | หนึ่งแถวต่อ advertiser_name ต่อช่วงรายงาน (report_start–report_end) | admin, marketing |
| `line_oa_monthly.csv` | การตลาด | หนึ่งแถวต่อเดือน (report_month) | admin, marketing |
| `website_analytics.csv` | การตลาด | หนึ่งแถวต่อ แหล่ง (source) × ช่วงรายงาน — GA4 และกรอกเอง = ยอดรวมทั้งช่วง (granularity = period), Search Console = รายวัน (granularity = day) | admin, marketing |
| `website_dimensions.csv` | การตลาด | หนึ่งแถวต่อ แหล่ง × ช่วงรายงาน × dimension_type × dimension_value (300 อันดับแรก + แถว (อื่น ๆ)) | admin, marketing |
| `leads.csv` | Leads / Sales | หนึ่งแถวต่อ Lead (lead_id) | admin, sales |
| `sales.csv` | Leads / Sales | หนึ่งแถวต่อดีล (sale_id) | admin, sales |
| `sales_transactions.csv` | Leads / Sales | หนึ่งแถวต่อเอกสารขาย (invoice_no) | admin, sales |
| `marketing_monthly_summary.csv` | สรุป | หนึ่งแถวต่อเดือน (ตัวเลขสรุปจากไฟล์ต้นฉบับ — ห้ามนำไปรวมกับไฟล์ต้นฉบับ จะนับซ้ำ) | admin, marketing, sales |
| `marketing_performance_kpis.csv` | สรุป | หนึ่งแถวต่อ KPI ของช่วงวันที่ที่เลือก พร้อมค่าปีก่อน (YoY) — ตัวเลขสรุป ห้ามนำไปรวมกับไฟล์ต้นฉบับ | admin, marketing |
| `data_dictionary.csv` | สรุป | หนึ่งแถวต่อ คอลัมน์ × ไฟล์ส่งออก | admin, marketing, sales |

คีย์กันข้อมูลซ้ำ (`row_key`): Facebook Page = page_id + post_id + metric_date · Meta Ads = ช่วงรายงาน + ad set + ad · Google Ads = ช่วงรายงาน + มิติของรายงาน · Time series = วันที่ · Leads = `lead_id` (UUID) + `lead_code` (LD-ปี-ลำดับ) · รายการขาย = เลขที่เอกสาร · Website สรุป = แหล่ง + property + ระดับ + ช่วงวันที่ (Search Console รายวัน = วันที่) · Website รายละเอียด = แหล่ง + ช่วง + ประเภทมิติ + ค่า · Facebook ระดับเพจ = ตัวชี้วัด + วันที่

---

## 3. ไฟล์ที่แก้ไข (Master Prompt Phase 1–9)

| Phase | ไฟล์หลัก |
|---|---|
| 1 Facebook Page metric_date | `src/lib/fbmetrics.ts` (ใหม่), `src/lib/import/{normalize,specs,plan,service}.ts`, `src/lib/schema.ts`, `src/lib/dashboard.ts`, `src/lib/dashboard-data.ts`, `src/lib/export/{datasets,service}.ts`, `src/components/ImportWizard.tsx`, `src/app/(app)/facebook-page/page.tsx` |
| 2 Overview KPI | `src/lib/dashboard.ts`, `src/lib/dashboard-data.ts`, `src/app/(app)/page.tsx` |
| 3 Action Names | `src/lib/fbactions.ts` (ใหม่), `src/app/(app)/facebook-ads/page.tsx`, `src/lib/export/{datasets,service}.ts` |
| 4 Lead Management | `src/lib/schema.ts`, `src/lib/leads.ts`, `src/lib/leads-service.ts`, `src/components/LeadsManager.tsx`, `src/app/(app)/leads/page.tsx` |
| 6 Performance + กราฟสถานะ Lead | `src/lib/performance.ts`, `src/lib/lead-options.ts`, `src/components/KpiCard.tsx`, `src/app/(app)/performance/page.tsx` (ใหม่ทั้งหมด), `src/lib/dashboard.ts`, `src/lib/dashboard-data.ts`, `src/lib/leads.ts`, `src/app/(app)/page.tsx`, `src/lib/roles.ts` |
| 7 YoY | `src/lib/compare.ts` (ใหม่), `src/lib/performance.ts`, `src/lib/dashboard.ts`, `src/components/KpiCard.tsx`, `src/app/(app)/page.tsx`, `src/app/(app)/performance/page.tsx` |
| 8 Export | `src/lib/export/dictionary.ts` (ใหม่), `src/lib/export/{datasets,service}.ts`, `src/components/ExportForm.tsx`, `src/app/(app)/export/page.tsx` |
| 9 Integration | `src/app/(app)/page.tsx`, `src/app/(app)/export/page.tsx` (กันเซสชันว่าง) |
| 10 Handover | `HANDOVER.md` (ใหม่), `OPERATIONS.md`, `DEVELOPMENT_STATUS.md`, ชุดทดสอบใน `tests/` |

---

## 4. วิธีใช้งาน

### 4.1 นำเข้าข้อมูล (เมนู นำเข้า CSV — Admin / Marketing)
- วิธีดาวน์โหลดไฟล์จากทุกแพลตฟอร์ม: เมนู **ตั้งค่า → คู่มือนำเข้าข้อมูล** · ที่มาและสูตรของตัวเลข: **ตั้งค่า → คู่มือนำเข้าข้อมูล → คำอธิบายตัวเลข** (ทุก Role เปิดได้)
- **นำเข้าทุกไฟล์ได้จากหน้านี้หน้าเดียว** และเลือกหลายไฟล์พร้อมกันได้: ไฟล์โฆษณา/Facebook ทำทีละไฟล์ (กด **ไฟล์ถัดไป**), ไฟล์ GA4/Search Console แสดงในส่วน **ไฟล์เว็บไซต์**, รายงานยอดขาย .xlsx แสดงในส่วน **ไฟล์รายงานยอดขาย** (เฉพาะ Admin — Marketing ไม่มีสิทธิ์ข้อมูลลูกค้า) · หน้า Website / Sales ยังนำเข้าได้ตามเดิม
1. เลือกไฟล์ทีละไฟล์ ระบบตรวจประเภทรายงานจากหัวคอลัมน์เอง
2. ตรวจ **พรีวิว**: จำนวน เพิ่ม / อัปเดต / ข้าม / ผิด, ช่วงวันที่, Area แล้วกดยืนยัน
   - **Facebook Page:** ส่งออกจาก Meta Business Suite แบบ **รายวัน** (คอลัมน์ Date เป็นวันที่) · แถวก่อนโพสต์เผยแพร่ที่เป็น 0 ทั้งหมดจะถูกข้าม · ไฟล์ที่มีทั้ง วัน/เดือน และ เดือน/วัน ถูกปฏิเสธ · ไฟล์ Lifetime ยังใช้ได้ (ต้องกรอกวันที่ส่งออก)
   - **Facebook Page ระดับเพจ (Viewers / Link clicks):** Meta Business Suite → Insights → กราฟ Viewers หรือ Facebook link clicks → ส่งออก CSV (ไฟล์ UTF-16 ที่มีบรรทัด sep= ใช้ได้เลย ไม่ต้องแก้) · ระบบตรวจประเภทและช่วงวันที่จากไฟล์เอง · หนึ่งแถวต่อวัน นำเข้าซ้ำไม่นับซ้ำ
   - **Facebook Ads:** ไฟล์ Ads Manager (ช่วงรายงานอ่านจากไฟล์)
   - **Google Ads:** ช่วงวันที่อ่านจากชื่อไฟล์ (`..._2026_09_01-2026_09_30_.csv`) ถ้าไม่มีต้องกรอกเอง · **ควรนำเข้า Time series ทุกครั้ง** เพื่อให้กรองช่วงวันที่ย่อยได้ตรง
3. ไฟล์ซ้ำถูกบล็อก (Admin ยืนยันนำเข้าซ้ำได้ ยอดไม่ถูกบวกซ้ำ) · แก้ไฟล์แล้วนำเข้าใหม่ = อัปเดตตามคีย์
4. รายงานยอดขาย Excel: เมนู Sales → นำเข้ารายงานยอดขาย · LINE OA: เมนู LINE OA (เดือนละแถว)

### 4.2 Leads (Admin / Sales)
- **+ เพิ่ม Lead:** Date, Channel, Name, Phone, **Line**, **ความสนใจ**, **พื้นที่ (กรอกเอง)**, **Need** → Status ตาม Need (ซื้อ/เช่า/สร้าง = Buy Status: Hot/Warm/Cold/Archive/Close · ขาย = Sell Status), Type, Condition, Price, Call Status (ยังไม่ได้โทร / ติดต่อไม่ได้ / ติดต่อได้แล้ว / เข้าชมโครงการแล้ว / ซื้อสำเร็จ / ไม่สนใจ), Staff, Remark, Note
- เปลี่ยน Status / Call Status จากตารางได้ทันที · **ดู** = รายละเอียด · **แก้ไข** · ลบ (ยืนยัน 2 ขั้น)
- เปลี่ยน Need ข้ามกลุ่ม (เช่น ขาย → ซื้อ) ระบบถามยืนยันก่อนล้างสถานะเดิม และบันทึกค่าเดิมใน Audit Log
- ระบบคำนวณขั้น Pipeline ให้เอง: Qualified = Hot, Warm, Close, นัดทำสัญญา, ทำสัญญา, เซ็นสัญญา, สัญญาเปิด, เป็นนายหน้า, ขายแล้ว · Won = Close, ขายแล้ว · Lost = Archive, ยกเลิก, บ้านไม่พร้อมขาย

### 4.2b Developer / Sale developer (Admin / Sales)
- หน้า **Developer**: เพิ่ม/แก้ไขบริษัท–โครงการ, Product ที่ใช้อยู่ (วันเริ่ม–หมดอายุ–ราคา), นำเข้ารายชื่อจากไฟล์, สรุปรายเดือนต่อ Staff · หน้า **Sale developer**: Kanban ลากเปลี่ยน Status — สิ้นเดือน มีแผนเข้าพบ/เข้าพบแล้ว กลับไป เข้าร่วมแล้ว เอง · กำลังใช้ Product / ใกล้หมดสัญญา ระบบตั้งเองจาก Product

### 4.3 Dashboard
- **ภาพรวม:** การ์ด ติดตามลูกค้า (Admin/Sales) · เป้าหมายเดือนนี้ (ตั้งที่ ตั้งค่า → เป้าหมายรายเดือน) · Checklist ข้อมูลเดือนก่อน/เดือนนี้ (Admin/Marketing)
- **รายงาน Lead:** ผลงานรายพนักงาน + เหตุผลที่ไม่สำเร็จ แยกช่องทาง
- **ภาพรวมการตลาด:** Total Paid Media Spend, Total Leads (lead_id ไม่ซ้ำ), **Qualified Leads** (Call Status = ติดต่อได้แล้ว / เข้าชมโครงการแล้ว / ซื้อสำเร็จ + กราฟแยกตามช่องทาง), CPL จาก Ads / ทั้งหมด, Cost per Qualified Lead, **Cost per Site Visit** (ค่าโฆษณาทั้งหมด ÷ Lead ที่ Call Status = เข้าชมโครงการแล้ว), Facebook, LINE OA, กราฟ Lead ตาม Buy/Sell Status (ไม่มีการ์ดยอดขาย/การเงินแล้ว — ดูที่หน้า Sales) · ตัวกรอง วันที่/ช่องทาง/Campaign/พื้นที่/Service · **เปรียบเทียบ ปีก่อน/ช่วงก่อน** (ต้องเลือกวันที่ก่อน)
- **Marketing Performance:** Google Ads Spend/Clicks/CPC, Meta Ads, Facebook Page (Organic), Website (รอข้อมูล) แยก Paid/Organic/Website · กราฟรายวัน/รายเดือน · ตารางตามแพลตฟอร์ม · สถานะความครบของข้อมูล · เปรียบเทียบ YoY
- อ่านสถานะ: **รอข้อมูล** = ไม่มีข้อมูล (ไม่ใช่ 0) · **N/A** = หารด้วย 0 · **ข้อมูลไม่ครบ** = มีค่าแต่ช่วงข้อมูลไม่ครบ (อ่านเหตุผลบนการ์ด) · **Missing Data** = ไม่มีข้อมูลช่วงเปรียบเทียบ

- **Marketing Performance → Customer Funnel:** Reach (Meta Ads Reach + Facebook Page Viewers ซึ่ง **ใช้ Viewers เทียบเคียง Reach** — ผลรวม ไม่ใช่ Unique) → เข้าเว็บไซต์ (GA4 Sessions หรือ Users) → Leads → Qualified Leads → ขายได้ (Call Status = ซื้อสำเร็จ) พร้อม % ของขั้นก่อนหน้า และลูกศรเทียบช่วงเมื่อเลือกเปรียบเทียบ
- **Marketing Performance → ประสิทธิภาพแต่ละช่องทาง:** ค่าโฆษณา, Leads, ฿/Lead, Qualified, ฿/Qualified, ซื้อสำเร็จ — Meta Ads จับคู่กับ Lead ช่องทาง Facebook Ads, Google Ads กับ Google Ads · ช่องทาง Organic แสดงจำนวน Lead แต่ไม่มีค่าใช้จ่าย · ป้าย "ถูกที่สุด" = ฿/Lead ต่ำสุดในช่องทางที่มีค่าโฆษณา

### 4.5 Website (เมนู Website — Admin / Marketing)
1. **GA4:** Reports → Engagement → **Pages and screens** → ตั้งช่วงวันที่ → Share → Download CSV (ไม่ต้องแก้ไฟล์ — ระบบอ่านช่วงวันที่จากหัวไฟล์)
2. **Search Console:** Performance → Search results → ตั้งช่วงวันที่ → Export → CSV แล้วแตกไฟล์ zip
3. หน้า Website → กดปุ่ม **เลือกไฟล์** (หรือลากไฟล์มาวาง) เลือก**ทุกไฟล์พร้อมกัน** (รวม Filters.csv ที่บอกช่วงวันที่) → **ตรวจสอบก่อนนำเข้า** → **ยืนยันนำเข้า**
4. **Users:** แนะนำนำเข้า **GA4 Reports snapshot** (หน้าแรกของ Reports → Share → Download CSV) ของช่วงเดียวกัน — มี Active users, New users, เวลามีส่วนร่วมเฉลี่ย, Sessions, Page views ในไฟล์เดียว จึงไม่ต้องกรอกเอง · ถ้าไม่มี snapshot ให้กรอก Users ที่ช่วงนั้น (กดชื่อช่วงเพื่อเติมวันที่)
   - ช่วงเดียวกันมีหลายแหล่ง → ใช้ snapshot ก่อน แล้วจึงไฟล์รายหน้า แล้วจึงที่กรอกเอง (ไม่บวกซ้ำ)
5. ดูตัวเลขที่หน้า **Marketing Performance** โดยเลือกช่วงวันที่ให้ตรงกับรายงาน GA4 (ไม่ตรง = ข้อมูลไม่ครบ) · Search Console เป็นรายวัน เลือกช่วงไหนก็ได้
- เบราว์เซอร์เป็นผู้อ่านไฟล์และสรุปยอด (ไฟล์ GA4 รายหน้ามีหลายพันแถว เกินเวลาประมวลผลของ Cloudflare แผนฟรี) แล้วส่งเฉพาะยอดสรุป + 300 หน้า/คำค้นแรก + แถว (อื่น ๆ) ขึ้นระบบ — Server ตรวจทุกช่องซ้ำ
- Duration = ค่า "เวลามีส่วนร่วมเฉลี่ยต่อผู้ใช้ที่ใช้งานอยู่" จาก snapshot · ถ้าไม่มี snapshot = เวลามีส่วนร่วมรวม (GA4 User engagement) ÷ Users

### 4.4 ส่งออกข้อมูล (เมนู ส่งออกข้อมูล)
- เลือกชุดข้อมูล → ดู **ระดับข้อมูล** → กรอง → ดูจำนวนแถว → ดาวน์โหลด CSV (UTF-8 BOM เปิดใน Excel ได้)
- `data_dictionary.csv` อธิบายชนิดและรูปแบบของทุกคอลัมน์ · ไฟล์กลุ่ม **สรุป** (`marketing_monthly_summary`, `marketing_performance_kpis`) เป็นตัวเลขที่สรุปแล้ว **ห้ามนำไปบวกกับไฟล์ต้นฉบับ**
- การส่งออกข้อมูลลูกค้า/การเงินถูกบันทึกใน Audit Log

### 4.13 บันทึกประชุม (งาน Admin → บันทึกประชุม · `/meetings` · 8/12/2026)
- ตาราง D1 `MEETINGS` (หัวข้อ วันที่ ผู้เข้าร่วม JSON เรื่องที่ตัดสินใจ) + `MEETING_TASKS` (ใคร ทำอะไร ที่ไหน (`place`) ทำอย่างไร กำหนดเสร็จ สถานะ `done_day`)
- ดู = ทุกคน · สร้าง/แก้/ลบ = Super Admin หรือตำแหน่ง Admin office (`canManage`) · เปลี่ยนสถานะงาน = คนรับผิดชอบ หรือคนที่จัดการได้
- แจ้งเตือน (กระดิ่ง + web push ผ่าน `notify`, ไม่ส่งไลน์): สร้าง = ผู้เข้าร่วม (kind `meeting`) + คนรับผิดชอบ (kind `assign`) · แก้ = เฉพาะคนที่เพิ่มใหม่ / งานใหม่หรือเปลี่ยนคน
- เลยกำหนดยังไม่เสร็จ → `teamItems` kind `meeting` (ref `meeting|task_id|due`) → หน้า งานต้องตาม + `admin_office.team_follow` · งานที่ต้องทำ (กระดิ่ง) กลุ่ม "งานจากประชุม" เมื่อถึง/เลยกำหนด
- หน้าแรก (`/`) แสดง "งานจากประชุมของฉัน" ที่ยังไม่เสร็จ (`myMeetingTasks`)

### 4.12 หน้าค่าคอม (ทีม → ค่าคอม · `/commission` · 8/12/2026)
- ตัวคำนวณล้วน `src/lib/commission.ts` · service `commission-service.ts` · ตาราง D1 `COMM_MONTHS` (สถานะ) + `COMM_ITEMS` (รายการที่ล็อกแล้ว)
- ฐาน = ACC_PAYMENTS ที่ paid_at อยู่ในเดือน × (บรรทัด × (1 − ส่วนลด/ยอดรวมบรรทัด) ÷ ยอดที่ต้องโอน) → หลังส่วนลด ก่อน VAT · รับบางส่วนตามสัดส่วนเอง
- Sales: กลุ่ม Production รวมต่อคนต่อเดือน → อัตราเดียวทั้งก้อนตามขั้น · Pure Product แยก · กลุ่ม Event ไม่คิดค่าคอม · ไม่รวมบรรทัดค่าคอม · คนได้ = seller_name ถ้ามีตำแหน่ง Sale ไม่งั้น Staff ของลูกค้า
- Team Production: % ของ GP (เงินรับบรรทัด Production − ต้นทุนตามสัดส่วนเงินรับ: f(M)·C(M) − f(M−1)·C(M−1), C = ต้นทุนที่บันทึกถึงสิ้นเดือน) · GP ติดลบ = 0 · แบ่งเท่ากันทุกคนที่มีตำแหน่ง Production (ตำแหน่ง ณ ตอนคำนวณ · เดือนที่ล็อกเก็บรายชื่อไว้แล้ว)
- AE ซื้อ / AE ขาย: % ของบรรทัดค่าคอมที่รับเงิน → Staff Lead ผู้ซื้อ (ไม่เลือก = seller_name) / Staff Lead ผู้ขาย
- อัตรา: APP_CONFIG `commission_rates` = เวอร์ชัน `{from: YYYY-MM, ...}` · Super Admin บันทึก = เวอร์ชันเริ่มเดือนปัจจุบัน
- สถานะ: ร่าง → อนุมัติ (Admin+) → ล็อก (Super Admin, เก็บรายการลง COMM_ITEMS) · ปลดล็อกได้เฉพาะเดือนล่าสุดที่ล็อก · เดือนที่ล็อกอ่านจาก COMM_ITEMS
- ปรับปรุง: รายการที่ล็อกแล้วซึ่งการรับเงินหายไป/เอกสารถูกยกเลิก → หักคืน (kind `adjust`, `adj_of`) ในเดือนแรกที่ยังไม่ล็อกถัดจากเดือนนั้น ครั้งเดียว
- การรับเงินที่ลงวันที่ย้อนไปในเดือนที่ล็อกแล้ว (payment_id ยังไม่อยู่ใน COMM_ITEMS) → คิดในเดือนแรกที่ยังไม่ล็อกถัดไป (หมายเหตุบอกวันที่รับจริง) · ล็อกได้หลังสิ้นเดือนเท่านั้น
- สิทธิ์: ทุก Role เห็นของตัวเอง · Admin / Super Admin เห็นทุกคน + CSV (`?format=csv`) · ทุกบรรทัดลิงก์ไปเอกสาร / ใบเสร็จ / งาน

### 4.11 กลุ่ม Product · อีเวนต์ · ต้นทุนงาน / GP (8/12/2026)
- **กลุ่ม Product** (Event / Pure Product / Production): APP_CONFIG `product_groups` (JSON ชื่อ → กลุ่ม) · บังคับเลือกตอนเพิ่ม (หน้า Product, ปุ่มเพิ่มในใบเสนอราคา, หน้า Developer) · ไม่มีในนี้ = "ยังไม่ระบุ"
  - หน้า บัญชี → Product: แถบนับ "ยังไม่ระบุ" + ติ๊กแสดงเฉพาะที่ยังไม่ระบุ + เลือกกลุ่มในตาราง (บันทึกทันที)
  - `ACC_LINES.product_group` = กลุ่ม ณ วันที่ออกเอกสาร (ใบถัดไป/ใบเสร็จคัดลอกตาม) · ระบุกลุ่มครั้งแรก → เติมให้บรรทัดเก่าที่ยังว่าง (`setProductGroup`) · เปลี่ยนกลุ่มทีหลังไม่แก้บรรทัดที่มีกลุ่มแล้ว
  - ช่อง "ประเภท" เดิม (Product / Service / Event) ไม่เปลี่ยน — คนละช่องกับกลุ่ม
- **อีเวนต์**: รายการใน APP_CONFIG `account_events` (ตั้งที่ ตั้งค่า → ตั้งค่าระบบ) · `ACC_DOCS.event` ใส่ตอนออกใบแรก ใบถัดไป/ใบเสร็จได้ป้ายเดียวกัน · หน้าเอกสารมีแถบ 🎪 เปลี่ยนป้ายทั้งสาย (PATCH `/api/account/[id]`, แม้ชำระแล้ว)
- คอลัมน์ใหม่ในตารางเดิม (`event`, `product_group`) เพิ่มให้เองตอนเปิดระบบบัญชีครั้งแรก (`ensureTabColumns` ใน sheets.ts) ไม่ต้องกด เตรียม Google Sheet
- **ตัวชี้วัด**: Sale developer / Home builder `event_customers` (ลูกค้าที่รับเงินในเดือนจากเอกสารติดป้าย · 1 ต่อลูกค้าต่อเดือน) · `event_sales` (เฉพาะบรรทัดกลุ่ม Event: เงินที่รับ × ยอดบรรทัด Event หลังส่วนลดก่อน VAT ÷ ยอดที่ต้องโอน · ไม่มีค่าคอม) · AE ซื้อ `event_commission` (ค่าคอมจากใบเสร็จติดป้าย) — ยังไม่ตั้งเป้าตั้งต้น
- **ต้นทุนงาน / GP**: Production → แท็บ "ต้นทุนงาน / GP" (`/production/costs`, Admin ขึ้นไป) · ตาราง D1 `JOB_COSTS` ผูก `root_id` ของสายเอกสาร · ไฟล์แนบใน KV `cost/<root>/<cost_id>`
  - GP = Σ เงินที่รับ × (ยอดบรรทัดกลุ่ม Production หลังส่วนลดตามสัดส่วน ÷ ยอดที่ต้องโอน) − ต้นทุนรวม (`src/lib/job-cost.ts`)
- **Lead ของบรรทัดค่าคอมมิชชัน** (Product ชื่อมี ค่าคอม / คอมมิชชัน): `ACC_LINES.buyer_lead_id` / `seller_lead_id` · เลือกตอนออกเอกสาร หรือทีหลังที่แถบ 👥 บนหน้าเอกสาร (แก้ทุกใบในสาย, PATCH `/api/account/[id]` + `line_id`)
  - ตัวชี้วัด: `ae_buy.commission` = Staff ของ Lead ผู้ซื้อ (ไม่เลือก = `seller_name` เดิม) · `ae_sell.commission` (ใหม่) = Staff ของ Lead ผู้ขาย
  - ยืนยันรับเงินที่ใบที่มีบรรทัดค่าคอม (รวมมัดจำ) หรือเลือก Lead ทีหลังในสายที่รับเงินแล้ว → Lead ผู้ขายย้ายเป็น "ขายแล้ว" ผ่าน `changeLeadStatus` (มีประวัติสถานะ/แจ้งเตือนเหมือนลากเอง) (`markSellersSold`)

### 4.10 ดึงข้อมูล Facebook อัตโนมัติ (2/12/2026)
- `worker.ts` = จุดเริ่มของ Worker (OpenNext + `scheduled`) · Cron `0 22 * * *` (05:00 น. ไทย ทุกวัน · 17/12/2026) → POST `/api/cron/meta-sync` ภายใน Worker พร้อม `x-cron-key` = HMAC(AUTH_SECRET, "nayoo-cron") (`src/lib/cron-key.ts`)
- `src/lib/meta-sync.ts`: Graph API → สร้าง CSV รูปแบบเดียวกับไฟล์ส่งออก Meta → `runCommit` ของระบบนำเข้าเดิม (กันซ้ำ / ประวัติ / ลบทั้งชุด) · ส่วนไหนล้มไม่กระทบส่วนอื่น · ผลล่าสุดใน APP_CONFIG `meta_sync_last` + Audit `meta_sync`
- ตั้งค่า: `META_ACCESS_TOKEN` (Secret, System User token) · `META_AD_ACCOUNT_ID` · `META_PAGE_ID` · ขั้นตอนใน SETUP.md · หน้า ตั้งค่าระบบ มีปุ่มทดสอบ / ดึงเอง (Super Admin, `/api/admin/meta-sync`)

### 4.9 คลังงาน Content (30/11/2026)
- บอร์ด / ปฏิทิน โหลดเฉพาะการ์ดที่ไม่อยู่ในคลัง (D1 `WHERE archived_at = ''` + ผู้ร่วมงาน/ช่วงรอของการ์ดเหล่านั้น) — การ์ดสะสมเยอะบอร์ดไม่ช้าลง
- ย้ายเข้าคลังอัตโนมัติ (ตอนเปิดบอร์ด ไม่เกินชั่วโมงละครั้ง · คำสั่งเดียว · บันทึก Audit): งานทั่วไป / CRC อยู่ PUBLISHED · งานขายอยู่ "ส่งให้ลูกค้าแล้ว" นานเกิน 90 วัน (`ARCHIVE_DAYS`)
- มุมมอง "🗄 คลังงาน" บนบอร์ด: ค้นตามเดือนเผยแพร่ / ข้อความ · ดูการ์ด + ความคิดเห็น · "นำกลับบอร์ด" (คนแก้บอร์ดได้ · นับ 90 วันใหม่จาก `restored_at`) · ปุ่ม "ย้ายเข้าคลัง" ในการ์ดที่เสร็จแล้ว
- ข้อมูลไม่ถูกลบ: รายงานลูกค้า / สถิติ / รหัสการ์ดใหม่ ยังใช้การ์ดในคลัง · ลิงก์แจ้งเตือน `?card=` ของการ์ดในคลังเปิดจากคลังให้

### 4.8 แท็ก CRC + ส่งโพสต์ไปเว็บ CRC (30/11/2026)
- การ์ด Content มีแท็ก **CRC** (กรอบน้ำเงิน + ป้าย CRC + ตัวกรอง "เฉพาะงาน CRC") · เลือกพร้อมแท็กงานขายไม่ได้ (ตรวจทั้งหน้าเว็บและ server)
- การ์ด CRC ไม่จับคู่ Post ID อัตโนมัติ (โพสต์อยู่บนเพจ CRC ไม่ใช่เพจ NAYOO) → ใส่ Facebook Post ID เองในการ์ด
- การ์ด CRC + ช่อง PUBLISHED + มี Post ID → ส่ง Post ID · ชื่องาน · วันที่ลง · รหัสการ์ด ไป `crc-marketing-dashboard` (`POST /api/integrations/nayoo-posts`) → แสดงในหน้า Facebook Page ตาราง "Post จาก Fact digital"
- ส่งเฉพาะส่วนต่างจากที่ส่งสำเร็จล่าสุด (ตาราง D1 `CRC_SYNC`) · แก้ชื่อ/Post ID/วันที่ → อัปเดต · **CRC เก็บข้อมูลเอง (30/11/2026): ไม่สั่งลบ** — ลบการ์ด / เข้าคลัง / ย้ายช่องที่ NAYOO ไม่กระทบ CRC · ลบได้ที่ CRC (Admin) · CRC ล่ม → ส่งซ้ำเองตอนแก้การ์ดหรือเปิดบอร์ด (ทุก 5 นาที)
- ตั้งค่า (Cloudflare → Worker → Settings → Variables and Secrets): NAYOO `CRC_SYNC_URL` (Text, https) + `CRC_SYNC_SECRET` (Secret ≥ 32 ตัว) · CRC `NAYOO_SYNC_SECRET` (ค่าเดียวกัน) · ยังไม่ตั้ง = ไม่ส่ง (ไม่มีผลกับบอร์ด)
- ยืนยันตัวตน: HMAC-SHA256 ของ `timestamp.body` · CRC ปฏิเสธถ้าเวลาห่างเกิน 5 นาที

### 4.7 ความคิดเห็นในการ์ด Content (Production → บอร์ด Content · 27/11/2026)
- กดการ์ด → ส่วน "💬 ความคิดเห็น" ท้ายหน้าต่าง: ชื่อ · เวลา · ข้อความ · รูป/ไฟล์แนบ · บนบอร์ดแสดงจำนวน 💬 ที่การ์ด
- เขียน: ทุก Role ยกเว้น Observer · แก้: เฉพาะของตัวเอง · ลบ: ของตัวเอง หรือ Super Admin / Admin ลบของคนอื่นได้ (บันทึก Audit)
- ไฟล์: รูป JPG/PNG/WEBP, PDF, Word, Excel · ไม่เกิน 5 ไฟล์ · ไฟล์ละ 10 MB · รวม 25 MB · รูปถูกย่อในเครื่องก่อนอัปโหลด (ด้านยาว ≤ 1600 px)
- ตัวไฟล์อยู่ใน Cloudflare KV `ACC_FILES` (ร่วมกับไฟล์แนบระบบบัญชี · แผนฟรีรวม 1 GB) · ข้อมูลอยู่ใน D1 `CONTENT_COMMENTS` / `CONTENT_COMMENT_FILES`
- แจ้งเตือนผู้ร่วมงานในการ์ด (ไม่แจ้งคนเขียน) · ลบการ์ด → ลบความคิดเห็นและไฟล์ของการ์ดนั้นด้วย

### 4.6 Production note (Production → Production note · 24/11/2026)
- 4 ช่อง: ชื่อระบบ / ลิงก์ / ชื่อผู้ใช้ / รหัสผ่าน · เพิ่มแถวได้ไม่จำกัด · **Admin ขึ้นไป** เพิ่ม/แก้/ลบ · **ทุก Role** เห็น 3 ช่องแรก
- รหัสผ่าน: เข้ารหัส AES-GCM ในฐานข้อมูล (D1 ตาราง `PROD_NOTES`, คีย์ได้จาก `AUTH_SECRET`) · ไม่ส่งไปที่เบราว์เซอร์จนกว่าจะปลดล็อก
- ปลดล็อก: ใส่ **รหัสเปิดดู** → เห็นได้ 5 นาที (cookie httpOnly ผูกอีเมล) · ใส่ผิด 5 ครั้งใน 15 นาที → ล็อก 15 นาที
- รหัสเปิดดู: **Super Admin** ตั้ง/เปลี่ยนที่ ตั้งค่าระบบ → "รหัสเปิดดูรหัสผ่าน (Production note)" · เก็บเป็นแฮช PBKDF2 ใน APP_CONFIG
- Audit Log: เพิ่ม/แก้/ลบ, ตั้งรหัส, ปลดล็อก, ใส่ผิด, เปิดดูรหัสผ่านแต่ละรายการ
- ⚠️ เปลี่ยน `AUTH_SECRET` แล้ว รหัสผ่านที่เก็บไว้จะอ่านไม่ได้ (ต้องกรอกใหม่)

---

## 5. ข้อจำกัดที่ยังเหลือ
1. **Website Users มาจาก GA4 Reports snapshot หรือกรอกเอง** — ไฟล์ GA4 "หน้าและหน้าจอ" นับผู้ใช้รายหน้า (รวมกันไม่ได้) · snapshot ต้องมีทุกตารางเป็นช่วงวันที่เดียวกัน · ไฟล์ GA4 เป็นยอดรวมทั้งช่วง ตัดรายวันไม่ได้ · ยอดผู้ใช้รวมข้ามหลายช่วงรายงานไม่ได้ · เก็บรายละเอียด 300 อันดับแรก + (อื่น ๆ) · Search Console รองรับเฉพาะไฟล์หัวคอลัมน์ภาษาอังกฤษ (GA4 รองรับไทย/อังกฤษ แต่ทดสอบเฉพาะไฟล์ภาษาไทย) · Ads Cost per Page View ต้องมี Google Ads ช่วงเดียวกับรายงาน GA4
2. **Meta Ads และ Google Campaign Report เป็นยอดรวมทั้งช่วง** ตัดรายวันไม่ได้ เลือกช่วงย่อยจะได้ยอดทั้งรายงาน + คำเตือน (Google แก้ได้ด้วย Time series · Meta ต้องส่งออกแบบแยกวัน ซึ่งยังไม่รองรับ)
3. **ไฟล์ Facebook Page รายวัน (รายโพสต์) ไม่มี Reach/Views/Link Clicks** → นำเข้าไฟล์ Viewers / Link clicks ระดับเพจแทน · **Reach ของ Facebook Page ทุกจุดใช้ Viewers เทียบเคียง** (Facebook เปลี่ยน Reach ของเพจเป็น Viewers) ผลรวมรายวันนับคนซ้ำ ไม่ใช่ Unique · ไฟล์ระดับเพจไม่ระบุเพจ จึงตัดเพจตามการตั้งค่าไม่ได้ — ส่งออกเฉพาะเพจที่ต้องการ
4. **ยังไม่มีข้อมูลปีก่อน** → YoY เป็น Missing Data จนกว่าจะนำเข้าข้อมูลปี 2025
5. **Google Sheets ไม่มี transaction** — ควรให้มีผู้บันทึกข้อมูลพร้อมกันไม่มาก (ระบบมีการตรวจข้อมูลเก่า/ซ้ำแล้ว แต่ไม่ใช่ฐานข้อมูลจริง) · ขนาดข้อมูลที่เหมาะสมประมาณหลักหมื่นแถวต่อแท็บ
6. Staff เป็นข้อความอิสระ (สะกดต่างกัน = คนละคน)
7. Export ไฟล์ KPI เทียบ YoY เท่านั้น · Export Leads ยังไม่กรองตาม Status
8. Dependency มีคำเตือนความปลอดภัย 9 รายการ (npm audit) ในเครื่องมือ build/dev (wrangler/miniflare, glob CLI, postcss ระหว่าง build) — ไม่อยู่ในโค้ดที่ให้บริการผู้ใช้ แนะนำอัปเดตตามหัวข้อ 7

## 6. สิ่งที่ยังไม่ได้ทดสอบจริง
- **Export หลัง Phase 8** บนเว็บจริง (ดาวน์โหลด, เปิดใน Excel/Google Sheets) — ทดสอบผ่าน HTTP กับ production build แล้ว แต่ผู้ใช้ยังไม่ได้ยืนยัน
- **Phase 9 Integration รันบน Node (next start)** ไม่ใช่ Cloudflare Workers runtime · Google Sheets/Login เป็นตัวจำลอง (Phase 1–4, 6, 7 ผู้ใช้ยืนยันบนเว็บจริงแล้ว)
- เบราว์เซอร์จริงหลายรุ่นและมือถือ (ทดสอบ HTML ที่เซิร์ฟเวอร์ส่ง ไม่ได้รัน JavaScript ฝั่งหน้าเว็บอัตโนมัติ)
- ข้อมูลปริมาณมาก (หลายเดือน/หลายหมื่นแถว) — ทดสอบด้วยข้อมูล ก.ย. 2026 เท่านั้น
- ข้อมูลปีก่อนจริง (YoY ทดสอบด้วยข้อมูลสมมติในชุดทดสอบ)
- รายงานยอดขาย Excel จากระบบบัญชีจริง (ทดสอบด้วยไฟล์จำลองตามโครงสร้างในสเปก)
- Website Analytics บนเว็บที่ deploy จริง (ทดสอบในเบราว์เซอร์จริงกับ production build + Sheet จำลองแล้ว) · Looker Studio (นอกขอบเขต)

## 7. สำรองข้อมูลและการดูแลระบบ
- **สำรอง Google Sheet อัตโนมัติ:** ตั้งค่า → ตั้งค่าระบบ → สำรองข้อมูล — คัดลอกสคริปต์ไปวางใน Apps Script ของ Sheet (บัญชีเจ้าของ) แล้วรัน installWeeklyBackup ครั้งเดียว

**สำรองข้อมูล**
- ทุกเดือน (หลังนำเข้าข้อมูลครบ): Google Sheet → File → **Make a copy** ตั้งชื่อ `NAYOO_backup_YYYY-MM` เก็บในโฟลเดอร์ที่จำกัดสิทธิ์
- ก่อนงานใหญ่ (อัปเดตระบบ, นำเข้าข้อมูลย้อนหลังจำนวนมาก, ลบแถวด้วยมือ): File → Version history → **Name current version**
- เก็บ **ไฟล์ต้นฉบับ** ทุกไฟล์ที่นำเข้าไว้ใน Google Drive (`YYYY-MM_แหล่ง_ชื่อรายงาน`) — ระบบไม่ได้เก็บไฟล์ให้ ใช้นำเข้าใหม่ได้ถ้าข้อมูลเสียหาย
- กู้คืน: Version history ของ Google Sheet หรือคัดลอกแท็บจากไฟล์สำรอง แล้วกด ตั้งค่า → ตรวจสอบระบบ

**สิทธิ์ผู้ใช้ (11/11/2026)**
- Role: Super Admin · Admin · AE · Marketing · Production · Observer (ใหม่ — ดูอย่างเดียว)
- ทุก Role เปิดดูได้ทุกหน้า ยกเว้น: ตั้งค่าระบบ / ตั้งเป้าประสิทธิภาพรายคน = Super Admin · ส่งออกข้อมูล / นำเข้า Revenue = Admin ขึ้นไป · เอกสารบัญชี / สรุปบัญชี / Revenue (การเงิน) = Super Admin, Admin, AE
- แก้ไขได้ตามสิทธิ์เดิม (ตรวจที่ API): Role ที่แก้ไม่ได้เห็นหน้าแบบอ่านอย่างเดียว (ไม่มีปุ่มเพิ่ม/แก้/ลบ/นำเข้า · บอร์ดลากไม่ได้)
- Marketing / Production / Observer ไม่เห็นตัวเลขการเงิน (ยอดขาย / ราคา Product ของ Developer ถูกตัดที่ API) · เห็นข้อมูลลูกค้าได้ · ประสิทธิภาพรายคนเห็นเฉพาะของตัวเอง

**การล็อกอิน (19/11/2026)**
- ล็อกอินด้วย Google ครั้งเดียวอยู่ได้ 30 วัน (ต่ออายุเองเมื่อใช้งาน · ไม่ได้เปิดเกิน 30 วันต้องล็อกอินใหม่) · ระบบยังตรวจสิทธิ์จาก APP_USERS ทุก 5 นาที — ปิดผู้ใช้ / เปลี่ยน Role มีผลภายใน 5 นาที

**การแจ้งเตือน (20/11/2026)**
- กระดิ่งบนแถบด้านบน: งานที่ต้องทำ (คำนวณสด เฉพาะรายการที่ตัวเองเป็น Staff / อยู่ในการ์ด) + การแจ้งเตือนเมื่อมีการเปลี่ยนแปลง (ตาราง NOTIFICATIONS บน D1 เก็บ 90 วัน)
- ไม่แจ้งการกระทำของตัวเอง · การ์ด Content เข้าช่อง ART WORK / VIDEO → แจ้งผู้ใช้ตำแหน่ง Production ที่ยังไม่มีชื่อในการ์ด ให้กด "รับงานนี้"

**ดูแลระบบ**
- เปิด **ตั้งค่า → ตรวจสอบระบบ** สัปดาห์ละครั้ง (แท็บ/คอลัมน์ครบ, การนำเข้าค้าง, Secret รั่ว)
- ผู้ใช้: เพิ่ม / เปลี่ยน Role / ระงับ ที่หน้า **ตั้งค่า → สมาชิกและสิทธิ์** (Admin เท่านั้น ไม่มีการลบ ใช้ระงับแทน) · ทบทวนรายชื่อทุกไตรมาส · ระหว่าง Google OAuth อยู่โหมด Testing ผู้ใช้ต้องอยู่ใน Test users (จำกัด 100 คน) — ถ้าจะเปิดใช้กว้าง ให้ Publish app
- Secret (`AUTH_SECRET`, `AUTH_GOOGLE_SECRET`, `GOOGLE_PRIVATE_KEY`) อยู่ใน Cloudflare เท่านั้น · ถ้าสงสัยว่ารั่ว: สร้างคีย์ Service Account ใหม่ ลบคีย์เก่า แล้วอัปเดต Secret · หมุน `AUTH_SECRET` = ทุกคนต้องล็อกอินใหม่
- ตรวจ **Audit Log** (แท็บ `AUDIT_LOG`) เมื่อพบตัวเลขผิดปกติ: ใครนำเข้า/แก้/ลบ/ส่งออกอะไรเมื่อไร
- **Cloudflare Workers แผนฟรี:** 100,000 requests/วัน (รีเซ็ตเที่ยงคืน UTC) และ CPU 10 ms ต่อคำขอ (ไม่นับเวลารอ Google) — ใช้งานจริงผ่านแล้วกับไฟล์ ก.ย. 2026 · ถ้าวันหนึ่งนำเข้าไฟล์ใหญ่มากแล้วเจอ Error 1102 (เกิน CPU) ให้แบ่งไฟล์เป็นช่วงสั้นลง หรืออัปเกรดแผน Workers Paid
- **Google Sheets API:** อ่าน/เขียนอย่างละ 300 ครั้ง/นาที/โปรเจกต์ และ 60 ครั้ง/นาที/ผู้ใช้ — ระบบเรียกผ่าน Service Account เดียว จึงนับเป็นผู้ใช้เดียว (~60 ครั้ง/นาที) · หน้า Dashboard หนึ่งครั้งใช้ราว 2–3 คำขอ ถ้าหลายคนเปิดพร้อมกันบ่อย ๆ อาจเจอ 429 ระบบลองใหม่ให้อัตโนมัติ ถ้ายังไม่ได้ให้รอ 1 นาที
- **อัปเดต dependency** ทุก 3–6 เดือน หรือเมื่อมีช่องโหว่ร้ายแรง: บนเครื่องที่มี Node 20+ รัน `npm audit fix` → `bash tests/run-all.sh` → ถ้าผ่านค่อย commit (อย่าใช้ `--force` โดยไม่ทดสอบ เพราะจะอัปเกรด Next เป็นเวอร์ชันใหญ่)
- **ก่อน deploy ทุกครั้ง:** `npx opennextjs-cloudflare build` แล้ว `bash tests/run-all.sh` (วางไฟล์ตัวอย่างใน `tests/fixtures` ตาม README ในโฟลเดอร์นั้น)

## 8. ชุดทดสอบ
`bash tests/run-all.sh` — 623 รายการ (security, sales, import, dashboard, overview, fbactions, performance, yoy, kpicard, website, fbpage, e2e, http-integration, browser-website)
- `tests/e2e.test.mts`: ทุกโมดูลผ่าน service + Google Sheets จำลอง
- `tests/integration/run.mjs`: เปิด production build จริง ล็อกอินด้วยคุกกี้เซสชันจริงตาม Role แล้วเรียกหน้าเว็บ/API (ต้อง build ก่อน)
- `tests/integration/browser-website.mjs`: เปิดหน้า Website ใน Chromium จริง อัปโหลดไฟล์จริง 9 ไฟล์ (รวม Reports snapshot) นำเข้า กรอกยอดผู้ใช้ แล้วตรวจหน้า Performance ต.ค. และ ก.ย. (ต้องมี Playwright)
- ไฟล์ข้อมูลจริงไม่อยู่ใน repo (มีตัวเลขธุรกิจ) — ดู `tests/fixtures/README.md`

## 9. ระบบทีม: หน้าบุคคล · 1:1 · JD · RACI · พิชชิ่ง · ปฏิทินบริษัท (10/12/2026)

Master Prompt "ระบบทีม" เฟส 0–6 · รายละเอียดการตัดสินใจและผลทดสอบแต่ละเฟสอยู่ใน `DEVELOPMENT_STATUS.md` (หัวข้อ "ระบบทีม เฟส …") · เกณฑ์ตรวจรับใน `ACCEPTANCE.md`

### 9.1 หลักสิทธิ์ (ข้อยกเว้นของ "ทุก Role เปิดได้ทุกหน้า")
- ข้อมูลรายคน (1:1 · JD · คะแนนพิชชิ่ง · โน้ตปฏิทิน) เห็นเฉพาะ **Super Admin และเจ้าตัว** — Admin และตำแหน่ง admin_office ไม่เห็นของคนอื่น
- ตรวจใน service ทุกฟังก์ชันผ่าน `src/lib/people-guard.ts` (`canViewPerson` · `requireSuperAdmin` · `requireViewPerson` · `requireSelf` · `personScope`) ไม่พึ่งการซ่อนเมนู · route handler เรียก `requireRole` แล้วส่ง viewer ต่อ
- ชื่อเล่น ↔ อีเมล: `src/lib/team-nicknames.ts` (ใช้กับข้อมูลตั้งต้น JD / RACI และรับนัดจาก LILY) — เพิ่มคนใหม่ให้เพิ่มที่ไฟล์นี้

### 9.2 ตารางใหม่ (ทั้งหมดอยู่บน D1 · ประกาศใน `src/lib/*-schema.ts` · อยู่ใน `NATIVE_TABS` ของ `d1-groups.ts` และ `NATIVE_DEFS` ของ `content.ts`)
| เฟส | ไฟล์ schema | ตาราง |
|---|---|---|
| 1 | `one-on-one-schema.ts` | `ONE_ON_ONES` · `ONE_ON_ONE_TOPICS` · `ONE_ON_ONE_AGREEMENTS` |
| 2 | `jd-schema.ts` | `JD_TEMPLATES` · `JD_ITEMS` (+`prev_item_id`) · `JD_ASSIGNMENTS` · `JD_PROGRESS` |
| 3 | `raci-schema.ts` | `RACI_TASKS` · `RACI_CELLS` · `RACI_LOG` |
| 4 | `pitch-schema.ts` | `PITCH_ROUNDS` · `PITCH_ENTRIES` · `PITCH_SCORES` (คอมเมนต์รวม = criterion_key `_comment`) |
| 5A | `calendar-schema.ts` | `CAL_EVENTS` (+`remind_minutes`) · `CAL_ATTENDEES` (+`remind_morning_at`, `remind_before_at`) · `CAL_NOTES` (+`reminded_at`, +`visibility` / `shared_with` แชร์โน้ต 11/12/2026) |
| อีเวนต์ | `APP_CONFIG` | คีย์ใหม่ `account_event_details` = JSON { ชื่ออีเวนต์: { start, end, location } } (ไม่แตะ `account_events` เดิม) |

### 9.3 ไฟล์หลักแต่ละเฟส
| เฟส | Server | API | หน้า / คอมโพเนนต์ | เทสต์ |
|---|---|---|---|---|
| 0 | `people-guard.ts` · `team-nicknames.ts` · เมนู ทีม ใน `roles.ts` (`TEAM_LIVE`) | – | – | `people-guard.test.mts` |
| 1 | `one-on-one.ts` · `one-on-one-service.ts` · `admin-follow-service.ts` (`teamFollowOf`) · `perf-admin.ts` (ข้อตกลงที่แชร์) | `/api/people/one-on-one` · `/api/cron/team-daily` | `/people` `TeamOverview.tsx` · `/people/[id]` `PersonTabs.tsx` `OneOnOne.tsx` | `one-on-one.test.mts` |
| 2 | `jd.ts` · `jd-service.ts` | `/api/jd` · `/api/people/jd` | `/settings/jd` `JdSettings.tsx` · `JdTab.tsx` | `jd.test.mts` |
| 3 | `raci.ts` (CSV ตั้งต้น) · `raci-service.ts` | `/api/raci` | `/raci` `RaciBoard.tsx` · กล่องในหน้า `/staff-performance` | `raci.test.mts` |
| 4 | `pitch.ts` · `pitch-service.ts` | `/api/pitch` · `/api/people/pitch` | `/pitching` · `/pitching/decision` `Pitching.tsx` | `pitch.test.mts` |
| 5A | `calendar.ts` · `calendar-service.ts` · `account-service.ts` (`saveEventDetail`, `companyEvents`) | `/api/calendar` · `/api/cron/calendar` · `/api/account/events` (PUT `{detail}`) | `/calendar` `CompanyCalendar.tsx` · `ContentCalendar.tsx` / `ContentBoard.tsx` (โน้ต + แสดงนัดหมาย) · `EventsManager.tsx` | `calendar.test.mts` |
| 5B | `gcal.ts` · `env.ts` (`env.gcal`) | (ผ่าน `/api/calendar` action `event_gcal_retry`) | ช่องติ๊กใน `CompanyCalendar.tsx` · หน้า `/terms` `/privacy` | `gcal.test.mts` |
| 5C | `calendar-external.ts` | `/api/calendar/events/external` (คีย์ `x-nayoo-key`) | – | `lily-external.test.mts` |
| 6 | `guides/manual.ts` (คู่มือ ทีมและปฏิทิน) | – | `/calendar/manual` | `team-permissions.test.mts` |

### 9.4 วิธีใช้งาน (ย่อ — คู่มือเต็มในระบบ: ปฏิทิน → คู่มือทีมและปฏิทิน)
- **หน้าบุคคล** (ทีม → หน้าบุคคล): ผู้บริหารเห็นรายชื่อทีม + สถานะ 1:1 / ข้อตกลงค้าง / % JD · พนักงานเข้าหน้าของตัวเอง · แท็บ 1:1 · เช็กลิสต์ JD · คะแนนพิชชิ่ง · หน้าที่
- **1:1:** ผู้บริหาร ＋ เริ่มบันทึก (เดือนละฉบับ) → ข้อมูลสด KPI/งานค้าง/ข้อตกลงค้าง/หัวข้อ/JD → ฟอร์ม 5 ขั้น (บันทึกร่างอัตโนมัติ) → ✓ บันทึกเสร็จ (เก็บ snapshot + แจ้งพนักงาน) · พนักงานเพิ่มหัวข้อ / ติ๊กข้อตกลง
- **JD:** ทีม → เช็กลิสต์ JD → สร้างข้อมูลตั้งต้น → นำเข้าจากข้อความ (# = section) → ผูกคน · พนักงานส่งหลักฐาน · ผู้บริหารประเมิน (ในแท็บ JD หรือระหว่าง 1:1)
- **RACI:** ทีม → หน้าที่ของทีม · ผู้บริหารกดช่องวนรหัส + วันที่มีผล · ประวัติในแท็บ ประวัติการเปลี่ยน
- **พิชชิ่ง:** ทีม → พิชชิ่ง → รอบใหม่ (เกณฑ์รวม 100%) → ให้คะแนน 1–5 ทีละผู้เสนอ → ปิดรอบ (ล็อก) · ทีม → สรุปตัดสิน (พิชชิ่ง 30% + ผลงาน 70% · baseline JD ไม่ผ่าน = ไม่คำนวณ)
- **ปฏิทิน:** เมนูบนสุด ปฏิทิน · ＋ → นัดหมาย / โน้ต · ปฏิทินรวม / ของฉัน · ชั้นข้อมูล · ผู้บริหาร "ดูของ" · อีเวนต์บริษัทตั้งวันที่ งาน Admin → ข้อมูลบริษัท → 📅 วันจัดงาน (Super Admin / Admin)

### 9.5 Cron (worker.ts · wrangler.jsonc)
| เวลา | cron | งาน |
|---|---|---|
| ทุกวัน 05:00 | `0 22 * * *` | ดึง Meta ต้นเดือน → เมื่อวาน (17/12/2026) |
| ทุกวัน 05:00 (ทำจริงวันที่ 3–7) | `0 22 * * *` | ดึง Website GA4 / Search Console เดือนที่แล้ว (`/api/cron/web-sync` · 17/12/2026) |
| ทุกวัน 08:00 | `0 1 * * *` | `/api/cron/team-daily`: วันที่ 1 เชิญเพิ่มหัวข้อ 1:1 · วันที่ 7 เตือนผู้บริหารว่ายังไม่ได้คุยกับใคร · ข้อตกลงครบกำหนดอีก 3 วัน |
| ทุก 15 นาที | `*/15 * * * *` | `/api/cron/calendar`: เตือน 08:00 วันนัด + ก่อนเริ่ม · โน้ตตั้งเวลา · ลองส่ง Google Calendar ซ้ำ |

### 9.6 Secret ใหม่ (Cloudflare → Worker → Variables and Secrets · ไม่ตั้ง = ฟีเจอร์นั้นปิดเงียบ ๆ)
| Secret | ใช้กับ | วิธีตั้ง |
|---|---|---|
| `GCAL_CLIENT_ID` · `GCAL_CLIENT_SECRET` · `GCAL_REFRESH_TOKEN` | ส่งเชิญ Google Calendar + Meet จากบัญชีบริษัท | `SETUP.md` หัวข้อ Google Calendar |
| `NAYOO_CAL_KEY` | รับนัดจาก LILY (ตั้งคีย์เดียวกันที่ Worker ของ LILY) | `SETUP.md` หัวข้อ รับนัดจาก LILY |

### 9.6b หน้า ข้อมูลบริษัท (งาน Admin → ข้อมูลบริษัท · 10/12/2026)
รวม อีเวนต์ (เอกสารบัญชี) + วันจัดอีเวนต์บริษัท · วันหยุดบริษัท · สิ่งที่รอจากลูกค้า (การ์ด Content งานขาย) ไว้หน้าเดียว · **Super Admin และ Admin แก้ได้** (Role อื่นเปิดไม่ได้) · ไฟล์: `src/app/(app)/settings/company/page.tsx` · `src/components/CompanySettings.tsx` · API `/api/settings/company` (GET · POST holiday_add / holiday_delete / wait_kinds — ใช้ฟังก์ชันเดิมใน `perf-service.ts`) · อีเวนต์ใช้ `/api/account/events` เดิม · เอาส่วนเหล่านี้ออกจาก ตั้งค่าระบบ และ ตั้งเป้าประสิทธิภาพรายคน (เหลือข้อความชี้มาหน้านี้) · `/api/perf/settings` ยังรับ action เดิมได้ (Super Admin)

### 9.7 ข้อจำกัด / สิ่งที่ต้องรู้
- 1:1 กันซ้ำด้วยรหัส `oo:<เดือน>:<อีเมล>` + ตรวจก่อนบันทึก (ไม่มี unique index ระดับฐานข้อมูล — ทีมเล็ก ผู้บันทึกคนเดียว)
- ข้อตกลงที่แชร์ขึ้นหน้างานต้องตามเฉพาะเมื่อเลยกำหนด และยังไม่นับคะแนน admin_office.team_follow
- ชั้นงาน Production ในปฏิทินเรียก `getBoard()` (มี sync CRC / เก็บคลังอัตโนมัติแบบหน่วงเวลาเหมือนเปิดบอร์ด)
- Meet ของบัญชี Gmail ฟรี: ประชุม 3 คนขึ้นไปจำกัด 60 นาที · บัญชี Gmail ต้อง Publish OAuth app (In production) ไม่เช่นนั้น refresh token หมดอายุ 7 วัน
- เพิ่มพนักงานใหม่: เพิ่มผู้ใช้ + ตำแหน่ง (ตั้งค่าระบบ / ตั้งเป้าประสิทธิภาพ) และเพิ่มชื่อเล่นใน `team-nicknames.ts` ถ้าจะสั่งนัดผ่าน LILY ด้วยชื่อเล่น

## ดู Error ของเว็บจริง (1/11/2026)
Cloudflare Dashboard → Workers & Pages → buriram-nayoo-dashboard → **Logs** — error จาก API และหน้าที่โหลดข้อมูลไม่สำเร็จบันทึกเป็น JSON `{ level: "error", where, name, message }` (ไม่มีข้อมูลลูกค้า) · เปิดไว้ใน `wrangler.jsonc` → `observability`
