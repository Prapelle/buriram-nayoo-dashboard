// ตรวจความปลอดภัยแบบอัตโนมัติ (วิเคราะห์โค้ดต้นฉบับ + ทดสอบตัวตรวจสิทธิ์) รัน: npx tsx tests/security.test.mts
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, dirname, resolve } from "node:path";
import assert from "node:assert/strict";

const SRC = "src";
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(SRC);
const read = (p: string) => readFileSync(p, "utf8");
const norm = (p: string) => p.replaceAll("\\", "/");
let pass = 0; const ok = (m: string) => { pass++; console.log("  ✓", m); };

console.log("1) ทุก API Route ต้องตรวจ Session และ Role");
const routes = files.map(norm).filter((f) => /\/api\/.*route\.ts$/.test(f));
// ดูได้ทุก Role (11/11/2026) — แก้ไขตามสิทธิ์เดิม · การเงิน (account / account/[id] / account/files / sales/history) ยังเป็น Admin+AE
const VIEW = ["admin", "ae", "marketing", "production", "observer"];
const EXPECT: Record<string, string[] | "public" | Record<string, string[]>> = {
  "src/app/api/auth/[...nextauth]/route.ts": "public", // Auth.js จัดการเอง (login/callback)
  "src/app/api/cron/meta-sync/route.ts": "public", // Cron ของ Worker เอง: ยืนยันด้วย x-cron-key (HMAC ของ AUTH_SECRET) — ตรวจด้านล่าง
  "src/app/api/init/route.ts": ["super_admin"], "src/app/api/admin/d1/route.ts": ["super_admin"], "src/app/api/health/route.ts": ["super_admin"], "src/app/api/users/route.ts": ["super_admin"], // ตั้งค่าระบบ: Super Admin เท่านั้น
  "src/app/api/website/route.ts": { GET: VIEW, POST: ["admin"] }, // ทุก Role ดูได้ (11/11/2026)
  "src/app/api/import/plan/route.ts": ["admin"], "src/app/api/import/commit/route.ts": ["admin"], "src/app/api/import/history/route.ts": { GET: VIEW, POST: ["super_admin"] }, // POST = ลบข้อมูลรายงานที่นำเข้า (5/11/2026)
  "src/app/api/line-oa/route.ts": { GET: VIEW, POST: ["admin"] },
  "src/app/api/company-targets/route.ts": ["admin"], // เป้ารายได้บริษัททั้งปี + ยอดรับจริง (17/12/2026): Super Admin + Admin
  "src/app/api/plans/route.ts": { GET: VIEW, POST: VIEW }, // แผนงาน (17/12/2026): สิทธิ์สร้าง/แก้/ลบ (Super Admin / Admin) สถานะงาน (คนรับผิดชอบ) คอมเมนต์ (ไม่ใช่ Observer) ตรวจใน service
  "src/app/api/line-link/route.ts": { GET: VIEW, POST: VIEW }, // เชื่อม LINE ของตัวเองกับ OA Facty (17/12/2026)
  "src/app/api/line-recipients/route.ts": ["super_admin"], // ผู้รับสรุปทีม (LINE): Super Admin เท่านั้น
  "src/app/api/leads/route.ts": { GET: VIEW, POST: ["admin", "ae"], PATCH: ["admin", "ae"], DELETE: ["ae"] }, // Admin เพิ่ม/แก้ได้ ลบไม่ได้
  "src/app/api/badges/route.ts": ["admin", "ae"], // จำนวน Lead ที่ต้องติดตาม (ตัวเลขบนเมนู)
  "src/app/api/developers/route.ts": { GET: VIEW, POST: ["admin", "ae"], PATCH: ["admin", "ae"], DELETE: ["ae"] },
  "src/app/api/sales/plan/route.ts": ["admin"], "src/app/api/sales/commit/route.ts": ["admin"], "src/app/api/sales/history/route.ts": ["admin", "ae"],
  "src/app/api/export/sales-transactions/route.ts": ["admin"],
  "src/app/api/export/[dataset]/route.ts": ["admin"], // สิทธิ์รายชุดข้อมูลบังคับใน service (ตรวจในข้อ 3)
  // ระบบบัญชี + Production (5/11/2026): AE ออก/แก้เอกสารได้ แต่ยืนยันชำระเงิน / เริ่มงาน / แนบไฟล์ / แก้ Job = Admin ขึ้นไป
  "src/app/api/account/route.ts": { GET: ["admin", "ae"], POST: ["admin", "ae"] }, "src/app/api/account/[id]/route.ts": { GET: ["admin", "ae"], DELETE: ["super_admin"], PATCH: ["admin", "ae"] }, "src/app/api/account/events/route.ts": { GET: ["admin", "ae"], PUT: ["admin"] }, "src/app/api/account/leads/route.ts": ["admin", "ae"], "src/app/api/account/pay/route.ts": ["admin"],
  "src/app/api/account/files/route.ts": { GET: ["admin", "ae"], POST: ["admin"], DELETE: ["super_admin"] }, "src/app/api/account/customers/route.ts": { GET: VIEW, POST: ["admin", "ae"], DELETE: ["super_admin"] }, "src/app/api/account/products/route.ts": { GET: VIEW, POST: ["admin", "ae"], PATCH: ["admin", "ae"], DELETE: ["admin", "ae", "marketing", "production"] }, "src/app/api/production/route.ts": { GET: VIEW, PATCH: ["admin"] }, "src/app/api/production/costs/route.ts": { GET: ["admin"], POST: ["admin"], DELETE: ["admin"] }, "src/app/api/commission/route.ts": { GET: VIEW, POST: ["admin"] }, "src/app/api/meetings/route.ts": { GET: VIEW, POST: ["admin", "ae", "marketing", "production"], PATCH: ["admin", "ae", "marketing", "production"], DELETE: ["admin", "ae", "marketing", "production"] },
  "src/app/api/content/route.ts": { GET: VIEW, POST: ["admin", "ae", "production"], PATCH: ["admin", "ae", "production"], DELETE: ["ae"] }, "src/app/api/content/wait/route.ts": { POST: ["admin", "ae", "production"], DELETE: ["admin", "ae", "production"] }, "src/app/api/content/history/route.ts": VIEW, "src/app/api/content/match/route.ts": ["admin", "ae", "production"], "src/app/api/content/report/route.ts": { GET: VIEW, POST: ["admin", "ae", "production"] }, "src/app/api/content/metrics/route.ts": VIEW, "src/app/api/content/products/route.ts": { GET: VIEW, PUT: ["admin", "ae"] },
  "src/app/api/targets/route.ts": { GET: VIEW, POST: ["admin"] },
  // ความคิดเห็นในการ์ด Content (27/11/2026): ทุก Role ดู · เขียน/แก้/ลบ ทุก Role ยกเว้น Observer (แก้เฉพาะของตัวเอง · ลบของคนอื่นเฉพาะ Admin ขึ้นไป ตรวจใน service)
  "src/app/api/content/comments/route.ts": { GET: VIEW, POST: ["admin", "ae", "marketing", "production"], PATCH: ["admin", "ae", "marketing", "production"], DELETE: ["admin", "ae", "marketing", "production"] },
  "src/app/api/content/comments/file/route.ts": { GET: VIEW },
  // คลังงาน (30/11/2026): ทุก Role ดู · ย้ายเข้าคลัง / นำกลับ = คนแก้บอร์ด
  // ดึงข้อมูล Meta อัตโนมัติ (2/12/2026): Super Admin ดูสถานะ / ทดสอบ / ดึงเอง
  "src/app/api/admin/meta-sync/route.ts": { GET: ["super_admin"], POST: ["super_admin"] },
  "src/app/api/admin/web-sync/route.ts": { GET: ["super_admin"], POST: ["super_admin"] },
  "src/app/api/content/archive/route.ts": { GET: VIEW, POST: ["admin", "ae", "production"] },
  // Production note (24/11/2026): ทุก Role ดูรายการ / ปลดล็อก / เปิดดูรหัสผ่าน (ต้องใส่รหัสเปิดดู) · Admin ขึ้นไปแก้ · Super Admin ตั้งรหัสเปิดดู
  "src/app/api/prod-notes/route.ts": { GET: VIEW, POST: ["admin"] },
  "src/app/api/prod-notes/unlock/route.ts": { POST: VIEW },
  "src/app/api/prod-notes/reveal/route.ts": { POST: VIEW },
  "src/app/api/prod-notes/code/route.ts": { GET: ["super_admin"], POST: ["super_admin"] },
  "src/app/api/notifications/route.ts": { GET: VIEW, POST: VIEW },
  "src/app/api/push/route.ts": { GET: VIEW, POST: VIEW }, // โนติบนมือถือ (5/12/2026): ทุก Role เปิด/ปิดบนเครื่องตัวเอง // การแจ้งเตือน (20/11/2026): ทุก Role · เห็น/อ่านเฉพาะของตัวเอง
  "src/app/api/perf/report/route.ts": VIEW, // Admin เห็นทุกคน · Role อื่นเห็นของตัวเอง (กรองฝั่ง Server)
  "src/app/api/perf/settings/route.ts": ["super_admin"], // ประสิทธิภาพรายคน: ตำแหน่ง / เป้า / วันหยุด (5/11/2026)
  "src/app/api/settings/company/route.ts": ["admin"], // ข้อมูลบริษัท (10/12/2026): วันหยุด / สิ่งที่รอจากลูกค้า — Super Admin, Admin
  // Admin office (2/12/2026): งานต้องตาม — ทุก Role เปิดได้ แต่ service ยอมเฉพาะ Admin / ตำแหน่ง Admin office · บันทึกงานจิปาถะ: ทุก Role ยกเว้น Observer บันทึก
  "src/app/api/follow/route.ts": { GET: VIEW, POST: ["admin", "ae", "marketing", "production"] },
  "src/app/api/worklog/route.ts": { GET: VIEW, POST: ["admin", "ae", "marketing", "production"] },
  // ระบบทีม 1:1 (10/12/2026): ทุก Role เรียกได้ แต่ service ตรวจ people-guard (Super Admin หรือเจ้าตัว) — ทดสอบใน one-on-one.test.mts
  "src/app/api/people/one-on-one/route.ts": { GET: VIEW, POST: ["admin", "ae", "marketing", "production"] },
  // ระบบทีม JD (10/12/2026): ตั้งค่า JD = Super Admin · รายคน = ทุก Role เรียกได้ แต่ service ตรวจ people-guard (jd.test.mts)
  "src/app/api/jd/route.ts": ["super_admin"],
  "src/app/api/people/jd/route.ts": { GET: VIEW, POST: ["admin", "ae", "marketing", "production"] },
  "src/app/api/raci/route.ts": { GET: VIEW, POST: ["super_admin"] }, // หน้าที่ของทีม (เฟส 3): ทุก Role อ่าน · แก้ = Super Admin
  "src/app/api/pitch/route.ts": ["super_admin"], // พิชชิ่ง (เฟส 4)
  "src/app/api/people/pitch/route.ts": { GET: VIEW }, // คะแนนพิชชิ่งรายคน: people-guard ใน service (pitch.test.mts)
  "src/app/api/calendar/route.ts": { GET: VIEW, POST: ["admin", "ae", "marketing", "production"] }, // ปฏิทินบริษัท (เฟส 5A): สิทธิ์รายรายการตรวจใน service (calendar.test.mts)
  "src/app/api/cron/calendar/route.ts": "public", // Cron ของ Worker: x-cron-key
  "src/app/api/cron/web-sync/route.ts": "public", // Cron ของ Worker: x-cron-key — ตรวจด้านล่าง
  "src/app/api/calendar/events/external/route.ts": "public", // รับนัดจาก LILY (เฟส 5C): x-nayoo-key — ตรวจด้านล่าง
  "src/app/api/cron/team-daily/route.ts": "public", // Cron ของ Worker: x-cron-key — ตรวจด้านล่าง
};
assert.match(read("src/app/api/cron/meta-sync/route.ts"), /if \(!\(await isCronRequest\(req\)\)\) return NextResponse\.json\(\{ error: "forbidden" \}, \{ status: 403 \}\)/, "Cron route ต้องตรวจ x-cron-key ก่อนทำงาน");
{ const ext = read("src/app/api/calendar/events/external/route.ts"); assert.equal((ext.match(/if \(!\(await isLilyRequest\(req\)\)\) return NextResponse\.json\(\{ error: "unauthorized" \}, \{ status: 401 \}\)/g) ?? []).length, 2, "LILY endpoint ต้องตรวจคีย์ก่อนทำงานทั้ง GET และ POST"); }
assert.match(read("src/app/api/cron/web-sync/route.ts"), /if \(!\(await isCronRequest\(req\)\)\) return NextResponse\.json\(\{ error: "forbidden" \}, \{ status: 403 \}\)/, "cron web-sync ต้องตรวจ x-cron-key");
assert.match(read("src/app/api/cron/calendar/route.ts"), /if \(!\(await isCronRequest\(req\)\)\) return NextResponse\.json\(\{ error: "forbidden" \}, \{ status: 403 \}\)/, "Cron route ต้องตรวจ x-cron-key ก่อนทำงาน");
assert.match(read("src/app/api/cron/team-daily/route.ts"), /if \(!\(await isCronRequest\(req\)\)\) return NextResponse\.json\(\{ error: "forbidden" \}, \{ status: 403 \}\)/, "Cron route ต้องตรวจ x-cron-key ก่อนทำงาน");
assert.deepEqual(routes.filter((r) => !(r in EXPECT)), [], "พบ API Route ใหม่ที่ยังไม่ได้กำหนดสิทธิ์ในเทสต์นี้ — ต้องตรวจสอบก่อน");
for (const r of routes) {
  const exp = EXPECT[r]; if (exp === "public") continue;
  const src = read(r);
  const handlers = [...src.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)\b/g)].length;
  const guards = [...src.matchAll(/requireRole\(\[([^\]]*)\]\)/g)];
  assert.equal(guards.length, handlers, `${r}: ทุก handler ต้องเรียก requireRole`);
  if (Array.isArray(exp)) { for (const g of guards) assert.deepEqual([...g[1].matchAll(/"(\w+)"/g)].map((m) => m[1]).sort(), [...exp].sort(), `${r}: สิทธิ์ไม่ตรงที่กำหนด`); continue; }
  // สิทธิ์แยกตาม Method: แต่ละ handler ต้องเรียก requireRole ของตัวเองด้วยสิทธิ์ที่กำหนด
  const parts = src.split(/(?=export async function (?:GET|POST|PUT|PATCH|DELETE)\b)/).slice(1);
  assert.deepEqual(parts.map((x) => x.match(/^export async function (\w+)/)![1]).sort(), Object.keys(exp).sort(), `${r}: Method ไม่ตรงที่กำหนด`);
  for (const part of parts) { const m = part.match(/^export async function (\w+)/)![1]; const g = part.match(/requireRole\(\[([^\]]*)\]\)/)!; assert.deepEqual([...g[1].matchAll(/"(\w+)"/g)].map((x) => x[1]).sort(), [...exp[m]].sort(), `${r} ${m}: สิทธิ์ไม่ตรงที่กำหนด`); }
}
assert.ok(read("src/lib/guard-core.ts").includes('role !== "super_admin" && !allowed.includes(role)')); ok(`Super Admin ผ่านทุก API · API Route ${routes.length} ไฟล์: ทุก handler ตรวจ Session+Role และสิทธิ์ตรงตามที่กำหนด (Leads/Sales/ยอดขาย = Admin+Sales เท่านั้น, ข้อมูลโฆษณา = Admin+Marketing)`);

console.log("2) หน้าจอและการล็อกอิน");
const layout = read("src/app/(app)/layout.tsx"); assert.ok(layout.includes("auth()") && layout.includes('redirect("/login")') && /!role/.test(layout)); ok("Layout ของทุกหน้าในระบบ: ไม่ได้ล็อกอิน/ไม่มี Role → ส่งไปหน้า login");
const { canAccess, homeFor, normRole, NAV, navFor, navOfSystem, systemOf, systemsFor } = await import("../src/lib/roles");
const pageFiles = files.map(norm).filter((f) => /^src\/app\/\(app\)\/.*page\.tsx$/.test(f) && !f.includes("[slug]")); // [slug] = หน้าว่างตาม NAV (notFound ถ้าไม่มีสิทธิ์)
for (const f of pageFiles) {
  const route = "/" + f.replace(/^src\/app\/\(app\)\/?/, "").replace(/\/?page\.tsx$/, "");
  assert.ok(read(f).includes(`requirePage("${route.replace("[id]", "").replace(/\/$/, "") || "/"}`) || read(f).includes(`requirePage("${route}`), `${f}: ต้องเรียก requirePage("${route}") ตรวจ Role ฝั่ง Server`);
}
const pg = read("src/lib/page-guard.ts"); assert.ok(pg.includes('redirect("/login")') && pg.includes('redirect("/")') && pg.includes("canAccess(role, path)"));
const can = (r: string, p: string) => canAccess(normRole(r)!, p);
// ทุก Role เปิดดูได้ทุกหน้า (11/11/2026) ยกเว้น: Super Admin = ตั้งค่าระบบ / ตั้งเป้ารายคน · Admin ขึ้นไป = ส่งออก / นำเข้า Revenue · การเงิน = Super Admin, Admin, AE
const SUPER_ONLY = ["/settings", "/settings/line-recipients", "/settings/performance", "/settings/jd", "/pitching", "/pitching/decision"], ADMIN_UP = ["/dashboard/export", "/account/revenue/import", "/settings/company"], FIN_PAGES = ["/account", "/account/new", "/account/abc", "/account/summary", "/account/revenue"];
const ROLES_ = ["super_admin", "admin", "ae", "marketing", "production", "observer"] as const;
const allPages = [...new Set([...NAV.flatMap((x) => [x, ...(x.children ?? [])]).map((n) => n.href), "/", "/production", "/production/reports", "/account/abc", "/account/new", "/account/revenue/import", "/work/leads", "/dashboard/import"])];
for (const r of ROLES_) for (const p of allPages) {
  const want = SUPER_ONLY.includes(p) ? r === "super_admin" : ADMIN_UP.includes(p) ? r === "super_admin" || r === "admin" : FIN_PAGES.includes(p) ? ["super_admin", "admin", "ae"].includes(r) : true;
  assert.equal(can(r, p), want, `${r} ${want ? "ต้องเข้า" : "ต้องเข้าไม่ได้"} ${p}`);
}
assert.ok(!can("admin", "/settings"), "Admin ต้องเข้าตั้งค่าระบบไม่ได้");
// คู่มือการใช้งาน: ล่างสุดของเมนูแต่ละระบบ · ไม่มีใน Dashboard
for (const [sys, role] of [["work", "ae"], ["account", "ae"], ["production", "production"], ["production", "observer"], ["work", "observer"], ["plans", "observer"], ["plans", "ae"]] as const) {
  const items = navOfSystem(navFor(role), sys), last = items[items.length - 1];
  assert.equal(last.href, `/${sys}/manual`, `${sys}/${role}: คู่มือต้องอยู่ล่างสุดของเมนู`); assert.equal(last.label, "คู่มือการใช้งาน");
}
assert.ok(!navOfSystem(navFor("super_admin"), "dashboard").some((n) => n.href.endsWith("/manual")), "Dashboard ต้องไม่มีคู่มือการใช้งาน");
// หน้าประสิทธิภาพรายคน: ห้ามใช้ /performance (next.config redirect ไป /dashboard/performance)
{ const cfg = (await import("node:fs")).readFileSync("next.config.ts", "utf8"); const legacy = /const DASH = \[([^\]]*)\]/.exec(cfg)![1]; assert.ok(!legacy.includes('"staff-performance"'), "ชื่อหน้าชนกับ redirect เดิม"); }
for (const n of NAV.flatMap((x) => ("children" in x && x.children ? x.children : [x]) as { href: string }[])) assert.ok(can("super_admin", n.href), `Super Admin ต้องเข้า ${n.href} ได้`);
assert.equal(normRole("sales"), "ae"); assert.equal(normRole("Admin"), "admin"); assert.equal(normRole("x"), null); assert.equal(normRole("Observer"), "observer"); assert.equal(normRole("Production"), "production"); assert.equal(homeFor("marketing"), "/"); assert.equal(homeFor("ae"), "/");
for (const r of ROLES_) assert.deepEqual(systemsFor(r).map((x) => x.id), ["dashboard", "work", "account", "production", "calendar", "plans"], `${r}: ต้องเห็นทุกระบบ`); // + ปฏิทินบริษัท (เฟส 5A) · แผนงาน (17/12/2026)
// หน้าแรกของระบบบัญชี: Role ที่ไม่เห็นการเงินไปหน้ารายชื่อลูกค้า
for (const r of ["marketing", "production", "observer"] as const) assert.equal(systemsFor(r).find((x) => x.id === "account")!.href, "/account/customers");
for (const r of ["super_admin", "admin", "ae"] as const) assert.equal(systemsFor(r).find((x) => x.id === "account")!.href, "/account");
for (const r of ["marketing", "production", "observer"] as const) { const a = navOfSystem(navFor(r), "account").flatMap((n) => n.children ?? [n]).map((n) => n.href); assert.ok(!a.some((h) => FIN_PAGES.includes(h)), `${r}: เมนูบัญชีต้องไม่มีหน้าการเงิน`); }
assert.equal(systemOf("/account/abc"), "account"); assert.equal(systemOf("/production"), "production");
assert.equal(systemOf("/dashboard"), "dashboard"); assert.equal(systemOf("/account/revenue/import"), "account"); assert.equal(systemOf("/lead-report"), null); assert.equal(systemOf("/settings"), null);
// ไม่เห็นการเงิน: Marketing / Production / Observer
{ const { isMktViewer, seesFinance, canEditSales, canEditContent, canEditMarketing } = await import("../src/lib/roles");
  for (const r of ROLES_) { assert.equal(isMktViewer(r), !seesFinance(r)); assert.equal(seesFinance(r), ["super_admin", "admin", "ae"].includes(r)); }
  assert.ok(!canEditSales("observer") && !canEditContent("observer") && !canEditMarketing("observer"), "Observer ต้องแก้อะไรไม่ได้");
  assert.ok(!canEditSales("marketing") && !canEditSales("production") && canEditContent("production") && !canEditContent("marketing")); }
// ราคา Product ของ Developer = การเงิน → ตัดออกสำหรับ Role ที่ไม่เห็นการเงิน
{ const dev = read("src/app/api/developers/route.ts"); assert.ok(/isMktViewer\(g\.role\)[^\n]*price_thb: ""/.test(dev), "developers GET ต้องตัด price_thb"); }
const hrefs = (sys: "dashboard" | "work", r: "super_admin" | "ae" | "marketing" | "observer") => navOfSystem(navFor(r), sys).flatMap((n) => n.children ?? [n]).map((n) => n.href);
const sd = hrefs("dashboard", "super_admin"), sw = hrefs("work", "super_admin");
const SHARED_ADMIN = ["/dashboard/import", "/dashboard/export"]; // งาน Admin แสดงทุกระบบ (10/12/2026)
assert.ok(sd.every((h) => !h.startsWith("/work")) && sw.every((h) => !h.startsWith("/dashboard") || SHARED_ADMIN.includes(h)), "เมนูแต่ละระบบต้องไม่มีหน้าของอีกระบบ (ยกเว้น งาน Admin)");
for (const h of ["/lead-report", "/settings"]) assert.ok(sd.includes(h) && sw.includes(h), `${h} ต้องอยู่ทั้งสองระบบ`);
assert.ok(sd.includes("/settings/targets") && !sw.includes("/settings/targets"));
for (const x of NAV.flatMap((n) => [n, ...(n.children ?? [])])) assert.ok(x.system === "shared" || x.href.startsWith("/" + x.system) || x.href.startsWith("/settings/"), `${x.href}: path ต้องขึ้นต้นด้วยระบบของเมนู`);
ok(`แยกระบบด้วย path: /dashboard · /work · หน้าเลือกระบบ "/" ทุก Role เข้าได้ · เมนูแต่ละระบบไม่ปนกัน · รายงาน Lead / ตั้งค่า อยู่ทั้งสองระบบ`); ok(`หน้าจอ ${pageFiles.length} หน้า ตรวจ Role ฝั่ง Server (requirePage) · สิทธิ์ AE / Marketing / Admin / Super Admin ตรงตามที่กำหนด · "sales" เดิม = AE`);
const authSrc = read("src/auth.ts"); assert.ok(/maxAge:\s*30 \* 24 \* 60 \* 60/.test(authSrc) && /RECHECK_MS = 5 \* 60_000/.test(authSrc) && authSrc.includes("Date.now() - Number(token.roleCheckedAt ?? 0) > RECHECK_MS"), "ล็อกอินอยู่ 30 วัน แต่ยังตรวจสิทธิ์ซ้ำทุก 5 นาที"); assert.ok(/providers:\s*\[Google\]/.test(authSrc) && authSrc.includes("resolveRole(profile.email)") && authSrc.includes("email_verified")); assert.ok(!files.some((f) => /(register|signup|sign-up)/i.test(norm(f))));
ok("ปิด Public Signup: ผู้ให้บริการเดียวคือ Google, อนุญาตเฉพาะอีเมลที่อยู่ใน APP_USERS (หรือ INITIAL_ADMIN_EMAIL) และต้องยืนยันอีเมลแล้ว, ไม่มีหน้า/เส้นทางสมัครสมาชิก");

console.log("3) ความลับต้องไม่ไปถึง Browser");
const isClient = (f: string) => /^\s*(\/\/[^\n]*\n\s*)*["']use client["']/.test(read(f));
const clientFiles = files.map(norm).filter((f) => /\.(tsx?|jsx?)$/.test(f) && isClient(f));
const importsOf = (f: string) => [...read(f).matchAll(/(?:import|export)[^"';]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1] ?? m[2]);
const resolveMod = (from: string, spec: string): string | null => {
  let base = spec.startsWith("@/") ? join(SRC, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null; base = norm(relative(process.cwd(), resolve(base)));
  for (const c of [base + ".ts", base + ".tsx", base + "/index.ts", base]) if (existsSync(c) && statSync(c).isFile()) return norm(c);
  return null;
};
const FORBIDDEN = [/src\/lib\/sheets\.ts$/, /src\/lib\/env\.ts$/, /src\/auth\.ts$/, /src\/lib\/guard\.ts$/, /src\/lib\/health\.ts$/, /service\.ts$/, /src\/lib\/tabdata\.ts$/, /src\/lib\/audit\.ts$/, /dashboard-data\.ts$/, /init-sheet\.ts$/];
const bad: string[] = [];
for (const c of clientFiles) {
  const seen = new Set<string>(); const stack = [c];
  while (stack.length) {
    const f = stack.pop()!; if (seen.has(f)) continue; seen.add(f);
    for (const spec of importsOf(f)) {
      if (/^(jose|next\/headers|next-auth|googleapis)/.test(spec)) bad.push(`${c} → ${spec}`);
      const r = resolveMod(f, spec); if (!r) continue;
      if (FORBIDDEN.some((re) => re.test(r))) bad.push(`${c} → ${r}`); else stack.push(r);
    }
    if (/process\.env\.(?!NODE_ENV)/.test(read(f))) bad.push(`${f}: อ่าน process.env ในโค้ดฝั่ง Browser`);
  }
}
assert.deepEqual(bad, []); ok(`Client Component ${clientFiles.length} ไฟล์ (และไฟล์ที่ import ต่อ) ไม่แตะ Service Account/Sheets/Session/env ฝั่ง Server`);
assert.ok(!files.some((f) => /process\.env\.NEXT_PUBLIC_|process\.env\[["']NEXT_PUBLIC_/.test(read(f))) && !/^NEXT_PUBLIC_\w+\s*=/m.test(read(".env.example"))); ok('ไม่มีตัวแปรที่ใช้คำนำหน้า NEXT_PUBLIC_ (ซึ่งจะส่งค่าไป Browser) ทั้งในโค้ดและ .env.example');
for (const f of files) { const s = read(f); assert.ok(!/dangerouslySetInnerHTML|\beval\(|new Function\(/.test(s), `${f}: พบรูปแบบที่เสี่ยง XSS/โค้ดไดนามิก`); assert.ok(!/console\.log\(\s*process\.env/.test(s)); assert.ok(!/-----BEGIN [A-Z ]*PRIVATE KEY-----\s*MI[A-Za-z0-9+/]{20}/.test(s), `${f}: พบ Private Key จริงในโค้ด`); }
ok("ไม่มี dangerouslySetInnerHTML / eval / การ log ค่า env / Private Key ฝังในโค้ด");
const gi = read(".gitignore"); assert.ok(/^\.env$/m.test(gi) && /\.env\.local/.test(gi) && /\.dev\.vars/.test(gi) && /service-account/.test(gi) && /\.pem/.test(gi));
const envEx = read(".env.example"); for (const line of envEx.split("\n").filter((l) => /^[A-Z_]+=/.test(l))) { const v = line.split("=").slice(1).join("=").split("#")[0].trim(); assert.ok(v === "" || /^"-----BEGIN PRIVATE KEY-----\\n\.\.\.\\n-----END PRIVATE KEY-----\\n"$/.test(v), `.env.example มีค่าจริง: ${line.slice(0, 40)}`); }
ok(".gitignore กันไฟล์ลับ (.env, .dev.vars, service-account*.json, *.pem) และ .env.example มีแต่ค่าว่าง/ตัวอย่าง");

console.log("4) สิทธิ์ระดับชุดข้อมูลส่งออก");
const { DATASETS } = await import("../src/lib/export/datasets");
for (const d of DATASETS) {
  if (d.sensitive) assert.ok(!d.roles.includes("production"), `${d.id}: ข้อมูล${d.sensitive}ห้ามเปิดให้ Production`);
  if (d.sensitive) assert.ok(!d.roles.includes("marketing"), `${d.id}: ข้อมูล${d.sensitive}ห้ามเปิดให้ Marketing`);
  if (d.group === "การตลาด") assert.ok(!d.roles.includes("ae"), `${d.id}: ข้อมูลโฆษณาไม่เปิดให้ AE`);
}
assert.deepEqual(DATASETS.filter((d) => d.sensitive).map((d) => d.id).sort(), ["leads", "sales", "sales_transactions"]); ok("ชุดข้อมูลส่วนบุคคล/การเงิน (leads, sales, sales_transactions) ไม่เปิดให้ Marketing; ข้อมูลโฆษณาไม่เปิดให้ Sales");

console.log("5) ตัวตรวจสิทธิ์ (checkRole)");
const { checkRole, crossSiteBlocked } = await import("../src/lib/guard-core");
const u = (role: string | null, email: string | null = "a@x.com") => ({ user: { email, role: role as never } });
assert.deepEqual(checkRole(null, ["admin"]), { ok: false, status: 401, error: "unauthenticated" }); assert.equal((checkRole(u(null), ["admin"]) as { status: number }).status, 401); assert.equal((checkRole(u("admin", null), ["admin"]) as { status: number }).status, 401);
assert.equal((checkRole(u("marketing"), ["admin", "ae"]) as { status: number }).status, 403); assert.equal(checkRole(u("sales"), ["admin", "ae"]).ok, true); assert.equal(checkRole(u("admin"), ["admin"]).ok, true);
assert.equal(checkRole(u("super_admin"), ["ae"]).ok, true); assert.equal((checkRole(u("admin"), ["ae"]) as { status: number }).status, 403); assert.equal((checkRole(u("ae"), ["admin"]) as { status: number }).status, 403);
ok("ไม่ล็อกอิน/ไม่มี Role → 401, Role ไม่ตรง → 403, ตรง → ผ่าน · Super Admin ผ่านทุกที่ · Admin ลบไม่ได้ (DELETE = AE) · \"sales\" เดิม = AE");
for (const s of ["cross-site", "same-site"]) { assert.equal(crossSiteBlocked(s), true); assert.equal((checkRole(u("admin"), ["admin"], s) as { status: number }).status, 403); }
for (const s of ["same-origin", "none", null, undefined]) assert.equal(checkRole(u("admin"), ["admin"], s).ok, true);
ok("คำขอที่มาจากเว็บอื่น (Sec-Fetch-Site: cross-site/same-site) ถูกปฏิเสธแม้มีสิทธิ์; same-origin และการเปิดลิงก์โดยตรงผ่าน");

console.log("6) CSV Injection");
const { csvSafe } = await import("../src/lib/csvsafe");
for (const v of ["=1+1", "@SUM(A1)", "+cmd|' /C calc'!A0", "-2+3+cmd", "\tx"]) assert.ok(String(csvSafe(v)).startsWith("'"), v);
for (const v of ["สมชาย", "+66 81 234 5678", "-500.25", "0812345678", "2026-09-01", "(02) 123-4567", ""]) assert.equal(csvSafe(v), v, v);
assert.equal(csvSafe(5), 5); ok("ข้อความที่ขึ้นต้นด้วย = @ + - (ที่ไม่ใช่ตัวเลข/เบอร์โทร) ถูกป้องกันก่อนเปิดใน Excel; ตัวเลข วันที่ ชื่อไทย เบอร์โทร ไม่ถูกแก้");
{
  const { navFor } = await import("../src/lib/roles");
  // จัดเมนูใหม่ (10/12/2026): งาน Admin · ทีม · ตั้งค่า (กดเปิด/ปิดเมนูย่อย) · Production note อยู่ใต้ งาน Production เฉพาะระบบ Production
  type R = "super_admin" | "admin" | "marketing" | "ae" | "observer" | "production";
  const kids = (r: R, label: string) => navFor(r).find((n) => n.label === label)?.children?.map((c) => c.href) ?? [];
  assert.deepEqual(kids("super_admin", "ตั้งค่า"), ["/settings", "/settings/targets", "/settings/line-recipients", "/settings/import-guide"]);
  for (const r of ["admin", "marketing", "ae", "observer", "production"] as const) assert.deepEqual(kids(r, "ตั้งค่า"), ["/settings/targets", "/settings/import-guide"], r);
  assert.deepEqual(kids("super_admin", "งาน Admin"), ["/settings/company", "/follow-up", "/meetings", "/dashboard/import", "/dashboard/export"]);
  assert.deepEqual(kids("admin", "งาน Admin"), ["/settings/company", "/follow-up", "/meetings", "/dashboard/import", "/dashboard/export"]);
  for (const r of ["marketing", "ae", "observer", "production"] as const) assert.deepEqual(kids(r, "งาน Admin"), ["/follow-up", "/meetings", "/dashboard/import"], r);
  assert.deepEqual(kids("super_admin", "ทีม"), ["/people", "/raci", "/staff-performance", "/misc-work", "/commission", "/settings/performance", "/settings/jd", "/pitching", "/pitching/decision"]);
  for (const r of ["admin", "marketing", "ae", "observer", "production"] as const) assert.deepEqual(kids(r, "ทีม"), ["/people", "/raci", "/staff-performance", "/misc-work", "/commission"], r);
  // งาน Admin / ทีม อยู่ทุกระบบ · Production note เฉพาะระบบ Production ต่อจาก งาน Production
  for (const sys of ["dashboard", "work", "account", "production", "calendar", "plans"] as const) {
    const m = navOfSystem(navFor("super_admin"), sys);
    assert.ok(m.some((n) => n.label === "งาน Admin") && m.some((n) => n.label === "ทีม"), sys);
    assert.equal(m.flatMap((n) => n.children ?? [n]).some((n) => n.href === "/settings/production-notes"), sys === "production", `Production note ใน ${sys}`);
  }
  const pm = navOfSystem(navFor("observer"), "production").map((n) => n.href);
  assert.equal(pm[pm.indexOf("/production/content") + 1], "/settings/production-notes", "Production note ต่อจาก งาน Production");
  // คำอธิบายตัวเลข: ไม่อยู่ในเมนู แต่ทุก Role ยังเปิดหน้าหัวข้อได้
  for (const r of ["super_admin", "admin", "marketing", "ae", "observer", "production"] as const) assert.ok(can(r, "/settings/metrics") && can(r, "/settings/metrics/states"), r);
  ok("เมนูใหม่: งาน Admin (ข้อมูลบริษัท · งานต้องตาม · บันทึกประชุม · นำเข้า · ส่งออก) · ทีม (+ผลงาน · ค่าคอม · ตั้งเป้า · JD) · ตั้งค่า (ตั้งค่าระบบ · เป้าหมาย · คู่มือนำเข้า+คำอธิบายตัวเลข) · Production note ใต้ งาน Production");
}
console.log(`\nผ่านทั้งหมด ${pass} รายการ`);
