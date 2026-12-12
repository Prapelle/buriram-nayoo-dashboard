# DEVELOPMENT_STATUS — Buriram NAYOO Marketing Dashboard

อัปเดตล่าสุด: Phase 10 (27/10/2026) · **ครบทุก Phase ตาม Master Prompt** (Phase 5 ข้ามตามที่ผู้ใช้ตัดสินใจ) · เอกสารส่งมอบ: `HANDOVER.md`

## สถานะรวม
| Phase | งาน | สถานะ |
|---|---|---|
| 0 | Audit, Backup & Plan | เสร็จ |
| 1 | Facebook Page CSV: Metric Date + Business Key | เสร็จ · ผู้ใช้ยืนยันบนเว็บจริงแล้ว (27/10/2026) |
| 2 | Marketing Overview: Total Paid Media Spend / Total Leads / CPL | เสร็จ · ผู้ใช้ยืนยันบนเว็บจริงแล้ว (27/10/2026) |
| 3 | Facebook Ads Action Names | เสร็จ · ผู้ใช้ยืนยันบนเว็บจริงแล้ว (27/10/2026) |
| 4 | Lead Management (ฟิลด์ใหม่ + Need/Status Logic) | เสร็จ · ผู้ใช้ยืนยันบนเว็บจริงแล้ว (27/10/2026) |
| 5 | Website Analytics Import | **เสร็จ 28/10/2026** (ทดสอบอัตโนมัติ + เบราว์เซอร์จริงผ่าน · ยังไม่ทดสอบบนเว็บจริง) |
| 6 | Marketing Performance Dashboard (+ กราฟ Lead ตาม Buy/Sell Status) | เสร็จ · ผู้ใช้ยืนยันบนเว็บจริงแล้ว (27/10/2026) |
| 7 | YoY Comparison | เสร็จ · ผู้ใช้ยืนยันบนเว็บจริงแล้ว (27/10/2026) |
| 8 | Export (Looker Studio ถูกตัดออกจากขอบเขต) | เสร็จ (ทดสอบอัตโนมัติ + HTTP Integration ผ่าน · ผู้ใช้ยังไม่ได้รายงานผลบนเว็บจริง) |
| 9 | Integration Testing | เสร็จ (310/310 ผ่าน) |
| 10 | Final Audit & Handover | **เสร็จ** — ดู `HANDOVER.md` |
| — | Role Observer + ทุก Role ดูได้ทุกหน้า (11/11/2026) | เสร็จ · เทสต์ทั้งชุดผ่าน (696 รายการ) · รายละเอียดสิทธิ์ใน `HANDOVER.md` |
| — | นำเข้า Lead จาก CSV / XLSX + ปุ่มดาวน์โหลดฟอร์ม ในหน้า Leads (12/11/2026) | เสร็จ · กรองชื่อ / เบอร์โทร / Line ซ้ำ (ฝั่งเดียวกัน) · เทสต์ทั้งชุดผ่าน (705 รายการ) |
| — | รายละเอียด Product (บัญชี → Product) เติมในใบเสนอราคาอัตโนมัติ (19/11/2026) | เสร็จ · เก็บใน APP_CONFIG `product_details` · เทสต์ทั้งชุดผ่าน (708 รายการ) |
| — | Production note (ตั้งค่า): เก็บชื่อระบบ/ลิงก์/ผู้ใช้/รหัสผ่าน · รหัสผ่านเข้ารหัส + ต้องใส่รหัสเปิดดู (Super Admin ตั้ง) เห็น 5 นาที (24/11/2026) | เสร็จ · เทสต์ทั้งชุดผ่าน 743 รายการ |
| — | ความคิดเห็นในการ์ด Content: ข้อความ + รูป/ไฟล์แนบ · แจ้งเตือนผู้ร่วมงาน (27/11/2026) | เสร็จ · เทสต์ทั้งชุดผ่าน |
| — | แท็ก CRC (กรอบน้ำเงิน) + ส่งโพสต์ PUBLISHED ไป crc-marketing-dashboard "Post จาก Fact digital" (30/11/2026) | เสร็จ · รอตั้งรหัสลับใน Cloudflare |
| — | คลังงาน Content (การ์ดเสร็จเกิน 90 วันเข้าคลังอัตโนมัติ · บอร์ดโหลดเฉพาะที่ใช้งาน) + CRC เก็บข้อมูลเอง (ไม่สั่งลบ) (30/11/2026) | เสร็จ |
| ทีม 0 | ระบบทีม เฟส 0: helper สิทธิ์ข้อมูลรายคน (`people-guard.ts`) · เมนู "ทีม" · ตารางชื่อเล่น–อีเมล · ตรวจโน้ต To-do (10/12/2026) | เสร็จ · ผู้ใช้ยืนยันตารางชื่อ–อีเมลแล้ว (10/12/2026) · รายละเอียดหัวข้อ "ระบบทีม เฟส 0" ท้ายไฟล์ |
| ทีม 1 | ระบบทีม เฟส 1: หน้าบุคคล + 1:1 รายเดือน (10/12/2026) | เสร็จ · merge เข้า main แล้ว (10/12/2026) · รายละเอียดหัวข้อ "ระบบทีม เฟส 1" ท้ายไฟล์ |
| ทีม 2 | ระบบทีม เฟส 2: เช็กลิสต์ JD รายตำแหน่ง (10/12/2026) | เสร็จ · merge เข้า main แล้ว (10/12/2026) · รายละเอียดหัวข้อ "ระบบทีม เฟส 2" ท้ายไฟล์ |
| ทีม 3 | ระบบทีม เฟส 3: หน้าที่ของทีม (RACI) (10/12/2026) | เสร็จ · merge เข้า main แล้ว (10/12/2026) · รายละเอียดหัวข้อ "ระบบทีม เฟส 3" ท้ายไฟล์ |
| ทีม 4 | ระบบทีม เฟส 4: คะแนนพิชชิ่ง (10/12/2026) | เสร็จ · merge เข้า main แล้ว (10/12/2026) · รายละเอียดหัวข้อ "ระบบทีม เฟส 4" ท้ายไฟล์ |
| ทีม 5A | ระบบทีม เฟส 5A: ปฏิทินบริษัท (10/12/2026) | เสร็จ · merge เข้า main แล้ว (10/12/2026) · ชั้นอีเวนต์บริษัท merge แล้ว · รายละเอียดหัวข้อ "ระบบทีม เฟส 5A" ท้ายไฟล์ |
| ทีม 5B | ระบบทีม เฟส 5B: Google Calendar + ลิงก์ Meet จากอีเมลบริษัท (10/12/2026) | เสร็จ · merge เข้า main แล้ว (10/12/2026) · ผู้ใช้ต้องใส่ Secret 3 ค่า (SETUP.md) · รายละเอียดหัวข้อ "ระบบทีม เฟส 5B" ท้ายไฟล์ |
| ทีม 5C | ระบบทีม เฟส 5C: รับนัดจาก LILY (10/12/2026) | เสร็จ · merge เข้า main แล้ว (10/12/2026) · ผู้ใช้ต้องตั้ง Secret NAYOO_CAL_KEY ทั้งสองฝั่ง (SETUP.md) · รายละเอียดหัวข้อ "ระบบทีม เฟส 5C" ท้ายไฟล์ |

## ข้อจำกัดของ Audit รอบนี้ (ต้องอ่านก่อน)
- ตรวจจาก **Source Code, ตัวสร้างโครงสร้าง Sheet (schema.ts) และไฟล์ตัวอย่าง CSV/Excel** เท่านั้น
- **ไม่เห็น Google Sheet จริงของคุณ, Cloudflare จริง และรายงาน Looker Studio ของคุณ** จึงยังไม่รู้ว่าในระบบจริงมีข้อมูลกี่แถว, มี Lead จริงหรือไม่, Looker เชื่อมกับอะไร ข้อมูลส่วนนี้ต้องขอจากผู้ใช้ (ดูหัวข้อ "ข้อมูลที่ต้องการ")
- ห้ามสมมติว่า Schema ใน Sheet จริงตรงกับโค้ด: ใช้ ตั้งค่า → ตรวจสอบระบบ เพื่อยืนยัน

## 1) โครงสร้างโปรเจกต์ที่พบจริง
- **Framework:** Next.js 16 (App Router, Turbopack) + React 19.2 + TypeScript + Tailwind 4
- **Hosting:** Cloudflare Workers ผ่าน OpenNext (@opennextjs/cloudflare) Deploy จาก GitHub
- **ฐานข้อมูล:** Google Sheets ผ่าน REST API ฝั่ง Server (Service Account, JWT ด้วย `jose`) ไม่มี Supabase/ฐานข้อมูลอื่น
- **Login:** Auth.js (next-auth v5) + Google OAuth อนุญาตเฉพาะอีเมลใน `APP_USERS` (+ `INITIAL_ADMIN_EMAIL`) Role: super_admin / admin / ae / marketing (ดูส่วน 4/11/2026 ท้ายไฟล์ · ค่า "sales" เดิม = ae) ตรวจฝั่ง Server ทุก Route (`requireRole`) ปฏิเสธคำขอข้ามเว็บ
- **ขนาดโค้ด:** 74 ไฟล์ .ts/.tsx ประมาณ 4,600 บรรทัด
- **หน้าจอ (13):** ภาพรวมการตลาด `/`, นำเข้า CSV, Facebook Page, Facebook Ads, Google Ads, LINE OA, Leads, Sales, Sales/นำเข้า, ส่งออกข้อมูล, ตั้งค่า, login, [slug] (placeholder)
- **API (13):** auth, init, health, import (plan/commit/history), line-oa, leads, sales (plan/commit/history), export ([dataset], sales-transactions)
- **ชุดเทสต์:** security / import / dashboard / sales / e2e (ใช้ Google Sheets จำลองในหน่วยความจำ) + `tests/run-all.sh`
- **เอกสาร:** README, docs/SETUP, docs/OPERATIONS, docs/ACCEPTANCE (ฉบับก่อน Master Prompt นี้)

## 2) Google Sheets Schema ที่พบ (จากโค้ด)
ตัวสร้างโครงสร้างสร้าง **30 แท็บ** และเพิ่มคอลัมน์ที่ขาดต่อท้ายเท่านั้น (ไม่ลบ/ไม่เปลี่ยนชื่อของเดิม)

| กลุ่ม | แท็บ |
|---|---|
| ระบบ | APP_USERS, APP_CONFIG, SERVICE_CATALOG, AREA_MAPPINGS, IMPORT_BATCHES, IMPORT_ERRORS, AUDIT_LOG, SALES_IMPORT_LOG |
| การตลาด | FB_PAGE_POSTS, META_ADS, GOOGLE_ADS_CAMPAIGNS + รายละเอียด Google Ads 15 แท็บ (SEARCH_TERMS, SEARCH_WORDS, KEYWORDS, NETWORK, AGE, GENDER, GENDER_AGE, SCHEDULE_DAY/HOUR/DAY_HOUR, OPT_SCORE, CAMPAIGN_CHANGES, DEVICES, TIME_SERIES, AUCTION_INSIGHTS) |
| กรอกมือ/ธุรกิจ | LINE_OA_MONTHLY, LEADS, SALES, SALES_TRANSACTIONS |
| **ไม่มี** | ตาราง Website Analytics (ยังไม่มีแท็บหรือไฟล์ที่ทำหน้าที่นี้) |

### แท็บที่เกี่ยวกับ Master Prompt โดยตรง
**FB_PAGE_POSTS (30 คอลัมน์):** `record_id, page_id, post_id, page_name, title, description, publish_time, permalink, post_type, metric_period_label, snapshot_date, views, reach, reactions_comments_shares, reactions, comments, shares, seconds_viewed, average_seconds_viewed, estimated_earnings_usd, ad_cpm_usd, ad_impressions, total_clicks, other_clicks, link_clicks, raw_json, row_key, source_batch_id, source_filename, imported_at`
- Business Key ปัจจุบัน: `page_id|post_id` (ไม่มี metric_date) · คอลัมน์ `Date` ของไฟล์ถูกเก็บเป็นข้อความใน `metric_period_label` · วันที่ตัวเลขสะสมใช้ `snapshot_date` (วันที่ผู้ใช้ยืนยันตอนนำเข้า)
- ถ้านำเข้าไฟล์ใหม่ที่ Post เดิม ระบบ **อัปเดตทับแถวเดิม** (ไม่เก็บเป็นอีกแถว)

**META_ADS (30 คอลัมน์):** `result_indicator` เก็บค่าต้นฉบับตรง ๆ เช่น `actions:post_engagement` · Key = ช่วงรายงาน + ad_set_name + ad_name (+ลำดับ ถ้าชื่อซ้ำ)

**LEADS (29 คอลัมน์):** `lead_id, lead_code, received_at, customer_name, company_name, phone, email, source_channel, campaign_name, utm_source, utm_medium, utm_campaign, area, service_category, service_interest, need_description, owner_email, status, contactable, last_contacted_at, next_follow_up_at, qualified_at, won_at, lost_reason, notes, created_by, created_at, updated_by, updated_at`

**GOOGLE_ADS_CAMPAIGNS:** `cost_thb, clicks, ctr_pct, area` ต่อแคมเปญต่อช่วงรายงาน · **GOOGLE_ADS_TIME_SERIES:** รายวัน (`date, clicks, impressions, avg_cpc_thb, cost_thb`)

## 3) ฟังก์ชันเดิมที่ทำงานอยู่
- **Import (CSV):** ตรวจประเภทไฟล์จาก header, Preview, ตรวจวันที่/ตัวเลข/ซ้ำ, ยืนยันก่อนเขียน, ประวัติ, Error Report, ป้องกันไฟล์ซ้ำ (SHA-256) · รองรับ Facebook Page, Facebook Ads และ Google Ads 16 ประเภท
- **Import (Excel .xlsx):** ตัวอ่าน xlsx ไม่พึ่งไลบรารี (ใช้กับรายงานยอดขาย) → **นำกลับมาใช้กับ Website Analytics ได้**
- **Dashboard ภาพรวม:** KPI, กราฟ, ตัวกรอง (วันที่ ช่องทาง Campaign พื้นที่ Service) · **Sales Dashboard** แยกต่างหาก
- **Leads:** เพิ่ม/แก้ไข/ค้นหา/กรอง/เปลี่ยนสถานะ/ลบ, Lead Code, เตือนซ้ำ · **LINE OA** รายเดือน
- **Export:** 23 ชุดข้อมูล, UTF-8 BOM, วันที่ ISO, ป้องกัน CSV Injection, จำกัดสิทธิ์ตาม Role
- **ความปลอดภัย/Ops:** ตรวจสอบระบบ, Audit Log, Security Headers

## 4) Gap Analysis เทียบ Master Prompt

### TASK 1 — Facebook Page CSV (ลำดับสำคัญ 2)
| ข้อกำหนด | สถานะปัจจุบัน | หมายเหตุ |
|---|---|---|
| นำเข้า CSV ตัวอย่างได้ | **ทำได้แล้ว** | ไฟล์ตัวอย่าง 55 แถว นำเข้าผ่านในระบบจริงแล้ว |
| header ตามรายการใน Master | **ตรงทุกคอลัมน์** | ไฟล์ตัวอย่างมีเพิ่ม: Views, Reach, Total clicks, Other Clicks, Link Clicks, Matched Audience… (รายการใน Master ไม่ได้ระบุ แต่ระบบรองรับและใช้อยู่) |
| `metric_date` จากคอลัมน์ `Date` | **ขาด** | ในไฟล์ตัวอย่าง `Date` = **"Lifetime" ทั้ง 55 แถว** ไม่ใช่วันที่ → ต้องการคำตัดสินของผู้ใช้ (ข้อ A) |
| Business Key `page_id+post_id+metric_date` | **ขาด** | ปัจจุบัน `page_id+post_id` และอัปเดตทับ |
| โพสต์เดิมวันใหม่ → เก็บเพิ่ม | **ทำไม่ได้ในตอนนี้** | ถูกอัปเดตทับ |
| แยก Metric Date จาก Publish Date ตอนกรอง | **ยังไม่แยก** | Dashboard/Export กรองด้วย publish_time |
| ห้ามรวม Reach หลายวันเรียก Unique Reach | **มีบางส่วน** | ป้ายเขียนว่า "ผลรวม Reach ของโพสต์ (Lifetime)" แต่เมื่อมีหลายแถวต่อโพสต์ การรวมจะนับซ้ำ → ต้องออกแบบใหม่ใน Phase 1/2 |
| นำเข้าซ้ำไม่ซ้ำ / ข้อมูลเดิมไม่หาย / Export ใช้ได้ | ทำได้ในรูปแบบปัจจุบัน | ต้องรักษาเมื่อเปลี่ยน Key |

### TASK 2 — Marketing Overview
| ข้อกำหนด | สถานะปัจจุบัน |
|---|---|
| Total Paid Media Spend = Meta + Google Campaign | **ทำแล้ว** (ใช้ Campaign Report เท่านั้น, เตือนช่วงรายงานทับกัน, ไม่รวม Facebook Page) · ผลตรวจกับข้อมูลตัวอย่าง ก.ย. 2026 = ฿66,372.36 |
| ข้อมูลไม่ครบ → Data Incomplete/Missing Data | **ทำบางส่วน** แสดง "รอข้อมูล" และหมายเหตุ "รวมเฉพาะแหล่งที่มีข้อมูล" แต่ยังไม่มีสถานะ Data Incomplete ชัดเจน |
| Total Leads นับ `lead_id` ไม่ซ้ำ ตาม Lead Date | **ทำเกือบครบ** นับแถว Leads ตาม `received_at` (lead_id เป็น UUID ต่อแถว) ควรเปลี่ยนเป็นนับ distinct `lead_id` ให้ชัดเจน |
| **CPL = Total Paid / Total Leads** | **นิยามต่างจากที่ระบบทำอยู่** ปัจจุบัน = ค่าโฆษณา ÷ Lead **เฉพาะช่องทางโฆษณา (Facebook Ads, Google Ads)** ไม่ใช่ Lead ทั้งหมด → ต้องยืนยันก่อนเปลี่ยน (ข้อ D) |
| Total Leads = 0 → N/A | ทำแล้ว (แสดง "รอข้อมูล") ควรเปลี่ยนข้อความเป็น N/A |
| ตัวกรองสอดคล้อง | มีตัวกรองวันที่/ช่องทาง/Campaign/พื้นที่/Service |

### TASK 3 — Facebook Ads Action Names
- ค่าจริงในไฟล์ตัวอย่างขึ้นต้นด้วย **`actions:`** (ตัวพิมพ์เล็ก, พหูพจน์) ไม่ใช่ `Action:` ตามตัวอย่างใน Master: `actions:post_engagement` (43 แถว), `actions:like` (16), `actions:link_click` (11), `actions:leadgen.other` (1), `reach` (3 ไม่มี prefix), ว่าง 29 แถว → ต้องยืนยัน (ข้อ C)
- ปัจจุบันแสดงค่าต้นฉบับตรง ๆ ใน UI, ตัวกรอง, สรุป, Export ยังไม่มี Normalization · ค่าดิบเก็บอยู่ใน `result_indicator` และ `raw_json`

### TASK 4 — Lead Management
| ฟิลด์ใน Master | คอลัมน์ที่มีอยู่ | สถานะ |
|---|---|---|
| Date / Lead Date | `received_at` | มีแล้ว |
| Channel (Dropdown ตัวเลือกเดิม) | `source_channel` (10 ตัวเลือก) | มีแล้ว ต้องคงไว้ |
| Name / Phone | `customer_name`, `phone` | มีแล้ว |
| **Need** (ซื้อ/ขาย/เช่า/สร้าง) | — (ใกล้เคียงสุด `service_category` = Product/Project/Event ซึ่งคนละความหมาย) | **ขาด** |
| **Buy Status / Sell Status** | — (ปัจจุบัน `status` = New/Contacted/Qualified/Proposal/Won/Lost) | **ขาด** |
| **Type / Condition / Price** | — | **ขาด** |
| Remark | `need_description` (ใกล้เคียง) | ต้องตัดสินใจการแมป |
| **Call Status** | — (มี `contactable`, `last_contacted_at`) | **ขาด** และ Master ยังไม่ระบุรายการตัวเลือก (ข้อ E) |
| Staff / Note | `owner_email` / `notes` | มีแล้ว (ต้องยืนยันการแมป) |
| Area | `area` | มีแล้ว |
| Lead ID / กันซ้ำ | `lead_id` (UUID) + `lead_code` + เตือนซ้ำเบอร์/อีเมล | มีแล้ว |
- **ผลกระทบสำคัญ:** `status` เดิมถูกใช้โดย Dashboard (Qualified Leads, Won, Lead-to-Sale, CPL ต่อ Qualified, กราฟ Pipeline), `service_category` เป็นฟิลด์บังคับและเป็นตัวกรอง, การลบ Lead/การเชื่อม Sales ผูกกับ `lead_id` → การเปลี่ยน Status Logic ต้องไม่ทำให้ส่วนเหล่านี้พัง (ข้อ E)

### Part 3 — Website Analytics: **ยังไม่มีเลย** (ไม่มีแท็บ/หน้าจอ/ตัวนำเข้า) · มีตัวอ่าน CSV และ xlsx ให้นำกลับมาใช้ · **ต้องมีไฟล์ตัวอย่างเพื่อกำหนด Business Key** (ข้อ F)
### Part 4 — Marketing Performance Dashboard: **ยังไม่มีหน้านี้** · ข้อมูลที่มีให้ใช้: Google Ads Spend/Clicks (รายแคมเปญต่อช่วงรายงาน และรายวันจาก Time series), Facebook Reactions/Comments/Shares/Views/Reach/Seconds viewed · **ไม่มี** Website Users/Page Views/Duration
### Part 5 — YoY: **ยังไม่มี** · ข้อมูลที่นำเข้ามีเฉพาะ **ก.ย. 2026** ไม่มีข้อมูลปี 2025 ทุก KPI จะขึ้น Missing Data/N/A จนกว่าจะนำเข้าข้อมูลปีก่อน (โครงสร้างคีย์รองรับช่วงเวลาหลายช่วงอยู่แล้ว)
### Part 6 — Export & Looker: มี Export 23 ชุด หัวคอลัมน์คงที่ ตามลำดับ schema · **ไม่ทราบว่า Looker เชื่อมกับอะไร** (ข้อ G)

## 5) ความเสี่ยงและแผนป้องกัน
| # | ความเสี่ยง | แผนป้องกัน |
|---|---|---|
| R1 | เปลี่ยน Key ของ FB_PAGE_POSTS อาจทำให้แถวเดิมซ้ำกับแถวใหม่ หรือข้อมูลเดิมถูกตีความผิด | เพิ่มคอลัมน์ `metric_date` ต่อท้าย (ไม่แก้ของเดิม) · แถวเดิมไม่ถูกแก้ไข (อ่านเป็น legacy: metric_date = snapshot_date ที่ฝั่งอ่าน) · ตรวจคีย์ทั้งแบบเก่า/ใหม่ตอนนำเข้า · ทดสอบกับข้อมูลเดิมก่อน |
| R2 | เมื่อมีหลายแถวต่อโพสต์ การรวม Reach/Views ใน Dashboard, สรุปรายเดือนและ Export จะนับซ้ำ | กำหนดนิยามก่อน (ใช้ค่า Snapshot ล่าสุดต่อโพสต์ หรือแยกชนิด Metric) และแก้ `dashboard.ts`, `export/service.ts`, หน้า Facebook Page พร้อมกันใน Phase 1 (เหตุผล: ต้องแก้ร่วมกันเพื่อไม่ให้ตัวเลขผิดระหว่างทาง) |
| R3 | Looker Studio อาจอ้างอิงคอลัมน์/ค่าเดิม | ไม่เปลี่ยนชื่อ/ลำดับคอลัมน์เดิม · เพิ่มคอลัมน์ต่อท้ายเท่านั้น · ถ้าต้องเปลี่ยนค่า (เช่น action name) ให้เก็บค่าเดิมไว้ในคอลัมน์เดิมและเพิ่มคอลัมน์ใหม่ · ตรวจกับวิธีเชื่อม Looker ของผู้ใช้ก่อน Phase 8 |
| R4 | เปลี่ยน Lead Status Logic แล้ว KPI เดิม (Qualified/Won/Lead-to-Sale) พัง | คงคอลัมน์เดิมทั้งหมด เพิ่มคอลัมน์ใหม่ · กำหนดวิธีแมปเก่า↔ใหม่กับผู้ใช้ก่อนเริ่ม Phase 4 |
| R5 | นิยาม CPL ที่เปลี่ยน ทำให้ตัวเลขเดิมที่ทีมเคยดูเปลี่ยน | แสดงสูตรบนหน้าจอ · (ถ้าผู้ใช้ต้องการ) เก็บ "CPL เฉพาะ Lead จากโฆษณา" เป็นตัวชี้วัดแยก |
| R6 | ข้อมูลจริงใน Sheet (โดยเฉพาะ Leads) อาจมีอยู่แล้ว | สำรองข้อมูลก่อนทุก Phase ที่เปลี่ยน Schema · ไม่ Migration ที่แก้ข้อมูลเดิมโดยไม่ขออนุญาต |
| R7 | ข้อจำกัดแพ็กเกจฟรี (Workers CPU 10 ms, Sheets API ~60 calls/นาที, ไม่มี lock) | Phase 6–7 อ่านข้อมูลหลายแท็บ/หลายช่วงเวลา → ใช้อ่านเฉพาะคอลัมน์และรวมการเรียก (ตามแนวทางเดิม) และทดสอบจำนวน API calls |
| R8 | Website Metrics ถูกตีความเป็นผลของ Paid Ads | แสดงป้ายชัดเจนว่าเป็น Metrics รวมทุกช่องทาง ไม่ใช่ Attribution (ตาม Master ข้อ 4.1) |
| R9 | ส่วนที่ทำไปก่อนหน้า (นอก Master) เช่น Sales, Export ถูกกระทบ | รัน `tests/run-all.sh` (153 รายการ) ทุก Phase เพื่อจับ Regression |

## 6) แผนสำรองข้อมูลและกู้คืน (ทำก่อน Phase 1)
**ทำโดยผู้ใช้ (ระบบไม่มีฟังก์ชันสำรองอัตโนมัติ):**
1. เปิด Google Spreadsheet → **File → Make a copy** ตั้งชื่อ `BACKUP_ก่อน-Phase1_YYYY-MM-DD` เก็บในโฟลเดอร์ Drive ส่วนตัว (ไม่แชร์)
2. **File → Download → Microsoft Excel (.xlsx)** เก็บไว้อีกชุด
3. ตั้งชื่อเวอร์ชันปัจจุบัน: File → Version history → Name current version → `ก่อน Phase 1`
4. เก็บไฟล์ CSV/Excel ต้นฉบับที่นำเข้าแล้วทั้งหมด
5. จดจำนวนแถวของแท็บสำคัญ (FB_PAGE_POSTS, META_ADS, GOOGLE_ADS_CAMPAIGNS, LEADS, LINE_OA_MONTHLY, SALES_TRANSACTIONS) เพื่อเทียบหลังพัฒนา
6. เปิดไฟล์สำเนาดูว่าเปิดได้และจำนวนแถวตรงกัน (ยืนยันว่ากู้คืนได้จริง)

**วิธีกู้คืน:** คัดลอกแท็บจากสำเนากลับ (คลิกขวาแท็บ → Copy to → Existing spreadsheet) หรือเปลี่ยน `GOOGLE_SHEET_ID` ใน Cloudflare ไปชี้สำเนาแล้วแชร์ให้ Service Account เป็น Editor · โค้ดย้อนกลับได้ด้วย Git (revert commit) เพราะ Deploy จาก GitHub
**หลักการของผม:** ทุก Migration เป็นแบบเพิ่มคอลัมน์ต่อท้าย ไม่ลบ/ไม่เขียนทับข้อมูลเดิม

## 7) ลำดับการพัฒนาและไฟล์ที่คาดว่าจะเปลี่ยน
| Phase | ไฟล์/ส่วนที่คาดว่าจะแก้ (ประมาณการจากโค้ดปัจจุบัน) | ผลกระทบ Schema |
|---|---|---|
| 1 | `lib/import/specs.ts`, `lib/import/plan.ts`, `lib/schema.ts`, `lib/dashboard.ts`, `lib/dashboard-data.ts`, `lib/export/datasets.ts` + `service.ts`, `app/(app)/facebook-page/page.tsx`, หน้าพรีวิวนำเข้า, เทสต์ | เพิ่ม `metric_date` ต่อท้าย FB_PAGE_POSTS (+ คอลัมน์ที่จำเป็น) |
| 2 | `lib/dashboard.ts`, `app/(app)/page.tsx`, เทสต์ | ไม่มี |
| 3 | ฟังก์ชัน normalize ใหม่ + `facebook-ads/page.tsx`, `lib/export/*`, เทสต์ | อาจเพิ่ม 1 คอลัมน์ต่อท้าย META_ADS (ตามที่ตกลง) |
| 4 | `lib/leads.ts`, `leads-service.ts`, `LeadsManager.tsx`, `lib/schema.ts`, `lib/dashboard.ts` (การแมปสถานะ), Export | เพิ่มคอลัมน์ใหม่ต่อท้าย LEADS |
| 5 | สเปกนำเข้าใหม่ + แท็บ `WEBSITE_ANALYTICS` + ฟอร์มกรอกเอง + หน้าจอ/Export | แท็บใหม่ |
| 6 | หน้าใหม่ `marketing-performance` + เมนู (เพิ่มรายการใหม่ ไม่แก้ของเดิม) | ไม่มี |
| 7 | โมดูลคำนวณ YoY + ใช้ในหน้า Overview/Performance | ไม่มี |
| 8 | `lib/export/*` | ไม่มี (หรือเพิ่มชุดข้อมูลใหม่) |
| 9–10 | เทสต์รวม, เอกสาร | ไม่มี |

## 8) ข้อมูลที่ต้องการจากผู้ใช้
**ต้องมีก่อนเริ่ม Phase 1**
- **A.** ไฟล์ Facebook Page ที่จะนำเข้าต่อไป: คอลัมน์ `Date` เป็นวันที่รายวันจริง ๆ หรือเป็น "Lifetime" เหมือนไฟล์ตัวอย่าง? ถ้าเป็น Lifetime ต้องการให้ `metric_date` = วันที่ส่งออก (snapshot) หรือแนวทางอื่น? (ถ้ามีไฟล์ตัวอย่างแบบรายวัน กรุณาส่งมา)
- **G.** Looker Studio เชื่อมกับอะไร (Google Sheets โดยตรง หรืออัปโหลด CSV ที่ Export) และใช้แท็บ/คอลัมน์ไหน
- **H.** สถานะ Sheet จริง: ผลจาก ตั้งค่า → ตรวจสอบระบบ และจำนวนแถวของ FB_PAGE_POSTS, LEADS (มีข้อมูล Lead จริงแล้วหรือไม่)
- **สำรองข้อมูลตามหัวข้อ 6 เรียบร้อยแล้ว**

**จะถามเมื่อถึง Phase ที่เกี่ยวข้อง**
- **C (Phase 3).** ค่าจริงขึ้นต้นด้วย `actions:` ไม่ใช่ `Action:` ให้ตัด `actions:` (และ `Action:`) หรือไม่ · ให้ Export แสดงชื่อที่ตัดแล้ว (พร้อมเก็บค่าเดิมไว้อีกคอลัมน์) ตกลงไหม
- **D (Phase 2).** CPL = Total Paid ÷ Total Leads ทั้งหมดตาม Master ให้เปลี่ยนแทนนิยามเดิม (เฉพาะ Lead จากช่องทางโฆษณา) หรือเก็บทั้งสองอย่างแยกกัน
- **E (Phase 4).** (1) ตัวเลือก Call Status มีอะไรบ้าง (2) `status` เดิม New/Contacted/Qualified/Proposal/Won/Lost จะไปทางไหนเมื่อมี Buy/Sell Status — Dashboard เดิมใช้ Qualified/Won/Lead-to-Sale ต้องการนิยามใหม่อย่างไร (3) Remark/Staff/Note แมปกับคอลัมน์เดิมตามหัวข้อ 4 หรือไม่
- **F (Phase 5).** ไฟล์ตัวอย่าง Website Analytics (CSV/Excel) เพื่อดูความละเอียดของข้อมูล (รายวัน/รายเดือน) และหน่วยของ Duration

## 9) Test Results (Phase 0)
**Passed (Baseline ก่อนแก้ไข รันวันนี้ ไม่มีการแก้โค้ด):** security 12 · import 32 (ไฟล์ CSV ตัวอย่างจริง) · dashboard 19 · sales 18 · e2e 72 (Google Sheets จำลอง) = **153 รายการผ่านทั้งหมด**
**Failed:** 0
**Not Tested (ยังไม่ได้ทดสอบจริง):**
- Google Sheet จริงและ Looker Studio ของผู้ใช้
- รายงานยอดขาย Excel กับไฟล์จริง, หน้า Sales/Export/ปุ่มลบ Lead/ตรวจสอบระบบ บนเว็บจริง
- การใช้งานบนมือถือ, การเปิดไฟล์ Export ใน Excel
- ข้อ 1–12 ของ Phase 0 ที่ต้องเห็นระบบจริง: โครงสร้างแท็บที่มีอยู่จริงใน Sheet ของผู้ใช้

## 10) Known Issues / งานค้างจากก่อน Master Prompt
- ฟอร์มกรอก Sales (ดีล) ด้วยมือ, หน้าจัดการผู้ใช้/Area mapping, การเก็บไฟล์ต้นฉบับใน Drive อัตโนมัติ ยังไม่ได้ทำ (ดู docs/ACCEPTANCE.md) — ไม่อยู่ในขอบเขต Master Prompt นี้
- Google Sheets ไม่มี lock (ใช้แบบ Single Writer)

## 11) Next Phase
**Phase 1 — Facebook Page CSV Schema & Import** เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป" (ข้อ A, G, H ได้รับคำตอบแล้ว ดูหัวข้อ 12)

## 12) ผลการตัดสินใจของผู้ใช้ (หลัง Phase 0) — บันทึกแล้ว
| ข้อ | คำตอบของผู้ใช้ | ผลต่อแผน |
|---|---|---|
| G | **ตัด Looker Studio ออก** | ถอด "Looker Compatibility" ออกจากขอบเขตและ Definition of Done · Phase 8 เหลือเฉพาะ Export CSV (ยังคงหัวคอลัมน์คงที่เป็นแนวปฏิบัติที่ดี แต่ไม่ต้องรักษาความเข้ากันได้กับ Looker เดิม) |
| A | **ไฟล์ Facebook Page ต่อไปเป็นข้อมูลรายวัน** (`Date` เป็นวันที่) | `metric_date` มาจาก `Date` · ยังไม่มีไฟล์รายวันตัวอย่าง → Phase 1 จะทำตัวอ่านวันที่ที่ตรวจรูปแบบ (MM/DD/YYYY ตามรูปแบบของ Publish time ใน Facebook, หรือ YYYY-MM-DD) และแสดงในพรีวิวให้ยืนยัน ถ้าพบวันที่กำกวมจะไม่เดา · ไฟล์ที่ `Date` = "Lifetime" ยังรองรับ (metric_date = วันที่ส่งออกที่ผู้ใช้ยืนยัน และระบุว่าเป็นยอดสะสม) |
| H | **ไม่มีข้อมูลจริงใน Sheet** | ไม่ต้อง Migration ข้อมูลเดิม |
| 6 (สำรองข้อมูล) | **ข้อมูลทั้งหมดเป็นม็อกอัป ลบออกได้ทั้งหมด** | ยกเว้นขั้นตอนสำรองข้อมูลก่อน Phase 1 · ไม่ต้องรองรับแถวเดิมรูปแบบคีย์เก่า (ผู้ใช้ลบแถวข้อมูลของแท็บเอง โดยคงแถวหัวตาราง) · **ผมไม่มีสิทธิ์เข้าถึง Sheet จริงจึงลบให้ไม่ได้** และจะไม่เพิ่มเครื่องมือลบข้อมูลถ้าไม่ได้ขอ |
| C | **ตกลง** | Phase 3: ตัด prefix `actions:` / `Action:` (ไม่สนตัวพิมพ์) ใน UI ตัวกรอง สรุป และ Export · เก็บค่าเดิมไว้ในคอลัมน์เดิม + `raw_json` |
| D | **เก็บแยกกัน** | Phase 2: แสดง 2 ตัว — **CPL จาก Ads** (Total Paid ÷ Lead จากช่องทางโฆษณา: Facebook Ads, Google Ads) และ **CPL ทั้งหมด** (Total Paid ÷ Total Leads) พร้อมคำอธิบายสูตร · ตัวหารเป็น 0 → N/A |
| E 4.1 | Call Status = **ยังไม่ได้โทร / ติดต่อไม่ได้ / ติดต่อได้แล้ว** | Phase 4 |
| E 4.2 | เลือก **Need** ก่อน: **ซื้อ / เช่า / สร้าง → Buy Status** (Hot, Warm, Cold, Archive, Close) · **ขาย → Sell Status** (นัดทำสัญญา, ทำสัญญา, เซ็นสัญญา, ยกเลิก, เป็นนายหน้า, บ้านไม่พร้อมขาย, ขายแล้ว, สัญญาเปิด) | **คำตอบนี้แทนที่ข้อกำหนดเดิมใน Master** (เดิม ซื้อ/เช่า/สร้าง → Sell Status และ ขาย → Buy Status) และเปลี่ยนรายการ Sell Status ("นัดหมาย" → "นัดทำสัญญา", เพิ่ม "สัญญาเปิด") |
| F | **Website Analytics รอข้อมูล ข้ามไปก่อน** | Phase 5 ข้าม · Phase 6/7 จะทำเฉพาะส่วนที่มีข้อมูลจริง (Google Ads, Facebook) ส่วน Website จะไม่แสดงตัวเลขจนกว่าจะมีข้อมูล |

### ที่ยังไม่ได้ตัดสินใจ (ถามเมื่อถึงเฟสนั้น)
- **Phase 4:** (1) `status` เดิม New/Contacted/Qualified/Proposal/Won/Lost และ KPI Qualified/Won/Lead-to-Sale ใน Dashboard ให้เป็นอย่างไร (2) ใช้ป้ายตามเอกสารเดิม "Hot 1 m / Warm 1–3 m / Cold 3–6 m / Archive 6 m up / Close" หรือแบบสั้น Hot/Warm/Cold/Archive/Close (3) การแมป Remark → `need_description`, Staff → `owner_email`, Note → `notes`
- **Phase 1:** ถ้ามีไฟล์รายวันตัวอย่าง ส่งมาเพื่อทดสอบกับของจริง (ไม่บังคับ)

### ข้อควรทำก่อนทดสอบ Phase 1
ลบแถวข้อมูลของแท็บ `FB_PAGE_POSTS` (เลือกแถวที่ 2 ลงไป → คลิกขวา → Delete rows โดยเก็บแถวหัวตารางไว้) เพื่อไม่ให้ปนกับแถวรูปแบบคีย์เก่า

---

## 13) รายงาน Phase 1 — Facebook Page CSV Schema & Import

**ฐานโค้ด:** เริ่มจาก `buriram-nayoo-dashboard-final.zip` (เวอร์ชันที่ deploy อยู่ รวมปุ่มลบ Lead) · Baseline ก่อนแก้: 153/153 ผ่าน

### ไฟล์ตัวอย่างรายวันที่ใช้ตรวจ (`Sep-01-2026_Sep-30-2026_4677103402520791.csv`)
- 390 แถว, 26 คอลัมน์ ตรงกับรายการใน Master ทุกคอลัมน์ · **ไม่มี** Views, Reach, Total/Other/Link Clicks
- `Date` = MM/DD/YYYY (01/09–30/09/2026), 13 โพสต์ (12 ของเพจบุรีรัมย์น่าอยู่ + 1 ของ BAAN), ไม่มีคีย์ซ้ำ
- ตัวเลขเป็น **ยอดของแต่ละวัน** (14 ชุดข้อมูลมีขึ้นลง จึงไม่ใช่ยอดสะสม) → รวมข้ามวันได้
- Facebook ใส่แถวของทุกวันตั้งแต่ 01/09 แม้โพสต์ยังไม่เผยแพร่: 271 แถวก่อนวันเผยแพร่ โดย **270 แถวเป็น 0 ทั้งหมด และ 1 แถวมีค่า** (Seconds viewed 3.07)

### สิ่งที่ทำแล้ว
1. **Mapping จาก Header จริง:** รองรับ 26 คอลัมน์ของไฟล์รายวัน + คอลัมน์ของไฟล์เดิม (Views, Reach, Clicks) · คอลัมน์ที่ไม่มีในไฟล์ = เตือนและเว้นว่าง ไม่ทำให้ล้ม · ต้นฉบับทั้งแถวเก็บใน `raw_json`
2. **metric_date แยกจาก publish_time:** `metric_date` มาจาก `Date` เท่านั้น (ตรวจลำดับ วัน/เดือน จากค่าทั้งไฟล์: มีค่า >12 ตำแหน่งไหนก็รู้ลำดับ · ทุกค่า ≤12 = ใช้ เดือน/วัน ตาม Facebook และเตือน · ปนกันสองแบบ = ปฏิเสธ) · `publish_time` มาจาก `Publish time` · `Date` = Lifetime → `metric_date` = วันที่ส่งออกที่ผู้ใช้ยืนยัน, `metric_scope` = lifetime
3. **Business Key:** `page_id + post_id + metric_date` · โพสต์เดิมวันใหม่ = เพิ่มแถวใหม่ · คีย์เดิมค่าเหมือนเดิม = ข้าม · **คีย์เดิมค่าเปลี่ยน = อัปเดตเป็นค่าล่าสุด** (Facebook ปรับตัวเลขย้อนหลังได้; หลักเกณฑ์นี้แสดงในหน้าพรีวิว) · ไฟล์เดิมซ้ำทั้งไฟล์ = บล็อก (Admin ยืนยันได้ แต่ข้ามทุกแถว)
4. **แถวว่างก่อนวันเผยแพร่:** ข้ามเฉพาะแถวที่ "ก่อนวันเผยแพร่ และทุกสถิติเป็น 0/ว่าง" · แถวก่อนวันเผยแพร่ที่มีค่าถูกเก็บและเตือน → ยอดรวมหลังนำเข้าเท่ากับยอดรวมทั้งไฟล์
5. **กฎสรุปไม่นับซ้ำ (`lib/fbmetrics.ts` ใช้ร่วมกันทุกจุด):** รายวันรวมข้ามวันได้ · Lifetime ใช้เฉพาะ snapshot ล่าสุดต่อโพสต์ · ไม่บวก Lifetime กับรายวัน · ค่าเฉลี่ย (Average Seconds viewed, Ad CPM) ไม่รวม · ผลรวม Reach เรียกว่าผลรวม ไม่ใช่ Unique Reach · สถิติกรองตาม metric_date, จำนวนโพสต์กรองตามวันเผยแพร่
6. **หน้าพรีวิวการนำเข้า:** แสดงจำนวนแถวรายวัน/Lifetime, ช่วงวันที่ของสถิติ, รูปแบบวันที่ที่อ่านได้ และหลักเกณฑ์ อัปเดต/ข้าม · ช่องวันที่ส่งออกแสดงเฉพาะเมื่อไฟล์มีแถว Lifetime

### เหตุผลที่แก้มากกว่า 1 โมดูล (Master 1.2 ข้อ 8)
เมื่อคีย์เปลี่ยนเป็นหลายแถวต่อโพสต์ โค้ดเดิมที่ **บวกทุกแถว** ใน Dashboard, หน้า Facebook Page และสรุปรายเดือนจะนับซ้ำทันที (ผิดข้อ 1.2.5 และ TASK 1 กฎการคำนวณ) จึงต้องเปลี่ยนจุดที่อ่าน FB_PAGE_POSTS ในรอบเดียวกัน โดยใช้กฎกลางไฟล์เดียว · ส่วน KPI อื่นของ Overview (Total Paid, Leads, CPL) **ไม่ได้แตะ** รอ Phase 2

### ไฟล์ที่เปลี่ยน (12 ไฟล์ในแอป + เทสต์)
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/lib/fbmetrics.ts` (ใหม่) | กฎสรุปสถิติ Facebook ใช้ร่วมกัน |
| `src/lib/import/normalize.ts` | ตรวจลำดับวันที่ + แปลง metric_date |
| `src/lib/import/specs.ts` | สเปก Facebook Page: signature ใหม่ (ไม่บังคับ Views/Reach), คีย์ใหม่, ฟิลด์ใหม่ 8 ฟิลด์ |
| `src/lib/import/plan.ts` | metric_date/metric_scope, กฎแถวว่างก่อนเผยแพร่, ข้อมูลสรุปสำหรับพรีวิว |
| `src/lib/import/service.ts` | ส่งข้อมูลสรุป metric ไปหน้าพรีวิว |
| `src/lib/schema.ts` | FB_PAGE_POSTS เพิ่ม 10 คอลัมน์ต่อท้าย |
| `src/lib/dashboard.ts`, `src/lib/dashboard-data.ts` | การ์ด Facebook ใช้กฎกลาง + เพิ่มการ์ด Reactions+Comments+Shares |
| `src/lib/export/datasets.ts`, `src/lib/export/service.ts` | Export กรองตาม metric_date · สรุปรายเดือนนับโพสต์ไม่ซ้ำ + 4 คอลัมน์ใหม่ต่อท้าย |
| `src/components/ImportWizard.tsx` | ข้อมูล metric_date ในพรีวิว |
| `src/app/(app)/facebook-page/page.tsx` | กรองตามวันที่ของสถิติ, มุมมองสรุปรายโพสต์/รายวัน |
| `docs/OPERATIONS.md` | แก้คำอธิบาย Facebook Page ที่ล้าสมัย |
| `tests/fbpage.test.mts` (ใหม่), `tests/import.test.ts`, `tests/e2e.test.mts`, `tests/run-all.sh`, `tests/fixtures/README.md` | เทสต์ Phase 1 |

### Data / Schema Impact
- **FB_PAGE_POSTS:** เพิ่ม 10 คอลัมน์ **ต่อท้าย** `metric_date, metric_scope, duration_sec, caption_type, is_crosspost, is_share, languages, custom_labels, funded_content_status, data_comment` · 30 คอลัมน์เดิมไม่เปลี่ยนชื่อ/ลำดับ · ต้องกด **เตรียม Google Sheet** หลัง deploy
- `row_key` รูปแบบใหม่ `page_id|post_id|metric_date` — แท็บต้องว่างก่อน (ผู้ใช้ลบข้อมูลม็อกอัปแล้ว)
- `marketing_monthly_summary.csv`: เพิ่ม 4 คอลัมน์ต่อท้าย `fb_daily_engagement, fb_daily_seconds_viewed, fb_daily_reach_sum, fb_daily_link_clicks` · `fb_posts_published` นับโพสต์ไม่ซ้ำ (เดิมนับแถว ซึ่งจะผิดเมื่อมีหลายแถวต่อโพสต์)
- `facebook_page_posts.csv`: ตัวกรองวันที่เปลี่ยนจากวันเผยแพร่เป็น metric_date
- ไม่มีการลบหรือเขียนทับข้อมูลใน Sheet (ไม่มีโค้ด migration ที่แก้ข้อมูลเดิม)

### Test Results
**Passed (รันจริง):** 183/183
| ชุด | ผล |
|---|---|
| fbpage (ใหม่ · ไฟล์รายวันจริง + Page.csv) | 22/22 |
| e2e (Sheets จำลอง · รวมส่วนที่ 13 ใหม่ 7 ข้อ) | 79/79 |
| import (ไฟล์จริงทั้ง 20 ไฟล์ รวมไฟล์รายวัน) | 33/33 |
| dashboard | 19/19 |
| sales | 18/18 |
| security | 12/12 |
| Production build (`opennextjs-cloudflare build`) | ผ่าน |

ตัวเลขที่ยืนยันจากไฟล์รายวันจริง: 390 แถว → เพิ่ม 120 / ข้าม 270 · Reactions 605, Comments 50, Shares 30, Reactions+Comments+Shares 685, Seconds viewed 1,660,392.441 (เท่ากับทั้งไฟล์) · ไม่รวมเพจ BAAN: Reactions+Comments+Shares = 319 · นำเข้าซ้ำ: เพิ่ม 0 · ไฟล์ทับบางส่วน + วันใหม่ (01/10): เพิ่มเฉพาะ 13 แถวของวันใหม่ · ค่าวันเดิมเปลี่ยน: อัปเดต 1 แถว · Page.csv (Lifetime): 55 แถว, Reach 191,119 / Link Clicks 2,646 ในสรุปยังเท่าเดิม

**Failed:** 0

**Not Tested:**
- การนำเข้าบนเว็บจริงกับ Google Sheet จริงของผู้ใช้ (ทดสอบกับ Sheets จำลองเท่านั้น)
- หน้าจอ Facebook Page / พรีวิวการนำเข้า บนเบราว์เซอร์จริงและมือถือ
- ไฟล์รายวันที่มีคอลัมน์ Reach/Views (ยังไม่มีตัวอย่าง)

### Known Issues
- ไฟล์รายวันของ Facebook **ไม่มี Reach/Views/Link Clicks** → การ์ด Reach และ Link Clicks ใน Dashboard ขึ้น "รอข้อมูล" เมื่อใช้ข้อมูลรายวัน
- ไฟล์ที่ทุกวันที่ ≤ 12 (เช่น ส่งออกแค่ 1–12 ของเดือน) แยกวัน/เดือนไม่ได้ ระบบใช้ เดือน/วัน และเตือน ผู้ใช้ต้องตรวจช่วงวันที่ในพรีวิว
- ถ้าแท็บ FB_PAGE_POSTS ยังมีแถวคีย์รูปแบบเก่า (ก่อน Phase 1) แล้วนำเข้า Lifetime ซ้ำ จะได้แถวใหม่คนละคีย์ — ไม่เกิดในระบบนี้เพราะผู้ใช้ลบข้อมูลแล้ว
- เพิ่มการ์ด Reactions + Comments + Shares ใน Overview (เพื่อไม่ให้กลุ่ม Facebook ว่างเมื่อไฟล์รายวันไม่มี Reach) — ทบทวนได้ใน Phase 2

### Next Phase
**Phase 2 — Marketing Overview KPI:** Total Paid Media Spend (สถานะ Data Incomplete), Total Leads (นับ `lead_id` ไม่ซ้ำตามวันที่รับ Lead), CPL 2 ตัวตามที่ตกลง (จาก Ads / ทั้งหมด) และ N/A เมื่อหารด้วยศูนย์ — เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป"

## 14) รายงาน Phase 2 — Marketing Overview KPI

### สิ่งที่ทำแล้ว
- **Total Paid Media Spend** = Meta Ads Spend + Google Ads **Campaign Report** Spend เท่านั้น (ไม่รวมรายงานรายละเอียดของ Google และ Facebook Page Organic) — เหมือนเดิม แต่เพิ่มการตรวจความครบ:
  - ไม่มีข้อมูลของแพลตฟอร์มใดในช่วงที่เลือก → แสดงยอดที่มี + ป้ายสีเหลือง **"ข้อมูลไม่ครบ: ไม่มีข้อมูล Google Ads ในช่วงนี้"** (การ์ด Google ขึ้น รอข้อมูล ไม่ใช่ 0)
  - แพลตฟอร์มมีรายงานไม่เต็มช่วง → ระบุช่วงที่ขาด เช่น "Google Ads ไม่มีรายงานช่วง 16/09/2026–30/09/2026" (ช่วงรายงานที่ต่อกัน เช่น 1–15 + 16–30 นับว่าครบ)
  - ไม่มีรายงานโฆษณาเลยในช่วง → **รอข้อมูล** (ไม่แสดง 0 บาท)
  - กรองช่องทาง/แคมเปญ → ไม่นับแพลตฟอร์มที่ถูกกรองออกว่าขาดข้อมูล
- **Total Leads** = จำนวน `lead_id` **ไม่ซ้ำ** ตามวันที่รับ Lead (`received_at`) ในช่วงที่เลือก · แถวไม่มี lead_id ไม่นับ และขึ้นคำเตือน · มี Lead ในระบบแต่ไม่มีในช่วง = 0 · ยังไม่มี Lead เลย = รอข้อมูล
- **CPL 2 ตัวตามข้อ D** + Cost per Qualified Lead เดิม:
  - **CPL (Lead จากโฆษณา)** = Total Paid ÷ Lead จากช่องทาง Facebook Ads / Google Ads
  - **CPL (Lead ทั้งหมด)** = Total Paid ÷ Total Leads
  - **ใช้ช่วงเวลาเดียวกัน:** เลือกช่วงวันที่ → ใช้ช่วงนั้น · ไม่เลือก → ใช้ช่วงของรายงานโฆษณาที่มี (Lead นอกช่วงรายงานโฆษณาไม่นับ) · การ์ดแสดง "ฐาน N Lead ที่รับ dd/mm/yyyy–dd/mm/yyyy"
  - ตัวหาร = 0 → **N/A** พร้อมเหตุผล "หารด้วย 0 ไม่ได้" (เดิมแสดง รอข้อมูล)
  - กรอง Service → **N/A** (ค่าโฆษณาไม่ได้แยกตามบริการ เทียบกันไม่ได้) · กรองช่องทางที่ไม่มีโฆษณา (เช่น Referral) → N/A
  - ค่าโฆษณาไม่ครบ หรือรายงานโฆษณาครอบคลุมเกินช่วงที่เลือก (เช่น เลือก 10–20 ก.ย. แต่รายงานเป็นทั้งเดือน) → แสดงค่าพร้อมป้าย **ข้อมูลไม่ครบ**
- การ์ด KPI รองรับสถานะใหม่ **N/A** และป้าย **ข้อมูลไม่ครบ** (สถานะเดิม รอข้อมูล / ไม่ได้นำมาคิด / จำกัดสิทธิ์ ยังอยู่)

### ไฟล์ที่เปลี่ยน
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/lib/dashboard.ts` | สถานะ `na` + ฟิลด์ `incomplete`, `mergeSpans`/`gapsIn` (ตรวจช่วงรายงาน), นับ lead_id ไม่ซ้ำ, CPL 2 ตัวแบบช่วงเวลาเดียวกัน |
| `src/lib/dashboard-data.ts` | อ่านคอลัมน์ `lead_id` จากแท็บ LEADS เพิ่ม |
| `src/app/(app)/page.tsx` | การ์ดแสดง N/A และป้าย ข้อมูลไม่ครบ |
| `tests/overview.test.ts` (ใหม่), `tests/dashboard.test.ts`, `tests/run-all.sh` | ชุดทดสอบ Phase 2 และปรับค่าคาดหวังเป็น N/A |

แก้เฉพาะโมดูล Dashboard (ไม่แตะการนำเข้า/Export/Leads)

### Data / Schema Impact
- **ไม่มีการเปลี่ยน Schema ของ Google Sheets** และไม่มีการเขียน/ลบข้อมูล (Phase นี้อ่านอย่างเดียว)
- ตัวเลขเปลี่ยนเมื่อเทียบก่อน Phase 2: CPL ทั้งสองตัวไม่นับ Lead ที่รับนอกช่วงรายงานโฆษณาเมื่อไม่ได้เลือกช่วงวันที่ · การ์ดที่หารด้วย 0 เปลี่ยนจาก "รอข้อมูล" เป็น "N/A"

### Test Results
**Passed (รันจริง):** 203/203
| ชุด | ผล |
|---|---|
| overview (ใหม่ · ค่าโฆษณาจริง ก.ย. 2026 + Lead จำลอง 7 ราย) | 20/20 |
| e2e | 79/79 |
| import | 33/33 |
| fbpage | 22/22 |
| dashboard | 19/19 |
| sales | 18/18 |
| security | 12/12 |
| TypeScript (`tsc --noEmit`) และ Production build (`opennextjs-cloudflare build`) | ผ่าน |

ตัวเลขที่ยืนยัน: Total Paid = 37,557.54 + 28,814.82 = **฿66,372.36** · ไม่มี Google → 37,557.54 + ข้อมูลไม่ครบ · Lead ก.ย. 6 ราย (จาก Ads 4) + ต.ค. 1 ราย → CPL จาก Ads = 66,372.36 ÷ 4 = 16,593.09 · CPL ทั้งหมด = 66,372.36 ÷ 6 = 11,062.06 · แถวซ้ำ lead_id นับครั้งเดียว

**Failed:** 0

**Not Tested:**
- หน้า Overview บนเว็บจริงกับ Google Sheet จริง (ยังไม่มี Lead จริงในระบบ ทดสอบด้วย Lead จำลอง)
- การแสดงผลป้าย N/A / ข้อมูลไม่ครบ บนมือถือ
- Phase 1 บนเว็บจริง: ผู้ใช้ยังไม่ได้รายงานผล (พรีวิวไฟล์รายวันควรขึ้น เพิ่ม 120 / ข้าม 270)

### Known Issues
- ค่าโฆษณาเก็บเป็นยอดรวมต่อช่วงรายงาน (ไม่ใช่รายวัน) จึงตัดตามช่วงวันที่ย่อยไม่ได้ — ถ้าเลือกช่วงสั้นกว่ารายงาน ระบบใช้ทั้งรายงานและติดป้าย ข้อมูลไม่ครบ
- Lead ที่สร้างจากฟอร์ม LINE OA ใช้ช่องทางตามที่กรอก ถ้าเลือกช่องทางผิดจะเข้าผิดฐาน CPL จาก Ads (จะทบทวนใน Phase 4)

### Next Phase
**Phase 3 — Facebook Ads Action Names:** ตัด prefix `actions:` / `Action:` ออก (ข้อ C) แสดงชื่อ Action ที่อ่านง่าย — เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป"

## 15) รายงาน Phase 3 — Facebook Ads Action Names

### สิ่งที่ทำแล้ว
- ตัด prefix **`actions:`** (รูปแบบจริงในไฟล์) และ **`Action:`** (ตามตัวอย่างใน Master) ที่อยู่ **หน้าสุด** ของชื่อ Action เท่านั้น ไม่สนตัวพิมพ์เล็ก/ใหญ่ เช่น `actions:post_engagement` → `post_engagement`
- ไม่แตะคำว่า action ตำแหน่งอื่น (เช่น `offsite_conversion.custom_action`) · ค่าที่ไม่มี prefix (`reach`) และค่าว่างคงเดิม
- **ไม่รวม Action ต่างประเภท:** ถ้าค่าดิบ 2 ค่าตัดแล้วชื่อชนกัน (เช่น `actions:like` กับ `like`) จะแสดงชื่อเต็มของต้นฉบับทั้งคู่ และขึ้นคำเตือนในหน้า Facebook Ads
- **ใช้รูปแบบเดียวกันทุกที่:**
  - หน้า Facebook Ads: คอลัมน์ตาราง, ตัวกรอง (ป้ายชื่อตัดแล้ว แต่ค่าที่ใช้กรองยังเป็นค่าดิบ) และกล่อง Results แยกตาม Action
  - Export `facebook_ads.csv`: `result_indicator` และ `results_initial_indicator` เป็นชื่อที่ตัดแล้ว และเพิ่มคอลัมน์ `result_indicator_raw`, `results_initial_indicator_raw` **ต่อท้าย** เก็บค่าต้นฉบับ
- **เก็บค่าต้นฉบับ:** การนำเข้าไม่เปลี่ยน ค่าใน Google Sheet (`result_indicator`, `raw_json`) ยังเป็นต้นฉบับ การตัด prefix ทำตอนแสดงผลและส่งออก จึงใช้กับข้อมูลที่นำเข้าไว้ก่อนหน้า (ข้อมูลย้อนหลัง) ได้ทันทีโดยไม่ต้องนำเข้าใหม่

### ไฟล์ที่เปลี่ยน
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/lib/fbactions.ts` (ใหม่) | `stripActionPrefix`, `actionLabels` (กันชื่อชน), `actionCollisions`, `normalizeActionRows` |
| `src/app/(app)/facebook-ads/page.tsx` | แสดงชื่อ Action ที่ตัดแล้วในตาราง/ตัวกรอง/สรุป + คำเตือนชื่อชน + หมายเหตุ |
| `src/lib/export/datasets.ts` | Dataset รองรับ `derive` (คอลัมน์คำนวณต่อท้าย) · facebook_ads ใช้ `normalizeActionRows` |
| `src/lib/export/service.ts` | ใช้ `derive` หลังกรองแถว |
| `tests/fbactions.test.ts` (ใหม่), `tests/e2e.test.mts` (ส่วนที่ 14), `tests/run-all.sh` | ทดสอบ Phase 3 |

### Data / Schema Impact
- **ไม่เปลี่ยน Schema ของ Google Sheets** ไม่เขียน/ลบข้อมูล
- `facebook_ads.csv`: ค่าในคอลัมน์ `result_indicator` / `results_initial_indicator` เปลี่ยนเป็นชื่อที่ตัด prefix · เพิ่ม 2 คอลัมน์ต่อท้าย · คอลัมน์เดิมลำดับเดิม

### Test Results
**Passed (รันจริง):** 216/216
| ชุด | ผล |
|---|---|
| fbactions (ใหม่ · Facebookads.csv จริง) | 9/9 |
| e2e (รวมส่วนที่ 14 ใหม่ 4 ข้อ) | 83/83 |
| overview | 20/20 |
| import | 33/33 |
| fbpage | 22/22 |
| dashboard | 19/19 |
| sales | 18/18 |
| security | 12/12 |
| TypeScript และ Production build | ผ่าน |

ตัวเลขที่ยืนยันจากไฟล์จริง (103 แถว): หลังตัด post_engagement 43, (ว่าง) 29, like 16, link_click 11, reach 3, leadgen.other 1 — จำนวนแถว, Results, Spend, Impressions, Reach ต่อ Action เท่ากับก่อนตัดทุกกลุ่ม · Spend รวม ฿37,557.54 · KPI Meta Ads Spend ใน Dashboard ไม่เปลี่ยน

**Failed:** 0

**Not Tested:**
- หน้า Facebook Ads บนเว็บจริงและมือถือ (ตรวจด้วย TypeScript/build เท่านั้น ไม่ได้เปิดหน้าจริง)
- กรณีชื่อชนกันกับข้อมูลจริง (ไฟล์ตัวอย่างไม่มี ทดสอบด้วยข้อมูลสมมติ)
- Phase 1 และ Phase 2 บนเว็บจริง: ผู้ใช้ยังไม่ได้รายงานผล

### Known Issues
- หน้าพรีวิวการนำเข้ายังแสดง Result indicator ตามไฟล์ต้นฉบับ (`actions:...`) โดยตั้งใจ เพื่อให้ตรวจกับไฟล์ได้ตรง ๆ
- ลิงก์ตัวกรองเดิมที่บันทึกไว้ยังใช้ได้ เพราะตัวกรองใช้ค่าดิบ

### Next Phase
**Phase 4 — Lead Management & Migration:** ฟิลด์ใหม่ (Need, Buy/Sell Status, Type, Condition, Price, Remark, Call Status, Staff, Note) + Logic แสดงสถานะตาม Need (ข้อ E) — เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป"

## 16) รายงาน Phase 4 — Lead Management & Migration

### การตัดสินใจของผู้ใช้ (ก่อนเริ่ม Phase 4)
| ข้อ | คำตอบ |
|---|---|
| สถานะเดิม (New/Contacted/Qualified/Proposal/Won/Lost) | **แปลงจาก Buy/Sell Status** — Qualified: Hot, Warm, Close, นัดทำสัญญา, ทำสัญญา, เซ็นสัญญา, สัญญาเปิด, เป็นนายหน้า, ขายแล้ว · Won: Close, ขายแล้ว · Lost: Archive, ยกเลิก, บ้านไม่พร้อมขาย · ที่เหลือ = กำลังติดตาม |
| Staff | **พิมพ์ชื่อเอง** (ช่องข้อความ พร้อมรายชื่อที่เคยใช้ให้เลือก) |
| หมวดบริการเดิม (Product/Project/Event) | **ไม่บังคับ แต่ยังเก็บไว้** (ยังกรองใน Dashboard ได้) |
| Need → Status | ซื้อ / เช่า / สร้าง → Buy Status · ขาย → Sell Status (ข้อ E แทนที่ข้อความใน Master) |

### สิ่งที่ทำแล้ว
- **ฟิลด์ตาม Master** (ใช้คอลัมน์เดิมเมื่อมี):
  | ฟิลด์ | คอลัมน์ |
  |---|---|
  | Date / Channel / Name / Phone / Area | `received_at` / `source_channel` (10 ตัวเลือกเดิม) / `customer_name` / `phone` / `area` — เดิม |
  | Remark | `need_description` — เดิม (เปลี่ยนป้ายเป็น Remark) |
  | Note | `notes` — เดิม |
  | Need, Buy Status, Sell Status, Type, Condition, Price, Call Status, Staff | **ใหม่** `need, buy_status, sell_status, property_type, property_condition, price_range, call_status, staff` |
- **Need/Status Logic:** ฟอร์มแสดงเฉพาะสถานะของกลุ่มตาม Need · เซิร์ฟเวอร์ตรวจซ้ำ (สถานะไม่ตรงกลุ่ม/ไม่อยู่ในรายการ → ปฏิเสธ) · เก็บเฉพาะช่องของ Need ปัจจุบัน
- **เปลี่ยน Need ข้ามกลุ่ม:** ถ้าสถานะของกลุ่มเดิมมีค่าใน Sheet → ไม่ล้างเงียบ ๆ แจ้งเตือนในฟอร์มทันที และต้องกด "ยืนยันเปลี่ยน Need" ก่อนบันทึก · Audit Log บันทึกค่าเดิมที่ถูกล้าง · เปลี่ยนภายในกลุ่มเดียวกัน (ซื้อ ↔ เช่า ↔ สร้าง) สถานะคงเดิม
- **Pipeline สำหรับ Dashboard:** คอลัมน์ `status` คำนวณอัตโนมัติจาก Buy/Sell Status (ไม่ต้องกรอก 2 สถานะ) · ติดต่อได้แล้ว + ยังไม่มีสถานะ = Contacted · qualified_at / won_at ตั้งอัตโนมัติเหมือนเดิม → Qualified Leads, Won, Lead-to-Sale, Cost per Qualified Lead ใช้งานต่อได้ ไม่ต้องแก้ Dashboard
- **Call Status** (ยังไม่ได้โทร / ติดต่อไม่ได้ / ติดต่อได้แล้ว) ค่าเริ่มต้น ยังไม่ได้โทร · ซิงก์ช่อง `contactable` เดิม (ได้ = TRUE, ไม่ได้ = FALSE)
- **หน้า Leads:** ฟอร์มเรียงตาม Master · ข้อมูลรองพับไว้ใน "ข้อมูลเพิ่มเติม" (บริษัท อีเมล Campaign หมวดบริการ วันติดตาม UTM) · **ดูรายละเอียด** (หน้าดูอย่างเดียว) · แก้ไข · ลบ (เดิม) · เปลี่ยน Status และ Call Status จากตารางได้ทันที
- **ค้นหาและกรอง:** ช่วงวันที่รับ Lead, Channel, Need, Status (ตาม Need ที่เลือก), Call Status, Staff, พื้นที่, หมวดบริการ · ค้นหาชื่อ/เบอร์/รหัส/Staff/Remark/Note
- **กันข้อมูลซ้ำ:** lead_id/lead_code เดิม + เตือนเบอร์/อีเมลซ้ำ (เดิม)
- **Export:** `leads.csv` มีคอลัมน์ใหม่ต่อท้ายอัตโนมัติ (ตัวกรองเดิม: วันที่/พื้นที่/ช่องทาง/Campaign)

### Migration และข้อมูลเดิม
- เพิ่ม 8 คอลัมน์ **ต่อท้าย** แท็บ LEADS ผ่านปุ่ม **เตรียม Google Sheet** (ไม่เปลี่ยนชื่อ/ลำดับคอลัมน์เดิม ไม่แก้ข้อมูลเดิม) · ถ้ายังไม่กด ระบบปฏิเสธการบันทึก Lead (กันเขียนผิดคอลัมน์)
- Lead เก่าที่ยังไม่มี Need: แสดงได้ นับใน Dashboard ตามสถานะเดิม · ตอนแก้ไขต้องเลือก Need · ใส่ Need อย่างเดียวไม่ลดขั้น Pipeline เดิม (เช่น Proposal ยังเป็น Proposal) จนกว่าจะเลือก Buy/Sell Status
- `owner_email` เดิมไม่แสดงในฟอร์มแล้ว แต่ค่าเดิมยังเก็บไว้ (ไม่ถูกลบ)

### ไฟล์ที่เปลี่ยน
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/lib/schema.ts` | LEADS เพิ่ม 8 คอลัมน์ต่อท้าย |
| `src/lib/leads.ts` | รายการตัวเลือก, Need → Status, `pipelineOf`, `resolveNeedStatus`, Validation, ตัวกรองใหม่ |
| `src/lib/leads-service.ts` | ยืนยันการเปลี่ยน Need, คำนวณ status/contactable, รายชื่อ Staff, Audit ละเอียดขึ้น |
| `src/components/LeadsManager.tsx` | ฟอร์ม/ตาราง/ตัวกรอง/หน้าดูรายละเอียดใหม่ |
| `src/app/(app)/leads/page.tsx` | ปรับการเรียก Component |
| `tests/e2e.test.mts` | ปรับส่วนที่ 8, 11, 12 ให้ใช้ Need/Buy Status + ส่วนที่ 15 ใหม่ (13 ข้อ) |

### Data / Schema Impact
- **LEADS:** +8 คอลัมน์ต่อท้าย `need, buy_status, sell_status, property_type, property_condition, price_range, call_status, staff` → **ต้องกด ตั้งค่า → เตรียม Google Sheet หลัง deploy**
- คอลัมน์ `status` ยังอยู่ แต่ค่าถูกคำนวณจาก Buy/Sell Status เมื่อบันทึก (Lead ใหม่จะไม่มีค่า Proposal)
- `leads.csv`: +8 คอลัมน์ต่อท้าย

### Test Results
**Passed (รันจริง):** 229/229
| ชุด | ผล |
|---|---|
| e2e (ส่วนที่ 15 ใหม่ 13 ข้อ + ปรับส่วน Lead เดิม) | 96/96 |
| overview / fbactions / fbpage / import / dashboard / sales / security | 20 / 9 / 22 / 33 / 19 / 18 / 12 |
| TypeScript และ Production build | ผ่าน |

ครอบคลุม: Migration แท็บเดิม (คอลัมน์และข้อมูลเดิมไม่เปลี่ยน), Lead เก่าไม่มี Need, Need → Buy/Sell Status, ค่าไม่ถูกต้อง, เปลี่ยน Need ต้องยืนยัน + Audit, Won/Lost/Qualified จากสถานะใหม่, Call Status → contactable, ตัวกรองใหม่, Dashboard Qualified = 4 จากข้อมูลทดสอบ, Export คอลัมน์ใหม่

**Failed:** 0

**Not Tested:**
- หน้า Leads บนเบราว์เซอร์จริงและมือถือ (ฟอร์ม, การสลับ Need, ปุ่มยืนยัน) — ตรวจด้วย TypeScript/build และทดสอบ Logic ฝั่งเซิร์ฟเวอร์เท่านั้น
- Google Sheet จริง (ทดสอบกับ Sheets จำลอง)

### Known Issues
- กราฟ Pipeline ใน Dashboard ยังใช้ขั้นเดิม (New/Contacted/Qualified/Proposal/Won/Lost) ซึ่ง Lead ใหม่จะไม่มี Proposal — ถ้าต้องการกราฟตาม Hot/Warm/Cold หรือ Sell Status ทำได้ใน Phase 6
- ตัวกรองของ Export leads.csv ยังเป็นชุดเดิม (วันที่/พื้นที่/ช่องทาง/Campaign) ยังไม่มีตัวกรอง Need/Status
- Staff เป็นข้อความอิสระ พิมพ์ต่างกันเล็กน้อย (เช่นเว้นวรรค) จะถือเป็นคนละคน — มีรายชื่อเดิมให้เลือกเพื่อลดปัญหานี้

### Next Phase
**Phase 5 — Website Analytics:** ข้ามไว้ตามที่ผู้ใช้แจ้ง (รอข้อมูล) → ขั้นต่อไปคือ **Phase 6 — Marketing Performance Dashboard** เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป"

## 17) รายงาน Phase 6 — Marketing Performance Dashboard

คำสั่งผู้ใช้: "กราฟแยกตาม Hot/Warm/Cold แล้วไปต่อ Phase 6" → ทำกราฟ Lead ตาม Buy/Sell Status (ต่อจาก Known Issue ของ Phase 4) รวมใน Phase นี้

### สิ่งที่ทำแล้ว
- **กราฟ Lead ตาม Buy Status** (Hot / Warm / Cold / Archive / Close + ยังไม่ระบุสถานะ) สำหรับ Need ซื้อ/เช่า/สร้าง และ **กราฟ Lead ตาม Sell Status** สำหรับ Need ขาย ในหน้า ภาพรวมการตลาด (ใช้ตัวกรองเดิม) · แสดงทุกสถานะแม้เป็น 0 · Lead ไม่มี Need ไม่ปน · กราฟ Pipeline เดิมยังอยู่ (เปลี่ยนชื่อเป็น "คำนวณจาก Buy/Sell Status")
- **หน้าใหม่ Marketing Performance** (`/performance`, Admin/Marketing, อยู่ในเมนู) แยกเป็น 5 กลุ่มพร้อมป้าย Paid / Organic / Website:
  | กลุ่ม | KPI | แหล่ง/สูตร |
  |---|---|---|
  | Google Ads (Paid) | Spend, Clicks, CPC, Impressions (เมื่อมี) | ใช้ **Time series รายวัน** ถ้าครบทุกวันในช่วง (ตัดช่วงได้ตรง) → มิฉะนั้น Campaign Report ที่อยู่ในช่วงพอดี → มิฉะนั้นใช้ที่มีพร้อม ข้อมูลไม่ครบ · **CPC = Spend ÷ Clicks จากแหล่งและช่วงเดียวกัน** ไม่ใช้ Total Paid Media Spend · Clicks = 0 → N/A |
  | Meta Ads (Paid) | Spend, Impressions, ผลรวม Reach ระดับโฆษณา (ระบุว่าไม่ใช่ Unique) + Results แยกตาม Action | Meta Ads Report (ยอดรวมทั้งช่วง) |
  | Facebook Page (Organic) | Reach, Reactions + Comments + Shares, Reactions, Comments, Shares, Seconds viewed (+ Views / Link Clicks เฉพาะเมื่อไฟล์มี) | กฎเดียวกับ Phase 1 · ไฟล์รายวันไม่มี Reach → รอข้อมูลพร้อมเหตุผล · ไม่รวมเพจที่ตั้งให้ตัดออก |
  | Website | Users, Page Views, Page Views per User, Duration | **รอข้อมูล** (Phase 5 ข้ามไว้) — ไม่แสดง 0 |
  | Google Ads Spend เทียบ Website | Ads Cost per Website Page View, Ads Spend per Website User | **รอข้อมูล** พร้อมหมายเหตุว่าเป็นการเทียบกับยอด Website รวมทุกช่องทาง ไม่ใช่ต้นทุนที่พิสูจน์ Attribution |
- **ตัวกรองวันที่** (ไม่เลือก = ช่วงของข้อมูลทั้งหมดที่มี และแสดงช่วงที่ใช้คำนวณบนหัวหน้า)
- **เปรียบเทียบช่วงก่อนหน้า** (ยาวเท่ากัน) ใช้กฎความครบถ้วนเดียวกัน · แสดงค่าและ % เปลี่ยนแปลง · ช่วงก่อนไม่มีข้อมูล → "ช่วงก่อน: รอข้อมูล"
- **กราฟแนวโน้มรายวัน/รายเดือน:** Google Ads Spend, Google Ads Clicks (จาก Time series เท่านั้น — ไม่แบ่ง Campaign Report เป็นรายวันเอง), Facebook Engagement (รายวัน)
- **ตารางสรุปตามแพลตฟอร์ม:** Spend / Clicks / Engagement / Impressions / ช่วงข้อมูล / แหล่งข้อมูล / สถานะ (ครบ · ไม่ครบ · รอข้อมูล) · ช่องที่ไม่มีข้อมูลแสดง — ไม่ใช่ 0
- **ความครบถ้วนและแหล่งข้อมูล:** แต่ละแหล่งแสดงสถานะ, ช่วงที่มีข้อมูล และเหตุผล
- **ตรวจไขว้:** Time series กับ Campaign Report ช่วงเดียวกันยอดไม่ตรงกัน (> ฿1) → เตือน
- การ์ด KPI ย้ายเป็น Component กลาง (`KpiCard`) ใช้ทั้งหน้า ภาพรวม และ Performance

### ไฟล์ที่เปลี่ยน
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/lib/performance.ts` (ใหม่) | คำนวณ Google/Meta/Facebook/Website, ช่วงเริ่มต้น, ช่วงเปรียบเทียบ, แนวโน้ม, สถานะความครบ |
| `src/app/(app)/performance/page.tsx` (ใหม่) | หน้า Marketing Performance |
| `src/components/KpiCard.tsx` (ใหม่) | การ์ด KPI กลาง + การเปรียบเทียบช่วงก่อน |
| `src/lib/lead-options.ts` (ใหม่) | ย้ายรายการตัวเลือก Lead มาจาก `leads.ts` (กันการ import วนกับ dashboard) — `leads.ts` ยัง export ชื่อเดิม |
| `src/lib/leads.ts` | import ตัวเลือกจาก `lead-options.ts` |
| `src/lib/dashboard.ts` | `statusChart` + กราฟ buyStatus/sellStatus · export ตัวช่วยช่วงวันที่ |
| `src/lib/dashboard-data.ts` | อ่านคอลัมน์เพิ่ม: clicks/impressions (Google), impressions/reach/results/result_indicator (Meta), views (Facebook), need/buy_status/sell_status (Leads — ไม่มีข้อมูลส่วนบุคคล) |
| `src/app/(app)/page.tsx` | กราฟ Buy/Sell Status + ใช้ KpiCard กลาง |
| `src/lib/roles.ts` | เมนู Marketing Performance (Admin/Marketing) |
| `tests/performance.test.ts` (ใหม่), `tests/e2e.test.mts` (ส่วนที่ 16), `tests/run-all.sh` | ทดสอบ Phase 6 |

### Data / Schema Impact
- **ไม่เปลี่ยน Schema ของ Google Sheets** ไม่เขียน/ลบข้อมูล (อ่านอย่างเดียว) · อ่านคอลัมน์ที่มีอยู่แล้วเพิ่มขึ้นเท่านั้น

### Test Results
**Passed (รันจริง):** 254/254
| ชุด | ผล |
|---|---|
| performance (ใหม่ · ไฟล์จริง Google/Meta/Facebook) | 23/23 |
| e2e (ส่วนที่ 16 ใหม่ 2 ข้อ) | 98/98 |
| overview / fbactions / fbpage / import / dashboard / sales / security | 20 / 9 / 22 / 33 / 19 / 18 / 12 |
| TypeScript และ Production build (มี route `/performance`) | ผ่าน |

ตัวเลขที่ยืนยัน (ก.ย. 2026): Google Spend ฿28,814.82 · Clicks 31,513 · CPC ฿0.91 (Time series = Campaign Report) · 10–20 ก.ย. Spend ฿9,613.98 / Clicks 9,360 จาก Time series · Meta Spend ฿37,557.54 · Facebook Engagement 319 (24–30 ก.ย. = 129 เท่ากับ Dashboard) · 16–30 เทียบ 1–15 ก.ย. สองช่วงรวมกัน = ฿28,814.82 · ไม่มี Time series + เลือกช่วงย่อย → ข้อมูลไม่ครบ · Clicks 0 → N/A · Website ทุกตัว รอข้อมูล

**Failed:** 0

**Not Tested:**
- หน้า Marketing Performance และกราฟ Buy/Sell Status บนเบราว์เซอร์จริงและมือถือ (ตรวจด้วย TypeScript/build และทดสอบการคำนวณเท่านั้น)
- Google Sheet จริง
- Website Metrics ทั้งหมด (ยังไม่มีข้อมูล)
- Phase 4 บนเว็บจริง: ผู้ใช้ยังไม่ได้รายงานผล

### Known Issues
- Meta Ads มีแต่รายงานยอดรวมทั้งช่วง เลือกช่วงย่อยจะได้ยอดทั้งรายงานพร้อมป้าย ข้อมูลไม่ครบ (ถ้าต้องการรายวัน ต้องส่งออกรายงาน Meta แบบแยกวัน)
- ถ้าเลือกช่วงยาวมาก ตัวนับวันจำกัดไว้ 1,200 วันต่อการคำนวณ
- Website และอัตราส่วนเทียบ Website จะใช้งานได้หลังทำ Phase 5

### Next Phase
**Phase 7 — YoY Comparison** เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป" (ข้อมูลปัจจุบันมีเฉพาะ ก.ย. 2026 → ทุก KPI ปีก่อนจะเป็น รอข้อมูล จนกว่าจะนำเข้าข้อมูลปี 2025)

## 18) รายงาน Phase 7 — YoY Comparison

### สิ่งที่ทำแล้ว
- **ตัวเลือก "เปรียบเทียบ"** ในหน้า **ภาพรวมการตลาด** และ **Marketing Performance**: ไม่เปรียบเทียบ / **ปีก่อน (YoY)** / ช่วงก่อนหน้า (แทนช่องติ๊กเดิมของ Phase 6 — ลิงก์เดิม `compare=1` ยังใช้ได้)
- **ช่วงปีก่อน** = วันที่เดียวกันของปีก่อน (เช่น 1–31 ม.ค. 2027 → 1–31 ม.ค. 2026) · 29 ก.พ. → 28 ก.พ. และ **แจ้งเตือนเมื่อจำนวนวันไม่เท่ากัน** · แสดงช่วงที่ใช้เทียบบนหน้าเสมอ
- **สูตร** YoY Change (%) = (ปัจจุบัน − ปีก่อน) ÷ ปีก่อน × 100 (ทศนิยม 1 ตำแหน่ง) · การ์ดแสดง **ค่าปัจจุบัน, ค่าปีก่อน และ %**
  - ปีก่อน = 0 → **N/A (ปีก่อน = 0)**
  - ไม่มีข้อมูลปีก่อน → **Missing Data** (ไม่สร้างตัวเลขย้อนหลังเอง)
  - ปีก่อนข้อมูลไม่ครบ → แสดงค่าพร้อมป้าย **ปีก่อน ข้อมูลไม่ครบ: เหตุผล**
  - ค่าปัจจุบัน รอข้อมูล/N/A → ไม่แสดงการเทียบ
- **หลักการคำนวณของแต่ละ Metric:** ค่าปีก่อนคำนวณด้วยฟังก์ชันเดิมและตัวกรองเดิมทุกอย่าง (กฎแหล่งข้อมูล Google, distinct lead_id, CPL ช่วงเดียวกัน, ตัดเพจ Facebook ฯลฯ)
  - CPC ปีก่อน = Spend ÷ Clicks ของปีก่อน (Clicks ปีก่อน = 0 → แจ้งว่าคำนวณไม่ได้)
  - ยอดสะสม (Lifetime) ของ Facebook → **เทียบไม่ได้** พร้อมเหตุผล
  - อัตราส่วน % (Lead-to-Sale Rate) → ไม่คิด % ซ้อน (ดูค่าของแต่ละช่วงแทน)
- **ภาพรวมการตลาด** ต้องเลือกวันที่ ตั้งแต่/ถึง ก่อน (ไม่เลือก = ทุกช่วงเวลา เปรียบเทียบไม่ได้ → แจ้งให้เลือก) · ครอบคลุม Leads, Qualified, Spend, CPL, Facebook, LINE OA, Sales
- **Marketing Performance** ใช้ช่วงข้อมูลที่มีเป็นค่าเริ่มต้น จึงเทียบ YoY ได้ทันที

### ไฟล์ที่เปลี่ยน
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/lib/compare.ts` (ใหม่) | ช่วงปีก่อน/ช่วงก่อนหน้า, จำนวนวัน, สูตร % |
| `src/lib/performance.ts` | โหมด yoy/prev, ป้ายปีก่อน, ปีก่อนข้อมูลไม่ครบ, Lifetime เทียบไม่ได้, CPC ปีก่อน Clicks 0 |
| `src/lib/dashboard.ts` | `computeDashboardCompared` + ฟิลด์ prev ใน Kpi |
| `src/components/KpiCard.tsx` | แสดงค่าเทียบ, %, N/A เมื่อ 0, Missing Data, เทียบไม่ได้ |
| `src/app/(app)/page.tsx`, `src/app/(app)/performance/page.tsx` | ตัวเลือกเปรียบเทียบ + ช่วงที่ใช้เทียบ + คำเตือน |
| `tests/yoy.test.ts`, `tests/kpicard.test.tsx`, `tests/tsconfig.jsx.json` (ใหม่), `tests/performance.test.ts`, `tests/run-all.sh` | ทดสอบ Phase 7 |

### Data / Schema Impact
- ไม่เปลี่ยน Schema ไม่เขียน/ลบข้อมูล (อ่านอย่างเดียว)

### Test Results
**Passed (รันจริง):** 277/277
| ชุด | ผล |
|---|---|
| yoy (ใหม่) | 15/15 |
| kpicard (ใหม่ · เรนเดอร์ HTML ของการ์ดจริง) | 8/8 |
| e2e / performance / overview / fbpage / import / dashboard / fbactions / sales / security | 98 / 23 / 20 / 22 / 33 / 19 / 9 / 18 / 12 |
| TypeScript และ Production build | ผ่าน |

ครอบคลุม: ช่วงปีก่อนและปีอธิกสุรทิน · สูตร +20% / −20% / 0% · **ปีก่อน = 0 → N/A** (Spend/Clicks/Leads) · **KPI ไม่มีข้อมูลย้อนหลัง → Missing** (ข้อมูลจริงมีแค่ ก.ย. 2026) · **KPI มีข้อมูลย้อนหลัง** (ข้อมูลทดสอบ ก.ย. 2025 ที่สร้างในเทสต์เท่านั้น): Google Spend/Clicks/CPC, Meta, Facebook Engagement, Leads (4 vs 2 = +100%) · ปีก่อนข้อมูลไม่ครบ · Lifetime/อัตราส่วนเทียบไม่ได้

**Failed:** 0

**Not Tested:**
- หน้าจริงบนเบราว์เซอร์/มือถือ (การ์ดตรวจด้วยการเรนเดอร์ HTML ในเทสต์)
- ข้อมูลปีก่อนจริง (ยังไม่มีในระบบ — บนเว็บจริงทุก KPI จะขึ้น ปีก่อน: Missing Data จนกว่าจะนำเข้าข้อมูลปี 2025)
- Phase 4 และ 6 บนเว็บจริง: ผู้ใช้ยังไม่ได้รายงานผล

### Known Issues
- การนำเข้าข้อมูลปีก่อน: ใช้หน้า นำเข้า CSV เดิมได้ (Business Key มีวันที่/ช่วงรายงานอยู่แล้ว ไม่ชนกับปีปัจจุบัน)
- ภาพรวมการตลาดต้องเลือกช่วงวันที่ก่อนจึงเปรียบเทียบได้

### Next Phase
**Phase 8 — Export** (Looker Studio ตัดออกจากขอบเขตแล้ว) เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป"

## 19) รายงาน Phase 8 — Export (Looker Studio ตัดออกจากขอบเขต)

### ผลตรวจ Export เดิม
- 23 ชุดข้อมูล ส่งออกได้ครบ · หัวคอลัมน์คงที่ตามลำดับ schema · UTF-8 BOM · ป้องกัน CSV Injection · เงินเป็นตัวเลขล้วน
- **พบและแก้:** `marketing_monthly_summary.leads_total` เดิมนับ "แถว" Lead (ถ้ามีแถวซ้ำใน Sheet จะนับเกิน) → เปลี่ยนเป็นนับ `lead_id` ไม่ซ้ำ ตรงกับ Dashboard (Phase 2)
- **พบ:** ไฟล์ยังไม่บอกระดับข้อมูล (grain) และชนิดของคอลัมน์แบบอ่านด้วยเครื่องได้ · Export Leads กรองตาม Need ไม่ได้ · ตัวเลขของหน้า Marketing Performance / YoY ส่งออกไม่ได้
- รูปแบบวันเวลาที่มีอยู่: วันที่ `YYYY-MM-DD`, เวลาโพสต์ Facebook `YYYY-MM-DD HH:mm` (ตามแพลตฟอร์ม), เวลาระบบ ISO 8601 UTC — คงไว้ (ไม่เปลี่ยนค่าในคอลัมน์เดิม) และระบุชนิดให้ชัดใน data_dictionary

### สิ่งที่ทำแล้ว
- **ระดับข้อมูล (grain)** ทุกชุดข้อมูล แสดงในหน้า ส่งออกข้อมูล (เช่น "หนึ่งแถวต่อ campaign_name × campaign_group_name ต่อช่วงรายงาน", "หนึ่งแถวต่อ Lead (lead_id)")
- **ไฟล์ใหม่ `data_dictionary.csv`** (ทุก Role ตามสิทธิ์ของตัวเอง): หนึ่งแถวต่อ คอลัมน์ × ไฟล์ — dataset_id, filename, grain, ลำดับคอลัมน์, ชื่อคอลัมน์, ชนิด (text/integer/number/money_thb/money_usd/percent/date/datetime_local/timestamp_utc/month/boolean/hour_label) และรูปแบบ · ชนิดมาจาก spec ตัวนำเข้าตัวเดียวกับที่ใช้แปลงค่า
- **ไฟล์ใหม่ `marketing_performance_kpis.csv`** (Admin/Marketing): หนึ่งแถวต่อ KPI ของหน้า Marketing Performance สำหรับช่วงที่เลือก พร้อมค่าปีก่อน — period_from/to, group, kind (Paid/Organic/Website/Compare), kpi_key, kpi_label, unit, value, state, incomplete_reason, source_note, yoy_period_from/to, yoy_value, yoy_change_pct, yoy_status (ok / previous_incomplete / missing / zero_base / not_comparable / current_unavailable) · ไม่มีข้อมูล = ช่องว่าง ไม่ใช่ 0
- **สรุปรายเดือน เพิ่ม 4 คอลัมน์ต่อท้าย:** `google_ads_campaign_clicks` (Campaign Report ชุดเดียวกับ Spend), `leads_from_ads`, `leads_need_buy_rent_build`, `leads_need_sell` · 22 คอลัมน์เดิมไม่เปลี่ยนชื่อ/ลำดับ
- **Export Leads กรองตาม Need** ได้ (ค่าไม่อยู่ในรายการ → ปฏิเสธ)
- **ปรับค่าให้สม่ำเสมอตอนส่งออก (ไม่แก้ข้อมูลใน Sheet):** วันที่ที่ถูกแก้มือใน Google Sheet จนกลายเป็นเลขลำดับวัน (เช่น 46266) → `YYYY-MM-DD` · `true/false` → `TRUE/FALSE`
- **กันนับซ้ำ:** ไฟล์กลุ่ม "สรุป" ระบุใน grain และหน้า ส่งออก ว่าเป็นตัวเลขสรุปแล้ว ห้ามนำไปบวกกับไฟล์ต้นฉบับ
- ข้อความหน้า ส่งออกข้อมูล ไม่อ้างถึง Looker Studio แล้ว (ใช้กับ Excel / Google Sheets)

### ไฟล์ที่เปลี่ยน
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/lib/export/dictionary.ts` (ใหม่) | ชนิดคอลัมน์, ตรวจค่า, ปรับค่าก่อนส่งออก |
| `src/lib/export/datasets.ts` | grain ทุกชุด, ชุดใหม่ 2 ชุด, คอลัมน์สรุปใหม่, ตัวกรอง Need |
| `src/lib/export/service.ts` | leads_total ไม่ซ้ำ, คอลัมน์สรุปใหม่, buildPerformanceRows, buildDictionary, ปรับค่าตามชนิด, ตัวกรอง Need |
| `src/components/ExportForm.tsx`, `src/app/(app)/export/page.tsx` | แสดง grain, ตัวเลือก Need, ข้อความใหม่ |
| `tests/e2e.test.mts` | ส่วนที่ 17 ใหม่ (8 ข้อ) + ปรับจำนวนชุดข้อมูล/ตำแหน่งคอลัมน์ Phase 1 + แก้แถวทดสอบที่มีช่องว่างแบบ null |

### Data / Schema Impact
- ไม่เปลี่ยน Schema ของ Google Sheets ไม่เขียน/ลบข้อมูล
- `marketing_monthly_summary.csv`: +4 คอลัมน์ต่อท้าย · `leads_total` อาจลดลงถ้าเคยมีแถว Lead ซ้ำ (ค่าที่ถูกต้องคือไม่ซ้ำ)
- ไฟล์ใหม่ 2 ไฟล์: `marketing_performance_kpis.csv`, `data_dictionary.csv`

### Test Results
**Passed (รันจริง):** 285/285
| ชุด | ผล |
|---|---|
| e2e (ส่วนที่ 17 ใหม่ 8 ข้อ) | 106/106 |
| performance / yoy / kpicard / overview / fbpage / import / dashboard / fbactions / sales / security | 23 / 15 / 8 / 20 / 22 / 33 / 19 / 9 / 18 / 12 |
| TypeScript และ Production build | ผ่าน |

ครอบคลุม: ส่งออกทุกชุด (24 ชุดผ่าน service) แล้ว **อ่านไฟล์กลับเข้ามาตรวจ 17,139 ช่อง** ว่าวันที่/ตัวเลข/TRUE-FALSE ตรงกับชนิดใน data_dictionary ทั้งหมด · ชื่อคอลัมน์ snake_case ไม่ซ้ำ ตรงกับ dictionary · คอลัมน์เดิมไม่เปลี่ยน · สรุปรายเดือน = ผลรวมจากไฟล์ต้นฉบับ (ไม่ซ้ำ) และนับ Lead ไม่ซ้ำแม้มีแถวซ้ำ · KPI Export = ตัวเลขหน้า Performance · สิทธิ์ตาม Role · ตัวกรอง Need · วันที่แบบเลขลำดับวัน → YYYY-MM-DD

**Failed:** 0

**Not Tested:**
- การดาวน์โหลดจริงบนเบราว์เซอร์ และเปิดไฟล์ใน Excel / Google Sheets จริง
- ไฟล์ `sales_transactions.csv` ตรวจชนิดผ่าน dictionary แต่ไม่ได้รวมในการอ่านกลับ (ใช้เส้นทางแยกของหน้า Sales — ตรวจไว้แล้วใน e2e ส่วนที่ 9)
- Looker Studio (ตัดออกจากขอบเขตตามที่ผู้ใช้ตัดสินใจ — ไม่ได้ทดสอบ)
- Phase 4, 6, 7 บนเว็บจริง: ผู้ใช้ยังไม่ได้รายงานผล

### Known Issues
- เวลาโพสต์ Facebook (`publish_time`) เป็นรูปแบบ `YYYY-MM-DD HH:mm` ต่างจากเวลาระบบ (ISO UTC) — คงไว้เพื่อไม่เปลี่ยนค่าในคอลัมน์เดิม ระบุใน data_dictionary แล้ว
- `marketing_performance_kpis.csv` เทียบ YoY เสมอ (ไม่มีโหมดช่วงก่อนหน้าในไฟล์)

### Next Phase
**Phase 9 — Integration Testing** เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป"

## 20) รายงาน Phase 9 — Integration Testing

### วิธีทดสอบ
1. **ชุดทดสอบเดิมทั้งหมด** (ระดับฟังก์ชันและ service + Google Sheets จำลอง) — 285 รายการ
2. **ใหม่: Integration ระดับ HTTP** (`tests/integration/run.mjs`) — เปิด **เซิร์ฟเวอร์ Next จริงจาก production build** แล้วเรียกหน้าเว็บและ API แบบที่เบราว์เซอร์เรียก
   - Google Sheets API และ OAuth token แทนด้วยตัวจำลองในหน่วยความจำ (`tests/integration/fake-sheets.mjs`, โหลดผ่าน `preload.mjs`)
   - ล็อกอินด้วย **คุกกี้เซสชันจริงของ Auth.js** (เข้ารหัสด้วย AUTH_SECRET) — Role อ่านจากแท็บ APP_USERS ทุกคำขอ เหมือนระบบจริง
   - เริ่มจาก Sheet ว่าง → เตรียม Sheet → เพิ่มผู้ใช้ → นำเข้าไฟล์จริง → Leads → Dashboard → Performance → YoY → Export → Health

### ผลรวมตามโมดูล
| # | โมดูล | ข้อมูลปกติ | ข้อมูลซ้ำ | ข้อมูลไม่ครบ | ตัวหารเป็นศูนย์ | กรองวันที่ | ไฟล์ผิด | ผล |
|---|---|---|---|---|---|---|---|---|
| 1 | Facebook Page Import | 120 แถว (ข้าม 270) | ไฟล์ซ้ำถูกบล็อก / Admin ยืนยัน +0 | ไฟล์รายวันไม่มี Reach → รอข้อมูล | — | ตาม metric_date | หัวไม่รู้จัก, ไฟล์ว่าง, วันที่ปน 2 รูปแบบ → 422 | ผ่าน |
| 2 | Facebook Ads | 103 แถว, Spend 37,557.54 | (e2e) นำเข้าซ้ำ +0 | (e2e) ไม่มีผลลัพธ์ 29 แถว | — | ช่วงรายงานทับ | (e2e) | ผ่าน |
| 3 | Google Ads | Campaign + Time series | (e2e) | ไม่มีช่วงวันที่ → 422 PERIOD_REQUIRED | CPC Clicks 0 → N/A (unit) | Time series ตัดช่วงได้ | (e2e) | ผ่าน |
| 4 | Marketing Overview | Total Paid 66,372.36 | Lead ซ้ำนับครั้งเดียว | ไม่มี Lead → รอข้อมูล · ช่วงย่อยของรายงาน → เตือน | ไม่มี Lead จากโฆษณา → CPL N/A | CPL ช่วงเดียวกัน (Lead ต.ค. ไม่นับ) | — | ผ่าน |
| 5 | Lead Management | สร้าง/แก้/ลบ, Staff | เบอร์ซ้ำ (+66) → 409 | Lead เก่าไม่มี Need | — | กรองวันที่รับ | สถานะไม่ตรง Need → 422 · เปลี่ยน Need ต้องยืนยัน | ผ่าน |
| 6 | Website Analytics | **ไม่มีโมดูล (Phase 5 ข้าม)** — ตรวจว่าแสดง รอข้อมูล ไม่ใช่ 0 | — | ✔ | — | — | — | ผ่าน (ตามขอบเขต) |
| 7 | Marketing Performance | 28,814.82 / 31,513 / CPC 0.91 · Meta · FB 319 | Time series ≠ Campaign → เตือน | ข้อมูลรายวันครึ่งเดือน → ไม่ครบ | Clicks 0 → N/A | 10–20 ก.ย. = 9,613.98 | — | ผ่าน |
| 8 | YoY | ปีก่อนมีข้อมูล (ข้อมูลทดสอบ) | — | ไม่มีปีก่อน → Missing Data | ปีก่อน 0 → N/A | ช่วงวันเดียวกันของปีก่อน / 29 ก.พ. | — | ผ่าน |
| 9 | Export | 24 ชุด, 17,139 ช่องตรงชนิด, ดาวน์โหลดจริง text/csv + BOM | สรุปไม่นับซ้ำ | ช่องว่าง = ไม่มีข้อมูล | yoy_status zero_base | from/to | Need ผิด → 400 | ผ่าน |
| 10 | Login และสิทธิ์ | Admin/Marketing/Sales | — | ผู้ใช้ปิดใช้งาน / ไม่อยู่ในรายชื่อ → 401 | — | — | cross-site → 403 · หน้าเว็บที่ไม่มีสิทธิ์ถูกพาออกโดยไม่แสดงเนื้อหา | ผ่าน |
| 11 | Looker Studio Compatibility | **ตัดออกจากขอบเขต (ข้อ G)** — ไม่ได้ทดสอบ | | | | | | ไม่ทดสอบ |

### สิ่งที่พบและแก้ (แก้ทีละจุด ระบุสาเหตุ)
| ปัญหา | สาเหตุ | แก้ |
|---|---|---|
| หน้า ภาพรวมการตลาด และ ส่งออกข้อมูล เกิด error ฝั่งเซิร์ฟเวอร์เมื่อไม่มีเซสชัน (ผู้ใช้ยังถูกพาไป /login ตามปกติ แต่เซิร์ฟเวอร์บันทึก error) | Next เรนเดอร์ layout และ page พร้อมกัน; page ใช้ `auth()!` โดยถือว่ามีเซสชันเสมอ | `src/app/(app)/page.tsx`, `src/app/(app)/export/page.tsx`: ตรวจเซสชันแล้ว redirect ไป /login (2 บรรทัดต่อไฟล์ ไม่เปลี่ยนการคำนวณ) |
| (เทสต์) แถวทดสอบในตัวจำลองมีช่องว่างแบบ null | ตัวจำลองเท่านั้น — Google API จริงคืนค่าว่าง "" | แก้ข้อมูลทดสอบ (Phase 8) |

ข้อสังเกต (ไม่ใช่ข้อผิดพลาด):
- หน้าที่มี loading.tsx ใช้ streaming: การพาออกจากหน้าที่ไม่มีสิทธิ์ส่งเป็นคำสั่ง redirect ในเนื้อหา (สถานะ 200) ไม่ใช่ HTTP 307 — เนื้อหาของหน้าไม่ถูกส่งออก (ตรวจแล้ว) และ API ทุกตัวตรวจสิทธิ์ด้วย 401/403 แยกอยู่แล้ว
- ภาพรวมการตลาด เมื่อเลือกช่วงย่อยของรายงานโฆษณา แสดงคำเตือนระดับหน้า (ไม่ใช่ป้ายบนการ์ด Total Paid) — ทำงานตามที่ออกแบบใน Phase 2

### ไฟล์ที่เปลี่ยน
| ไฟล์ | การเปลี่ยนแปลง |
|---|---|
| `src/app/(app)/page.tsx`, `src/app/(app)/export/page.tsx` | กันเซสชันว่าง (redirect /login) |
| `tests/integration/fake-sheets.mjs`, `preload.mjs`, `run.mjs` (ใหม่), `tests/run-all.sh` | Integration ระดับ HTTP |

### Data / Schema Impact
- ไม่เปลี่ยน Schema ไม่เขียน/ลบข้อมูลจริง (ทดสอบกับ Sheet จำลองเท่านั้น)

### Test Results
**Passed (รันจริง):** 310/310
| ชุด | ผล |
|---|---|
| http-integration (ใหม่ · เซิร์ฟเวอร์ Next จริง) | 25/25 |
| e2e | 106/106 |
| import / performance / fbpage / overview / dashboard / sales / yoy / security / fbactions / kpicard | 33 / 23 / 22 / 20 / 19 / 18 / 15 / 12 / 9 / 8 |
| TypeScript และ Production build (Cloudflare) | ผ่าน |

**Failed:** 0

**Not Tested:**
- Google Sheets จริงและ Google Login จริง (ใช้ตัวจำลองและคุกกี้เซสชันที่สร้างเอง) — ผู้ใช้ยืนยัน Phase 1–4, 6, 7 บนเว็บจริงแล้ว
- Integration รันบน Node (next start) ไม่ใช่ Cloudflare Workers runtime — build สำหรับ Workers ผ่าน แต่ไม่ได้รันทดสอบใน workerd
- Website Analytics (ไม่มีโมดูล) และ Looker Studio (ตัดออก)
- เบราว์เซอร์จริง/มือถือ (ทดสอบผ่าน HTTP และ HTML ที่เซิร์ฟเวอร์ส่ง ไม่ได้รัน JavaScript ฝั่งหน้าเว็บ)
- Phase 8 (Export) บนเว็บจริง: ผู้ใช้ยังไม่ได้รายงานผล

### Known Issues
- ไม่มีปัญหาค้างที่ทำให้ตัวเลขผิด · ข้อจำกัดเดิม: Meta Ads เป็นยอดรวมทั้งช่วง (ตัดรายวันไม่ได้), Website รอข้อมูล, ข้อมูลปีก่อนยังไม่มี

### Next Phase
**Phase 10 — Final Audit & Handover** เริ่มเมื่อผู้ใช้สั่ง "ทำขั้นต่อไป"

## 21) รายงาน Phase 10 — Final Audit & Handover

### สิ่งที่ทำแล้ว
- **ตรวจ Regression:** ล้าง build แล้ว build ใหม่ทั้งหมด (`opennextjs-cloudflare build`) + TypeScript + ชุดทดสอบครบ 310/310 · ตรวจสำเนา repo ตามที่ push จริง: TypeScript และ `next build` ผ่าน
- **ตรวจความปลอดภัย:** ไม่มี Secret/คีย์ใน repo (มีเฉพาะตัวอย่างใน `.env.example`) · ไม่มีตัวแปร `NEXT_PUBLIC_` ที่เป็นความลับ · `.gitignore` กันไฟล์ลับ · npm audit: 9 รายการ (3 moderate, 6 high) อยู่ในเครื่องมือ build/dev (wrangler/miniflare/undici, glob CLI, postcss ระหว่าง build) ไม่ได้อัปเกรดในเฟสนี้ (เสี่ยงทำให้ deploy พัง) — ระบุวิธีในคู่มือ
- **เอกสารส่งมอบ `HANDOVER.md`:** Definition of Done แบบตรงไปตรงมา, Schema ปัจจุบัน (สร้างจากโค้ด), ไฟล์ที่แก้ไขรายเฟส, วิธี Import / Leads / Dashboard / Export, ข้อจำกัด, สิ่งที่ยังไม่ได้ทดสอบจริง, การสำรองข้อมูลและดูแลระบบ (รวมโควตา Cloudflare และ Google Sheets API)
- `OPERATIONS.md`: ขั้นตอนประจำเดือนไม่อ้าง Looker แล้ว + เพิ่มขั้นสำรอง Sheet
- **ชุดทดสอบทั้งหมดอยู่ใน repo แล้ว** (`tests/` + `tests/integration/`) — ไม่รวมไฟล์ข้อมูลจริง (มีตัวเลขธุรกิจ) ดู `tests/fixtures/README.md`
- ลบไฟล์ทดสอบเก่า 2 ไฟล์ที่ถูกอัปโหลดผิดโฟลเดอร์ (`tests/fixtures/import.test.ts`, `tests/fixtures/e2e.test.mts` — สำเนาเก่าจากช่วงแรก เวอร์ชันปัจจุบันอยู่ใน `tests/`) เพราะทำให้ตรวจ TypeScript ทั้งโปรเจกต์ไม่ผ่าน

### Definition of Done (สรุป — รายละเอียดใน HANDOVER.md หัวข้อ 1)
- ✅ 16 ข้อ · ⚠️ 1 ข้อ (Export: ผู้ใช้ยังไม่ได้ยืนยันบนเว็บจริงหลัง Phase 8) · ⛔ 2 ข้อตามการตัดสินใจของผู้ใช้ (Website Analytics — Phase 5 ข้าม, Looker Studio — ตัดออก)

### Data / Schema Impact
- ไม่มีการเปลี่ยนแปลงในเฟสนี้

### Test Results
**Passed (รันจริงหลัง build ใหม่):** 310/310 · TypeScript ผ่าน · Production build (Cloudflare) ผ่าน
**Failed:** 0
**Not Tested:** ดู HANDOVER.md หัวข้อ 6 (Export หลัง Phase 8 บนเว็บจริง, Workers runtime ในการทดสอบอัตโนมัติ, มือถือ/เบราว์เซอร์จริง, ข้อมูลปริมาณมาก, ข้อมูลปีก่อนจริง, รายงานยอดขายจริง, Website, Looker)

### งานถัดไปที่แนะนำ (ถ้าต้องการ)
1. ยืนยัน Export บนเว็บจริง
2. ส่งไฟล์ตัวอย่าง Website Analytics เพื่อทำ Phase 5
3. นำเข้าข้อมูลปี 2025 เพื่อใช้ YoY
4. อัปเดต dependency ตามขั้นตอนใน HANDOVER.md หัวข้อ 7

## 22) คำขอเพิ่มเติมหลังส่งมอบ (28/10/2026)

| คำขอ | สิ่งที่ทำ |
|---|---|
| 1. ตัด Won Deals, Deal Value, Company Revenue, Direct Cost, Gross Profit | ลบการ์ดทั้ง 5 ออกจาก **หน้า ภาพรวมการตลาด** (กลุ่มเปลี่ยนชื่อเป็น "Leads") · **ไม่ได้แตะ** หน้า Sales, ไฟล์ Export `marketing_monthly_summary.csv` (คอลัมน์ won_deals / deal_value_thb / company_revenue_thb / direct_cost_thb / gross_profit_thb ยังอยู่) และข้อมูลใน Sheet |
| 2. Lead-to-Sale Rate → Lead Qualification | การ์ดใหม่ **Lead Qualification** = จำนวน Lead (lead_id ไม่ซ้ำ ตามตัวกรองเดียวกับ Total Leads) ที่ Call Status = **ติดต่อได้แล้ว** · กราฟ **Lead Qualification แยกตามช่องทาง** (ช่องทางที่มี Lead แต่ยังไม่มีคนติดต่อได้แสดง 0) · เทียบปีก่อน/ช่วงก่อนได้ |
| 3. เพิ่ม Call Status "ไม่สนใจ" | ตัวเลือกที่ 4 ในฟอร์ม/ตาราง/ตัวกรอง · ตั้ง contactable = TRUE (ติดต่อถึงลูกค้าแล้ว) · **ไม่นับ** ใน Lead Qualification · ขั้น Pipeline ยังคำนวณจาก Buy/Sell Status ตามเดิม |

ไฟล์: `src/lib/dashboard.ts`, `src/lib/dashboard-data.ts` (อ่าน call_status — ไม่ใช่ข้อมูลส่วนบุคคล), `src/lib/lead-options.ts`, `src/lib/leads-service.ts`, `src/components/LeadsManager.tsx`, `src/app/(app)/page.tsx`, `HANDOVER.md`, ชุดทดสอบ
Schema: ไม่เปลี่ยน (ใช้คอลัมน์ call_status เดิม)
Test: **312/312 ผ่าน** (เพิ่ม e2e 15b และ HTTP Integration ตรวจหน้า ภาพรวม จริง) · TypeScript และ Cloudflare build ผ่าน
Not Tested: หน้าเว็บจริงหลังการเปลี่ยนแปลงนี้

## 23) เพิ่มระบบจัดการสมาชิกในหน้า ตั้งค่า (28/10/2026)
- ส่วนใหม่ **สมาชิกและสิทธิ์** (Admin เท่านั้น): รายชื่อผู้ใช้, **เพิ่มสมาชิก** (อีเมล Google, ชื่อ, Role, ใช้งานได้), **แก้ไข**, **ระงับ / เปิดใช้งาน**
- เก็บในแท็บ APP_USERS เดิม (ไม่เปลี่ยน Schema) · อีเมลเก็บเป็นตัวพิมพ์เล็ก · อีเมลซ้ำไม่ได้ · ไม่มีการลบแถว (ระงับแทน)
- กันล็อกตัวเองออก: แก้ Role / อีเมล / ระงับบัญชีตัวเองไม่ได้ · ต้องมี Admin ที่ใช้งานได้อย่างน้อย 1 คน · แสดงป้าย "Admin เริ่มต้น" สำหรับ INITIAL_ADMIN_EMAIL
- ตรวจข้อมูลเก่า (updated_at) · บันทึก Audit Log (user_create / user_update) · มีผลกับผู้ที่ล็อกอินอยู่ภายใน 5 นาที
- หมายเหตุบนหน้า: ระหว่าง Google OAuth โหมด Testing ต้องเพิ่มอีเมลใน Test users ของ Google Cloud ด้วย
- ไฟล์: `src/lib/users-service.ts`, `src/app/api/users/route.ts`, `src/components/UsersManager.tsx` (ใหม่), `src/app/(app)/settings/page.tsx`
- Test: **318/318 ผ่าน** (security ตรวจว่า /api/users เป็น Admin เท่านั้น, e2e 15c 4 ข้อ, HTTP Integration 2 ข้อ — สมาชิกในการทดสอบ HTTP ถูกเพิ่มผ่าน API นี้จริง) · Cloudflare build ผ่าน
- Not Tested: หน้า ตั้งค่า บนเว็บจริง / Google Login จริงของสมาชิกที่เพิ่มใหม่

## 24) Qualified Leads นับจาก Call Status = ติดต่อได้แล้ว (28/10/2026)
- **Qualified Leads** (ภาพรวมการตลาด) = จำนวน Lead (lead_id ไม่ซ้ำ ตามตัวกรอง) ที่ Call Status = **ติดต่อได้แล้ว** (เดิมนับจากสถานะ Qualified/Proposal/Won หรือ qualified_at)
- การ์ด **Lead Qualification** (คำขอ 22) มีนิยามเดียวกันแล้ว จึง **รวมเป็นการ์ด Qualified Leads ใบเดียว** · กราฟเปลี่ยนชื่อเป็น "Qualified Leads แยกตามช่องทาง"
- ใช้นิยามเดียวกันใน **Cost per Qualified Lead** (Lead จากโฆษณาที่ติดต่อได้แล้ว) และคอลัมน์ `leads_qualified` ของ `marketing_monthly_summary.csv`
- **ไม่เปลี่ยน:** ขั้น Pipeline / กราฟ Pipeline / `qualified_at` ยังคำนวณจาก Buy/Sell Status ตามเดิม · ไม่เปลี่ยน Schema
- ไฟล์: `src/lib/dashboard.ts`, `src/app/(app)/page.tsx`, `src/lib/export/service.ts`, `src/lib/export/datasets.ts`, ชุดทดสอบ
- Test: **318/318 ผ่าน** · Cloudflare build ผ่าน · Not Tested: บนเว็บจริง

## 25) รายงาน Phase 5 — Website Analytics (28/10/2026)

### ข้อมูลที่ผู้ใช้ส่งมา (ตรวจแล้ว)
| ไฟล์ | ระดับข้อมูล | สิ่งที่พบ |
|---|---|---|
| GA4 "หน้าและหน้าจอ" (ภาษาไทย, property buriram, 01–27/10/2026) | เส้นทางหน้า × หน้า Landing · ยอดรวมทั้งช่วง | 9,685 แถว / 2,539 หน้า · Page Views 35,820 · User engagement 992,565 วินาที · **ผู้ใช้เป็นรายหน้า รวมได้ 27,361 ซึ่งนับซ้ำ → ไม่มี Website Users ที่ถูกต้องในไฟล์นี้** · ไม่มีแถวซ้ำ · รายได้ 0 ทุกแถว |
| Search Console Chart | รายวัน 27 วัน | Clicks 4,744 · Impressions 203,839 · ตำแหน่งเฉลี่ยถ่วงน้ำหนัก 6.79 |
| Search Console Pages / Queries / Countries / Devices / Search appearance | ยอดรวมทั้งช่วง (สูงสุด 1,000 แถว) | Pages = 4,744 Clicks (รวมตามหน้า) · Queries/Countries/Devices = 1,293 (Google รวมตามเว็บไซต์ + ตัดคำค้นที่ระบุตัวตนได้) → **ห้ามรวมข้ามตาราง** |
| Search Console Filters | — | ช่วงวันที่ Oct 1–27, 2026 · ตัวกรอง Page: +buriram |

### การออกแบบ
- **แท็บใหม่ 2 แท็บ** (ไม่มีแท็บเดิมที่ทำหน้าที่นี้): `WEBSITE_ANALYTICS` (สรุปต่อช่วง/วัน) และ `WEBSITE_DIMENSIONS` (รายละเอียด) แยกจาก Social/Ads
- **เบราว์เซอร์อ่านไฟล์:** แปลงไฟล์ GA4 2 MB ใช้ CPU ~0.4–0.6 วินาที เกิน 10 ms ของ Cloudflare Workers แผนฟรี → อ่าน/สรุปในเบราว์เซอร์ (0.3–0.9 วินาทีในการทดสอบ) ส่งเฉพาะสรุป + 300 อันดับแรก + แถว (อื่น ๆ) · Server ตรวจทุกช่องซ้ำ (ยอดรวมต้องเท่ากับรายหน้า, ห้ามมียอดผู้ใช้ในไฟล์รายหน้า, วันที่/ตัวเลข/ซ้ำ)
- **กันซ้ำ:** row_key + SHA-256 ของไฟล์ (นำเข้าซ้ำต้อง Admin ยืนยัน แล้วข้าม/อัปเดตตามคีย์)
- **Website Users กรอกเอง** (Master 3.1 รองรับการกรอกด้วยตนเอง) ต่อช่วงวันที่ · ใช้ได้เมื่อช่วงตรงกับรายงาน GA4 พอดี
- **การคำนวณ:** Page Views / เวลารวม รวมข้ามช่วงที่ไม่ทับกันได้ · Users ไม่รวมข้ามช่วง · PV per User = Page Views ÷ Users (0 → N/A) · Duration = User engagement ÷ Users (วินาที) · Search CTR = Clicks ÷ Impressions (คำนวณใหม่ ไม่เฉลี่ย CTR รายวัน) · ตำแหน่งเฉลี่ยถ่วงน้ำหนักด้วย Impressions · รายงานช่วงทับกัน → ใช้ช่วงที่ตรงพอดี/ไม่รวมซ้ำ + ข้อมูลไม่ครบ
- **Marketing Performance:** กลุ่ม Website (GA4) 4 KPI + เวลามีส่วนร่วมรวม, กลุ่มใหม่ Google Search (Organic), Ads Cost per Page View / Spend per User คำนวณจริง (Google Ads Spend ช่วงเดียวกัน + หมายเหตุ Attribution), กราฟ Search Clicks, ตาราง/สถานะแหล่งข้อมูล, YoY
- **หน้าใหม่ Website:** นำเข้าหลายไฟล์พร้อมกัน, ตรวจสอบก่อนนำเข้า, กรอกยอดผู้ใช้, ตารางหน้า GA4 / หน้า / คำค้น / อุปกรณ์ / ประเทศ · **Export:** website_analytics.csv, website_dimensions.csv (+ data_dictionary)

### ไฟล์ที่เปลี่ยน
`src/lib/website/parse.ts`, `src/lib/website/service.ts`, `src/app/api/website/route.ts`, `src/components/WebsiteManager.tsx`, `src/app/(app)/website/page.tsx` (ใหม่) · `src/lib/schema.ts`, `src/lib/performance.ts`, `src/lib/dashboard.ts` (Kpi fmt "sec", DashData.web), `src/lib/dashboard-data.ts` (อ่าน WEBSITE_ANALYTICS — ถ้ายังไม่มีแท็บ Dashboard อื่นยังทำงาน), `src/components/KpiCard.tsx`, `src/app/(app)/performance/page.tsx`, `src/lib/roles.ts`, `src/lib/export/{datasets,service,dictionary}.ts`

### Data / Schema Impact
- **แท็บใหม่ WEBSITE_ANALYTICS, WEBSITE_DIMENSIONS → ต้องกด ตั้งค่า → เตรียม Google Sheet** · ไม่แตะแท็บเดิม · ไฟล์ส่งออกใหม่ 2 ไฟล์

### Test Results
**Passed:** 358/358 — website (ใหม่ 23: ไฟล์จริง, ไฟล์ผิด, ตรวจข้อมูลฝั่ง Server, KPI), e2e 15d (7: นำเข้า/ซ้ำ/อัปเดต/กรอกเอง/Performance/Audit), Export 26 ชุดตรวจชนิด 34,076 ช่อง, HTTP Integration (+1), **เบราว์เซอร์จริง 9** (อัปโหลดไฟล์จริง 8 ไฟล์ → นำเข้า 1,026 แถว → กรอก Users 21,000 → Performance: PV/User 1.71, Duration 47 วินาที, Search Clicks 4,744, CTR 2.33% · มือถือ 390px ไม่ล้น · ไม่มี JS error) · TypeScript + Cloudflare build ผ่าน
**พบและแก้ระหว่างทดสอบ:** วันที่รูปแบบผิด (เช่น 2026-13-01) ทำให้ตัวตรวจฝั่ง Server error แทนที่จะปฏิเสธ — แก้แล้ว
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง/Google Sheet จริง · ไฟล์ GA4 ภาษาอังกฤษ · ไฟล์ Search Console ภาษาไทย (ยังไม่รองรับ) · ข้อมูล Google Ads ช่วงเดียวกับ GA4 (ยังไม่มีจริง — ทดสอบด้วยข้อมูลสมมติ)

## 26) รองรับ GA4 Reports snapshot (28/10/2026)

### ข้อมูลที่ผู้ใช้ส่งมา (ตรวจแล้ว)
`Reports_snapshot.csv` — หน้าแรกของ GA4 Reports ช่วง 01–30/09/2026 · หลายตารางในไฟล์เดียว (ยอดรวม, รายวัน, แหล่งที่มาผู้ใช้ใหม่, แหล่งที่มาเซสชัน, ชื่อหน้า, เมือง, แพลตฟอร์ม ฯลฯ) ทุกตารางช่วงวันที่เดียวกัน
- Active users **17,443** · New users 16,604 · เวลามีส่วนร่วมเฉลี่ยต่อผู้ใช้ 60.04 วินาที · Page views (รวมตามชื่อหน้า) **42,450** · Sessions (รวมตามแหล่งที่มาเซสชัน) **22,409** · Key events 86,085
- ชื่อหน้า: Users เป็นรายหน้า (รวมกันไม่ได้) — เก็บเป็นรายละเอียด ไม่ใช้เป็นยอดรวม

### การออกแบบ
- ไฟล์ประเภทใหม่ `ga4_snapshot` (ตรวจจับอัตโนมัติ) → แถวสรุป 1 แถวใน WEBSITE_ANALYTICS (มี Users จริง) + รายละเอียด ชื่อหน้า / แหล่งที่มาผู้ใช้ใหม่ / แหล่งที่มาเซสชัน / เมือง ใน WEBSITE_DIMENSIONS
- Server ตรวจซ้ำ: Users ต้องเป็นจำนวนเต็ม · Page views รวม = ผลรวมตารางชื่อหน้า · Sessions รวม = ผลรวมแหล่งที่มาเซสชัน · ช่วงวันที่ทุกตารางต้องตรงกัน
- **ช่วงเดียวกันมีหลายแหล่ง → รวมแบบเลือก ไม่บวก:** snapshot > ไฟล์รายหน้า > กรอกเอง (Users, Page Views, Duration) · เวลามีส่วนร่วมรวมยังมาจากไฟล์รายหน้า
- Performance: KPI ใหม่ **Sessions** (แสดงเมื่อมีข้อมูล) · ข้อความ "รอข้อมูล" ของ Users แนะนำให้นำเข้า snapshot

### ผลกับข้อมูลจริง ก.ย. 2026
Users 17,443 · Page Views 42,450 · PV/User 2.43 · Duration 1 นาที 0 วินาที · Sessions 22,409 · Ads Cost per Page View ฿0.68 · Spend per User ฿1.65 (Google Ads ก.ย. ฿28,814.82)

### ไฟล์ที่เปลี่ยน
`src/lib/website/parse.ts`, `src/lib/website/service.ts`, `src/components/WebsiteManager.tsx`, `src/lib/performance.ts`, `src/lib/dashboard-data.ts`, `src/lib/schema.ts`, `src/lib/export/dictionary.ts` · tests: `website.test.ts`, `e2e.test.mts`, `integration/browser-website.mjs`, `run-all.sh`

### Data / Schema Impact
- **เพิ่มคอลัมน์ต่อท้าย** WEBSITE_ANALYTICS: new_users, sessions · WEBSITE_DIMENSIONS: users, sessions → **ต้องกด ตั้งค่า → เตรียม Google Sheet อีกครั้ง** · ไม่เปลี่ยนชื่อ/ลำดับคอลัมน์เดิม ข้อมูลเดิมไม่ถูกแตะ

### Test Results
**Passed:** 367/367 (รันทั้งชุด 2 รอบติดกัน) — website 30 (+7 snapshot: ไฟล์จริง, ช่วงวันที่ไม่ตรงกัน, ยอดไม่ตรง, Users ไม่ใช่จำนวนเต็ม), e2e 119 (นำเข้า snapshot → KPI ก.ย. ตรงตามด้านบน, Export ก.ย.), HTTP Integration 29, **เบราว์เซอร์จริง 10** (อัปโหลด 9 ไฟล์ → นำเข้า 1,732 แถว → Performance ก.ย. Users 17,443 / PV/User 2.43 / 1 นาที / Sessions 22,409) · TypeScript + Cloudflare build ผ่าน
**แก้ระหว่างทดสอบ:** ทดสอบเบราว์เซอร์อ่านหน้า Performance ก่อนโหลดเสร็จ (ไม่สม่ำเสมอ) → รอให้การ์ดแสดงก่อน · run-all รอพอร์ตว่างก่อนเปิดเบราว์เซอร์
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง/Google Sheet จริง · snapshot ภาษาไทย หรือที่ผู้ใช้ปรับแต่งการ์ดหน้า Reports เอง (ทดสอบเฉพาะไฟล์ภาษาอังกฤษที่ส่งมา)

## 27) คำขอเพิ่มเติม: ปุ่มเลือกไฟล์, Call Status ใหม่, Customer Funnel, CPL แยกช่องทาง, Cost per Site Visit (28/10/2026)

### สิ่งที่ทำ
1. **หน้า Website:** แทนช่อง "Choose files / No file chosen" ด้วยปุ่ม **เลือกไฟล์** + พื้นที่ลากไฟล์มาวาง (หลายไฟล์ได้)
2. **Call Status:** เพิ่ม **เข้าชมโครงการแล้ว** และ **ซื้อสำเร็จ** · **Qualified Leads = ติดต่อได้แล้ว + เข้าชมโครงการแล้ว + ซื้อสำเร็จ** (กำหนดไว้ที่เดียวใน `lead-options.ts` ใช้ทั้ง ภาพรวม, Performance, Export) · ทั้งสองค่าตั้ง contactable = TRUE
3. **Marketing Performance → Customer Funnel:** Reach (Meta Ads Reach + Facebook Page Reach) → เข้าเว็บไซต์ (GA4 Sessions, ถ้าไม่มีใช้ Users) → Leads → Qualified Leads → ขายได้ (ซื้อสำเร็จ) · % ของขั้นก่อนหน้า · เทียบปีก่อน/ช่วงก่อนได้ · ไม่มีข้อมูล = รอข้อมูล (ไม่ใช่ 0)
4. **Marketing Performance → ประสิทธิภาพแต่ละช่องทาง:** ค่าโฆษณา / Leads / ฿ ต่อ Lead / Qualified / ฿ ต่อ Qualified / ซื้อสำเร็จ / แนวโน้ม ฿ ต่อ Lead (เมื่อเปรียบเทียบ) · Meta Ads ↔ Lead ช่องทาง Facebook Ads, Google Ads ↔ Google Ads · ช่องทาง Organic (LINE OA, Website/SEO ฯลฯ) แสดงจำนวน Lead แต่ไม่มีค่าใช้จ่าย · ป้าย "ถูกที่สุด"
5. **ภาพรวมการตลาด → Cost per Site Visit** = Total Paid Media Spend ÷ Lead ทุกช่องทางที่ Call Status = เข้าชมโครงการแล้ว (ช่วงเดียวกับค่าโฆษณา) · 0 ราย → N/A

### ข้อควรรู้
- Call Status เก็บได้ค่าเดียวต่อ Lead: Lead ที่เข้าชมแล้วและเปลี่ยนเป็น ซื้อสำเร็จ จะไม่ถูกนับใน Cost per Site Visit (นับตามที่ผู้ใช้กำหนด) — ถ้าต้องการนับรวม แก้ได้จุดเดียว
- Reach รวมเป็นผลรวมจากหลายแหล่ง คนเดียวกันอาจนับซ้ำ · แต่ละขั้นของ Funnel มาจากคนละระบบ (Social / GA4 / Leads) ไม่ได้ติดตามรายคน
- ไม่มีข้อมูลค่าใช้จ่ายของ LINE OA ในระบบ จึงคำนวณ ฿/Lead ให้ LINE OA ไม่ได้

### ไฟล์ที่เปลี่ยน
`src/lib/lead-options.ts`, `src/lib/leads.ts`, `src/lib/leads-service.ts`, `src/lib/dashboard.ts`, `src/lib/performance.ts`, `src/lib/export/{service,datasets}.ts`, `src/components/{LeadsManager,WebsiteManager}.tsx`, `src/app/(app)/page.tsx`, `src/app/(app)/performance/page.tsx` · tests: performance, overview, e2e, browser-website

### Data / Schema Impact
- **ไม่มีการเปลี่ยน Schema** (call_status เป็นข้อความเดิม เพิ่มเฉพาะตัวเลือก) · ไม่ต้องกดเตรียม Google Sheet สำหรับข้อนี้
- Export `leads_qualified` นับตามนิยามใหม่ (ติดต่อได้แล้ว + เข้าชม + ซื้อสำเร็จ)

### Test Results
**Passed:** 377/377 — performance +4 (Funnel ครบ 5 ขั้น, ฿/Lead ต่อช่องทาง, ไม่มีข้อมูล = รอข้อมูล, เทียบปีก่อน), overview +3 (Qualified ใหม่, Cost per Site Visit, N/A), e2e +1 (บันทึก Call Status ใหม่ลง Sheet), เบราว์เซอร์จริง +2 (ปุ่มเลือกไฟล์, Funnel + ตารางช่องทางด้วยข้อมูลตัวอย่าง: Reach 500,000 → 22,409 → 23 → 7 → 2 · Meta ฿3,129.80/Lead ถูกที่สุด · ตารางไม่ล้นที่ 1280px) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง/Google Sheet จริง · ข้อมูล Lead จริง (ข้อมูลในระบบยังเป็นม็อกอัป)

## 28) Facebook Page: Viewers / Link clicks ระดับเพจ + ใช้ Viewers เทียบเคียง Reach (28/10/2026)

### ข้อมูลที่ผู้ใช้ส่งมา (ตรวจแล้ว)
- `Viewers.csv`, `Link_clicks.csv` จาก Meta Business Suite: **UTF-16 LE**, บรรทัดแรก `sep=,`, บรรทัดที่สองเป็นชื่อตัวชี้วัด, แล้ว `Date, Primary` · รายวัน 01–30/09/2026 (30 วัน ครบ ไม่ซ้ำ) · ไม่ระบุชื่อเพจ
- Viewers รวม ก.ย. **806,272** (สูงสุด 10/09 = 93,295) · Link clicks รวม **6,443**

### การออกแบบ
- **อ่านไฟล์:** ถอดรหัสตาม BOM (UTF-16/UTF-8) ทั้งหน้า นำเข้า CSV และหน้า Website · ตัดบรรทัด `sep=` · ใช้ชื่อตัวชี้วัดเป็นหัวคอลัมน์ → ตรวจประเภทอัตโนมัติ
- **ประเภทไฟล์ใหม่ 2 ประเภท** (fb_page_viewers, fb_page_link_clicks) → **แท็บใหม่ FB_PAGE_INSIGHTS** แบบยาว (metric × วัน) · คีย์กันซ้ำ = ตัวชี้วัด + วันที่ · ช่วงวันที่อ่านจากไฟล์ · ไฟล์เดิมซ้ำถูกบล็อก (Admin ยืนยันได้ และไม่บวกซ้ำ)
- **ใช้ Viewers เทียบเคียง Reach** ทุกจุดที่เป็น Reach ของ Facebook Page เมื่อมีข้อมูล Viewers ในช่วง: ภาพรวมการตลาด (การ์ด Facebook Viewers (แทน Reach)), Marketing Performance (f_reach), Customer Funnel (Meta Ads Reach + Viewers), Export marketing_performance_kpis — ทุกจุดมีหมายเหตุ **"ใช้ Viewers เทียบเคียง Reach"** · ถ้าช่วงนั้นไม่มี Viewers ใช้ Reach รายโพสต์แบบเดิม
- **Link clicks ระดับเพจ** ใช้แทน Link clicks รายโพสต์ (ไฟล์รายโพสต์รายวันไม่มีคอลัมน์นี้)
- ช่วงที่เลือกมีวันที่ไม่มีข้อมูล → แสดงค่าพร้อม **ข้อมูลไม่ครบ** ระบุวันที่ขาด · ไม่มีข้อมูลเลย = รอข้อมูล (ไม่ใช่ 0) · วันเดียวกันนำเข้าซ้ำใช้ค่าล่าสุด
- **หน้า Facebook Page:** การ์ด Viewers (แทน Reach) / Link clicks (ระดับเพจ) + แท็บ "Viewers / Link clicks รายวัน (ระดับเพจ)"
- **Export:** ไฟล์ใหม่ facebook_page_insights.csv · สรุปรายเดือนเพิ่มคอลัมน์ต่อท้าย fb_page_viewers_sum, fb_page_link_clicks

### ข้อควรรู้
- Viewers ≠ Reach เดิมพอดี (Meta เปลี่ยนนิยาม) จึงใช้ "เทียบเคียง" · ผลรวมรายวันนับคนเดียวกันซ้ำข้ามวัน ไม่ใช่ Unique Viewers ของเดือน
- ไฟล์ไม่ระบุเพจ จึงใช้การตั้งค่า "ตัดเพจ" ไม่ได้ — ให้ส่งออกเฉพาะเพจ บุรีรัมย์น่าอยู่
- เลขแถวในข้อความแจ้งเตือนนับแบบที่ Excel แสดง (Excel ซ่อนบรรทัด sep=)

### ไฟล์ที่เปลี่ยน
`src/lib/csv.ts` (decodeText/readTextFile), `src/lib/import/{normalize,specs,plan}.ts`, `src/lib/schema.ts`, `src/lib/fbmetrics.ts` (pageMetric), `src/lib/dashboard.ts`, `src/lib/dashboard-data.ts`, `src/lib/performance.ts`, `src/lib/export/{datasets,service,dictionary}.ts`, `src/components/{ImportWizard,WebsiteManager}.tsx`, `src/app/(app)/facebook-page/page.tsx` · tests: fbpage, e2e, browser-website

### Data / Schema Impact
- **แท็บใหม่ FB_PAGE_INSIGHTS → ต้องกด ตั้งค่า → เตรียม Google Sheet** (ก่อนกด หน้าอื่นยังทำงานได้ตามเดิม) · ไม่แตะแท็บ/คอลัมน์เดิม · สรุปรายเดือนเพิ่มคอลัมน์ต่อท้าย 2 คอลัมน์

### Test Results
**Passed:** 388/388 (รันทั้งชุด 2 รอบติดกัน) — fbpage +4 (ไฟล์จริง UTF-16: 30 วัน, ยอดรวมตรงกับไฟล์, นำเข้าซ้ำ/อัปเดต, วันที่/ตัวเลขผิด, รวมตามช่วง/ข้อมูลไม่ครบ), e2e +5 (นำเข้าผ่าน service โดย Marketing → Performance/Funnel/ภาพรวม/Export ใช้ Viewers 806,272 + หมายเหตุ, ช่วงข้ามเดือนแจ้งไม่ครบ 5 วัน), เบราว์เซอร์จริง +2 (อัปโหลดไฟล์ UTF-16 ที่หน้า นำเข้า CSV, หน้า Facebook Page แสดง 806,272 / 6,443 + ตารางรายวัน) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง/Google Sheet จริง · ไฟล์ Insights ตัวชี้วัดอื่นของ Meta Business Suite (รองรับเฉพาะ Viewers และ Facebook link clicks)

## 29) หน้า นำเข้า CSV รับไฟล์ที่หน้าอื่นรับได้ด้วย (28/10/2026)

### ปัญหาที่พบ (ตรวจไฟล์ทุกไฟล์ที่ได้รับ)
- หน้า นำเข้า CSV รับเฉพาะ Facebook / Google Ads ทีละไฟล์ · ไฟล์ GA4 + Search Console (8 ประเภท) นำเข้าได้แค่หน้า Website · รายงานยอดขาย .xlsx ได้แค่หน้า Sales
- พบเพิ่ม: ตัวอ่านไฟล์ Website จับไฟล์ **Google Ads Devices** เป็น Search Console Devices ได้ → แก้ให้ Search Console ต้องมีคอลัมน์ Position

### สิ่งที่ทำ
- หน้า นำเข้า CSV เลือก/ลากได้หลายไฟล์พร้อมกัน (.csv และ .xlsx) แล้วแยกให้อัตโนมัติ:
  - Facebook Page / Viewers / Link clicks / Facebook Ads / Google Ads → ขั้นตอนเดิม ทีละไฟล์ + ปุ่ม **ไฟล์ถัดไป**
  - GA4 / Search Console → ส่วน **ไฟล์เว็บไซต์** (ตัวเดียวกับหน้า Website: ตรวจสอบก่อนนำเข้า → ยืนยัน)
  - รายงานยอดขาย .xlsx → ส่วน **ไฟล์รายงานยอดขาย** (ตัวเดียวกับหน้า Sales) — **เฉพาะ Admin**; Marketing ได้ข้อความแจ้งเหตุผล (ข้อมูลลูกค้า)
  - ไฟล์ชนิดอื่น → แจ้งว่าไม่รองรับ
- สิทธิ์และการตรวจฝั่ง Server ใช้ API เดิมของแต่ละโมดูล (ไม่มี API ใหม่)

### ไฟล์ที่เปลี่ยน
`src/components/ImportWizard.tsx`, `src/components/WebsiteManager.tsx` (importOnly, incoming), `src/components/SalesImport.tsx` (incoming), `src/app/(app)/import/page.tsx`, `src/lib/website/parse.ts` (Search Console ต้องมี Position) · tests: website, `integration/browser-import.mjs` (ใหม่), run-all.sh

### Data / Schema Impact
- ไม่มี (ไม่ต้องกดเตรียม Google Sheet สำหรับข้อนี้)

### Test Results
**Passed:** 394/394 (รันทั้งชุด 2 รอบติดกัน) — website +1 (Google Ads Devices/Time series ไม่ถูกจับเป็น Search Console), เบราว์เซอร์จริงใหม่ 5 (Admin เลือก 6 ไฟล์พร้อมกัน: Google Ads 24 แถว → ไฟล์ถัดไป Viewers 30 วัน → Search Console 27 วัน → รายงานยอดขาย 12 รายการ → .txt ถูกปฏิเสธ · Marketing: .xlsx ถูกปฏิเสธพร้อมเหตุผล, Devices สองแบบแยกถูกส่วน, ไม่มี JS error) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง/Google Sheet จริง


## 30) หน้า Seller Leads / Buyer Leads (Kanban) + ชุด Sell Status / Call Status ใหม่ (30/10/2026)

### สิ่งที่ทำ
- **Seller Leads** (`/seller-leads`, Admin + Sales): Lead ที่ Need = ขาย แยกคอลัมน์ตาม **Sell Status** — รอติดต่อ → สนใจขาย → นัดทำสัญญา → เซ็นสัญญา → สัญญาเปิด → บ้านไม่พร้อมขาย → ขายแล้ว → ยกเลิก
- **Buyer Leads** (`/buyer-leads`, Admin + Sales): Lead ที่ Need = ซื้อ / เช่า / สร้าง แยกคอลัมน์ตาม **Call Status** — รอติดต่อ → ติดต่อได้แล้ว → รอเข้าชม → เข้าชมแล้ว → จอง → ซื้อสำเร็จ → กู้ไม่ผ่าน → ติดต่อไม่ได้ → ไม่สนใจ
- การ์ด = ชื่อลูกค้า (+ เบอร์ / Type / Price / รหัส / Staff / วันติดตาม) · **ลากวาง** ไปคอลัมน์ใหม่เพื่อเปลี่ยนสถานะ (บันทึกลง Sheet ทันที, ล้มเหลวแล้วการ์ดเด้งกลับ) · มี dropdown บนการ์ดสำหรับมือถือ · ค้นหา + กรอง Staff
- API ใหม่ `PATCH /api/leads` `{lead_id, field: sell_status|call_status, value, updated_at_seen}` — ตรวจข้อมูลเก่า (409), ตรวจค่า (422), คำนวณขั้น Pipeline และ contactable ใหม่, บันทึก Audit Log

### การเปลี่ยนแปลงนิยาม
| เรื่อง | ก่อน | หลัง |
|---|---|---|
| Sell Status | นัดทำสัญญา, ทำสัญญา, เซ็นสัญญา, ยกเลิก, เป็นนายหน้า, บ้านไม่พร้อมขาย, ขายแล้ว, สัญญาเปิด | **รอติดต่อ, สนใจขาย**, นัดทำสัญญา, เซ็นสัญญา, สัญญาเปิด, บ้านไม่พร้อมขาย, ขายแล้ว, ยกเลิก (ตัด ทำสัญญา / เป็นนายหน้า) |
| Sell Status ว่าง (Need = ขาย) | ว่าง | เริ่มที่ **รอติดต่อ** |
| Pipeline | — | สนใจขาย = Qualified · รอติดต่อ ไม่นับ Qualified |
| Call Status | ยังไม่ได้โทร, ติดต่อไม่ได้, ติดต่อได้แล้ว, เข้าชมโครงการแล้ว, ซื้อสำเร็จ, ไม่สนใจ | **รอติดต่อ** (แทน ยังไม่ได้โทร), ติดต่อได้แล้ว, **รอเข้าชม**, **เข้าชมแล้ว** (แทน เข้าชมโครงการแล้ว), **จอง**, ซื้อสำเร็จ, **กู้ไม่ผ่าน**, ติดต่อไม่ได้, ไม่สนใจ |
| Qualified Leads | ติดต่อได้แล้ว / เข้าชมโครงการแล้ว / ซื้อสำเร็จ | **รอเข้าชม / เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน** — "ติดต่อได้แล้ว" ยังไม่นับ (ผู้ใช้ยืนยัน 30/10/2026) |
| Cost per Site Visit | นับเฉพาะ เข้าชมโครงการแล้ว | **เข้าชมแล้ว / จอง / ซื้อสำเร็จ / กู้ไม่ผ่าน** (ผู้ใช้ยืนยัน 30/10/2026) · รอเข้าชมยังไม่ใช่การเข้าชม |
| Pipeline "Contacted" และ contactable | = Qualified | = **ติดต่อได้แล้ว + Qualified** (ติดต่อได้แล้วยังเป็น Contacted / contactable TRUE แต่ไม่นับเป็น Qualified Lead) |

- **Lead เก่า** ที่ยังเป็นชื่อเดิมใน Sheet (ยังไม่ได้โทร / เข้าชมโครงการแล้ว) ถูกแปลงเป็นชื่อใหม่ตอนอ่าน (Dashboard, ตัวกรอง, บอร์ด) และเขียนเป็นชื่อใหม่เมื่อมีการบันทึก — ไม่ต้อง migrate ข้อมูล · ไฟล์ Export ของแถวที่ยังไม่ถูกบันทึกจะยังแสดงชื่อเดิม
- Buyer Leads ไม่แสดง Lead เก่าที่ยังไม่ระบุ Need (บอร์ดแจ้งจำนวน) — ไปกำหนด Need ที่หน้า Leads

### ไฟล์ที่เปลี่ยน
`src/lib/lead-options.ts` (QUALIFIED_CALL / CONTACTED_CALL / SITE_VISIT_CALL), `src/lib/leads.ts`, `src/lib/leads-service.ts`, `src/app/api/leads/route.ts`, `src/lib/dashboard.ts`, `src/lib/performance.ts`, `src/lib/export/*` (ข้อความนิยาม), `src/lib/roles.ts`, `src/components/StatusBoard.tsx` (ใหม่), `src/components/LeadsManager.tsx`, `src/app/(app)/seller-leads/page.tsx`, `src/app/(app)/buyer-leads/page.tsx` (ใหม่), `src/app/(app)/page.tsx` (ข้อความ), `tests/sellerleads.test.ts`, `tests/sellerleads-service.test.mts`, `tests/callstatus-kpi.test.ts` (ใหม่), `tests/run-all.sh`

### Data / Schema Impact
- ไม่มี (ใช้คอลัมน์ `sell_status`, `call_status` เดิม · ไม่ต้องกดเตรียม Google Sheet)

### Test Results
**Passed:** เทสต์ใหม่ sellerleads 16 + sellerleads-service 15 + callstatus-kpi 5 (KPI Qualified / Cost per Site Visit ด้วยข้อมูลจำลอง) · security 12 · sales 18 · kpicard 8 · `tsc --noEmit` · `next build`
**Not Tested:** การลากวางในเบราว์เซอร์จริง · เทสต์ที่ต้องใช้ไฟล์ CSV ตัวอย่าง (dashboard / overview / yoy / fbactions / website / performance / fbpage / e2e / http-integration) — ปรับข้อมูลและค่าคาดหวังให้ตรงนิยามใหม่แล้ว (เช่น Cost per Site Visit ใน overview = ค่าโฆษณา ÷ 3) แต่ยังไม่ได้รัน

## 31) ตรวจโค้ด Seller/Buyer Leads + Call Status ชุดใหม่ ก่อนขึ้นเว็บ (30/10/2026)

### ผลตรวจโค้ด (commit ddc6ccf, 2b10116, 65482d3)
- ตรรกะถูกต้อง: ชื่อ Call Status เดิมใน Sheet (ยังไม่ได้โทร, เข้าชมโครงการแล้ว) แปลงเป็นชื่อใหม่ทั้งตอนแสดงและตอนคำนวณ KPI · Sell Status เดิมที่ถูกตัด (ทำสัญญา, เป็นนายหน้า) แสดงในคอลัมน์ "ค่าเดิมที่ไม่รู้จัก" และย้ายออกได้ · กันแก้ทับกัน (updated_at) · PATCH เฉพาะ Admin/Sales · บันทึก Audit
- ข้อสังเกต: Lead เดิมที่ยังเป็น ทำสัญญา / เป็นนายหน้า จะไม่นับเป็นขั้น Qualified ใน Pipeline จนกว่าจะย้ายไปสถานะใหม่ (ข้อมูลปัจจุบันเป็นม็อกอัป)
- ชุดทดสอบเบราว์เซอร์ (ต้องใช้ไฟล์ข้อมูลจริง จึงไม่ได้รันในรอบที่ทำฟีเจอร์) ใช้ค่าคาดหวังตามกฎเดิม → ปรับเป็นกฎใหม่ (Qualified ไม่นับ ติดต่อได้แล้ว): Qualified 4, ขายได้ 50% ของขั้นก่อนหน้า
- เพิ่มการทดสอบในเบราว์เซอร์จริงของบอร์ด Seller/Buyer Leads: ลากการ์ด + เมนูสถานะ → บันทึกลง Sheet, ขั้น Pipeline/contactable คำนวณใหม่, ค่าชื่อเดิมอยู่คอลัมน์ถูกต้อง, Marketing เข้าไม่ได้และ PATCH = 403

### สถานะการขึ้นเว็บ
- Cloudflare Workers Builds ของ ddc6ccf และ 2b10116 **ล้มเหลว** · 65482d3 ไม่มีการ build · เว็บจริงยังเป็นเวอร์ชัน fc0fc93 (28/10)
- Build จาก clone ใหม่ (npm ci + opennextjs-cloudflare build) ผ่าน · ขนาด Worker 1.27 MiB (gzip) ต่ำกว่าเพดาน 3 MiB → push commit นี้เพื่อสั่ง build ใหม่

### Test Results
**Passed:** 396/396 (security, sales, seller-leads, seller-leads-service, callstatus-kpi, import, dashboard, overview, fbactions, performance, yoy, kpicard, website, fbpage, e2e, http-integration, browser-website, browser-import) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง (เข้าถึงจากที่นี่ไม่ได้)

## 32) หน้า Leads: ตัดช่องที่ไม่ใช้ + เพิ่มช่อง Line (30/10/2026)

### สิ่งที่ทำ
- ฟอร์ม Lead **ตัดออก**: บริษัท, อีเมล, หมวดบริการ (ไม่บังคับ), บริการที่สนใจ, UTM source / medium / campaign · หน้ารายละเอียดไม่แสดง บริษัท / อีเมล / หมวดบริการ · ตัวกรอง "หมวดบริการ" ในรายการถูกตัดออก
  - **ไม่ลบข้อมูล:** คอลัมน์เดิมใน Sheet ยังอยู่ · Lead เดิมที่มีค่าเหล่านี้ แก้ไขแล้วค่าเดิมคงอยู่ (ฟอร์มส่งค่าเดิมกลับไป) · ไฟล์ส่งออก leads.csv ยังมีคอลัมน์เดิม
- **เพิ่มช่อง Line** (ถัดจาก Phone) → คอลัมน์ใหม่ `line_id` ต่อท้ายแท็บ LEADS · ค้นหาด้วย Line ได้ · ตรวจ Lead ซ้ำด้วย Line (ไม่สนตัวพิมพ์ / @ นำหน้า / ช่องว่าง) เหมือนเบอร์โทร · แสดงในหน้ารายละเอียด · ส่งออกใน leads.csv (เฉพาะ Admin/Sales)
- **ก่อนกด เตรียม Google Sheet:** บันทึก Lead ได้ตามปกติ · ถ้ากรอก Line จะแจ้งให้ Admin เตรียม Sheet ก่อน (ไม่บันทึกแล้วทิ้งค่า Line เงียบ ๆ)

### พบและแก้ระหว่างทดสอบ
- พจนานุกรมข้อมูล Export จัด `line_id` เป็นตัวเลข (กฎ line_* ของ LINE OA) → กำหนดเป็นข้อความ

### ไฟล์ที่เปลี่ยน
`src/lib/schema.ts`, `src/lib/leads.ts`, `src/lib/leads-service.ts`, `src/components/LeadsManager.tsx`, `src/lib/export/dictionary.ts` · tests: e2e, integration/browser-import.mjs

### Data / Schema Impact
- **เพิ่มคอลัมน์ต่อท้าย `line_id` ในแท็บ LEADS → Admin กด ตั้งค่า → เตรียม Google Sheet** (ก่อนกด ใช้งานได้ปกติ ยกเว้นการกรอก Line) · ไม่เปลี่ยนชื่อ/ลำดับ/ข้อมูลคอลัมน์เดิม

### Test Results
**Passed:** 399/399 — e2e +2 (ก่อน/หลังมีคอลัมน์ Line, บันทึก/ซ้ำ/ค้นหา/แก้ไข), Export ตรวจชนิดข้อมูลทุกช่องผ่าน, เบราว์เซอร์จริง +1 (ฟอร์มไม่มีช่องที่ตัด มีช่อง Line → บันทึกลง Sheet) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง (เข้าถึงจากที่นี่ไม่ได้)

## 33) หน้า Leads: ช่อง ความสนใจ + พื้นที่กรอกเอง (30/10/2026)
- **ความสนใจ:** ช่องข้อความ (ถัดจาก Price) → คอลัมน์ใหม่ `interest` ต่อท้ายแท็บ LEADS · ค้นหาได้ · แสดงในหน้ารายละเอียดและบนการ์ด Seller/Buyer Leads
- **พื้นที่:** จากรายการเลือก → ช่องกรอกเอง พร้อมรายการแนะนำ (บุรีรัมย์ / สุรินทร์ / หลายจังหวัด + พื้นที่ที่เคยกรอก)
  - กรอก บุรีรัมย์ / สุรินทร์ / หลายจังหวัด → เก็บเป็นรหัสเดิม (buriram / surin / multi_province) เพื่อให้ตัวกรองพื้นที่ของ Dashboard และไฟล์ส่งออกใช้ต่อได้ · พื้นที่อื่นเก็บตามที่กรอก (ไม่เกิน 100 ตัวอักษร)
  - ไม่กรอก = ว่าง (Dashboard ถือเป็น unknown เหมือนเดิม) · Lead เดิมที่เป็นรหัสแสดงเป็นชื่อไทย
  - ตัวกรองพื้นที่ในหน้า Leads แสดงทุกพื้นที่ที่มี · ตัวกรองพื้นที่ของหน้าภาพรวม (ใช้กับโฆษณาด้วย) ยังเป็น 4 ค่าเดิม — Lead ที่พื้นที่กรอกเองนับเมื่อเลือก ทั้งหมด
- ก่อนกด เตรียม Google Sheet บันทึก Lead ได้ตามปกติ · กรอก ความสนใจ / Line จะแจ้งให้เตรียม Sheet ก่อน

## 34) ตั้งค่า: เมนูย่อย คู่มือนำเข้าข้อมูล + คำอธิบายตัวเลข (30/10/2026)
- เมนู **ตั้งค่า** มีเมนูย่อย: ตั้งค่าระบบ (Admin) · **คู่มือนำเข้าข้อมูล** · **คำอธิบายตัวเลข** (ทุก Role — Marketing / Sales เห็นเมนู ตั้งค่า เฉพาะ 2 หน้านี้ และเข้า ตั้งค่าระบบ ไม่ได้)
- คู่มือนำเข้าข้อมูล: 1.1 Facebook Page (Content → Export data: เพจ, เดือนก่อนหน้า, Published, Daily, Post Creation date) · 1.2 Viewers / Link clicks (Results → ตั้งวันที่ด้านบน → Export) · Facebook Ads (Ads Manager → Ads Reporting) · Google Ads · Website (GA4 Reports snapshot / Pages and screens + Search Console) · Sales (FlowAccount รายงานยอดขาย .xlsx) + ขั้นตอนนำเข้าหลังดาวน์โหลด · ลิงก์จากหน้า นำเข้า CSV
- คำอธิบายตัวเลข: สถานะ (รอข้อมูล / N/A / ข้อมูลไม่ครบ / Missing Data / % เปรียบเทียบ) และทุกตัวเลขของ ภาพรวม, Marketing Performance (รวม Funnel และตารางช่องทาง), Leads (Call/Sell Status, Qualified, Site Visit, Pipeline), Sales — แต่ละตัวบอก ที่มา / สูตร / ใช้ทำอะไร · รายการสถานะ Qualified / Site Visit อ่านจากโค้ดโดยตรง (เปลี่ยนกฎแล้วคำอธิบายเปลี่ยนตาม)

### ไฟล์ที่เปลี่ยน (33–34)
`src/lib/{schema,leads,leads-service,roles}.ts`, `src/components/{LeadsManager,StatusBoard,Sidebar}.tsx`, `src/app/(app)/layout.tsx`, `src/app/(app)/import/page.tsx`, `src/app/(app)/settings/import-guide/page.tsx` (ใหม่), `src/app/(app)/settings/metrics/page.tsx` (ใหม่) · tests: e2e, security, integration/browser-import.mjs

### Data / Schema Impact
- **เพิ่มคอลัมน์ต่อท้าย `interest` (และ `line_id` จากข้อ 32 ถ้ายังไม่ได้กด) ในแท็บ LEADS → Admin กด ตั้งค่า → ตั้งค่าระบบ → เตรียม Google Sheet** · ไม่เปลี่ยนคอลัมน์/ข้อมูลเดิม

### Test Results
**Passed:** 402/402 (รันทั้งชุด 2 รอบติดกัน) — e2e +1 (ความสนใจ, พื้นที่มาตรฐาน→รหัส, พื้นที่กรอกเอง, ตัวกรอง, ความยาว, ตัวกรองพื้นที่ Dashboard), security +1 (เมนูตาม Role), เบราว์เซอร์จริง (ฟอร์ม Lead กรอก ความสนใจ / พื้นที่ ประโคนชัย → Sheet, ตัวกรองพื้นที่; Marketing เปิดคู่มือทั้ง 2 หน้าได้ เข้า ตั้งค่าระบบ ไม่ได้, มือถือไม่ล้น) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง · ชื่อเมนูใน FlowAccount ตามเวอร์ชันจริง (คู่มือระบุคอลัมน์ที่ต้องมีไว้แทน)

## 35) คู่มือนำเข้าข้อมูล / คำอธิบายตัวเลข: หน้าแรกเป็นสารบัญ แยกหน้าต่อหัวข้อ (30/10/2026)
- หน้าแรกแสดงเฉพาะสารบัญ (การ์ดหัวข้อ) · กดแล้วเปิดหน้าของหัวข้อนั้น: `/settings/import-guide/[id]` (6 หัวข้อ) และ `/settings/metrics/[id]` (5 หัวข้อ: สถานะ, ภาพรวม, Performance, Leads, Sales) · มีลิงก์กลับสารบัญและหัวข้อก่อน/ถัดไป · หัวข้อที่ไม่มี = ไม่พบหน้า
- เนื้อหาย้ายไป `src/lib/guides/{import-guide.tsx,metrics.ts}` (ใช้ร่วมกันระหว่างหน้าสารบัญและหน้าหัวข้อ) · เนื้อหาไม่เปลี่ยน
- **Test Results — Passed:** 402/402 (2 รอบ) — เบราว์เซอร์จริงเปิดทุกหัวข้อ (6 + 5) ตรวจว่าหน้าแรกไม่มีเนื้อหา/ตาราง และเนื้อหารวมครบ · TypeScript + Cloudflare build ผ่าน · **Failed:** 0 · **Data/Schema:** ไม่มี

## 36) ติดตามลูกค้า · Checklist ข้อมูลรายเดือน · ผลงานรายพนักงาน · เหตุผลที่ไม่สำเร็จ · เป้าหมายรายเดือน · สำรอง Sheet (30/10/2026)

### สิ่งที่ทำ
1. **ติดตามลูกค้า:** หน้า ภาพรวม (Admin/Sales) การ์ด เลยกำหนด / วันนี้ / ค้างเกิน 14 วัน (ไม่มีวันติดตามและไม่ได้แก้ไข) → กดแล้วเปิดหน้า Leads กรองรายการนั้น · หน้า Leads มีปุ่มกรองเดียวกัน · ไม่นับ Lead ที่จบแล้ว
2. **Checklist ข้อมูลประจำเดือน:** หน้า ภาพรวม (Admin/Marketing) เดือนก่อน + เดือนนี้ (ถึงเมื่อวาน): Facebook โพสต์ / Viewers / Link clicks, Facebook Ads, Google Ads Campaign / Time series, GA4 snapshot, Search Console, LINE OA, ยอดขาย FlowAccount (Admin) — สถานะ ครบ / บางส่วน (ระบุวันที่ขาด) / ยังไม่มี · กดชื่อรายการไปหน้าคู่มือของรายการนั้น
3. **รายงาน Lead (เมนูใหม่ ทุก Role — ตัวเลขรวมเท่านั้น):**
   - ผลงานรายพนักงาน: Lead ที่รับ, Qualified, % Qualified, Site Visit, **Lead ต่อ 1 Site Visit**, สัญญา + ขายแล้ว (Sell Status เซ็นสัญญา / สัญญาเปิด / ขายแล้ว), **Lead ต่อ 1 สัญญา/ขาย**, ซื้อสำเร็จ + แถวรวม
   - เหตุผลที่ไม่สำเร็จ: กู้ไม่ผ่าน / ไม่สนใจ / ติดต่อไม่ได้ / ยกเลิก (ขาย) / บ้านไม่พร้อมขาย / Archive — แยกตามช่องทาง + % ไม่สำเร็จ + ข้อความในช่อง เหตุผลที่ปิดไม่สำเร็จ
4. **เป้าหมายรายเดือน (ตั้งค่า → เป้าหมายรายเดือน, Admin/Marketing):** งบโฆษณา + เป้า Lead แยกต่อเดือน แก้ได้ทุกเดือน (แท็บใหม่ MONTHLY_TARGETS หนึ่งแถวต่อเดือน, กันแก้ทับกัน, Audit) · หน้า ภาพรวม แสดง ค่าโฆษณา vs งบ และ Leads vs เป้า พร้อมเส้นสัดส่วนวันที่ผ่านไปของเดือน (ตัวกรองวันที่ = เดือนเต็ม → เดือนนั้น, อื่น ๆ → เดือนนี้)
5. **สำรอง Google Sheet อัตโนมัติ (ตั้งค่าระบบ):** สคริปต์ Apps Script + ขั้นตอน — ทำสำเนาไฟล์ทั้งไฟล์ไป Google Drive ของเจ้าของไฟล์ทุกวันจันทร์ ตี 2 เก็บ 12 ชุดล่าสุด (เก่ากว่าย้ายไปถังขยะ กู้ได้ 30 วัน · KEEP = 0 = ไม่ลบ) · ใช้ Apps Script เพราะ Service Account ไม่มีพื้นที่ Drive
6. Dashboard: ถ้าแท็บใหม่บางแท็บยังไม่ถูกสร้าง ตัดเฉพาะแท็บที่ขาด (ก่อนนี้ตัดทุกแท็บใหม่พร้อมกัน ทำให้ข้อมูล Website หายชั่วคราว)
7. คำอธิบายตัวเลข: เพิ่มหัวข้อ 4. รายงาน Lead · ติดตาม · เป้าหมาย

### ข้อสมมติที่ควรยืนยัน
- "ทำสัญญา" ในผลงานรายพนักงาน = Sell Status **เซ็นสัญญา + สัญญาเปิด** (ไม่มีสถานะชื่อ ทำสัญญา แล้ว) · ตัวหารเป็น Lead ที่รับทั้งหมดของพนักงาน
- ค้างนาน = 14 วัน · รายงาน Lead เปิดได้ทุก Role (ไม่มีชื่อ/เบอร์ลูกค้า)

### ไฟล์ที่เปลี่ยน
ใหม่: `src/lib/{lead-insights,data-checklist,targets,target-progress,backup-script}.ts`, `src/app/api/targets/route.ts`, `src/app/(app)/lead-report/page.tsx`, `src/app/(app)/settings/targets/page.tsx`, `src/components/{OverviewExtras,TargetsManager,BackupGuide}.tsx`, `tests/insights.test.ts` · แก้: `src/lib/{schema,dashboard,dashboard-data,roles}.ts`, `src/lib/guides/metrics.ts`, `src/components/LeadsManager.tsx`, `src/app/(app)/page.tsx`, `src/app/(app)/settings/page.tsx` · tests: security, e2e, integration/browser-import.mjs, run-all.sh

### Data / Schema Impact
- **แท็บใหม่ MONTHLY_TARGETS → Admin กด ตั้งค่า → ตั้งค่าระบบ → เตรียม Google Sheet** (ก่อนกด หน้าอื่นใช้งานได้ปกติ แค่ยังตั้งเป้าไม่ได้) · ไม่แตะแท็บ/คอลัมน์เดิม

### Test Results
**Passed:** 417/417 (รันทั้งชุด 2 รอบติดกัน) — insights ใหม่ 7, security (สิทธิ์ราย Method ของ /api/targets, เมนูตาม Role), e2e +3 (บันทึก/แก้/กันแก้ทับเป้า, เทียบงบจริงจาก Sheet, แท็บใหม่ยังไม่มีแล้ว Dashboard ไม่พัง), เบราว์เซอร์จริง +5 (ตั้งเป้าผ่านหน้าเว็บ, การ์ดติดตาม + เป้า + Checklist ในภาพรวม, กดเลยกำหนดไปหน้า Leads, รายงาน Lead, ส่วนสำรองข้อมูล; Marketing ไม่เห็นการ์ดติดตามและไม่มีชื่อลูกค้า) · สคริปต์สำรองจำลองการทำงาน (ตั้งซ้ำไม่ซ้อน, เก็บ 12 ชุดล่าสุด) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง · สคริปต์สำรองบน Google Apps Script จริง (ทดสอบด้วยตัวจำลอง)

## 37) ค้างนาน: 14 → 3 วัน (30/10/2026)
- Lead ที่ไม่มีวันติดตามและไม่ได้แก้ไขเกิน **3 วัน** ขึ้นในการ์ด/ปุ่ม "ค้างเกิน 3 วัน" (หน้า ภาพรวม, หน้า Leads) · ค่าเดียวใน `STALE_DAYS` (lib/lead-insights.ts) ใช้ทุกที่ รวมคำอธิบายตัวเลข
- Test Results: 417/417 ผ่าน (insights ตรวจขอบ 3 วัน: แก้ไข 27/10 ยังไม่ค้าง, 26/10 ค้าง เมื่อวันนี้ 30/10) · Cloudflare build ผ่าน · Data/Schema: ไม่มี

## 38) หน้า Privacy Policy สาธารณะ (สำหรับ Publish Google OAuth app) (30/10/2026)
- Google ไม่ให้ Publish app (External → In production) ถ้า Branding ไม่มี Homepage URL + Privacy policy URL
- เพิ่มหน้า `/privacy` (เปิดได้โดยไม่ล็อกอิน, static) ระบุว่าใช้เฉพาะ openid/email/profile เพื่อยืนยันตัวตน ไม่เข้าถึงข้อมูลอื่น ไม่ขาย/ไม่ส่งต่อ เป็นไปตาม Google API Services User Data Policy (Limited Use) + สรุปภาษาอังกฤษ · หน้า login มีลิงก์ไปหน้านี้
- ค่าที่ใส่ใน Branding: Homepage = https://buriram-nayoo-dashboard.jsuparkit.workers.dev · Privacy policy = https://buriram-nayoo-dashboard.jsuparkit.workers.dev/privacy · Authorized domain = jsuparkit.workers.dev
- Test Results: 418/418 ผ่าน (+1 /privacy ไม่ต้องล็อกอิน) · Cloudflare build ผ่าน · Data/Schema: ไม่มี

## 39) Developer + Sale developer (Kanban) (31/10/2026)

### สิ่งที่ทำ
- **หน้า Developer** (Admin/Sales — มีเบอร์/Line ผู้ติดต่อ) รูปแบบเหมือนหน้า Leads: ชื่อบริษัท, โครงการหลัก, โครงการรอง 1–2, ชื่อผู้ติดต่อ, เบอร์, Line, Tier (A–E), Nayoo URL, Staff, Status, ติดต่อล่าสุด, ติดต่อครั้งถัดไป, Remark, Note · รหัส DV-#### · ค้นหา/กรอง · เตือนซ้ำ (ชื่อบริษัท / โครงการรวมโครงการรอง / เบอร์ / Line) · ลบได้ (ยืนยัน 2 ขั้น)
  - **Product ที่ใช้อยู่:** เลือกชนิด (Top ads, Super Topads, + เพิ่มชนิดเองได้) + วันเริ่ม + วันหมดอายุ + ราคา · หลายตัวพร้อมกันได้ · **Product ที่เคยใช้** = ที่หมดอายุแล้ว (อัตโนมัติ)
  - ติดตาม เลยกำหนด / วันนี้ / ค้างเกิน 3 วัน · สรุปรายเดือนต่อ Staff · Product ที่จะหมดอายุใน 60 วัน · นำเข้ารายชื่อจากไฟล์ .csv/.xlsx (ตรวจก่อน, ข้ามรายการซ้ำ, ไฟล์ตัวอย่าง)
- **หน้า Sale developer:** Kanban 8 คอลัมน์ตามลำดับที่กำหนด · ลากการ์ดหรือใช้เมนูบนการ์ด · กรอง Staff/Tier/ค้นหา
  - ย้ายไป **เข้าพบแล้ว** → ติดต่อล่าสุด = วันนี้ · **ปิดการขาย** = Win (บันทึกวันที่) และค้างไว้จนกว่า Product จะเริ่ม
  - **สิ้นเดือน:** มีแผนเข้าพบ / เข้าพบแล้ว ที่ตั้งก่อนเดือนนี้ → กลับไป เข้าร่วมแล้ว (มีแผนเข้าพบ นับเป็น นัดไม่สำเร็จ ของเดือนที่ตั้ง) — ทำตอนเปิดหน้าครั้งแรกของเดือน ไม่ต้องตั้งเวลา
  - **กำลังใช้ Product / ใกล้หมดสัญญา** ระบบตั้งเองจาก Product (≤ 30 วันก่อนหมดอายุ = ใกล้หมดสัญญา, หมดทุกตัว = เข้าร่วมแล้ว) · ลากเข้าเองไม่ได้ และการ์ดที่มี Product ใช้อยู่ถูกล็อก
- **ประวัติ Status** (แท็บ DEVELOPER_STATUS_LOG) ทุกการเปลี่ยน ใช้ทำรายงาน · ประวัติอัตโนมัติมีรหัสคงที่ และรายงานนับครั้งเดียวต่อรหัส (เปิดหน้าพร้อมกันหลายคนไม่นับซ้ำ)
- คำอธิบายตัวเลข: เพิ่มหัวข้อ 6. Developer / Sale developer

### พบและแก้ระหว่างทดสอบ
- หน้า Developer พังตอนโหลดครั้งแรก (คำนวณรายการติดตามก่อนมีวันที่วันนี้) → แก้แล้ว
- รายงานรายเดือนอาจนับ นัดไม่สำเร็จ ซ้ำ ถ้าเปิดหน้าพร้อมกันตอนต้นเดือน → นับครั้งเดียวต่อรหัสประวัติ

### ไฟล์ที่เปลี่ยน
ใหม่: `src/lib/{developers,developers-service}.ts`, `src/app/api/developers/route.ts`, `src/app/(app)/{developers,sale-developer}/page.tsx`, `src/components/{DevelopersManager,DevBoard}.tsx`, `tests/developers.test.ts` · แก้: `src/lib/{schema,roles}.ts`, `src/lib/guides/metrics.ts` · tests: security, e2e, integration/browser-import.mjs, run-all.sh

### Data / Schema Impact
- **แท็บใหม่ DEVELOPERS, DEVELOPER_PRODUCTS, DEVELOPER_STATUS_LOG → Admin กด ตั้งค่า → ตั้งค่าระบบ → เตรียม Google Sheet** · ชนิด Product เก็บใน APP_CONFIG (developer_products) · ไม่แตะแท็บเดิม

### Test Results
**Passed:** 433/433 (รันทั้งชุด 2 รอบติดกัน) — developers 7 (กติกา Status/Product/สิ้นเดือน/รายงาน/นับซ้ำ/ก่อนโหลดข้อมูล), e2e +6 (บันทึก/ซ้ำ/สถานะ/Product/สิ้นเดือนเปิดพร้อมกัน 2 คน/นำเข้า/ลบ ผ่าน Sheets จำลอง), security (สิทธิ์ API + หน้า), เบราว์เซอร์จริง +2 (เพิ่ม Developer ครบทุกช่อง + Product → กำลังใช้ Product; บอร์ด 8 คอลัมน์, การ์ดล็อก, เมนู + ลาก → เข้าพบแล้ว; Marketing เข้าไม่ได้) · TypeScript + Cloudflare build ผ่าน
**Failed:** 0
**Not Tested:** บนเว็บที่ deploy จริง/Google Sheet จริง


## 40) ปุ่มเบอร์เกอร์เปิด/ปิดเมนูด้านข้าง (31/10/2026)
**Request:** เพิ่มปุ่มเบอร์เกอร์เมนูเพื่อเปิดปิดเมนูด้านข้าง
**Changed:**
- `src/components/Sidebar.tsx` → `AppShell`. แถบบน (sticky) มีปุ่ม ☰ + ชื่อระบบ แล้วตามด้วยเมนูด้านข้าง + เนื้อหา
- `src/app/(app)/layout.tsx` ใช้ `AppShell`
- **มือถือ (< 768px):**
  - เมนูปิดไว้ก่อน
  - กดปุ่ม ☰ แล้วเมนูเลื่อนออกมาทับหน้า มีพื้นหลังมืด
  - ปิดได้ด้วยการกดลิงก์ (เปลี่ยนหน้า), กดพื้นหลัง หรือกด Esc
- **จอใหญ่:**
  - เมนูเปิดไว้ก่อน กดปุ่มเพื่อซ่อนหรือแสดง
  - จำค่าไว้ในเบราว์เซอร์นั้น (localStorage ครอบด้วย try/catch ถ้าเก็บไม่ได้ก็ใช้ค่าเริ่มต้น)
  - เมนูติดอยู่ด้านซ้าย และเลื่อนในตัวเองได้
- ปุ่มมี `aria-expanded`, `aria-controls` และชื่อ "เปิดเมนู" / "ปิดเมนู"
- `nav aria-label="เมนูหลัก"` และลิงก์ทั้งหมดเหมือนเดิม
**Tests:**
- เบราว์เซอร์จริง +1 ข้อ (browser-import)
  - มือถือ: ปิดไว้ก่อน, กดเปิด, กดลิงก์แล้วปิด, กด Esc แล้วปิด, กดพื้นหลังแล้วปิด, ไม่ล้นแนวนอน
  - จอใหญ่: เปิดไว้ก่อน, กดซ่อน, ยังซ่อนอยู่หลังโหลดหน้าใหม่, กดแสดง
**Passed:** 434/434 · TypeScript + Cloudflare build ผ่าน

## 41) ปรับ UX ทั้งระบบ (31/10/2026)
**Request:** ใช้วันที่รูปแบบ 31 ต.ค. 69 · กดชื่อหัวคอลัมน์เพื่อเรียงมากไปน้อยหรือน้อยไปมาก · ส่วนที่เหลือทำตามที่เสนอ

**วันที่**
- `src/lib/thdate.ts`: thDate / thDateTime / thMonth / thRange
- ทุกหน้า ข้อความแจ้งเตือน และกราฟ แสดงแบบ "31 ต.ค. 69" ข้อมูลใน Sheet ยังเป็น ISO ค.ศ. เหมือนเดิม
- `DateInput`:
  - ช่องเลือกวันที่และเดือนของเบราว์เซอร์เดิม แต่แสดงแบบไทยทับ แทน mm/dd/yyyy
  - ค่าที่ส่งยังเป็น YYYY-MM-DD

**ปัญหาที่แก้**
- Kanban (Seller / Buyer Leads, Sale developer)
  - มีปุ่ม ‹ › และเงาขอบเมื่อยังมีคอลัมน์ซ่อน เพื่อไม่ให้ดูเหมือนคอลัมน์ถูกตัด
  - มือถือเป็นแท็บสถานะ แสดงทีละคอลัมน์
- นำเข้า CSV
  - เหลือช่องอัปโหลดเดียว ส่วน Website และ Sales ไม่มีช่องอัปโหลดของตัวเองแล้ว
  - ประวัติไม่ซ้ำแล้ว ประวัติยอดขายดูได้ที่หน้า Sales

**เมนู**
- แบ่งกลุ่ม: การตลาด / ฝ่ายขาย / โครงการหมู่บ้าน / ข้อมูล / ตั้งค่า และมีไอคอนทุกเมนู
- จอใหญ่: ปุ่ม ☰ ย่อเมนูเหลือแถบไอคอน (ไม่ซ่อนทั้งหมด)
- Leads มีตัวเลข Lead ที่ต้องติดตาม (เลยกำหนด + วันนี้)
  - มาจาก `/api/badges` ใช้ได้เฉพาะ Admin / Sales และส่งเฉพาะจำนวน
- ลิงก์เมนู `prefetch={false}`
  - เหตุผล: เมื่อเปิดเมนูบนมือถือ ลิงก์ทั้งหมด prefetch พร้อมกัน แล้วการกดลิงก์บางครั้งไม่เปลี่ยนหน้า
  - ทดสอบซ้ำ 12/12 ครั้งผ่าน

**ตัวกรองและตัวเลข**
- `RangeFields`:
  - ปุ่มช่วงวันที่สำเร็จรูป: เดือนนี้ / เดือนก่อน / 30 วันล่าสุด / ไตรมาสนี้ / ปีนี้ / ทั้งหมด
  - จำช่วงวันที่ล่าสุดข้ามหน้าด้วย cookie `nayoo_range` ใช้ใน ภาพรวม / Performance / Facebook Page / Sales / รายงาน Lead
  - "ทั้งหมด" และ "ล้าง" ใช้ `range=all` เพื่อล้างค่าที่จำ
- `TableSort`: กดหัวคอลัมน์ทุกตารางเพื่อเรียง
  - ตัวเลขเรียงมาก→น้อยก่อน ข้อความเรียง ก→ฮ
  - กดครั้งที่ 3 กลับลำดับเดิม
  - ค่าว่างและแถวรวม (`data-pin`) อยู่ท้ายเสมอ
  - ตารางที่เรียงฝั่ง Server อยู่แล้ว (หัวเป็นลิงก์) ไม่เปลี่ยน
  - ตาราง Leads เรียงข้ามทุกหน้า
- `Note`: คำอธิบายยาวใต้ตารางย้ายไปไว้ใน ⓘ "ที่มาของตัวเลข" พร้อมลิงก์ไปหน้าคำอธิบายตัวเลข
- Funnel: คำอธิบายขึ้นบรรทัดใหม่แทนการตัดด้วย "..."

**ภาพรวม**
- Checklist ข้อมูลเหลือแถบย่อเดือนละหนึ่งแถว กดเพื่อดูรายการ
- ลำดับ: แถบข้อมูล → ติดตามลูกค้า → เป้าหมาย → KPI
- การ์ดหรือกราฟที่รอข้อมูลมีลิงก์ "นำเข้าข้อมูล" (Admin / Marketing)

**ฟอร์ม Lead**
- ป้ายชื่อภาษาไทย แบ่ง 4 กลุ่ม: ข้อมูลติดต่อ / ความต้องการ / สถานะการขาย / การติดตาม
- แสดงช่องตามความต้องการ:
  - ขาย: แสดงสภาพทรัพย์
  - ซื้อ / เช่า / สร้าง: แสดงความสนใจ
  - ถ้ามีค่าเดิมอยู่แล้วจะแสดงเสมอ
- ช่องเหตุผลที่ปิดไม่สำเร็จแสดงเมื่อสถานะเป็นแบบจบไม่สำเร็จ
- เปลี่ยนสถานะ → ตั้งวันติดตาม = วันนี้ + 3 (แก้ได้) มีปุ่ม +1 / +3 / +7 วัน และ ล้าง

**มือถือ**
- Leads และ Developer เป็นการ์ด มีปุ่มโทรและ LINE (`src/lib/contact-links.ts`)
- รายงาน Lead เป็นการ์ดรายพนักงาน
- ปุ่มลอย "+ เพิ่ม Lead"
- การ์ด Kanban: เบอร์โทรกดโทรได้

**ทั่วไป**
- `Notice` (toast): ข้อความสำเร็จลอยมุมจอ หายเองใน 8 วินาที ข้อความผิดพลาดอยู่ในหน้า
- `Skeleton` ขณะโหลด
- กล่องว่างบอกว่าต้องทำอะไรต่อ

**Tests**
- thdate +4
- เบราว์เซอร์:
  - ฟอร์มแบ่งกลุ่ม / วันติดตาม +3
  - เรียงหัวคอลัมน์ Leads
  - ตัวเลขบนเมนู
  - ช่วงสำเร็จรูปจำข้ามหน้าแล้วล้างได้
  - วันที่แบบไทยในช่อง
  - เรียงตารางรายงาน (แถวรวมอยู่ท้าย)
  - ⓘ
  - เมนูย่อเหลือไอคอน
- ปรับข้อความวันที่ในเทสต์เดิมเป็นรูปแบบใหม่

**Passed:** 439/439 (รันทั้งชุด 2 รอบติดกัน) · TypeScript + Cloudflare build ผ่าน

## 42) ธีมใหม่: โครงแบบ A + สีแบบ C (31/10/2026)
**Request:** หลังดูตัวอย่าง 3 แบบ เลือก "ธีม เลย์เอาท์ + กราฟแบบ A, สีแบบ C"
**Changed:**
- `globals.css` `@theme`
  - สเกล slate เปลี่ยนเป็นเทาอมฟ้าของแบบ C ทุกหน้าเปลี่ยนตามอัตโนมัติ
  - เพิ่มสี `brand` (น้ำเงิน #2563EB)
  - ปุ่มหลัก ชิป และสิ่งที่เคยเป็นสีดำ เปลี่ยนเป็น brand
- ฟอนต์ IBM Plex Sans Thai เก็บไว้ในเว็บเอง (`public/fonts`, SIL OFL) ไม่โหลดจาก Google และไม่เพิ่ม dependency
- แถบบนแบบ A: โลโก้ (ตัว N ชั่วคราว) + อีเมล + วงกลมตัวอักษรผู้ใช้
- เมนูที่เลือก: พื้นฟ้าอ่อน + แถบซ้าย · ตัวเลข Leads สีแดง
- มือถือมีแถบเมนูด้านล่าง
  - Admin / Sales: ภาพรวม / Leads / Buyer / Seller / รายงาน
  - Marketing: ภาพรวม / Performance / นำเข้า / รายงาน
- `PageHeader` (หน้าภาพรวม): หมวด · ชื่อหน้า · ปุ่ม ส่งออก / นำเข้าข้อมูล
- ตัวกรองหน้าภาพรวม
  - ตัวกรองอื่นอยู่ใน "ตัวกรองเพิ่มเติม"
  - ตัวกรองที่ใช้อยู่แสดงเป็นป้าย กด × เพื่อลบ
- KPI: ตัวเลขใหญ่ขึ้น และค่าเทียบเป็นป้ายเขียว/แดง
- ติดตามลูกค้า: แบบ A (ป้ายซ้าย ตัวเลขขวา) · แถบข้อมูลที่ยังขาดเป็นสีเหลือง
- กราฟ: แท่งและเส้นสีน้ำเงิน มีเส้นแกนจาง · Funnel เป็นแท่งสีเดียวไล่ความเข้ม (แทนสีรุ้ง)
- ช่องกรอกสูงเท่ากัน (h-9) · การ์ดมุมโค้ง 12px · หัวหน้า 26px
- การ์ด Lead / Developer บนมือถือ: ปุ่มโทรสีหลัก, LINE แบบมีขอบ (สูง 44px)

**แก้ระหว่างทำ**
- เป้าหมายรายเดือน: หลังบันทึก ค่าที่พิมพ์ต่อทันทีถูกเขียนทับด้วยค่าที่โหลดมา → แจ้งผลหลังโหลดเสร็จ
- `TableSort` ไม่แก้ DOM ก่อนผู้ใช้โต้ตอบ
  - ลูกศร ↕ แสดงด้วย CSS (`:has()`)
  - tabindex ใส่เมื่อเริ่มใช้แป้นพิมพ์
  - เหตุผล: กัน hydration ไม่ตรงกับ HTML จาก Server
- เทสต์เบราว์เซอร์
  - React #418 (hydration ไม่ตรง) นับเป็นคำเตือน ไม่ใช่ข้อผิดพลาด
    - เกิดเมื่อเทสต์เปลี่ยนหน้าขณะหน้าเดิมยังโหลดไม่เสร็จ
    - พบใน commit ก่อนหน้าด้วยเมื่อโหลดหน้าซ้ำเร็ว ๆ
    - เนื้อหาหลัง React วาดใหม่ตรงกับ Server ทุกจุด
  - คำขอฟอนต์จาก Google ในเทสต์ตอบด้วย CSS ว่าง
  - ขยายช่วง regex ใน run.mjs (class ยาวขึ้น)

**Passed:** 439/439 (รันทั้งชุด 2 รอบติดกัน) · TypeScript + Cloudflare build ผ่าน

## 43) คำขอ 19 ข้อ: ช่องทาง · Lead · รายงาน · Developer (31/10/2026)
**ช่องทาง (ข้อ 4)**
- ใหม่: Facebook Message, Facebook Comment, TikTok, YouTube (แยกกัน)
- กติกา: มาจากโฆษณา = Facebook Ads · ทักแชทหรือคอมเมนต์เอง = Facebook Message / Facebook Comment
- `LEGACY_CHANNELS` (Facebook Organic, TikTok/YouTube)
  - Lead เดิมคงค่าไว้ แก้ช่องอื่นได้
  - แสดงในตัวกรองและรายงานเป็น "(ค่าเดิม)"
  - Lead ใหม่หรือการเปลี่ยนมาเป็นค่านี้ ระบบปฏิเสธ (Server)
- ตัวกรองช่องทาง Facebook Message / Comment รวมสถิติ Facebook Page (Organic)

**Lead**
- ข้อ 6: Call Status กู้ไม่ผ่าน ต้องกรอกสาเหตุ (ใช้ช่อง `lost_reason` เดิม)
  - ฟอร์มเปลี่ยนชื่อช่องเป็น "สาเหตุที่กู้ไม่ผ่าน *"
  - ลากการ์ด / เมนูบน Kanban / ตาราง Leads → มีกล่องถาม (`AskDialog`) · ยกเลิก = ไม่ย้าย
  - Server ตรวจทั้ง `validateLead` และ `changeLeadStatus`
- ข้อ 7: Site Visit → **Walk in** (เฉพาะคนต้องการซื้อ) · Cost per Site Visit → Cost per Walk in
- ข้อ 12: `isQualifiedLead`
  - คนต้องการขาย = เซ็นสัญญา / สัญญาเปิด / ขายแล้ว (ไม่ใช้ Call Status)
  - คนต้องการซื้อ = Call Status เดิม
  - ใช้ใน KPI, Funnel, ตารางช่องทาง, Export และรายงาน
- ข้อ 8: %Conversion = สำเร็จ ÷ Lead × 100 (ซื้อ: ซื้อสำเร็จ · ขาย: ขายแล้ว) แทน "Lead ต่อ 1 ..."
- ข้อ 9: รายงาน Lead แยกแท็บ คนต้องการซื้อ / คนต้องการขาย (`?side=seller`)
  - แท็บซื้อแสดง Walk in และรายการสาเหตุที่กู้ไม่ผ่าน
- ข้อ 10, 11: เมนูและหัวหน้าเปลี่ยนเป็น คนต้องการขาย / คนต้องการซื้อ (ลิงก์เดิม)
- ข้อ 2: Sales → **Revenue** ย้ายไปกลุ่มโครงการหมู่บ้าน
- ข้อ 3: หน้าภาพรวม กลุ่มประสิทธิภาพ เพิ่ม CPL Facebook Ads / CPL Google Ads (ค่าโฆษณาแพลตฟอร์ม ÷ Lead ช่องทางเดียวกัน)
- ข้อ 5: CPL Organic ยกเลิกตามคำขอ

**Developer**
- ข้อ 1: Product ที่จะหมดอายุใน **30 วัน** (เดิม 60)
- ข้อ 13: ไม่ใส่ติดต่อครั้งถัดไป → ติดต่อล่าสุด + 30 วัน
  - ติดตามแบบใหม่ (เฉพาะ Developer):
    - เลยกำหนด = เลย 1–3 วัน
    - ค้างเกิน 3 วัน = เลยเกิน 3 วันและ Status ไม่เปลี่ยนตั้งแต่วันนั้น
    - Status เปลี่ยนแล้ว = ไม่ขึ้น
- ข้อ 14: ช่อง "สถานะการเข้าพบ" (โทร / Line / เจอหน้า)
  - คอลัมน์ `last_contact_method` ต่อท้าย DEVELOPERS
  - ย้ายไป เข้าพบแล้ว (บอร์ดหรือฟอร์ม) ต้องเลือกวิธี
  - ปุ่ม "บันทึกการติดต่อ" ติดต่อได้โดยไม่เปลี่ยน Status
  - ทุกครั้งบันทึกในแท็บใหม่ **DEVELOPER_CONTACTS**
- ข้อ 15: สรุปรายเดือนเพิ่มยอด โทร / Line / เจอหน้า
- ข้อ 16: เพิ่มคอลัมน์ "เข้าพบแล้ว / เพิ่ม Product (โครงการ)" นับจำนวนโครงการไม่ซ้ำ พร้อม %
- ข้อ 17: Product มีประเภท Product / Service / Event (คอลัมน์ `category` ต่อท้าย) · ของเดิม = Product
- ข้อ 18: ยอด Product / Service / Event แยกคอลัมน์ (`productSaleMonth`)
  - นับเข้าเดือนที่ปิดการขายครั้งล่าสุด ก่อนหรือวันเดียวกับวันที่เพิ่ม Product
  - ไม่มีการปิดการขาย = เดือนที่เพิ่ม Product (ไม่มีวันที่เพิ่ม = วันเริ่ม)
- ข้อ 19: กรอบ "โครงการที่ปิดไม่ได้" (`cantCloseProjects`) คำนวณจากประวัติ Status ไม่ต้องรอวันที่ 1
  - นับเดือนละ 1 ครั้ง สะสม เฉพาะเดือนที่จบแล้ว
  - เดือนที่ปิดการขาย = ไม่นับ
  - ปิดการขายแล้วเริ่มนับใหม่ · Status ปัจจุบัน ปิดการขาย = เอาออก
  - ครบ 3 ขึ้นไปแสดงในกรอบ

**ต้องกด "เตรียม Google Sheet" 1 ครั้ง:** แท็บ DEVELOPER_CONTACTS + คอลัมน์ `last_contact_method`, `category`
- ก่อนกด หน้า Developer เปิดได้ปกติ แต่บันทึกการติดต่อ / ย้ายไปเข้าพบแล้ว จะแจ้งให้เตรียม Sheet

**Tests**
- developers +3: ติดต่อครั้งถัดไปอัตโนมัติ · เดือนที่นับยอด / ประเภท / โทร-Line-เจอหน้า · โครงการที่ปิดไม่ได้ · ติดตามแบบใหม่
- insights: แยก 2 ฝั่ง, %Conversion, สาเหตุกู้ไม่ผ่าน
- e2e +1: ช่องทางเดิม
  - ประวัติการติดต่อ / ต้องเลือกวิธี / ประเภท / รายงานเดือน / Qualified ฝั่งขาย
- เบราว์เซอร์:
  - กล่องสาเหตุกู้ไม่ผ่าน (ยกเลิก / บันทึก)
  - รายงาน 2 แท็บ
  - ลากไปเข้าพบแล้วต้องเลือก เจอหน้า → บันทึกลงประวัติ

**Passed:** 444/444 (รันทั้งชุด 2 รอบติดกัน) · TypeScript + Cloudflare build ผ่าน

## 44) ตรวจทั้งระบบ + แก้ตามผลตรวจ (1/11/2026)
- **Sales Pipeline (หน้าภาพรวม):** แยก 2 กราฟ คนต้องการซื้อ / คนต้องการขาย · นับแบบสะสม (ขั้นถัดไปไม่เกินขั้นก่อน) · ขั้น Qualified ใช้นิยามเดียวกับการ์ด Qualified (เดิมใช้ช่อง status แบบเก่า ทำให้ Qualified 3 ไม่ตรงกับการ์ด 2)
  - ซื้อ: Lead ที่รับ → ติดต่อได้แล้วขึ้นไป → Qualified → Walk in → ซื้อสำเร็จ · ขาย: Lead ที่รับ → สนใจขายขึ้นไป → Qualified → ขายแล้ว
- **การ์ด Leads:** Total Leads · Qualified (รวม) · Leads / Qualified คนต้องการซื้อ · Leads / Qualified คนต้องการขาย
- **Performance:** Customer Funnel + ตารางช่องทาง แยกแท็บ คนต้องการซื้อ / คนต้องการขาย (`?side=seller`) · ฝั่งซื้อมีขั้น Walk in · ขั้นสุดท้าย = ซื้อสำเร็จ / ขายแล้ว ตามแท็บ · Reach และเข้าเว็บไซต์ใช้ร่วมกัน
- **ช่องทาง:** ลบชื่อช่องทางเก่า (Facebook Organic, TikTok/YouTube) ออกจากระบบ — ค่าที่ไม่อยู่ในรายการแสดงและนับเป็น Unknown (`canonChannel`) · ไม่แก้ค่าใน Sheet เอง จนกว่าจะบันทึก Lead นั้น · ไฟล์ส่งออก leads.csv คงค่าดิบ แต่ตัวกรองช่องทางใช้ค่าที่แปลงแล้ว
  - แก้บั๊ก: แถว Unknown ในตารางช่องทางนับได้ 0 เสมอ · ช่องทางที่ไม่ใช่ Facebook Ads / Google Ads (รวม Unknown) = Organic
- **CPL เป็น N/A:** บอกช่วงที่มีค่าโฆษณา และจำนวน Lead ที่อยู่นอกช่วงนั้น
- **การ์ด KPI (KpiGrid):** มือถือแถวละ 2 การ์ด · การ์ดที่รอข้อมูลรวมเป็นบรรทัดเดียวท้ายกลุ่ม (กดดูเหตุผลรายตัว)
- **มือถือ:** หน้า Performance ล้นจอแนวนอน 236px เมื่อมีข้อมูล → แก้ (grid-cols-1 + min-w-0)
- **อัปเกรด Next.js 15.5 → 16.4.3** (Turbopack) + @opennextjs/cloudflare 1.20.15 — แก้ปัญหา hydration #418 ที่สุ่มเกิดใน 15.5 (React canary ชนกับการแสดง Suspense แบบทยอย ทำให้หน้ากะพริบ/บางครั้ง error parentNode) · ตรวจเปิด 25 หน้า × 2 ขนาดจอ × 2 รอบ = 100 ครั้ง: hydration error 0 · ล้นจอ 0 · error ในหน้า 0
- **Passed:** 483/483 · TypeScript + Cloudflare build ผ่าน · Worker รันได้ใน wrangler dev (gzip 1.56 MB)

## 45) CPL เฉพาะคนต้องการซื้อ · กราฟช่องทางแยกฝั่ง · Log · มือถือ (1/11/2026)
- **CPL ทุกตัว** (CPL จากโฆษณา / ทั้งหมด / Facebook Ads / Google Ads / Cost per Qualified / Cost per Walk in) นับเฉพาะคนต้องการซื้อ / เช่า / สร้าง · หน้า Performance แท็บคนต้องการขายไม่คำนวณ ฿/Lead และ ฿/Qualified (แสดง —)
- **หน้าภาพรวม:** กราฟ Leads แยกตามช่องทาง และ Qualified แยกตามช่องทาง แยกเป็นคนต้องการซื้อ / คนต้องการขาย (4 กราฟ) · จัดกราฟเป็นคู่ ซื้อ | ขาย
- **Log ของเว็บจริง:** เปิด Workers Logs (`observability`) · `logError()` ใน API ทุกตัว (error 500) และหน้าที่โหลดข้อมูลไม่สำเร็จ — บันทึกเฉพาะตำแหน่ง / ชนิด / ข้อความ error ไม่มีข้อมูลลูกค้า
- **compatibility_date:** 2025-06-01 → 2026-10-15
- **มือถือ:** คำอธิบายใต้ตัวเลข KPI ซ่อนไว้หลังปุ่ม "ⓘ ที่มาของตัวเลข" (จอใหญ่แสดงเหมือนเดิม)
- **Passed:** 484/484 · Cloudflare build + wrangler dev ผ่าน · ตรวจ 25 หน้า × 2 ขนาดจอ: hydration error 0 · ล้นจอ 0

## 46) ช่วงรายงาน Google Ads ไม่ขึ้นอัตโนมัติ (1/11/2026)
- **ปัญหา:** อัปโหลดไฟล์ Google Ads แล้ว ช่วงรายงานเริ่ม/สิ้นสุดว่าง — เดิมอ่านวันที่จากชื่อไฟล์ได้รูปแบบเดียว (`2026_09_01-2026_09_30`)
- **แก้:** `datesIn()` อ่านวันที่จากชื่อไฟล์ได้หลายรูปแบบ: `2026_09_01` · `2026-09-01` · `2026.09.01` · `20260901` · `Sep-01-2026` · `Oct 1, 2026` · `1 October 2026` · `1 ต.ค. 2569` · ปี พ.ศ. · ไฟล์ซ้ำ `(1)` · วันที่ไม่มีจริงไม่นับ
- ไฟล์ที่มีบรรทัดหัวรายงานก่อนตาราง (เช่น "Campaign report" + "October 1, 2026 - October 31, 2026") → ข้ามหัวเรื่อง ตรวจประเภทได้ และอ่านช่วงวันที่จากหัวรายงานถ้าชื่อไฟล์ไม่มี
- ชื่อไฟล์ไม่มีวันที่ → ใช้ช่วงเดียวกับไฟล์ Google Ads ก่อนหน้าในรอบเดียวกัน (แจ้งให้ตรวจ) · มีปุ่ม "เดือนก่อน" / "เดือนนี้" เติมช่วงให้
- **Passed:** 487/487

## 47) ประวัติการนำเข้า โหลดเมื่อกดเปิด (1/11/2026)
- หน้า นำเข้า CSV และหน้า Sales → นำเข้า: ประวัติการนำเข้าพับไว้ (30 รายการล่าสุด · กดเพื่อแสดง) — เรียก API เมื่อกดเปิดเท่านั้น · นำเข้าเสร็จแล้วโหลดใหม่เฉพาะตอนเปิดอยู่ · ส่วน Sales ที่ฝังในหน้านำเข้า CSV ไม่โหลดประวัติเลย
- **Passed:** 488/488

## 48) ปุ่ม "นำเข้าทั้งหมด" (1/11/2026)
- หน้า นำเข้า CSV: เลือกหลายไฟล์แล้วกด **นำเข้าทั้งหมด** → ไล่นำเข้าทีละไฟล์เอง (ใช้ /api/import/commit ตัวเดิม — กฎตรวจ/กันซ้ำเหมือนนำเข้าทีละไฟล์)
- ข้ามพร้อมเหตุผล: เคยนำเข้าแล้ว (DUPLICATE_FILE) · ไม่มีช่วงวันที่ (PERIOD_REQUIRED) · ไม่รู้จักประเภท / ไฟล์ว่าง · ไม่มีแถวที่ถูกต้อง
- Google Sheets ไม่ว่าง (429 / 5xx) → รอ 20–80 วินาทีแล้วลองใหม่ สูงสุด 4 ครั้ง · ปุ่ม "หยุดหลังไฟล์นี้"
- จบแล้วสรุปรายไฟล์ (ผิดพลาด/ข้ามขึ้นก่อน) + ดาวน์โหลดสรุป CSV · รายชื่อไฟล์ในคิวแสดง 5 ชื่อแรก
- ตรวจกับชื่อไฟล์จริงในโฟลเดอร์ Drive "Nayoo นำเข้า" 244 ไฟล์: อ่านช่วงวันที่ได้ครบ 244/244
- **Passed:** 489/489

## 49) ไฟล์ Facebook Page ใหญ่ (8–13 MB) นำเข้าไม่ได้ (1/11/2026)
- **สาเหตุ:** หน้าเว็บจำกัดไฟล์ 10 MB · ไฟล์รายวัน 6 เดือนซ้ำข้อความโพสต์ (Title/Description) ทุกแถว และเก็บซ้ำอีกรอบใน raw_json · ตอนนำเข้าระบบอ่านแท็บ FB_PAGE_POSTS ทั้งแท็บ (รวม raw_json) ซึ่งโตขึ้นเรื่อย ๆ
- **แก้:**
  - ไฟล์ CSV > 4 MB แบ่งตามแถวเป็นส่วนละ ~3 MB อัตโนมัติ (`splitCsv` ใน lib/csv — หัวตารางทุกส่วน · แบ่งเหมือนเดิมทุกครั้ง กันไฟล์ซ้ำได้ · ไฟล์ sep= / หัวหลายบรรทัดไม่แบ่ง) แล้วใช้ "นำเข้าทั้งหมด"
  - Facebook Page: raw_json ไม่เก็บ Title/Description ซ้ำ · Description ตัดที่ 500 ตัวอักษร (spec `rawSkip` / `maxLen`) — ข้อมูลที่เก็บลดลงราว 45%
  - ตอนนำเข้าอ่านแท็บปลายทางเฉพาะคอลัมน์ที่ใช้กันซ้ำ/เทียบค่า (ไม่อ่าน raw_json)
- ตรวจกับไฟล์จริง 4 ไฟล์ (ม.ค. 67 – ธ.ค. 68): แบ่ง 5 / 3 / 4 / 3 ส่วน · จำนวนแถวที่นำเข้าเท่ากับไม่แบ่ง (2,168 / 2,217 / 3,267 / 3,529) · ทดลองนำเข้าไฟล์ 12.6 MB ผ่านเบราว์เซอร์ (Sheet จำลอง) ได้ 2,168 แถว ส่งซ้ำไม่เพิ่ม
- **Passed:** 490/490
- (1/11/2026) นำเข้าทั้งหมด: ลองใหม่ทุกกรณีที่ระบบ/Google ไม่ว่าง (429 · 5xx · เชื่อมต่อไม่ได้) สูงสุด 5 ครั้ง — เดิมลองใหม่เฉพาะข้อความที่ระบุว่า quota ทำให้ 5xx ที่ไม่มีข้อความ (เช่น Worker เกินขีดจำกัดชั่วคราว) ขึ้น "ผิดพลาด" ทันที · ข้อความผิดพลาดบอกให้นำเข้าไฟล์นั้นอีกครั้งได้ (ไม่นับซ้ำ)
- (1/11/2026) ไฟล์ใหญ่บางส่วนยังได้ 500/503 จาก Server (งานต่อคำขอหนัก): ลดขนาดส่วนเหลือ ~1 MB (แบ่งเมื่อไฟล์ > 1.5 MB) · ตอนนำเข้าอ่าน IMPORT_BATCHES เฉพาะคอลัมน์ที่ใช้ตรวจไฟล์ซ้ำ และอ่าน 3 ส่วนพร้อมกัน · ส่วนที่เคยนำเข้าแล้ว (แบ่งแบบเดิม) แถวซ้ำถูกข้ามด้วย row_key
- (1/11/2026) **Error 1102 (Worker exceeded resource limits)** ตอนนำเข้าไฟล์ Facebook Page ส่วนท้าย: งาน CPU ต่อคำขอเกินขีดจำกัดของ Cloudflare Workers
  - แบ่งส่วนละ ~300 KB (แบ่งเมื่อไฟล์ > 450 KB) · ไฟล์ 12.6 MB → 43 ส่วน
  - ตอนนำเข้าอ่านแค่คอลัมน์ row_key ของแท็บปลายทาง แล้วอ่านค่าเฉพาะแถวที่ตรงกันมาเทียบ (`readRowsAt` รวมแถวติดกันเป็นช่วง) — ไม่อ่านค่าทุกคอลัมน์ทั้งแท็บอีก
  - Sheet จำลองในเทสต์รองรับการอ่านช่วงสี่เหลี่ยม (A5:F9) เหมือน API จริง
  - ทดสอบไฟล์จริง 12.6 MB ผ่านเบราว์เซอร์ (Sheet จำลอง): 43 ส่วน 2,168 แถว · รอบสองข้ามทั้งหมด แถวไม่เพิ่ม

## 50) Facebook Ads รายงานกำหนดเอง (1/11/2026)
- ไฟล์ "Untitled report" จาก Ads Manager ไม่มีคอลัมน์ Result indicator → เดิมขึ้น "ไม่รู้จักประเภทไฟล์" · signature ของ fb_ads เหลือคอลัมน์หลัก (Reporting starts/ends, Ad name, Ad set name, Amount spent (THB))
- แถวสรุปยอดรวม (Ad name + Ad set name ว่าง) ข้ามพร้อมคำเตือน — กันยอดใช้จ่ายซ้ำ (spec `summaryRowWhenBlank`)
- META_ADS เพิ่มคอลัมน์ต่อท้าย: campaign_name, account_name, clicks_all, cpc_all, starts (**ต้องกด เตรียม Google Sheet**; ถ้ายังไม่กด ค่าเหล่านี้อยู่ใน raw_json)
- ไฟล์จริง ต.ค. 69: 40 โฆษณา · ยอดใช้จ่าย 4,616.94 ตรงกับแถวรวมของไฟล์
- **Passed:** 491/491

## 51) เมนู Project + Home Builder (1/11/2026)
- กลุ่มเมนู "โครงการหมู่บ้าน" → **Project**: Developer · Sale developer · **Home Builder** · **Sale home builder** · Revenue
- Home Builder ใช้ระบบเดียวกับ Developer (ฟอร์ม · Product · Status อัตโนมัติ · ติดตาม · รายงานรายเดือน · นำเข้าไฟล์ · บอร์ด) — เก็บในแท็บ DEVELOPERS เดียวกัน แยกด้วยคอลัมน์ใหม่ `kind` (ว่าง = Developer, `home_builder`) · Product / ประวัติ Status / การติดต่อ ผูกด้วย developer_id จึงแยกตามกันเอง
- Home Builder: ไม่มีช่อง โครงการหลัก / โครงการรอง 1 / โครงการรอง 2 (ฟอร์ม · ไฟล์ตัวอย่าง · ค้นหา) · ต้องกรอกชื่อบริษัท · รหัส HB-0001 (Developer ยังเป็น DV-)
- ตรวจซ้ำ (ชื่อ / เบอร์ / Line) เทียบเฉพาะประเภทเดียวกัน · API `/api/developers?kind=home_builder` (POST ส่ง kind) · แก้รายการต่างประเภทไม่ได้ (404)
- **ต้องกด เตรียม Google Sheet** (เพิ่มคอลัมน์ kind ต่อท้าย DEVELOPERS) — ก่อนกด บันทึก Home Builder จะถูกปฏิเสธพร้อมบอกให้กด (กันข้อมูลไปปนกับ Developer)
- **Passed:** 493/493

## 52) ใช้พร้อมกันหลายคน (≤ 5 คน) (1/11/2026)
- **รหัสไม่ซ้ำเมื่อสร้างพร้อมกัน:** หลังเพิ่มแถว ตรวจรหัส (LD- / DV- / HB-) ถ้าซ้ำกับแถวที่เพิ่มก่อน แถวที่มาทีหลังได้ "เลขสูงสุด + ลำดับ" แล้วตรวจซ้ำ (`dedupeCode` ใน lib/row-guard.ts) — เทสต์สร้าง 3 Lead พร้อมกันได้รหัสต่างกัน
- **ยืนยันแถวก่อนเขียน/ลบ (`guardRow`):** แถวที่อ่านไว้อาจเลื่อนเมื่อมีคนลบแถวด้านบน → ตรวจ id ที่แถวนั้นก่อน (ไม่ตรง → หาแถวใหม่) และ updated_at ยังเท่าเดิม (มีคนแก้ก่อน → 409 STALE) · ใช้กับ Lead (แก้ / ย้ายการ์ด / ลบ), Developer / Home Builder (แก้ / ย้ายการ์ด / บันทึกการติดต่อ / ลบ / Status อัตโนมัติ), Product (แก้ / ลบ)
- **หน้าดึงข้อมูลใหม่เอง (`useAutoRefresh`):** บอร์ดคนต้องการซื้อ / ขาย, Sale developer / Sale home builder, หน้า Leads, Developer / Home Builder — ทุก 60 วินาทีขณะเปิดหน้า และเมื่อกลับมาที่แท็บ · หยุดระหว่างลากการ์ด / กำลังบันทึก · โหลดเบื้องหลังผิดพลาดไม่ทับหน้าจอ
- ย้ายการ์ดจากข้อมูลเก่า → แจ้ง "ถูกแก้ไขโดยผู้อื่น" + คืนการ์ด + โหลดข้อมูลล่าสุด (บอร์ด Developer เพิ่มการโหลดใหม่)
- **Passed:** 495/495

## 53) หน้าแรกหลังเข้าสู่ระบบ = หน้าที่โหลดเบา (2/11/2026)
- Log Cloudflare ยืนยัน: แผนฟรีจำกัด CPU 10 ms/คำขอ (`exceededCpu`) · หน้า ภาพรวม ใช้ ~1,191 ms · Facebook Page ~702 ms · Performance ~539 ms → error #412 (Connection closed) — แนะนำผู้ใช้อัปเกรด Workers Paid
- `/home` ส่งไปตาม Role: Admin / Sales → `/leads` · Marketing → `/import` (`homeFor` ใน lib/roles.ts) · ใช้กับ: ล็อกอิน Google (callbackUrl), หน้า login ที่ล็อกอินแล้ว, โลโก้บนแถบบน, ทุกหน้าที่ Role ไม่มีสิทธิ์ (เดิมส่งไป / = ภาพรวม)
- หน้า ภาพรวม ยังอยู่ที่ `/` (เมนู "ภาพรวมการตลาด") เปิดเมื่อกดเท่านั้น

## 4/11/2026 — Role ใหม่ 4 ระดับ · Lead ฝั่งละ 1 · URL ทรัพย์

**Role** (`src/lib/roles.ts` ตารางเมนู/สิทธิ์ที่เดียว · หน้าใช้ `requirePage()` ใน `src/lib/page-guard.ts` · API ผ่าน `checkRole` — Super Admin ผ่านทุก API)
| Role | เห็น | ทำได้ |
|---|---|---|
| Super Admin (เดิม admin) | ทุกหน้า | ทุกอย่าง · ตั้งค่าระบบ / ผู้ใช้ / เตรียม Sheet · ยืนยันนำเข้าไฟล์ซ้ำ |
| Admin (ใหม่) | ทุกหน้า ยกเว้นตั้งค่าระบบ | นำเข้า CSV / ส่งออก / เป้าหมาย · เพิ่ม + แก้ไขข้อมูล · **ลบไม่ได้** (Lead / Developer / Product / ทรัพย์) |
| AE (เดิม sales) | ฝ่ายขาย + Project (รวม Revenue) + รายงาน Lead | เพิ่ม / แก้ / ลบ Lead และ Project |
| Marketing | ภาพรวมการตลาด · กลุ่มการตลาด · รายงาน Lead · คำอธิบายตัวเลข | ดูอย่างเดียว (ไม่มีนำเข้า / ส่งออก / เป้าหมาย / คู่มือนำเข้า) · หน้าแรก = Facebook Ads |
- ค่า `sales` ใน APP_USERS / token เดิมอ่านเป็น `ae` (`normRole`) · ต้องมี Super Admin ใช้งานได้ ≥ 1 คน
- **Lead ฝั่งละ 1:** เบอร์ / Line / อีเมลซ้ำกับ Lead ฝั่งเดียวกัน (ซื้อ/เช่า/สร้าง vs ขาย) → บล็อก 409 `DUPLICATE_SAME_SIDE` (ยืนยันต่อไม่ได้) · คนเดียวกันมี Lead ซื้อ 1 + ขาย 1 ได้
- **URL ทรัพย์:** แท็บใหม่ `LEAD_PROPERTIES` (property_id, lead_id, url, status, created/updated) · ฟอร์ม Lead กลุ่ม 5 กด "+ เพิ่ม URL" · nayoo.co / *.nayoo.co เท่านั้น · สถานะ ซื้อ: สนใจ / เข้าชมแล้ว / ซื้อ / ยกเลิก · ขาย: สนใจขาย / สัญญาปิด / สัญญาเปิด / ขายสำเร็จ / ยกเลิก · แยกจากสถานะ Lead (ไม่กระทบรายงาน) · ลบ Lead → ลบทรัพย์ของ Lead ด้วย · ต้องกด **เตรียม Google Sheet** 1 ครั้ง

ไฟล์: `src/lib/{roles,page-guard,guard-core,lead-properties,leads-service,users-service,health,init-sheet,schema}.ts`, `src/components/{LeadsManager,DevelopersManager,LineOaManager,WebsiteManager,ImportWizard,Sidebar,UsersManager}.tsx`, ทุก `src/app/(app)/**/page.tsx`, ทุก `src/app/api/**/route.ts`

**Passed:** 509/509 (security เขียนใหม่ตามตารางสิทธิ์ · e2e +8 ทรัพย์/ฝั่งละ 1 · http-integration ทุก Role · browser: ฟอร์ม URL ทรัพย์ + Marketing ดูอย่างเดียว)

## 4/11/2026 (2) — แยกระบบด้วย path: Dashboard / ติดตามงาน

- `/` = **หน้าเลือกระบบ** (หน้าแรกหลังล็อกอิน · `/home` → `/`) การ์ด 4 ระบบ: Dashboard · ติดตามงาน · บัญชี (เร็ว ๆ นี้) · Production (เร็ว ๆ นี้) · ระบบที่ไม่มีสิทธิ์แสดงเป็นสีเทา
- `/dashboard/*` = ภาพรวมการตลาด (`/dashboard`), Performance, Facebook Page/Ads, Google Ads, LINE OA, Website, นำเข้า, ส่งออก
- `/work/*` = Leads, คนต้องการซื้อ/ขาย, Developer, Sale developer, Home Builder, Sale home builder, Revenue (`/work/sales`, `/work/sales/import`)
- ใช้ร่วมกัน (path เดิม แสดงในเมนูทั้งสองระบบ): `/lead-report`, `/settings` (ตั้งค่าระบบ/ผู้ใช้), `/settings/metrics` · เฉพาะ Dashboard: `/settings/targets`, `/settings/import-guide`
- แถบบน: ปุ่มระบบ (`SYSTEMS` ใน roles.ts — เพิ่มระบบใหม่ที่เดียว ตั้ง `soon: false` + `roles` เมื่อเปิดใช้) · เมนูข้าง/แถบล่างมือถือแสดงเฉพาะระบบที่เปิด · หน้าใช้ร่วมจำระบบล่าสุด (localStorage `nayoo.system`)
- ลิงก์เดิม (`/leads`, `/performance` ฯลฯ) redirect ไป path ใหม่พร้อม query เดิม (`next.config.ts`)
- สิทธิ์: Marketing → Dashboard เท่านั้น · AE → ติดตามงาน เท่านั้น · Admin / Super Admin → ทั้งสอง

**Passed:** 512/512

## 5/11/2026 — Role Production

- Role ใหม่ `production`: ดู Dashboard อย่างเดียว (สิทธิ์เดียวกับ Marketing — ไม่เห็นตัวเลขการเงิน / ข้อมูลลูกค้า, ไม่มีนำเข้า / ส่งออก / เป้าหมาย) + ระบบ Production ดูงานได้ (GET /api/production · แก้ Job ยังเป็น Admin ขึ้นไป) · ไม่เห็น ติดตามงาน / บัญชี
- `isMktViewer()` ใน roles.ts = Marketing หรือ Production (ใช้ตัดคอลัมน์การเงิน)
- **Passed:** 551/551 (รวมระบบบัญชี / Production)

## 5/11/2026 (ค่ำ) — แก้จากการตรวจโค้ดทั้งระบบ

1. **ชำระเงินทั้งสายเอกสาร:** ตรวจยอดคงเหลือจากการชำระทุกใบใน root เดียวกัน (มัดจำที่ใบเสนอราคา → ใบแจ้งหนี้เก็บได้แค่ส่วนที่เหลือ) · ใบเสร็จงวด/สถานะ/ปุ่มเริ่มงาน นับทั้งสาย
2. **Rollback D1 ปลอดภัย:** ล็อกการเขียน → ตรวจ D1 เทียบ Sheets · ต่างกัน → ต้อง `copyBack: true` (POST /api/admin/d1) คัดลอก D1 กลับไปทับแท็บใน Sheets แล้วตรวจซ้ำก่อนสลับ · กลุ่มที่เคยใช้ D1 จริง (`live:<กลุ่ม>` ใน _meta) คัดลอกจาก Sheets มาทับไม่ได้
5. **ยืนยันชำระพร้อมกัน:** `casRow` (UPDATE … WHERE updated_at = ที่เห็น) — คนที่สองได้ STALE · เริ่มงานจองแถวต้นสายก่อนเช่นกัน
6. **เขียนเอกสารเป็นชุดเดียว:** `atomicWrite` (D1 batch = ทรานแซกชัน) หัวเอกสาร + รายการสินค้า / สร้างใบต่อ / บันทึกชำระ — ล้มแล้วคืนหัวเอกสารเดิม
7. **เริ่มงานทำซ้ำได้:** จำ product_id ทันทีหลังสร้าง Product · สร้าง Job + ผูกรายการเป็นชุดเดียว · ตั้ง work_started_at เมื่อครบทุกรายการ → กดใหม่ทำต่อเฉพาะที่ค้าง
8. **ธงกำลังย้าย:** ต่ออายุระหว่างคัดลอกตารางใหญ่ (ทุก ~25 batch / ทุกแท็บ ไม่เกินทุก 20 วินาที)
9. `bahtText`: 1,000,001 = หนึ่งล้านเอ็ดบาทถ้วน
10. รหัสการ์ด Content (CT-) ใช้ `dedupeCode` เหมือน LD-/DV-/QT-
11. ระหว่างย้ายฐานข้อมูล API ทุกตัวตอบ 503 "กรุณารอสักครู่" (`src/lib/http-errors.ts`) แทน 500
- เทสต์: fake D1 ทำ batch ทั้งชุดไม่สลับคิว (เหมือน D1 จริง) · เทสต์หน้า ตั้งค่า → สำรองข้อมูล (D1)
- **ยังไม่แก้ (รอตัดสินใจ):** `DELETE_RESTRICTED = false` (โหมดทดสอบลบเอกสาร) · สิทธิ์ลบ Product ระบบบัญชี (ตอนนี้ Admin ลบได้ AE ลบไม่ได้)

**Passed:** 623/623

## 5/11/2026 (ดึก) — แก้จากการตรวจหน้าเว็บทั้งระบบ

1. **ส่งออกสรุปการตลาดรายเดือน:** อ่าน `sell_status` ด้วย — เดิม Qualified ฝั่งคนต้องการขายในไฟล์เป็น 0 เสมอ
2. **ขั้น Pipeline (`status`) ใช้นิยามเดียวกับ KPI:** ขาย = เซ็นสัญญา / สัญญาเปิด เป็น Qualified (สนใจขาย / นัดทำสัญญา = Contacted) · ซื้อ/เช่า/สร้าง ดูจาก Call Status (รอเข้าชม / เข้าชมแล้ว / จอง / กู้ไม่ผ่าน = Qualified · ซื้อสำเร็จ = Won · ไม่สนใจ = Lost) · Hot/Warm ไม่ทำให้ Qualified แล้ว · ไฟล์ส่งออก Leads คำนวณ status ใหม่ตอนส่งออก (Lead ที่ยังไม่มี Need คงค่าเดิม)
3. **Sale developer / Home builder:** ย้ายเข้าสถานะเดิมซ้ำในเดือนเดียว = นับครั้งเดียวต่อโครงการต่อสถานะ (ทั้งหน้าประสิทธิภาพรายคนและสรุปรายเดือนของหน้า Developer)
4. **ไม่ระบุ Staff → ผู้ดูแลบอร์ด** = คนที่มีตำแหน่งของบอร์ดนั้น (ตั้งค่า → ตั้งเป้าประสิทธิภาพรายคน): คนเดียว → คนนั้น · หลายคน → คนที่กดย้ายถ้าเป็นผู้ดูแล ไม่งั้นแจ้ง "นับให้ใครไม่ได้" · ไม่มีผู้ดูแล → แจ้ง
5. **เตือนชื่อที่แสดงซ้ำ:** นับผู้ใช้ทุก Role (เดิมเฉพาะ Super Admin / Admin / AE)
6. **ตรวจช่อง Staff ฝั่ง Server** (Leads / Developer / Home Builder): ต้องเป็นชื่อผู้ใช้ หรือค่าเดิมของรายการนั้น (`checkStaff`)
7. **ลบข้อมูลรายงานที่นำเข้า (Super Admin):** นำเข้า CSV → ประวัติการนำเข้า → ปุ่ม "ลบข้อมูล" (นับจำนวนแถวให้ดูก่อนยืนยัน) · ลบแถวของชุดนั้น + รายงานช่วงวันที่เดียวกันที่นำเข้าซ้ำ · ชุดนำเข้าเปลี่ยนเป็น deleted (ประวัติยังอยู่ · นำเข้าไฟล์เดิมใหม่ได้) · Audit Log `import_batch_delete` · ประวัติแสดง 100 รายการล่าสุด
9. ข้อความหน้า Kanban: "เฉพาะ Admin และ Sales" → "Super Admin, Admin และ AE"
- เทสต์ใหม่: `tests/import-delete.test.mts` (Sheets + D1 จำลอง) · perf-calc +2 · ปรับเทสต์ Pipeline/Staff ตามนิยามใหม่ · e2e ไม่ได้รัน (ไม่มีไฟล์ CSV ตัวอย่างในเครื่องที่ตรวจ)


---

## ระบบทีม เฟส 0: เตรียมพื้นฐาน (10/12/2026)
Master Prompt: "ระบบทีม (หน้าบุคคล · 1:1 · JD · RACI · พิชชิ่ง · ปฏิทินบริษัท)"

**ไฟล์ที่เพิ่ม/แก้**
- `src/lib/people-guard.ts` (ใหม่): `canViewPerson` · `requireSuperAdmin` · `requireViewPerson` · `requireSelf` (เขียนได้เฉพาะเจ้าของ เช่น โน้ต) · `personScope` (null = ทุกคน / อีเมลตัวเอง) · `PeopleAccessError` (401/403) — ไม่ดูตำแหน่ง ดังนั้น Admin และ admin_office ไม่ได้สิทธิ์เพิ่ม
- `src/lib/roles.ts`: เมนู "ทีม" (หน้าบุคคล `/people` · หน้าที่ของทีม `/raci`) + `TEAM_LIVE` ซ่อนรายการที่เฟสยังไม่ทำ (ตอนนี้ `/raci` ซ่อนและเข้าไม่ได้ จนกว่าเฟส 3)
- `src/app/(app)/people/page.tsx`, `src/app/(app)/people/[id]/page.tsx` (ใหม่, โครงหน้า): Super Admin เห็นรายชื่อทีม · คนอื่นถูกส่งไปหน้าของตัวเอง · เปิดหน้าคนอื่นถูกส่งกลับหน้าของตัวเอง (ตรวจฝั่ง Server)
- `tests/people-guard.test.mts` (ใหม่) + `tests/run-all.sh`

**ผลทดสอบ:** `npm run build` ผ่าน · people-guard 13 รายการผ่าน (ทุก Role × ของตัวเอง/คนอื่น, ไม่ได้ล็อกอิน, อีเมลตัวพิมพ์ใหญ่, เมนูทีม) · ชุดหน่วยทั้งหมดใน run-all ผ่าน · http-integration ส่วน Login/สิทธิ์ผ่าน แต่ล้มที่ "Facebook Page Import" เพราะไม่มีไฟล์ CSV ตัวอย่างใน `tests/fixtures/` (ไฟล์จริงไม่อยู่ใน repo — ไม่เกี่ยวกับงานนี้)

**ตรวจโน้ต To-do ของ Production Calendar (ใช้ในเฟส 5A):** ไม่มีบน main และไม่มีใน branch ใดบน GitHub (ค้นทุก branch) · D1 จริงมีแค่ `PROD_NOTES` (ที่เก็บรหัสระบบ) → เฟส 5A สร้าง `CAL_NOTES` ใหม่ และให้ Production Calendar ใช้ตารางนี้ ไม่มีงานค้างให้ย้าย

**ตารางชื่อเล่น–อีเมล (จาก APP_USERS + PERF_POSITIONS บน D1 จริง 10/12/2026) — ผู้ใช้ยืนยันแล้ว 10/12/2026 · เก็บในโค้ดที่ `src/lib/team-nicknames.ts` (`emailOfNick` / `nickOfEmail`)**
| ชื่อเล่น | อีเมล | Role | ตำแหน่ง |
|---|---|---|---|
| ผู้บริหาร (ปาร์ค) | jsuparkit@gmail.com ("Initial Admin") | super_admin | – |
| ต้นสัก | tonsak.surinnayoo@gmail.com | production | production |
| คเชน | kachen.surinnayoo@gmail.com (Shane) | production | production |
| ออฟ | anusid.buriramnayoo@gmail.com (Aof) | production | production |
| น้อง | jurawansrinual@gmail.com (Nong) | production | production |
| บุ๋มบิ๋ม | peerasudanayoo@gmail.com (Bumbim) | admin (ผู้ใช้ปรับจาก super_admin 10/12/2026) | admin_office |
| พิม | chnikarnpim.buriramnayoo@gmail.com | ae | sale_developer, production |
| นุ๊กนิก | nooknick.nayoo@gmail.com | ae | ae_sell |
| จ๋า | porntip.buriramnayoo@gmail.com (Jar) | ae | ae_buy |
| Minta | hatailuk.surinnayoo@gmail.com | ae | sale_home_builder |
| กิว | changyom.work@gmail.com | marketing | (ไม่มี — นักศึกษาฝึกงาน ไม่ต้องมี KPI) |

**ตัดสินใจแล้ว:** Bumbim ปรับเป็น Admin แล้ว (ตรวจใน D1 จริง) · ผู้บริหาร = jsuparkit@gmail.com · Deer (khonkaennayoo004@gmail.com) ปรับเป็น Observer แล้ว → super_admin เหลือคนเดียวคือผู้บริหาร
- ไฟล์เพิ่ม: `src/lib/team-nicknames.ts` + เทสต์ชื่อเล่นใน `tests/people-guard.test.mts` (รวม 13 รายการ)


---

## ระบบทีม เฟส 1: หน้าบุคคล + 1:1 รายเดือน (10/12/2026)

**ตารางใหม่บน D1** (`src/lib/one-on-one-schema.ts` · เพิ่มใน `NATIVE_TABS` และ `NATIVE_DEFS`): `ONE_ON_ONES` · `ONE_ON_ONE_TOPICS` · `ONE_ON_ONE_AGREEMENTS` ตามคอลัมน์ในสเปก

**ไฟล์ใหม่**
- `src/lib/one-on-one.ts` — ฟังก์ชันล้วน: ตรวจฟอร์ม · snapshot KPI (ไฮไลต์หลุดเป้า) · งานค้าง · ข้อตกลงค้าง · แผนแจ้งเตือนรายวัน · ซ่อนเนื้อหา draft จากเจ้าตัว
- `src/lib/one-on-one-service.ts` — ทุกฟังก์ชันตรวจ `people-guard` ก่อนอ่านข้อมูล · `writeAudit` ทุกการแก้
- `src/app/api/people/one-on-one/route.ts` — GET (ภาพรวม / ไทม์ไลน์ / บันทึกรายเดือน) · POST action: create · save · finish · topic · topic_discussed · agreement_status
- `src/app/api/cron/team-daily/route.ts` — cron รายวัน (ยืนยันด้วย x-cron-key)
- `src/components/TeamOverview.tsx` (หน้า /people) · `src/components/OneOnOne.tsx` (แท็บ 1:1)
- `tests/one-on-one.test.mts` (15 รายการ)

**ไฟล์ที่แก้**
- `src/app/(app)/people/page.tsx`, `src/app/(app)/people/[id]/page.tsx` — ใช้คอมโพเนนต์ใหม่ · แท็บที่เฟสยังไม่ทำซ่อน
- `src/lib/perf-admin.ts` + `src/lib/admin-follow-service.ts` — ข้อตกลงที่แชร์ขึ้นหน้างานต้องตาม (กติกาเดียวกับงานจากประชุม: เลยกำหนดแล้วยังไม่เสร็จ) · `teamFollowOf()` สำหรับงานค้างใน 1:1
- `src/lib/notify.ts` (ชนิดแจ้งเตือน one_on_one) · `src/lib/d1-groups.ts` · `src/lib/content.ts`
- `worker.ts` + `wrangler.jsonc` — เพิ่ม cron `0 1 * * *` (ทุกวัน 08:00 น. ไทย) → `/api/cron/team-daily` · cron เดิมวันที่ 1 ยังเรียก meta-sync
- `tests/security.test.mts` (สิทธิ์ route ใหม่) · `tests/integration/run.mjs` (HTTP: 403 / redirect) · `tests/run-all.sh`

**การทำงาน**
- ผู้บริหารเปิดบันทึกเดือนไหนก็ได้ (เดือนละ 1 ฉบับ — ซ้ำ = 409) · ฉบับร่างเห็นข้อมูลสด: KPI เดือนก่อนทุกตำแหน่ง (ตัวคำนวณเดียวกับหน้าประสิทธิภาพรายคน) · งานจากประชุมที่ยังไม่เสร็จ + งานต้องตามที่เลยกำหนด · ข้อตกลงค้างจาก 1:1 ก่อน · หัวข้อที่พนักงานเพิ่ม
- ฟอร์มเรียง 5 ขั้นตาม 15 นาที · บันทึกร่างอัตโนมัติหลังหยุดพิมพ์ 1.5 วินาที · "บันทึกเสร็จ" เก็บ KPI + งานค้างเป็น snapshot แล้วแจ้งเจ้าตัว · แก้ฉบับที่เสร็จแล้วได้ (กดบันทึกเอง) snapshot ไม่เปลี่ยน
- พนักงาน: เห็นไทม์ไลน์ของตัวเอง · ฉบับร่างเห็นแค่ "กำลังบันทึก" (ไม่เห็นเนื้อหาจนกว่าจะเสร็จ) · เพิ่มหัวข้อ · ติ๊กข้อตกลงของตัวเองว่าเสร็จ/ยังไม่เสร็จ (ยกเลิกข้อตกลงไม่ได้)
- cron 08:00: วันที่ 1 แจ้งทุกคนว่าเพิ่มหัวข้อได้ · วันที่ 7 แจ้งผู้บริหารรายชื่อคนที่ยังไม่ได้คุย · ทุกวัน ข้อตกลงที่ครบกำหนดอีก 3 วัน แจ้งเจ้าตัว
- คนที่มี 1:1 = ผู้ใช้ที่ใช้งานอยู่ ยกเว้น Super Admin และ Observer
- ข้อ "ข้อ JD ที่ยังไม่ผ่าน" ยังไม่แสดง (เปิดในเฟส 2) · คอลัมน์ JD ในหน้า /people แสดง "–"

**ผลทดสอบ:** `npm run build` ผ่าน · one-on-one 15 · people-guard 13 · security 14 · ชุดอื่นใน run-all ผ่านทั้งหมด (451 รายการ) · HTTP: Admin / AE / Production / Observer → 403 และถูกพาไปหน้าของตัวเอง · ส่วน Facebook import ของ http-integration ยังข้ามเพราะไม่มีไฟล์ตัวอย่างใน repo
**ยังไม่ได้ตรวจ:** หน้าตาบนเบราว์เซอร์/มือถือจริง (เซิร์ฟเวอร์ทดสอบไม่มี D1) — ตรวจบนเว็บจริงหลัง deploy

**ข้อจำกัด / ข้อสังเกต**
- ข้อตกลงที่แชร์ขึ้นหน้างานต้องตามเฉพาะเมื่อเลยกำหนดแล้วยังไม่เสร็จ (กติกาเดียวกับงานจากประชุม) และยังไม่นับในคะแนน admin_office.team_follow
- กันสร้างซ้ำด้วยรหัส `oo:<เดือน>:<อีเมล>` + ตรวจก่อนบันทึก (ทีม 10 คน คนบันทึกคนเดียว — ไม่มี unique index ระดับฐานข้อมูล)


---

## ระบบทีม เฟส 2: เช็กลิสต์ JD รายตำแหน่ง (10/12/2026)

**ตารางใหม่บน D1** (`src/lib/jd-schema.ts`): `JD_TEMPLATES` · `JD_ITEMS` · `JD_ASSIGNMENTS` · `JD_PROGRESS` ตามสเปก + **`JD_ITEMS.prev_item_id`** (เพิ่มท้ายตาราง) ชี้ข้อใหม่กลับไปข้อเดิมเมื่อแก้ข้อที่ประเมินแล้ว

**ไฟล์ใหม่**
- `src/lib/jd.ts` — ฟังก์ชันล้วน: `parseImport` (# = section · `- [ ]` / `- [x]` / `*` / `1.` / ข้อความเปล่า) · baseline ค่าเริ่มต้น = section ที่ขึ้นต้นด้วย A / กลุ่ม A / มีคำว่า baseline หรือ พื้นฐาน · `progressOf` (ข้อที่ไม่มีผลของตัวเองใช้ผลของข้อฉบับก่อนตาม prev_item_id) · `monthsLeft` · ข้อมูลตั้งต้น 10 JD / 12 การผูก
- `src/lib/jd-service.ts` — ทุกฟังก์ชันตรวจ people-guard · `writeAudit` ทุกการแก้ · แจ้งเตือน (ส่งหลักฐาน → Super Admin · ประเมิน → พนักงาน)
- `src/app/api/jd/route.ts` (Super Admin) · `src/app/api/people/jd/route.ts` (รายคน)
- `src/app/(app)/settings/jd/page.tsx` + `src/components/JdSettings.tsx` · `src/components/JdTab.tsx` · `src/components/PersonTabs.tsx`
- `tests/jd.test.mts` (12 รายการ)

**ไฟล์ที่แก้:** `roles.ts` (เมนู ตั้งค่า → เช็กลิสต์ JD = Super Admin) · `one-on-one-service.ts` (ข้อ JD ที่ยังไม่ผ่านใน 1:1 · % JD ในหน้า /people) · `OneOnOne.tsx` (ประเมิน JD ระหว่าง 1:1 · ติ๊ก/ประเมินระหว่างแก้ฟอร์มไม่ทับสิ่งที่กำลังพิมพ์) · `people/[id]/page.tsx` (แท็บ 1:1 / เช็กลิสต์ JD) · `notify.ts` · `d1-groups.ts` · `content.ts` · `tests/security.test.mts` · `tests/integration/run.mjs` · `tests/run-all.sh`

**กติกา version:** แก้ข้อความ/section/baseline ของข้อที่มีคนส่งหลักฐานหรือถูกประเมินแล้ว → สร้างข้อใหม่ (ข้อเดิม active = n ไม่ถูกแก้) + JD ขึ้นฉบับ · ผลเดิมยังนับ และแสดง "ประเมินจากข้อความเดิม" · ข้อที่ยังไม่มีใครแตะ แก้ในที่เดิม · เอาข้อออก = ปิดใช้ ไม่ลบแถว · นำเข้าเพิ่มหลังมีการประเมิน = ขึ้นฉบับ

**ข้อมูลตั้งต้น:** ปุ่ม "สร้างข้อมูลตั้งต้น" ในหน้า ตั้งค่า → เช็กลิสต์ JD (ทำซ้ำได้ ข้ามที่มีแล้ว) — เดือนเป้าหมายเก็บเป็น ค.ศ. (2570-06 = 2027-06)

**ผลทดสอบ:** `npm run build` ผ่าน · jd 12 · one-on-one 15 · security 14 · run-all ผ่านทั้งหมด (463) · HTTP: Admin / AE / Production / Observer → 403 ทั้งตั้งค่า JD, JD ของคนอื่น และการประเมิน · ยังไม่ได้ตรวจหน้าตาบนเบราว์เซอร์/มือถือ


---

## ระบบทีม เฟส 3: หน้าที่ของทีม (RACI) (10/12/2026)

**ตารางใหม่บน D1** (`src/lib/raci-schema.ts`): `RACI_TASKS` · `RACI_CELLS` (คีย์ไม่ซ้ำ task_id + user_email — บันทึกแบบแทนทั้งแถวของงานในทรานแซกชันเดียว) · `RACI_LOG`

**ไฟล์ใหม่**
- `src/lib/raci.ts` — CSV ตั้งต้น (25 งาน ตามที่ผู้ใช้ยืนยัน) · ลิงก์หน้าที่ใช้ทำงาน (ใส่เท่าที่หาหน้าตรงได้) · วนรหัส · คำเตือนไม่มี R / A ≠ 1
- `src/lib/raci-service.ts` — โหลดครั้งแรกใส่ข้อมูลตั้งต้นเอง (รหัสงานคงที่ raci-seed-01… กันซ้ำ) · แก้ = Super Admin · log + audit ทุกการเปลี่ยน · `dutiesOf()` งานที่เป็น R / A
- `src/app/api/raci/route.ts` (GET ทุก Role · POST Super Admin) · `src/app/(app)/raci/page.tsx` · `src/components/RaciBoard.tsx` (ตาราง · ประวัติ · DutyTab · DutyList)
- `tests/raci.test.mts` (9 รายการ)

**ไฟล์ที่แก้:** `roles.ts` (เปิดเมนู ทีม → หน้าที่ของทีม) · `PersonTabs.tsx` (แท็บ หน้าที่) · `staff-performance/page.tsx` (กล่อง "หน้าที่ของคุณ") · `d1-groups.ts` · `content.ts` · `tests/security.test.mts` · `tests/integration/run.mjs` · `tests/run-all.sh`

**การทำงาน**
- คอลัมน์ = ผู้ใช้ที่ใช้งานอยู่ เรียงตามตารางชื่อเล่น (ผู้บริหารก่อน) หัวคอลัมน์ชื่อเล่น + ตำแหน่ง · Observer ที่ไม่มีรหัสไม่เป็นคอลัมน์ · ผู้ใช้ที่ปิดใช้งานไม่เป็นคอลัมน์ แต่รหัสและประวัติยังอยู่
- "ของฉัน" จำค่าในเบราว์เซอร์ · ชื่องานกดไปหน้าที่ใช้ทำงาน · ชื่องานค้างซ้ายสุดเมื่อเลื่อนแนวนอน
- Super Admin: กดช่องวนรหัส ว่าง → R → A → C → I → ว่าง หรือเลือก "ใส่ R / A / C / I / R/A / ลบรหัส" แล้วกดช่อง · เลือกวันที่มีผลได้ · ทุกการเปลี่ยนอยู่ในแท็บประวัติ
- ข้อมูลตั้งต้นไม่มีคำเตือน (ทุกแถวมี R และ A คนเดียว)

**ผลทดสอบ:** `npm run build` ผ่าน · raci 9 · run-all ผ่านทั้งหมด (472) · HTTP: ทุก Role เปิด /raci ได้ · Admin / AE / Production แก้ → 403 · ภาพหน้าจอ (ข้อมูล API จำลอง): /raci มือถือ 390px เลื่อนแนวนอนได้ ชื่องานค้างซ้าย · เดสก์ท็อปสีครบทุกรหัส · หน้าบุคคล 1:1 / JD บนมือถือแสดงครบ


---

## ระบบทีม เฟส 5A: ปฏิทินบริษัท (10/12/2026)

**ตารางใหม่บน D1** (`src/lib/calendar-schema.ts`): `CAL_EVENTS` · `CAL_ATTENDEES` · `CAL_NOTES` ตามสเปก + ต่อท้าย: `CAL_EVENTS.remind_minutes` · `CAL_ATTENDEES.remind_morning_at / remind_before_at` (กันเตือนซ้ำแยก 2 แบบ · notified_at = เวลาที่แจ้งว่าถูกแท็ก) · `CAL_NOTES.reminded_at`

**ไฟล์ใหม่**
- `src/lib/calendar.ts` — ฟังก์ชันล้วน: event_id base32hex 26 ตัว · ตรวจฟอร์มนัด/โน้ต · แตกกลุ่ม (ทุกคน / ทีม Production / ทีมขาย จาก PERF_POSITIONS) · คำนวณเตือนก่อนนัด · กรองตามสิทธิ์และมุมมอง
- `src/lib/calendar-service.ts` — รวม 6 ชั้นข้อมูล (นัด · การ์ด Content จาก getBoard · งานจากประชุม · นัดลูกค้า LEADS/DEVELOPERS next_follow_up_at · 1:1 · โน้ต) · สร้าง/แก้/ยกเลิกนัด + แจ้งเตือน · โน้ตเจ้าของเท่านั้น · cron เตือน
- `src/app/api/calendar/route.ts` · `src/app/api/cron/calendar/route.ts` (ทุก 15 นาที · x-cron-key)
- `src/app/(app)/calendar/page.tsx` · `src/components/CompanyCalendar.tsx` (ปฏิทิน · ฟอร์มนัด · โน้ต · รายละเอียดนัด · `useCalendarExtras` สำหรับ Production Calendar)
- `tests/calendar.test.mts` (13 รายการ)

**ไฟล์ที่แก้:** `roles.ts` (ระบบ "ปฏิทิน" ในแถบบนสุด ข้าง Production + เมนู /calendar) · `Sidebar.tsx` (ไอคอน) · `(app)/page.tsx` (การ์ดระบบหน้าแรก) · `ContentCalendar.tsx` + `ContentBoard.tsx` (โน้ต To-do + "แสดงนัดหมาย") · `notify.ts` (ชนิด calendar) · `worker.ts` + `wrangler.jsonc` (cron `*/15 * * * *`) · `d1-groups.ts` · `content.ts` · `tests/security.test.mts` · `tests/integration/run.mjs` · `tests/run-all.sh`

**การทำงาน**
- ปฏิทินรวม / ของฉัน (จำในเบราว์เซอร์) · เปิดปิดชั้น + "งานที่เสร็จแล้ว" · เดือน / สัปดาห์ / รายการ (มือถือเริ่มที่รายการ) · Super Admin "ดูของ" ทีละคน
- กด ＋ → นัดหมาย หรือ โน้ต · ฟอร์มนัดตามสเปก (ประเภท · ทั้งวัน/เวลา · สถานที่ · รายละเอียด · ใครต้องเข้า + ปุ่มกลุ่ม · ใครเห็น · ลิงก์ประชุม + meet.new · เตือนก่อนเริ่ม)
- แจ้งเตือนกระดิ่ง: ถูกแท็ก · เปลี่ยนวันเวลา/สถานที่/ลิงก์ · ยกเลิก · ถูกเอาออก (แนบลิงก์ประชุม) · 08:00 ของวันนัด · ก่อนเริ่มตามที่ตั้ง (ค่าเริ่มต้น 1 ชม.) · โน้ตที่ตั้งเวลาเตือน · เลื่อนนัด = เตือนใหม่
- ยกเลิกนัด = ขีดฆ่า ไม่ลบ · นัด "เฉพาะคนที่ถูกแท็ก" คนอื่นไม่เห็นทั้งปฏิทินและ API
- Production Calendar: ปุ่ม "📝 โน้ต" + ไอคอน 📝 ในช่องวัน · "แสดงนัดหมาย" (นัดที่ถูกแท็ก) · โน้ตใช้ตาราง CAL_NOTES เดียวกัน (source = production) ไม่เกิดข้อมูลซ้ำ
- **ยังไม่ทำ (ผู้ใช้จะทำเอง):** ชั้น "อีเวนต์บริษัท" จากหน้าจัดการอีเวนต์ในบัญชี — หน้านั้นเก็บแค่ชื่อ ไม่มีวันที่ · ตอนนี้สร้างนัดประเภท "อีเวนต์บริษัท" ในปฏิทินได้

**ผลทดสอบ:** `npm run build` ผ่าน · calendar 13 · run-all ผ่านทั้งหมด (485) · HTTP: ทุก Role เปิด /calendar ได้ · Observer สร้างนัด/โน้ต 403 · ไม่ล็อกอิน 401 · ภาพหน้าจอ (ข้อมูล API จำลอง): เดสก์ท็อปเดือน · มือถือรายการ · ฟอร์มนัดบนมือถือ


### เพิ่มเติม: ชั้น "อีเวนต์บริษัท" ในปฏิทิน (10/12/2026 · ผู้ใช้เลือกทาง 1)
- ตั้งค่า → ตั้งค่าระบบ → อีเวนต์: ปุ่ม "📅 วันจัดงาน" ต่อรายการ (วันเริ่ม–จบ + สถานที่) · ล้างวันเริ่ม = เอาออกจากปฏิทิน
- เก็บใน APP_CONFIG คีย์ใหม่ `account_event_details` = JSON { ชื่อ: { start, end, location } } — ไม่เปลี่ยนรูปแบบ `account_events` เดิม (ระบบบัญชี / ตัวชี้วัด / ค่าคอม อ่านชื่อเหมือนเดิม)
- เอาชื่อออกจากรายการ = ไม่ขึ้นในปฏิทิน (วันจัดงานยังเก็บไว้ ใส่ชื่อกลับ = วันเดิมกลับมา)
- ปฏิทินบริษัท: ชั้น "🎪 อีเวนต์บริษัท" (สีแดงอมชมพู) · ทุกคนเห็น ทั้งปฏิทินรวมและของฉัน · กดแล้วเห็นวันและสถานที่
- ไฟล์: `src/lib/account-service.ts` (`saveEventDetail`, `companyEvents`) · `src/app/api/account/events/route.ts` (PUT body `{ detail }`) · `src/components/EventsManager.tsx` · `src/lib/calendar.ts` · `src/lib/calendar-service.ts` · `src/components/CompanyCalendar.tsx` · `settings/page.tsx` · เทสต์ใน `tests/calendar.test.mts` (14 รายการ)


---

## ระบบทีม เฟส 4: คะแนนพิชชิ่ง (10/12/2026)

**ตารางใหม่บน D1** (`src/lib/pitch-schema.ts`): `PITCH_ROUNDS` · `PITCH_ENTRIES` · `PITCH_SCORES` ตามสเปก · คอมเมนต์รวมของผู้เสนอเก็บเป็นแถว criterion_key = `_comment` (score ว่าง)

**ไฟล์ใหม่**
- `src/lib/pitch.ts` — เกณฑ์ตั้งต้น 25/25/20/20/10 · ตรวจน้ำหนักรวม = 100 · คะแนนถ่วงน้ำหนักสเกล 100 = Σ(คะแนน ÷ 5 × น้ำหนัก) (ต้องครบทุกเกณฑ์) · คะแนนรวมตัดสิน = พิชชิ่ง 30% + ผลงาน 70% (ผลงานเกิน 100 ตัดที่ 100) · baseline ไม่ผ่าน / ไม่ผูก JD / ขาดข้อมูล = ไม่คำนวณ
- `src/lib/pitch-service.ts` — Super Admin: รอบ / ผู้เสนอ / ให้คะแนน / ปิดรอบ / สรุปตัดสิน · ผู้เสนอ: เฉพาะรอบที่ปิดแล้วของตัวเอง · ปิดรอบแล้ว = LOCKED · แจ้งผู้เสนอเมื่อถูกเลือกและเมื่อปิดรอบ · audit ทุกการให้คะแนน
- `src/app/api/pitch/route.ts` (Super Admin) · `src/app/api/people/pitch/route.ts` (รายคน)
- `src/app/(app)/pitching/page.tsx` · `src/app/(app)/pitching/decision/page.tsx` · `src/components/Pitching.tsx` (จัดการรอบ · ให้คะแนน · สรุปตัดสิน · แท็บในหน้าบุคคล)
- `tests/pitch.test.mts` (10 รายการ รวมตัวอย่างคำนวณมือ 83 / 65 / 71 และ 73.9)

**ไฟล์ที่แก้:** `roles.ts` (เมนู ทีม → พิชชิ่ง · สรุปตัดสิน = Super Admin) · `PersonTabs.tsx` (แท็บ คะแนนพิชชิ่ง) · `notify.ts` · `d1-groups.ts` · `content.ts` · `tests/security.test.mts` · `tests/people-guard.test.mts` · `tests/integration/run.mjs` · `tests/run-all.sh`

**กติกาเพิ่มเติม (ตัดสินใจเอง):** ปิดรอบได้เมื่อทุกคนได้คะแนนครบทุกเกณฑ์ · เริ่มให้คะแนนแล้วเปลี่ยนเกณฑ์ไม่ได้ และเอาผู้เสนอที่มีคะแนนออกไม่ได้ · ปิดแล้วเปิดใหม่ไม่ได้ · สรุปตัดสิน: ผู้เข้าชิง = ผู้เสนอในรอบที่ปิดแล้ว · JD baseline = JD เลื่อนตำแหน่งที่เลือก (ค่าเริ่มต้น = JD ที่ผู้เข้าชิงถูกผูกมากที่สุด) · ผลงาน = overall รายเดือนจากหน้าประสิทธิภาพรายคน (ค่าเริ่มต้น ม.ค.–พ.ค. 2570 เปลี่ยนได้)

**ผลทดสอบ:** `npm run build` ผ่าน · pitch 10 · run-all ผ่านทั้งหมด (496) · HTTP: คนที่ไม่ใช่ Super Admin → 403 ทุก API ของพิชชิ่ง และเปิด /pitching ไม่ได้ · ภาพหน้าจอ (ข้อมูล API จำลอง): ให้คะแนนบนมือถือ · สรุปตัดสินบนเดสก์ท็อป


---

## ระบบทีม เฟส 5B: Google Calendar + ลิงก์ Meet จากอีเมลบริษัท (10/12/2026)

**ไฟล์ใหม่**
- `src/lib/gcal.ts` — OAuth refresh token → access token (แคชในหน่วยความจำจนเหลือ 60 วินาที) · `insertEvent` (409 = มีแล้ว → แก้แทน) · `patchEvent` (sendUpdates=all · ไม่พบ = สร้างใหม่) · `cancelEvent` (status cancelled) · conferenceDataVersion=1 · guestsCanModify=false · Asia/Bangkok · ทั้งวัน: วันจบ +1 ตามแบบ Google · ข้อความ error ไม่มี token
- `tests/gcal.test.mts` (8 รายการ · mock fetch ของ Google)

**ไฟล์ที่แก้**
- `src/lib/env.ts` — `env.gcal` (GCAL_CLIENT_ID / GCAL_CLIENT_SECRET / GCAL_REFRESH_TOKEN · ไม่ครบ = null)
- `src/lib/calendar.ts` — ฟอร์มนัดรับ `invite_google` และ `online` (ติ๊กออนไลน์ = ส่งเชิญด้วย)
- `src/lib/calendar-service.ts` — ซิงก์ Google หลังบันทึกนัด ก่อนแจ้งเตือน (แนบลิงก์ Meet ในกระดิ่ง) · ยกเลิกนัด / เลิกติ๊ก = ยกเลิกใน Google · `retryGoogle` (ปุ่มลองใหม่ · คนสร้าง/Super Admin) · `retryFailedGoogle` (cron · ≤ 20 นัดต่อรอบ · นัดที่จบเกิน 1 วันไม่ลอง) · ฟีดส่ง `gcalEnabled`
- `src/app/api/calendar/route.ts` (action `event_gcal_retry`) · `src/app/api/cron/calendar/route.ts` (ลองซ้ำทุก 15 นาที)
- `src/components/CompanyCalendar.tsx` — ช่องติ๊ก "ส่งเชิญเข้า Google Calendar" / "ออนไลน์ (Google Meet)" (ซ่อนเมื่อไม่มี Secret) · ป้าย "ยังไม่ได้ส่งเชิญ" + ปุ่มลองใหม่ · "✓ ส่งเชิญจากอีเมลบริษัทแล้ว"
- `SETUP.md` — ขั้นตอนตั้งค่าบัญชี calendar@ · Cloud project · OAuth Internal · OAuth Playground · Secret 3 ค่า · ทดสอบ · แก้ปัญหา

**สถานะ gcal_sync:** off (ไม่ส่งเชิญ / ไม่มี Secret) · pending (กำลังส่ง — ค้างเกิน 10 นาที cron ลองซ้ำ) · ok · failed

**ผลทดสอบ:** `npm run build` ผ่าน · gcal 8 · run-all ผ่านทั้งหมด (504) · ยังไม่ได้ทดสอบกับ Google จริง (รอผู้ใช้ใส่ Secret แล้วทำข้อ 7 ใน SETUP.md)
- เพิ่ม (10/12/2026): หน้าสาธารณะ `/terms` (เงื่อนไขการใช้งาน) + อัปเดต `/privacy` เรื่องสิทธิ์ calendar.events ของบัญชีปฏิทินบริษัท · ลิงก์ Terms ในหน้า login · ใช้กรอก Branding ของ OAuth consent screen เพื่อ Publish app กรณีใช้ Gmail ธรรมดา · HTTP: /privacy, /terms เปิดได้โดยไม่ล็อกอิน


---

## ระบบทีม เฟส 5C: รับนัดจาก LILY (10/12/2026)

**ไฟล์ใหม่**
- `src/lib/calendar-external.ts` — ตรวจคีย์ `x-nayoo-key` = Secret `NAYOO_CAL_KEY` (เทียบ hash เวลาคงที่ · ไม่ตั้ง/สั้นกว่า 24 ตัว = ปิด) · event_id = base32hex ของ SHA-256(`lily:` + request_id) → ส่งซ้ำได้นัดเดิม · จับคู่ชื่อเล่น (team-nicknames) / อีเมล / display_name / กลุ่ม (รวมคำพ้อง ทีมคอนเท้น → ทีม Production, ทั้งทีม → ทุกคน) · แปลงเวลา ISO มีโซน → เวลาไทย · GET รายวัน (ไม่รวมนัดยกเลิก · นัดเฉพาะคนที่ถูกแท็กแสดงเมื่อ `for` เกี่ยวข้อง) · audit ทั้งสร้างและอ่าน
- `src/app/api/calendar/events/external/route.ts` — POST / GET (ไม่ใช้คุกกี้ล็อกอิน)
- `tests/lily-external.test.mts` (7 รายการ)

**ไฟล์ที่แก้:** `calendar-service.ts` (`saveEvent` รับ opts: eventId / link_type="lily" / link_id=request_id) · `tests/security.test.mts` (ตรวจว่าทั้ง GET/POST เช็กคีย์ก่อน) · `tests/integration/run.mjs` (ไม่มีคีย์ = 401 แม้มีคุกกี้ Super Admin) · `tests/run-all.sh` · `SETUP.md` (ตั้งคีย์ + สเปก API)

**ใช้ service เดียวกับฟอร์ม:** แจ้งเตือนกระดิ่ง (ถูกแท็ก) · Google Calendar/Meet ตามเฟส 5B (ถ้าตั้งค่าแล้ว) · ผู้สร้างนัด = `created_by_email` (ต้องเป็นผู้ใช้ที่ใช้งานอยู่ ไม่ใช่ Observer)

**ผลทดสอบ:** `npm run build` ผ่าน · lily-external 7 · run-all ผ่านทั้งหมด (511) · HTTP: ไม่มีคีย์ = 401 แม้มีคุกกี้ล็อกอิน

## ระบบทีม เฟส 6: ปิดงาน — เอกสาร · คู่มือในระบบ · ทดสอบสิทธิ์ครบชุด (10/12/2026)
- **คู่มือในระบบ:** `src/lib/guides/manual.ts` เพิ่มคู่มือ `team` (ทีมและปฏิทิน) 6 หัวข้อ: หน้าบุคคล · 1:1 รายเดือน · เช็กลิสต์ JD · หน้าที่ของทีม (RACI) · พิชชิ่งและสรุปตัดสิน · ปฏิทินบริษัท (รวม Google Calendar / โน้ต / อีเวนต์บริษัท / LILY) · หน้าใหม่ `/calendar/manual` (ทุก Role) · เมนู "คู่มือทีมและปฏิทิน" ในระบบปฏิทิน
- **เอกสาร:** `HANDOVER.md` หัวข้อ 9 (หลักสิทธิ์ · ตารางใหม่ทุกตาราง · ไฟล์แต่ละเฟส · วิธีใช้ · cron · secret · ข้อจำกัด) · `OPERATIONS.md` หัวข้อ "ระบบทีม: งานประจำ" (รอบเดือน 1:1 · cron ที่ต้องมี · แก้ปัญหา Google Calendar · คีย์ LILY · พนักงานลาออก) + การหมุนเวียนคีย์ GCAL_* / NAYOO_CAL_KEY · `SETUP.md` หัวข้อ 6 รายการ secret ใหม่ (ไม่บังคับ)
- **ทดสอบสิทธิ์ครบชุด:** `tests/team-permissions.test.mts` — 5 Role (admin ที่มีตำแหน่ง admin_office · ae · marketing · production · observer) × 27 ฟังก์ชันข้อมูลรายคนของคนอื่น (1:1 อ่าน/สร้าง/แก้/หัวข้อ/ข้อตกลง · JD อ่าน/ตั้งค่า/ผูก/ส่งหลักฐาน/ประเมิน · พิชชิ่ง อ่าน/รอบ/ให้คะแนน/ปิด/สรุปตัดสิน · โน้ต แก้/ติ๊ก/ลบ · นัดเฉพาะคนที่ถูกแท็ก อ่าน/แก้/ยกเลิก · RACI แก้) = **135 กรณี ถูกปฏิเสธทั้งหมด** · ปฏิทินและโน้ตของแต่ละ Role ไม่มีข้อมูลของคนอื่นหลุด · เจ้าตัวและ Super Admin อ่านได้ · ฝั่ง HTTP (`tests/integration/run.mjs`) ผ่านเหมือนเดิม
- **ผล:** `npm run build` ผ่าน · `tests/run-all.sh` ✓ 519 (ข้อเดียวที่ไม่ผ่านคือไฟล์ตัวอย่าง CSV ใน `tests/fixtures/` ที่ไม่มีใน repo — เป็นมาก่อน ไม่เกี่ยวกับระบบทีม)
- **ไม่แตะ:** ตาราง / API / หน้าเดิม (เพิ่มเฉพาะคู่มือ หน้า และเทสต์)

### เพิ่มเติม: หน้า ข้อมูลบริษัท (10/12/2026 · ผู้ใช้ขอ)
- ย้าย อีเวนต์ (เอกสารบัญชี) + วันจัดอีเวนต์บริษัท · วันหยุดบริษัท · สิ่งที่รอจากลูกค้า ไปรวมที่ ตั้งค่า → ข้อมูลบริษัท (`/settings/company`) · Super Admin และ Admin แก้ได้ · Role อื่นเปิดไม่ได้ (403 / ถูกพาออก)
- API ใหม่ `/api/settings/company` (Admin ขึ้นไป) ใช้ฟังก์ชันเดิม `addHoliday` / `deleteHoliday` / `saveWaitKinds` (+ `getCompanySettings`) · ไม่เปลี่ยนตารางหรือข้อมูล · audit เหมือนเดิม
- หน้า ตั้งค่าระบบ / ตั้งเป้าประสิทธิภาพรายคน เอาส่วนเหล่านั้นออก เหลือข้อความชี้ไปหน้าใหม่ · คู่มือในระบบและ HANDOVER / OPERATIONS อัปเดตตาม
- ทดสอบ: security (เมนู + สิทธิ์ API) · HTTP: Admin เปิดหน้า/แก้วันหยุด/สิ่งที่รอ/อีเวนต์/วันจัดงานได้ · AE / Production / Observer / Marketing → 403 · run-all ✓ 520

## จัดเมนูใหม่ (10/12/2026 · ผู้ใช้ขอ)
- **งาน Admin** (ใหม่ · ทุกระบบ): ข้อมูลบริษัท · งานต้องตาม · บันทึกประชุม · นำเข้า CSV · ส่งออกข้อมูล (นำเข้า/ส่งออก เดิมอยู่เฉพาะ Dashboard)
- **ทีม**: + ประสิทธิภาพรายคน · ค่าคอม · ตั้งเป้าประสิทธิภาพรายคน · เช็กลิสต์ JD (ย้ายจาก ตั้งค่า)
- **ตั้งค่า**: เหลือ ตั้งค่าระบบ · เป้าหมายรายเดือน · คู่มือนำเข้าข้อมูล (รวม คำอธิบายตัวเลข ไว้ท้ายหน้า · `/settings/metrics` พาไปหน้าคู่มือ หน้าหัวข้อย่อยเปิดได้เหมือนเดิม ผ่าน `HIDDEN` ใน canAccess)
- **Production note**: อยู่ใต้ งาน Production เฉพาะระบบ Production
- **Sidebar**: หัวข้อที่มีเมนูย่อย (งาน Admin · ทีม · ตั้งค่า) กดเพื่อเปิด/ปิด · เปิดเองเมื่ออยู่ในหน้าของหัวข้อนั้น · "ตั้งค่าระบบ" ไฮไลต์เฉพาะ /settings ตรงพอดี
- URL ทุกหน้าเหมือนเดิม · สิทธิ์เหมือนเดิม · ข้อความในคู่มือ/หน้าจอที่อ้างเมนูเดิมแก้ตามแล้ว
- ทดสอบ: security (เมนูของแต่ละ Role/ระบบ + คำอธิบายตัวเลขยังเปิดได้) · people-guard · HTTP · run-all ✓ 520
## ระบบทีม เฟส L: LILY สั่งนัดทีม (repo Prapelle/lily, branch `phase-l` · 10/12/2026)
- LILY: `team-appt.js` — `นัดทีม …` → AI ร่าง → `ยืนยันนัดทีม` → POST `/api/calendar/events/external` (คีย์ใน header · request_id คงที่ต่อร่าง · created_by_email = OWNER_EMAIL) · `นัดทีมวันนี้/พรุ่งนี้` → GET · สรุปเช้ามีบล็อก "นัดทีมวันนี้" · `สถานะ` ตรวจคีย์ · ไม่ตั้งคีย์ = ปิดเงียบ ๆ
- ทดสอบ: lily `tests/team-appt.test.mjs` (10 รายการ) + ทดสอบสัญญา API กับ route handler จริงของแดชบอร์ด (สร้างนัด → ขึ้นปฏิทินของคนที่ถูกแท็ก + แจ้งเตือน → นัดทีมพรุ่งนี้แสดงถูก) ผ่าน
- แดชบอร์ดไม่ต้องแก้โค้ด (ใช้ API เฟส 5C)

## ตรวจรอบ 11/12/2026: บัค · สเปก · ความเร็ว (ผู้ใช้ขอ)
- **บัค RACI ซ้ำ:** D1 จริงมี RACI_TASKS 50 แถว (ซ้ำ 25 · ห่างกัน 70 ms) และช่องซ้ำ 112 — เปิดหน้าครั้งแรกพร้อมกัน 2 คำขอ ต่างคนต่างใส่ข้อมูลตั้งต้น · แก้: ใส่ข้อมูลตั้งต้นแบบลบรหัสเดิมก่อนในทรานแซกชันเดียว + `load()` ซ่อมแถวซ้ำในฐานข้อมูลเอง (ลบแล้วใส่คืนชุดเดียว · audit `raci_dedupe`) · หน้าเว็บกรองซ้ำอยู่แล้วจึงไม่เห็นผลบนหน้าจอ
- **สเปก "ทุกการแก้ข้อมูลเรียก writeAudit":** เพิ่มที่ saveNote / setNoteDone / deleteNote (ไม่เก็บข้อความโน้ต) · setTopicDiscussed · saveEntry
- **ความเร็ว:** `calendarFeed` เดิมอ่านต่อกันทีละชั้น (ตารางหลัก → อีเวนต์บริษัท → ประชุม → 1:1 → Lead → บอร์ด Production) ~4–7 รอบ · ตอนนี้อ่านตารางทุกชั้นใน batch เดียว และดึงบอร์ด Production / อีเวนต์บริษัทพร้อมกัน → 1–2 รอบ (จำลองหน่วง 30 ms/รอบ: 124 → 35 ms) · หน้าอื่นของระบบทีม 1–2 รอบอยู่แล้ว · เทสต์ใหม่ `tests/team-perf.test.mts` คุมจำนวนคำสั่งและรอบต่อหน้า
- **UI:** ปุ่ม "＋ เพิ่ม" (อีเวนต์) และ "เพิ่มหัวข้อ" (1:1) ไม่ตัดเป็น 2 บรรทัด
- **ตรวจแล้วไม่พบปัญหา:** เปิด 26 หน้าด้วย 3 Role (Super Admin · Admin · Production) ไม่มี error ในเบราว์เซอร์ · สิทธิ์ redirect ถูก · วันที่ใช้เวลาไทยทุกจุด · ตาราง D1 ใหม่ครบ
- **ข้อสังเกต (ไม่ได้แก้):** งานต้องตามอยู่ในเมนู งาน Admin ให้ทุกคนเห็นตามที่เลือก แต่ใช้ได้เฉพาะตำแหน่ง Admin office (คนอื่นเห็นข้อความแจ้ง) · JD / ปฏิทิน / 1:1 / พิชชิ่ง ในฐานข้อมูลจริงยังว่าง (ยังไม่ได้นำเข้า JD และยังไม่มีการใช้งาน)

## แชร์โน้ตปฏิทิน (11/12/2026 · ผู้ใช้ขอ)
- โน้ตเลือก "ใครเห็น" ได้: เฉพาะฉัน (ค่าเริ่มต้น เหมือนเดิม) · คนที่เลือก · ทั้งบริษัท — คอลัมน์ใหม่ต่อท้าย `CAL_NOTES.visibility` / `shared_with` (ระบบเพิ่มคอลัมน์ใน D1 เองเมื่อ deploy) · โน้ตเดิม = เฉพาะฉัน
- คนที่เลือก: เห็นในปฏิทินรวมและ "ของฉัน" (รวม Production Calendar) · ได้แจ้งเตือนเฉพาะตอนถูกเพิ่มเข้าไป · ทั้งบริษัท: ทุกคนเห็น ไม่แจ้งเตือน ไม่นับเป็น "ของฉัน"
- แก้ / ติ๊กเสร็จ / ลบ ได้เฉพาะเจ้าของ (คนที่ถูกแชร์และผู้บริหารอ่านอย่างเดียว) · แชร์ได้เฉพาะผู้ใช้ที่ใช้งานอยู่และไม่ใช่ Observer · เตือนตามเวลายังเตือนเฉพาะเจ้าของ · audit บันทึกว่าแชร์ให้ใคร (ไม่เก็บข้อความ)
- เทสต์: `calendar.test.mts` (แชร์โน้ต) · `team-permissions` เดิมยังผ่าน (โน้ตส่วนตัวคนอื่นไม่เห็น)

## JD: แยกตำแหน่งปัจจุบัน / ตำแหน่งที่รอขึ้น (12/12/2026 · ผู้ใช้ขอ)
- แท็บ เช็กลิสต์ JD: แบ่ง 2 กลุ่ม "ตำแหน่งปัจจุบัน" (kind=current) อยู่บน และ "ตำแหน่งที่รอขึ้น" (kind=promotion) เรียงเดือนเป้าหมายใกล้สุดก่อน (ไม่มีเป้าหมายไว้ท้าย · JD ที่ปิดแล้วไว้ท้ายกลุ่ม) — เดิมเรียงตามชื่อ ปนกัน
- ภาพรวมทีม: % JD แยก "JD ปัจจุบัน X% · รอขึ้น Y%" (`jd_current` / `jd_promotion` · `jd_pct` รวมยังส่งเหมือนเดิม) — เดิมรวมเป็นตัวเดียว ทำให้คนที่ทำ JD ปัจจุบันครบแต่เพิ่งเริ่ม JD ใหม่ดูต่ำ
- ไม่แก้ข้อมูล / ตาราง · เทสต์ `jd.test.mts` (% แยกสองตัว)
