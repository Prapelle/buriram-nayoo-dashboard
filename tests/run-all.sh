#!/usr/bin/env bash
# รันเทสต์ทั้งหมด: bash tests/run-all.sh
# - security: ไม่ต้องมีไฟล์ตัวอย่าง
# - import/dashboard/e2e: ต้องวางไฟล์ CSV ตัวอย่างจริงใน tests/fixtures/ (ดู tests/fixtures/README.md)
# - sales: ใช้ไฟล์ Excel จำลองที่สคริปต์สร้างให้ (ถ้ามีไฟล์จริง ตั้ง REAL_SALES_FILE=ชื่อไฟล์ ใน tests/fixtures/)
set -e
FIX="${FIXTURE_DIR:-tests/fixtures}"
echo "== security";  npx tsx tests/security.test.mts
python3 tests/make-sales-fixture.py "$FIX/synthetic_SalesReport.xlsx"
echo "== sales";     npx tsx tests/sales.test.mts
echo "== seller-leads"; npx tsx tests/sellerleads.test.ts
echo "== seller-leads-service"; npx tsx tests/sellerleads-service.test.mts
echo "== lead-import (นำเข้า Lead จาก CSV)"; npx tsx tests/lead-import.test.mts
echo "== notify (การแจ้งเตือน)"; npx tsx tests/notify.test.mts
echo "== people-guard (สิทธิ์ข้อมูลรายคน · เมนูทีม)"; npx tsx tests/people-guard.test.mts
echo "== one-on-one (1:1 รายเดือน)"; npx tsx tests/one-on-one.test.mts
echo "== jd (เช็กลิสต์ JD)"; npx tsx tests/jd.test.mts
echo "== jd-seed (ใส่ JD ทีม Fact digital)"; npx tsx tests/jd-seed.test.mts
echo "== raci (หน้าที่ของทีม)"; npx tsx tests/raci.test.mts
echo "== calendar (ปฏิทินบริษัท)"; npx tsx tests/calendar.test.mts
echo "== pitch (คะแนนพิชชิ่ง)"; npx tsx tests/pitch.test.mts
echo "== gcal (Google Calendar · mock)"; npx tsx tests/gcal.test.mts
echo "== lily-external (รับนัดจาก LILY)"; npx tsx tests/lily-external.test.mts
echo "== team-perf (จำนวนรอบคุยกับฐานข้อมูล)"; npx tsx tests/team-perf.test.mts
echo "== team-permissions (สิทธิ์ข้อมูลรายคน ทุก Role)"; npx tsx tests/team-permissions.test.mts
echo "== prod-notes (Production note)"; npx tsx tests/prod-notes.test.mts
echo "== content-comments (ความคิดเห็นในการ์ด)"; npx tsx tests/content-comments.test.mts
echo "== crc-sync (แท็ก CRC + ส่งโพสต์ไป CRC)"; npx tsx tests/crc-sync.test.mts
echo "== content-archive (คลังงาน Content)"; npx tsx tests/content-archive.test.mts
echo "== meta-sync (ดึงข้อมูล Meta อัตโนมัติ)"; npx tsx tests/meta-sync.test.mts
echo "== web-sync (ดึงข้อมูล Website GA4 / Search Console อัตโนมัติ)"; npx tsx tests/web-sync.test.mts
echo "== gsc-dedupe (Search Console ไม่นับซ้ำ)"; npx tsx tests/gsc-dedupe.test.mts
echo "== d1-cache (ความเร็ว D1)"; npx tsx tests/d1-cache.test.mts
echo "== callstatus-kpi"; npx tsx tests/callstatus-kpi.test.ts
echo "== potential (Potential Lead · ชื่อตำแหน่ง AE · Listing ฝั่งขาย)"; npx tsx tests/potential.test.ts
echo "== targets-listing (เป้า Listing ในเป้าหมายรายเดือน)"; npx tsx tests/targets-listing.test.mts
echo "== gads-campaign-v2 (Google Ads Campaign report รูปแบบใหม่)"; npx tsx tests/gads-campaign-v2.test.ts
echo "== fb-coverage (วันที่ยังไม่มีโพสต์ไม่ขึ้นว่าขาด)"; npx tsx tests/fb-coverage.test.ts
echo "== insights";    npx tsx tests/insights.test.ts
echo "== developers";  npx tsx tests/developers.test.ts
echo "== thdate";      npx tsx tests/thdate.test.ts
echo "== account";     npx tsx tests/account.test.ts
echo "== account-service"; npx tsx tests/account-service.test.mts
echo "== account-service (บน D1 จำลอง)"; D1_MODE=1 npx tsx tests/account-service.test.mts
echo "== d1 (ย้าย Sheets → D1)"; npx tsx tests/d1.test.mts
echo "== content (บอร์ด Content บน D1)"; npx tsx tests/content.test.mts
echo "== perf (ประสิทธิภาพรายคน: ประวัติสถานะ Lead)"; npx tsx tests/perf.test.mts
echo "== perf-calc (ตัวคำนวณประสิทธิภาพรายคน)"; npx tsx tests/perf-calc.test.mts
echo "== perf-admin (Admin office + คะแนนถ่วงน้ำหนัก)"; npx tsx tests/perf-admin.test.mts
echo "== commission (ตัวคำนวณค่าคอม)"; npx tsx tests/commission.test.mts
echo "== commission-service (หน้าค่าคอม)"; npx tsx tests/commission-service.test.mts
echo "== meetings (บันทึกประชุม)"; npx tsx tests/meetings.test.mts
echo "== board-sort (เรียงการ์ดตามวันที่)"; npx tsx tests/board-sort.test.mts
echo "== import-missing (คอลัมน์สำคัญของ Meta Ads)"; npx tsx tests/import-missing.test.mts
echo "== next-contact (วันติดต่อครั้งถัดไปเมื่อย้ายสถานะ)"; npx tsx tests/next-contact.test.mts
echo "== audit-fixes (แก้จากการตรวจโค้ด 10/11/2026)"; npx tsx tests/audit-fixes.test.mts
echo "== import-delete (ลบข้อมูลรายงานที่นำเข้า)"; npx tsx tests/import-delete.test.mts
if ls "$FIX"/Page.csv >/dev/null 2>&1; then
  echo "== import";    npx tsx tests/import.test.ts
  echo "== dashboard"; npx tsx tests/dashboard.test.ts
  echo "== overview";  npx tsx tests/overview.test.ts
  echo "== fbactions"; npx tsx tests/fbactions.test.ts
  echo "== performance"; npx tsx tests/performance.test.ts
  echo "== yoy";       npx tsx tests/yoy.test.ts
  echo "== kpicard";   npx tsx --tsconfig tests/tsconfig.jsx.json tests/kpicard.test.tsx
  echo "== website";   npx tsx tests/website.test.ts
  echo "== fbpage";    npx tsx tests/fbpage.test.mts
  echo "== e2e";       npx tsx tests/e2e.test.mts
else
  echo "(ข้าม import/dashboard/e2e เพราะยังไม่มีไฟล์ CSV ตัวอย่างใน $FIX)"
fi
# Phase 9: Integration Test ระดับ HTTP (เซิร์ฟเวอร์ Next จริง + Google จำลอง) — ต้อง build ก่อน (.next)
if [ -f .next/BUILD_ID ]; then echo "== http-integration"; node tests/integration/run.mjs; else echo "(ข้าม http-integration: ยังไม่ได้ build)"; fi
# Phase 5: หน้า Website ในเบราว์เซอร์จริง (ต้องมี Playwright + Chromium และไฟล์ใน tests/fixtures/website)
if [ -f .next/BUILD_ID ] && [ -f "${FIXTURE_DIR:-tests/fixtures}/website/ga4_pages.csv" ] && node -e 'require("playwright")' 2>/dev/null; then echo "== browser-website"; sleep 3; node tests/integration/browser-website.mjs; else echo "(ข้าม browser-website)"; fi
if [ -f .next/BUILD_ID ] && [ -f "${FIXTURE_DIR:-tests/fixtures}/fbpage/Viewers.csv" ] && node -e 'require("playwright")' 2>/dev/null; then echo "== browser-import"; sleep 3; node tests/integration/browser-import.mjs; else echo "(ข้าม browser-import)"; fi
