# คู่มือติดตั้งและ Deploy — Buriram NAYOO Marketing Dashboard

ระบบนี้ใช้ **Next.js บน Cloudflare Workers (ฟรี)** + **Google Sheets เป็นฐานข้อมูล** + **Google OAuth** ไม่ต้องรันอะไรในเครื่อง ทุกอย่างทำผ่านเว็บ (GitHub, Google Cloud, Cloudflare)

> หมายเหตุ: spec เดิมระบุ Vercel แต่เปลี่ยนเป็น Cloudflare ตามที่ตกลงกัน (Vercel Hobby จำกัดการใช้งานเชิงพาณิชย์)

## 1) เตรียมบัญชี
- บัญชี Google (เจ้าของ Spreadsheet และโปรเจกต์ Google Cloud)
- บัญชี GitHub (เก็บโค้ด จะเป็น Private repo ก็ได้)
- บัญชี Cloudflare (ฟรี)

## 2) Google Cloud (ฟรี)
1. https://console.cloud.google.com → สร้างโปรเจกต์ใหม่
2. **APIs & Services → Library** → เปิดใช้ **Google Sheets API**
3. **OAuth consent screen** → External → ใส่ชื่อแอป → เพิ่มอีเมลของทีมใน **Test users** (โหมด Testing ใช้ได้ ไม่ต้องรีวิว และจำกัดเฉพาะอีเมลที่เพิ่ม)
4. **Credentials → Create credentials → OAuth client ID** (Web application) เพิ่ม **Authorized redirect URIs**
   - `https://<ชื่อ-worker>.<subdomain>.workers.dev/api/auth/callback/google` (ได้ URL หลัง deploy ครั้งแรก ข้อ 6)
   - เก็บ **Client ID** และ **Client Secret**
5. **Credentials → Create credentials → Service account** → เข้า Service account → แท็บ **Keys → Add key → JSON** ไฟล์จะถูกดาวน์โหลด เก็บให้ปลอดภัย **ห้ามอัปโหลดขึ้น GitHub**
   - ในไฟล์ JSON ใช้ `client_email` และ `private_key`

## 3) Google Spreadsheet
1. สร้าง Spreadsheet เปล่า (ส่วนตัว **ห้ามตั้งเป็น Public** — General access ต้องเป็น Restricted)
2. กด Share → ใส่อีเมล `client_email` ของ Service Account เป็น **Editor** (เท่านั้น อย่าแชร์ให้ผู้ใช้ทั่วไป)
3. คัดลอก Sheet ID จากลิงก์: `https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`

## 4) GitHub
อัปโหลดโค้ดทั้งโปรเจกต์ไว้ที่ชั้นนอกสุดของ repo (ไฟล์ `package.json` ต้องอยู่ชั้นแรก ไม่ซ้อนในโฟลเดอร์) ตรวจว่ามีไฟล์/โฟลเดอร์หลักเหล่านี้ครบ

```
package.json  package-lock.json  tsconfig.json  next.config.ts  open-next.config.ts
wrangler.jsonc  postcss.config.mjs  .gitignore  .env.example
src/auth.ts
src/lib/…          (sheets.ts, env.ts, guard.ts, schema.ts, import/, sales/, export/ ฯลฯ)
src/components/…
src/app/layout.tsx  src/app/globals.css  src/app/login/page.tsx
src/app/api/…      (auth/[...nextauth], init, health, import, line-oa, leads, sales, export)
src/app/(app)/…    (layout, page, import, facebook-page, facebook-ads, google-ads, line-oa, leads, sales, export, settings, [slug])
```

ข้อควรระวังตอนอัปโหลดผ่านเว็บ GitHub: โฟลเดอร์ที่ซ้อนลึกอาจหายหรือไปอยู่ผิดตำแหน่ง ถ้า build ขึ้น `Module not found` ให้ดูชื่อไฟล์ใน log แล้วเช็ก path ให้ตรงเป๊ะ (ชื่อโฟลเดอร์ `(app)` และ `[slug]` ต้องมีวงเล็บครบ)

## 5) Cloudflare (Deploy จาก GitHub)
1. https://dash.cloudflare.com → **Workers & Pages → Create → Import a repository** (เลือกฝั่ง **Workers** ไม่ใช่ Pages) → เลือก repo
2. ชื่อโปรเจกต์ต้องเป็น `buriram-nayoo-dashboard` (ตรงกับ `name` ใน `wrangler.jsonc`)
3. ตั้งค่า Build
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
4. กด Deploy → ได้ URL `https://buriram-nayoo-dashboard.<subdomain>.workers.dev`
5. นำ URL ไปเพิ่มเป็น Authorized redirect URI ใน Google Cloud (ข้อ 2.4) โดยต่อท้ายด้วย `/api/auth/callback/google`

## 6) ตัวแปรลับ (Secrets)
Worker → **Settings → Variables and secrets → Add** (ชนิด **Secret**) 7 ตัว

| ชื่อ | ค่า |
|---|---|
| `AUTH_SECRET` | สุ่มข้อความยาว ≥ 32 ตัวอักษร (เช่น `openssl rand -base64 32`) |
| `AUTH_GOOGLE_ID` | OAuth Client ID |
| `AUTH_GOOGLE_SECRET` | OAuth Client Secret |
| `INITIAL_ADMIN_EMAIL` | อีเมล Google ของ Admin คนแรก |
| `GOOGLE_SHEET_ID` | จากลิงก์ Spreadsheet |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` จากไฟล์ JSON |
| `GOOGLE_PRIVATE_KEY` | `private_key` จากไฟล์ JSON วางทั้งก้อน (ระบบรับได้ทั้งแบบมี `\n` และแบบเว้นวรรค) |

ห้ามใช้คำนำหน้า `NEXT_PUBLIC_` กับค่าเหล่านี้ (จะถูกส่งไปที่ Browser) และห้ามใส่เครื่องหมายคำพูดครอบ `AUTH_GOOGLE_ID`


**Secret เพิ่มเติมของระบบทีม (10/12/2026 · ไม่บังคับ — ไม่ตั้ง = ฟีเจอร์นั้นปิด ส่วนอื่นใช้ได้ปกติ):** `GCAL_CLIENT_ID` · `GCAL_CLIENT_SECRET` · `GCAL_REFRESH_TOKEN` (ส่งเชิญ Google Calendar + Meet — ดูหัวข้อ "Google Calendar + ลิงก์ Meet จากอีเมลบริษัท") · `NAYOO_CAL_KEY` (รับนัดจาก LILY — ดูหัวข้อ "รับนัดจาก LILY")

## 7) เปิดใช้งานครั้งแรก
1. เปิด URL ของเว็บ → เข้าสู่ระบบด้วยอีเมลที่ตั้งเป็น `INITIAL_ADMIN_EMAIL`
2. **ตั้งค่า → เตรียม Google Sheet** (สร้างแท็บทั้งหมด รันซ้ำได้ ไม่ลบข้อมูลเดิม)
3. **ตั้งค่า → ตรวจสอบระบบ** ทุกข้อควรเป็น ✓ (ข้อที่เป็น ! อ่านคำอธิบายแล้วแก้ตาม)
4. ทดสอบความปลอดภัยแบบง่าย: เปิดเว็บใน **หน้าต่างไม่ระบุตัวตน (Incognito)** ต้องถูกส่งไปหน้า login และเข้า `/sales`, `/leads`, `/export` ไม่ได้
5. เพิ่มผู้ใช้อื่นตาม `docs/OPERATIONS.md` หัวข้อ "จัดการผู้ใช้"

## 8) อัปเดตระบบภายหลัง
Commit โค้ดใหม่ขึ้น GitHub → Cloudflare build และ deploy ให้เอง (2–5 นาที) หากหมายเหตุการอัปเดตระบุว่ามีแท็บ/คอลัมน์ใหม่ ให้กด **เตรียม Google Sheet** อีกครั้งหลัง deploy เสร็จ

## 9) เช็กลิสต์ความปลอดภัย (ตรวจด้วยตนเอง)
- [ ] Spreadsheet เป็น Restricted (กด Share ดู ต้องไม่มี "Anyone with the link") และแชร์เฉพาะ Service Account (Editor) กับเจ้าของ
- [ ] ไฟล์ JSON ของ Service Account ไม่อยู่ใน GitHub (ลบถ้าเคยอัปโหลดพลาด แล้วสร้างคีย์ใหม่)
- [ ] OAuth consent screen เป็น Testing และมีเฉพาะอีเมลของทีมใน Test users
- [ ] Secrets ทั้งหมดตั้งใน Cloudflare (ชนิด Secret) ไม่อยู่ในโค้ด
- [ ] ตรวจสอบระบบ (ตั้งค่า → ตรวจสอบระบบ) ไม่มีรายการ ✕
- [ ] ผู้ใช้ที่ลาออก/ไม่ใช้แล้วถูกตั้ง `active = FALSE` ใน `APP_USERS`

## 10) แก้ปัญหาที่พบบ่อย

| อาการ | สาเหตุและวิธีแก้ |
|---|---|
| Build: `Module not found: Can't resolve '@/…'` | ไฟล์นั้นไม่อยู่ใน repo หรืออยู่ผิดโฟลเดอร์ (เช่น อยู่ใน `src/` แทน `src/lib/`) ตรวจ path จากชื่อใน log |
| Build: `Type error: Cannot find name 'tsx'` | ก็อบชื่อภาษาของกล่องโค้ด (บรรทัดแรก) ติดมาในไฟล์ ลบบรรทัดนั้น |
| Google: `Error 401: invalid_client` | `AUTH_GOOGLE_ID` ผิด/วางผิดช่อง/มีช่องว่างหรือเครื่องหมายคำพูด |
| Google: `redirect_uri_mismatch` | URI ใน Google Cloud ต้องเป็น `https://<URL เว็บ>/api/auth/callback/google` เป๊ะ (https, ไม่มี `/` ท้าย) และกด Save แล้ว |
| Google: `access_denied` | อีเมลยังไม่อยู่ใน Test users ของ OAuth consent screen |
| ล็อกอินกลับมาเป็น 404/405 | ไฟล์ `src/app/api/auth/[...nextauth]/route.ts` หายหรืออยู่ผิดที่ (ต้องมี 2 บรรทัด: import handlers และ `export const { GET, POST } = handlers`) |
| หน้า login ขึ้น "ยังไม่ได้รับสิทธิ์" | อีเมลไม่ตรงกับ `INITIAL_ADMIN_EMAIL` หรือไม่อยู่ใน `APP_USERS` (active = TRUE, role ถูกต้อง) |
| เตรียม Sheet: `"pkcs8" must be PKCS#8 formatted string` | `GOOGLE_PRIVATE_KEY` วางไม่ครบ/ผิดช่อง (ต้องขึ้นต้น `-----BEGIN PRIVATE KEY-----`) |
| `Sheets API 403` | ยังไม่ได้แชร์ Spreadsheet ให้ Service Account (Editor) หรือยังไม่เปิด Sheets API |
| `Sheets API 404` | `GOOGLE_SHEET_ID` ผิด |
| Error 1102 / Worker exceeded CPU | เกินโควตา CPU 10 ms ของแพ็กเกจ Workers ฟรี (หน้าที่อ่านข้อมูลมาก) ลองลดข้อมูลต่อหน้า หรืออัปเกรด Workers Paid ($5/เดือน) |
| นำเข้าแล้วไม่เห็นข้อมูล | ลืมกด เตรียม Google Sheet หลังอัปเดตระบบ → ตรวจสอบระบบ จะระบุแท็บ/คอลัมน์ที่ขาด |

## 11) ข้อจำกัดของแพ็กเกจฟรี
- **Workers Free:** CPU 10 ms ต่อ request, 50 subrequests ต่อ request (ระบบออกแบบให้ใช้ API call น้อย แต่ถ้าข้อมูลโตมากอาจชนขีดจำกัด)
- **Google Sheets API:** ประมาณ 60 requests/นาที/ผู้ใช้ — Dashboard แต่ละครั้งใช้ราว 3–6 calls
- **ไม่มี transaction/lock:** ใช้เขียนข้อมูลทีละคน (Single Writer) ถ้าทีมโตจนหลายคนบันทึก Leads/Sales พร้อมกันบ่อย ควรย้ายไปฐานข้อมูลจริง

---

## ระบบบัญชี + Production (5/11/2026)

หลัง deploy ครั้งแรก **Super Admin กด ตั้งค่า → ตั้งค่าระบบ → เตรียม Google Sheet** เพื่อสร้างแท็บใหม่ 5 แท็บ (เพิ่มอย่างเดียว ไม่แตะแท็บเดิม): `ACC_DOCS`, `ACC_LINES`, `ACC_PAYMENTS`, `ACC_FILES`, `PRODUCTION_JOBS`

**สิทธิ์:** ดู/ออก/แก้เอกสาร = Admin + AE · ยืนยันชำระเงิน / เริ่มงาน / แนบไฟล์ / แก้สถานะ Job = Admin ขึ้นไป (ตรวจที่ API)

**ข้อมูลผู้ขายบนเอกสาร:** ค่าเริ่มต้นตามใบเสนอราคาต้นแบบ แก้ได้โดยเพิ่มแถวในแท็บ `APP_CONFIG`: `config_key = account_seller`, `config_value = {"name":"…","address":"…","tax_id":"…","phone":"…"}` (ใส่เฉพาะช่องที่ต้องการเปลี่ยน)

### ที่เก็บไฟล์แนบ (Cloudflare KV — แผนฟรี ไม่ต้องผูกบัตร)
ไฟล์แนบ (สลิป / ใบเสนอราคาที่ลูกค้าเซ็น) เก็บใน Cloudflare KV: ฟรี 1 GB · ไฟล์ละไม่เกิน 25 MiB (ระบบจำกัด 10 MB) · เขียนได้ 1,000 ครั้ง/วัน
- namespace `nayoo-account-files` ผูกไว้แล้วใน `wrangler.jsonc` (`kv_namespaces`, binding `ACC_FILES`) — ไม่ต้องตั้งค่าอะไรเพิ่ม
- ไฟล์ดาวน์โหลดผ่าน `/api/account/files?id=…` ต้องล็อกอินเสมอ (ไม่มีลิงก์สาธารณะ)
- ถ้าต้องการย้ายไป R2 ภายหลัง แก้ที่ `fileStore()` ใน `src/lib/account-service.ts` ที่เดียว

### ขั้นตอนการทำงาน
ใบเสนอราคา → ใบวางบิล → ใบแจ้งหนี้ (ข้ามใบได้) · ยืนยันชำระเงินได้ทุกใบ
- **ชำระเต็มจำนวน** → เพิ่ม Product ให้ลูกค้า (แถวใน DEVELOPERS ตาม `customer_id`) + สร้าง Job Production 1 Job ต่อ 1 รายการสินค้า อัตโนมัติ
- **ชำระมัดจำ** → บันทึกชำระ แล้วกดปุ่ม **▶ เริ่มงาน** เมื่อพร้อม (ทำได้ครั้งเดียวต่อสายเอกสาร)
- ต้องมีวันเริ่ม–สิ้นสุดของทุกรายการก่อนเริ่มงาน (ใช้เป็นช่วงของ Product) · ถ้าขาด ระบบปฏิเสธก่อนบันทึกชำระเต็มจำนวน
- เช็กลิสต์ของ Job = บรรทัดที่ขึ้นต้นด้วย `-` ในช่อง "รายละเอียด" ของรายการสินค้า
- ชื่อ Product ในเอกสาร = รายการ Product เดียวกับของ Developer / Home Builder (`APP_CONFIG: developer_products`) · เพิ่มชนิดใหม่ได้จากหน้าเอกสาร
- **หัก ณ ที่จ่าย:** เลือกอัตราได้ที่เอกสาร (0 / 1 / 2 / 3 / 5%) คิดจากยอดก่อน VAT หลังหักส่วนลด · ยอดที่ลูกค้าต้องโอน = ยอดรวม − หัก ณ ที่จ่าย · ชำระครบตามยอดสุทธิถือว่าชำระเต็ม · Product ของลูกค้าบันทึกราคาเต็ม (ก่อนหัก) · เพิ่มคอลัมน์ `wht_rate`, `wht` ต่อท้าย ACC_DOCS — กด เตรียม Google Sheet อีกครั้งหลัง deploy
- **ใบเสร็จรับเงิน (RC):** ออกอัตโนมัติทุกครั้งที่ยืนยันชำระเงิน (หนึ่งการชำระ = หนึ่งใบ รวมมัดจำ) · การชำระเก่าที่ยังไม่มีใบเสร็จมีปุ่ม "ออกใบเสร็จ" · เพิ่มคอลัมน์ `receipt_doc_id` ต่อท้าย ACC_PAYMENTS
- **จำข้อมูลลูกค้า:** แท็บใหม่ `ACC_CUSTOMERS` (ผู้ติดต่อ เบอร์ ที่อยู่ เลขผู้เสียภาษี ผูกกับลูกค้า) — บันทึกเอกสารครั้งไหน ระบบจำค่าล่าสุดและใส่ให้ในใบถัดไป
- หลัง deploy ให้ Super Admin กด **เตรียม Google Sheet** อีกครั้ง (เพิ่มแท็บ ACC_CUSTOMERS และคอลัมน์ receipt_doc_id)
- **แก้ไข / ลบ:** เอกสารมีปุ่ม ✎ แก้ไข (แก้ได้จนกว่าจะมีชำระเงินหรือสร้างใบถัดไป เช่น ใบเสนอราคาที่ออกใบวางบิลแล้วแก้ไม่ได้) · ลบเอกสาร และลบไฟล์แนบ ทำได้เฉพาะ Super Admin (ลบเอกสารพร้อมรายการ/ชำระ/ไฟล์/ใบเสร็จของใบนั้น · ลบไม่ได้ถ้ามีใบถัดไปหรือสร้างงาน Production ไปแล้ว)
- **ยืนยันชำระเงินต้องแนบสลิป/เอกสารทุกครั้ง** (PDF/PNG/JPG ไม่เกิน 10 MB) ต้องเปิด Cloudflare KV (ACC_FILES) ก่อน ไม่งั้นยืนยันชำระไม่ได้
- **Revenue ย้ายมาอยู่ในระบบบัญชี** ที่ `/account/revenue` (ลิงก์เดิม /work/sales เด้งมาให้) พร้อมยอดรับชำระจากใบเสร็จ · เมนู **สรุปบัญชี** (`/account/summary`) แสดงจำนวนเอกสารแต่ละชนิดและยอดรอเรียกเก็บ

## ย้ายฐานข้อมูลจาก Google Sheets ไป Cloudflare D1 (5/11/2026)

ฐานข้อมูล D1 ชื่อ `nayoo-db` ผูกกับแอปที่ binding `DB` (ตั้งใน `wrangler.jsonc`) ย้ายเป็นกลุ่ม กลุ่มแรก = `core` (ผู้ใช้ · Config · Audit · Developer/Home Builder · ระบบบัญชี · Production Job) รอบ 3 เพิ่มอีก 4 กลุ่ม: `leads` (Leads + ทรัพย์) · `sales` (Sales/Revenue, เป้าหมายรายเดือน, LINE OA, แคตตาล็อกบริการ, Area mapping) · `marketing` (Meta Ads, Google Ads, Website, Facebook Page รายวัน, ประวัติการนำเข้า) · `fbposts` (สถิติโพสต์ Facebook — ตารางใหญ่สุด) สลับ/ย้อนกลับแยกกันได้

ขั้นตอน (หน้า ตั้งค่า → "ฐานข้อมูล D1" ต้องเป็น Super Admin):
1. สำรอง Google Sheet ก่อน: File → Make a copy
2. กด **เตรียมฐานข้อมูล D1** (สร้างตาราง รันซ้ำได้)
3. กด **ลองคัดลอกและตรวจเทียบ** ดูรายงาน: จำนวนแถว เนื้อหา และยอดเงินของเอกสารบัญชี/การชำระต้องตรงทุกแท็บ (ยังไม่สลับ ระบบยังใช้ Sheets)
4. ตอนไม่มีคนกรอกข้อมูล กด **ย้ายและสลับมาใช้ D1** ระบบล็อกการเขียนไม่กี่วินาที คัดลอกใหม่ ตรวจเทียบ แล้วสลับเฉพาะเมื่อตรงทุกแท็บ
5. Google Sheet เดิมไม่ถูกแก้หรือลบ เก็บเป็นสำรอง · ถ้ามีปัญหากด **กลับไปใช้ Google Sheets** (ข้อมูลที่แก้หลังสลับอยู่ใน D1 เท่านั้น)

**ลำดับที่แนะนำ:** leads → sales → marketing → fbposts (เล็กไปใหญ่) · ทุกกลุ่มกด “ลองคัดลอกและตรวจเทียบ” ก่อน แล้วค่อย “ย้ายและสลับ” ตอนไม่มีคนกรอก · `fbposts` ตารางใหญ่ ถ้าคัดลอกไม่ทันเวลา (หมด 60 วินาที/ขึ้น error) ระบบจะไม่สลับและยังใช้ Sheets ต่อ ไม่มีข้อมูลเสียหาย — แจ้งผมเพื่อปรับให้คัดลอกเป็นช่วง ๆ

เทสต์: `bash tests/run-all.sh` รัน `tests/d1.test.mts` (คัดลอก/ตรวจเทียบ/สลับ/ย้อนกลับ/ล็อก) และชุดระบบบัญชีซ้ำบน D1 จำลอง (`D1_MODE=1`)

## บอร์ด Content (Production) — เพิ่ม 5/11/2026

- หน้า `/production/content` = Kanban 11 คอลัมน์: ช่วงผลิต (IDEA → … → PUBLISHED) ต่อด้วยช่วงรายงานลูกค้า (รอครบเพื่อทำรายงาน → … → ส่งให้ลูกค้าแล้ว) — เฉพาะการ์ดที่ติดแท็ก "งานขาย" เข้าช่วงรายงานได้
- ตาราง `CONTENT_CARDS` / `CONTENT_MEMBERS` / `CONTENT_HISTORY` / `PRODUCT_SETTINGS` **เกิดบน D1 เท่านั้น** (ไม่มีใน Google Sheets) สร้างอัตโนมัติเมื่อใช้งานครั้งแรก — ไม่ต้องกดย้ายข้อมูล ไม่ต้องมี migration
- ตั้งจำนวนโพสต์ + ระยะติดตามผลต่อ Product ที่หน้า บัญชี → Product · เปิด Job (เริ่มงาน) แล้วระบบสร้างการ์ด IDEA ตามจำนวนโพสต์ให้อัตโนมัติ (ติดแท็กงานขาย)
- งานขายที่เผยแพร่ (ลากเข้า PUBLISHED) จะเลื่อนไป "รอครบเพื่อทำรายงาน" ทันที พร้อมวันครบกำหนด = วันเผยแพร่ + ระยะติดตามผล
- สิทธิ์: ดู/สร้าง/แก้/ย้ายการ์ด = Super Admin, Admin, AE, Production · ลบการ์ด = Super Admin, AE

### จับคู่โพสต์ Facebook กับการ์ด Content (Phase 2)
- หลังนำเข้า "Facebook Page — สถิติโพสต์" ระบบจับคู่การ์ดที่ยังไม่มี Post ID ให้เอง (หรือกดปุ่ม "🔗 จับคู่โพสต์ Facebook" ที่บอร์ด)
- เงื่อนไข (เน้นไม่จับผิด): วันเผยแพร่โพสต์ห่างจากวันเผยแพร่/กำหนดของการ์ดไม่เกิน 1 วัน · ชื่อ Content คล้ายข้อความโพสต์ ≥ 50% · เป็นโพสต์ที่ชัดเจนเพียงโพสต์เดียว · โพสต์ที่จับแล้วไม่ถูกใช้ซ้ำ — จับไม่ได้ก็ใส่ Post ID เองที่การ์ด
- การ์ดที่มี Post ID แสดง Views / Reach / Reactions / Comments / Shares / Link clicks (ใช้ยอดสะสมล่าสุดถ้ามี ไม่มีก็รวมรายวัน)

### รายงานลูกค้า (Phase 3) — `/production/reports`
- เลือกลูกค้า + ช่วงวันที่เผยแพร่ → ได้ตารางสรุป Content งานขายที่เผยแพร่แล้ว พร้อม Views / Reach / Reactions / Comments / Shares / Link clicks และยอดรวม (ติ๊กเลือกเฉพาะบางการ์ดได้)
- 🖨 พิมพ์ / บันทึก PDF จากเบราว์เซอร์ (ซ่อนเมนูให้อัตโนมัติ) · ⬇ CSV (เปิดใน Excel ภาษาไทยได้)
- ใส่ลิงก์ไฟล์รายงาน (Drive) แล้วกด "รายงานเสร็จแล้ว" / "ส่งให้ลูกค้าแล้ว" — ย้ายการ์ดตามกติกาเดิม (วันที่ส่งบันทึกอัตโนมัติ) การ์ดที่ย้ายไม่ได้ถูกข้ามพร้อมเหตุผล

## ดึงข้อมูล Facebook อัตโนมัติ (2/12/2026)
ทุกวัน 05:00 น. (Cron `0 22 * * *` UTC ใน `wrangler.jsonc` → `worker.ts`) ระบบดึงข้อมูลเดือนของเมื่อวาน ตั้งแต่วันที่ 1 ถึงเมื่อวาน (วันที่ 1 ของเดือน = เดือนที่แล้วครบเดือน) จาก Meta Graph API แล้วนำเข้าเหมือนนำเข้า CSV · โฆษณา: หลังนำเข้าสำเร็จ ระบบลบชุดที่ตัวเองดึงไว้ก่อนหน้าของเดือนเดียวกัน (ช่วงสั้นกว่า) กันยอดนับซ้ำ (ไม่แตะไฟล์ที่คนนำเข้าเอง):
Facebook Ads ระดับแอด → `META_ADS` · โพสต์เพจที่ลงในเดือนนั้น (ยอดสะสม ณ วันที่ดึง) → `FB_PAGE_POSTS` · ผู้ชมเพจรายวัน → `FB_PAGE_INSIGHTS`
ดูผล / ทดสอบ / ดึงเอง: ตั้งค่า → ตั้งค่าระบบ → "ดึงข้อมูล Facebook อัตโนมัติ" (Super Admin) · ทุกรอบอยู่ใน ประวัติการนำเข้า (ลบทั้งชุดได้)

### สร้างรหัสเชื่อมต่อ (ทำครั้งเดียว · ต้องเป็น Admin ของ Meta Business ที่ดูแลเพจและบัญชีโฆษณา)
1. https://developers.facebook.com/apps → Create app → ประเภท **Business** → เลือก Business portfolio ของ NAYOO
2. ในแอป: Add product → **Marketing API** (สำหรับ ads_read)
3. https://business.facebook.com/settings → Users → **System users** → Add → ชื่อ `nayoo-dashboard` บทบาท **Admin**
4. ที่ System user นั้น → **Assign assets**: เพจ NAYOO (สิทธิ์ดูข้อมูล/Insights) + บัญชีโฆษณา (สิทธิ์ดูผลงาน) · Apps → เพิ่มแอปจากข้อ 1
5. **Generate new token** → เลือกแอปจากข้อ 1 · วันหมดอายุ **Never** · สิทธิ์: `ads_read`, `pages_read_engagement`, `read_insights`, `pages_show_list`, `business_management` → คัดลอก token
6. หา ID: บัญชีโฆษณา = ตัวเลขใน Ads Manager (`act=` ใน URL) · เพจ = Page settings → About → Page ID
7. Cloudflare → Workers & Pages → **buriram-nayoo-dashboard** → Settings → Variables and Secrets:
   | ชื่อ | ชนิด | ค่า |
   |---|---|---|
   | `META_ACCESS_TOKEN` | Secret | token จากข้อ 5 |
   | `META_AD_ACCOUNT_ID` | Text | ตัวเลขบัญชีโฆษณา (ใส่ `act_` หรือไม่ก็ได้) |
   | `META_PAGE_ID` | Text | ตัวเลข Page ID |
   | `META_GRAPH_VERSION` | Text (ไม่บังคับ) | ค่าเริ่ม `v25.0` |
8. Deploy → เปิด ตั้งค่าระบบ → กด **ทดสอบการเชื่อมต่อ** (ต้องเห็นชื่อบัญชีโฆษณาและชื่อเพจ) → กด **ดึงข้อมูลตอนนี้** เพื่อลองเดือนที่แล้ว

หมายเหตุ: token ห้ามใส่ในโค้ด · token เสีย/ถูกถอนสิทธิ์ → หน้าตั้งค่าระบบแจ้ง "หมดอายุหรือไม่ถูกต้อง" ให้สร้างใหม่ (ข้อ 5) · Meta เลิกตัวชี้วัด Reach แบบเก่า (post_impressions_unique) ปี 2026 จึงใช้ "Unique viewers" (post_total_media_view_unique) แทน — ตัวเลขอาจต่างจากไฟล์ส่งออกเก่าเล็กน้อย

## ดึงข้อมูล Website อัตโนมัติ — GA4 / Search Console (17/12/2026)
เดือนละครั้ง: Cron 05:00 น. ทุกวัน (ตัวเดียวกับ Facebook → `worker.ts` เรียก `/api/cron/web-sync` ต่อท้าย) ทำงานจริงเฉพาะวันที่ 3–7 ของเดือน ถ้าเดือนที่แล้วยังดึงไม่สำเร็จครบ (Search Console ข้อมูลช้า ~2 วัน)
ดึง GA4 (ยอดรวม Active users / Page title / First user source / Session source / City / รายหน้า) และ Search Console (รายวัน / Pages / Queries / Countries / Devices / Search appearance) แล้วบันทึกเหมือนนำเข้าไฟล์ (`WEBSITE_ANALYTICS` / `WEBSITE_DIMENSIONS` กันซ้ำด้วย row_key เดิม)
ใช้ Service Account เดิมของระบบ (`GOOGLE_SERVICE_ACCOUNT_EMAIL` / `GOOGLE_PRIVATE_KEY`) สิทธิ์อ่านอย่างเดียว · โค้ด `src/lib/website/google-sync.ts`

ตั้งค่าครั้งเดียว:
1. Google Cloud (โปรเจกต์ของ Service Account) → APIs & Services → Library → เปิด **Google Analytics Data API** และ **Google Search Console API**
2. GA4 → Admin → Property access management → **+** → ใส่อีเมล Service Account → บทบาท **Viewer**
3. Search Console → Settings → Users and permissions → **Add user** → อีเมล Service Account → **Restricted**
4. Cloudflare → Workers → buriram-nayoo-dashboard → Settings → Variables and Secrets (Text):
   | ชื่อ | ค่า |
   |---|---|
   | `GA4_PROPERTY_ID` | ตัวเลข Property ID (GA4 → Admin → Property details) |
   | `GSC_SITE_URL` | `sc-domain:nayoo.co` (Domain property) หรือ `https://nayoo.co/` (URL-prefix · ต้องตรงทุกตัวอักษร) |
   | `WEB_PATH_FILTER` (ไม่บังคับ · ค่าเริ่มต้น `buriram` · `*` = ทั้งเว็บ) | ดึงเฉพาะหน้าที่ URL มีคำนี้ → Search Console กรอง Page contains (property `Page: +buriram` เหมือนไฟล์) · GA4 กรอง pagePath contains — ตั้งก่อนดึงครั้งแรก |
   | `GA4_PROPERTY_LABEL` (ไม่บังคับ) | ชื่อ property ที่แสดงในหน้า Website · ไม่ตั้ง = ใช้ชื่อเดียวกับไฟล์ GA4 ที่นำเข้าล่าสุด |
5. ตั้งค่า → ตั้งค่าระบบ → "ดึงข้อมูล Website อัตโนมัติ" → **ทดสอบการเชื่อมต่อ** แล้ว **ดึงข้อมูลตอนนี้** (เลือกเดือน)

## Google Calendar + ลิงก์ Meet จากอีเมลบริษัท (ระบบทีม เฟส 5B, 10/12/2026)

ปฏิทินบริษัทส่งเชิญนัดเข้า Google Calendar และสร้างลิงก์ Meet ได้ **จากบัญชีกลางของบริษัทบน Google Workspace** (ไม่ใช้บัญชีส่วนตัวของใคร) · **ไม่ใส่ Secret = ฟีเจอร์นี้ปิดเงียบ ๆ** (ช่องติ๊กไม่ขึ้น ปฏิทินอื่นใช้ได้ครบ)

1. **Google Workspace Admin:** สร้างบัญชี `calendar@<โดเมนบริษัท>` (หรือใช้ admin@ ที่มีอยู่) — อีเมลเชิญทุกฉบับจะส่งจากบัญชีนี้
2. ล็อกอินบัญชีนั้นที่ [console.cloud.google.com](https://console.cloud.google.com) → สร้างโปรเจกต์ (เช่น `nayoo-calendar`) → **APIs & Services → Library → Google Calendar API → Enable**
3. **OAuth consent screen:** User type **Internal** · ใส่ชื่อแอป/อีเมลติดต่อ · Scopes: เพิ่ม `https://www.googleapis.com/auth/calendar.events` **อย่างเดียว**
4. **Credentials → Create credentials → OAuth client ID** แบบ **Web application** · Authorized redirect URIs ใส่ `https://developers.google.com/oauthplayground` → จด Client ID / Client secret
5. รับ refresh token ครั้งเดียวผ่าน [OAuth Playground](https://developers.google.com/oauthplayground) (ล็อกอินด้วยบัญชี calendar@):
   - ⚙ (มุมขวาบน) → ติ๊ก **Use your own OAuth credentials** → ใส่ Client ID / secret (Playground ส่ง `access_type=offline` และ `prompt=consent` ให้)
   - Step 1: พิมพ์ scope `https://www.googleapis.com/auth/calendar.events` → Authorize APIs → อนุญาต
   - Step 2: **Exchange authorization code for tokens** → คัดลอก **Refresh token**
6. **Cloudflare → Workers & Pages → Worker ของแดชบอร์ด → Settings → Variables and Secrets** ใส่ 3 ค่า (ชนิด Secret) แล้ว Deploy ใหม่:

   | ชื่อ | ค่า |
   |---|---|
   | `GCAL_CLIENT_ID` | Client ID จากข้อ 4 |
   | `GCAL_CLIENT_SECRET` | Client secret จากข้อ 4 |
   | `GCAL_REFRESH_TOKEN` | Refresh token จากข้อ 5 |

7. **ทดสอบ:** ปฏิทิน → ＋ → นัดหมาย → ติ๊ก "ส่งเชิญเข้า Google Calendar" + "ออนไลน์ (Google Meet)" → แท็กตัวเอง → บันทึก → ต้องได้อีเมลเชิญจาก calendar@ และรายละเอียดนัดในแดชบอร์ดมีปุ่ม "เข้าประชุมออนไลน์"

**การทำงาน:** ผู้เข้าร่วม = อีเมลที่ล็อกอินแดชบอร์ดของคนที่ถูกแท็ก · แก้วันเวลา/สถานที่/ผู้เข้าร่วม → อัปเดตใน Google และส่งอีเมลแจ้ง · ยกเลิกนัด → ยกเลิกใน Google · เลิกติ๊กส่งเชิญ → ยกเลิกใน Google · Google ล่ม/Secret ผิด → นัดยังบันทึกในแดชบอร์ด ขึ้นป้าย "ยังไม่ได้ส่งเชิญ" + ปุ่มลองใหม่ และ cron (ทุก 15 นาที) ลองซ้ำให้ · ใช้รหัสนัดของแดชบอร์ดเป็นรหัสใน Google จึงไม่เกิดนัดซ้ำแม้กดซ้ำ
**ใช้ Gmail ธรรมดา (@gmail.com) แทน Workspace:** ข้อ 3 เลือก Audience = **External** แล้วต้อง **Publish app** (สถานะ In production) — ค้างที่ Testing refresh token หมดอายุทุก 7 วัน · การ Publish ต้องกรอกในหน้า Branding:
- App home page: `https://buriram-nayoo-dashboard.jsuparkit.workers.dev/login`
- Privacy policy: `https://buriram-nayoo-dashboard.jsuparkit.workers.dev/privacy`
- Terms of service: `https://buriram-nayoo-dashboard.jsuparkit.workers.dev/terms`
- Authorized domains: `jsuparkit.workers.dev`
ไม่ต้องยื่น Verification (มีบัญชีเดียวที่อนุญาต) · ข้อ 5 จะเจอหน้า "Google hasn't verified this app" → Advanced → Go to … (unsafe) → Allow · Meet ของบัญชีฟรี: ประชุม 3 คนขึ้นไปจำกัด 60 นาที
**ทางลัด:** ใช้โปรเจกต์ Google Cloud เดิมที่ทำไว้ตอนตั้งค่าล็อกอินแดชบอร์ด (Publish แล้ว มีหน้า Privacy อยู่แล้ว) → เปิด Calendar API + เพิ่ม scope calendar.events ใน Data Access + สร้าง OAuth client ใหม่ตามข้อ 4 · ข้อ 5 ยังล็อกอินด้วยบัญชีบริษัท (การล็อกอินแดชบอร์ดไม่กระทบ เพราะขอแค่ openid/email/profile เหมือนเดิม)

**แก้ปัญหา:** ป้าย "ยังไม่ได้ส่งเชิญ" ค้าง → ดู Logs ของ Worker หา `calendar.gcal` · `invalid_grant` = refresh token หมดอายุ/ถูกเพิกถอน (ทำข้อ 5 ใหม่แล้วอัปเดต `GCAL_REFRESH_TOKEN`) · 403 = ยังไม่ Enable Calendar API หรือ scope ไม่ตรง

## รับนัดจาก LILY (ระบบทีม เฟส 5C, 10/12/2026)

ให้ผู้บริหารสั่งนัดทีมผ่าน LINE (LILY) แล้วแดชบอร์ดเป็นคนสร้างนัด แจ้งเตือนกระดิ่ง และส่งเชิญจากอีเมลบริษัท (ถ้าตั้งค่าเฟส 5B แล้ว)

1. สร้างคีย์ลับยาว ๆ (อย่างน้อย 24 ตัวอักษร) เช่นรันในเครื่อง `openssl rand -hex 32` หรือใช้ตัวสร้างรหัสผ่าน
2. **Cloudflare → Worker `buriram-nayoo-dashboard` → Settings → Variables and Secrets** เพิ่ม Secret `NAYOO_CAL_KEY` = คีย์จากข้อ 1 → Deploy
3. **Cloudflare → Worker ของ LILY** เพิ่ม Secret `NAYOO_CAL_KEY` = คีย์เดียวกัน (ใช้ในเฟส L ของ repo lily) และตั้ง `NAYOO_URL` = `https://buriram-nayoo-dashboard.jsuparkit.workers.dev`
4. ไม่ตั้ง Secret ในข้อ 2 = endpoint ปิด (ตอบ 401 ทุกคำขอ) · เปลี่ยนคีย์ = แก้ทั้งสองฝั่งให้ตรงกัน

**API (สำหรับ LILY)** — header `x-nayoo-key: <คีย์>`
- `POST /api/calendar/events/external` body `{ request_id, title, start_at, end_at, all_day, location, detail, online, invite_google, visibility, attendees: [ชื่อเล่น | อีเมล | "ทุกคน" | "ทีม Production" | "ทีมขาย"], created_by_email }`
  → 200 `{ event_id, meet_url, gcal_sync, attendees: [{ name, email }], url }` · ส่ง request_id ซ้ำ = นัดเดิม (`duplicate: true`) · ชื่อไม่รู้จัก = 422 `{ unmatched: [...] }` ไม่สร้างนัด · คีย์ผิด = 401
  · เวลา: `YYYY-MM-DDTHH:mm` (เวลาไทย) หรือ ISO มีโซน · ทั้งวัน: `YYYY-MM-DD` · created_by_email = อีเมลผู้บริหารที่ล็อกอินแดชบอร์ด
- `GET /api/calendar/events/external?date=YYYY-MM-DD[&for=อีเมล]` → `{ date, events: [...] }` นัดทั้งบริษัทของวันนั้น (ไม่รวมที่ยกเลิก) + นัดเฉพาะคนที่ถูกแท็กที่ `for` เกี่ยวข้อง — ใช้ทำสรุปเช้า
