/**
 * Role (4/11/2026)
 * - super_admin: ทำได้ทุกอย่าง (เดิม admin) · ตั้งค่าระบบ / ผู้ใช้ / เตรียม Sheet / ลบข้อมูล / ยืนยันนำเข้าไฟล์ซ้ำ
 * - admin: เห็นทุกหน้า (ยกเว้นตั้งค่าระบบ) · นำเข้า CSV · เพิ่ม/แก้ข้อมูลได้ แต่ลบไม่ได้
 * - ae: ฝ่ายขาย + Project (เดิม sales — ค่า "sales" ใน Sheet ถือเป็น ae)
 * - marketing: ดูอย่างเดียว — ภาพรวม · การตลาด · รายงาน Lead · คำอธิบายตัวเลข
 * - observer: ดูอย่างเดียวทุกหน้า (ยกเว้นหน้าเฉพาะ Super Admin · ส่งออก/นำเข้า = Admin ขึ้นไป · ไม่เห็นการเงิน) (11/11/2026)
 * - ทุก Role เปิดดูได้ทุกหน้า (11/11/2026) ยกเว้น: ตั้งค่าระบบ / ตั้งเป้ารายคน = Super Admin · ส่งออก / นำเข้า Revenue = Admin ขึ้นไป
 *   · หน้าการเงิน (เอกสารบัญชี / สรุปบัญชี / Revenue) = Super Admin, Admin, AE · แก้ไขได้ตามสิทธิ์เดิม (ตรวจที่ API)
 * - production: ดูอย่างเดียว — Dashboard (เหมือน Marketing) + ระบบ Production (ดูงาน · แก้ไขได้เฉพาะ Admin ขึ้นไป) (5/11/2026)
 */
export type Role = "super_admin" | "admin" | "ae" | "marketing" | "production" | "observer";
export const ROLES: Role[] = ["super_admin", "admin", "ae", "marketing", "production", "observer"];
export const ROLE_LABEL: Record<Role, string> = { super_admin: "Super Admin", admin: "Admin", ae: "AE", marketing: "Marketing", production: "Production", observer: "Observer" };
export const normRole = (v: unknown): Role | null => {
  const r = String(v ?? "").trim().toLowerCase();
  if (r === "sales") return "ae"; // ชื่อเดิม
  return (ROLES as string[]).includes(r) ? (r as Role) : null;
};
/** ลบข้อมูลได้ (Lead / Developer / Home Builder / Product) — Admin ลบไม่ได้ */
export const canDelete = (role: Role) => role === "super_admin" || role === "ae";
/** ยืนยันนำเข้าไฟล์ที่เคยนำเข้าแล้ว — Super Admin เท่านั้น */
export const canOverrideImport = (role: Role) => role === "super_admin";
/** ไม่เห็นตัวเลขการเงิน (ยอดขาย / ราคา / Revenue) — Marketing, Production, Observer */
export const isMktViewer = (role: Role) => role === "marketing" || role === "production" || role === "observer";
/** เห็นตัวเลขการเงิน */
export const seesFinance = (role: Role) => role === "super_admin" || role === "admin" || role === "ae";
/** แก้บอร์ด Content / รายงานลูกค้า (ระบบ Production) */
export const canEditContent = (role: Role) => role === "super_admin" || role === "admin" || role === "ae" || role === "production";
/** แก้ข้อมูลงานขาย (Leads / Developer / Home Builder) */
export const canEditSales = (role: Role) => role === "super_admin" || role === "admin" || role === "ae";
/** เพิ่ม / แก้ข้อมูลการตลาด (LINE OA, Website, เป้าหมาย, นำเข้า) */
export const canEditMarketing = (role: Role) => role === "super_admin" || role === "admin";

/**
 * ระบบย่อย (4/11/2026): แยกด้วย path — /dashboard = Dashboard การตลาด · /work = ติดตามงาน
 * หน้าที่ใช้ร่วมกัน (รายงาน Lead, ตั้งค่า) อยู่ที่ path เดิม และแสดงในเมนูของทุกระบบ
 * บัญชี / Production: เปิดใช้ 5/11/2026
 */
export type SystemId = "dashboard" | "work" | "account" | "production" | "calendar" | "plans";
export type NavItem = { href: string; label: string; roles: Role[]; group?: string; icon?: string; children?: NavItem[]; system?: SystemId | "shared"; hideIn?: SystemId[] };

const ALL: Role[] = ["super_admin", "admin", "ae", "marketing", "production", "observer"];
// ทุก Role ดูได้ทุกหน้า (11/11/2026) — MKT / SALES ในเมนู = ALL · สิทธิ์แก้ไขตรวจที่ API
const MKT: Role[] = ALL;
const SALES: Role[] = ALL;
const FIN: Role[] = ["super_admin", "admin", "ae"]; // หน้าการเงิน
const DATA: Role[] = ["super_admin", "admin"]; // นำเข้า / ส่งออก / เป้าหมาย / คู่มือนำเข้า
const SUPER: Role[] = ["super_admin"];

/** เปิดเมนูระบบทีมตามเฟสที่ทำเสร็จ: false = ซ่อนเมนูและเข้าหน้าไม่ได้ (canAccess ใช้ NAV) · เฟส 1 = /people · เฟส 3 = /raci */
export const TEAM_LIVE: Record<string, boolean> = { "/people": true, "/raci": true };

// Marketing ไม่เห็น Leads/Sales (PII) ตามค่าเริ่มต้น
export const NAV: NavItem[] = [
  // จัดกลุ่มเมนู (31/10/2026): group = หัวข้อกลุ่มในเมนูด้านข้าง · icon = ชื่อไอคอนใน Sidebar (แสดงเมื่อย่อเมนู)
  { href: "/dashboard", label: "ภาพรวมการตลาด", roles: MKT, icon: "home", system: "dashboard" },
  { href: "/dashboard/performance", label: "Marketing Performance", roles: MKT, group: "การตลาด", icon: "chart", system: "dashboard" },
  { href: "/dashboard/facebook-page", label: "Facebook Page", roles: MKT, group: "การตลาด", icon: "page", system: "dashboard" },
  { href: "/dashboard/facebook-ads", label: "Facebook Ads", roles: MKT, group: "การตลาด", icon: "megaphone", system: "dashboard" },
  { href: "/dashboard/google-ads", label: "Google Ads", roles: MKT, group: "การตลาด", icon: "search", system: "dashboard" },
  { href: "/dashboard/line-oa", label: "LINE OA", roles: MKT, group: "การตลาด", icon: "chat", system: "dashboard" },
  { href: "/dashboard/website", label: "Website", roles: MKT, group: "การตลาด", icon: "globe", system: "dashboard" },
  { href: "/work/leads", label: "Leads", roles: SALES, group: "ฝ่ายขาย", icon: "users", system: "work" },
  { href: "/work/seller-leads", label: "คนต้องการขาย", roles: SALES, group: "ฝ่ายขาย", icon: "board", system: "work" },
  { href: "/work/buyer-leads", label: "คนต้องการซื้อ", roles: SALES, group: "ฝ่ายขาย", icon: "board", system: "work" },
  { href: "/lead-report", label: "รายงาน Lead", roles: ALL, group: "รายงาน", icon: "report", system: "shared", hideIn: ["account", "production"] }, // ไม่แสดงในระบบบัญชี / Production (5/11/2026)
  { href: "/work/developers", label: "Developer", roles: SALES, group: "Project", icon: "building", system: "work" },
  { href: "/work/sale-developer", label: "Sale developer", roles: SALES, group: "Project", icon: "board", system: "work" },
  { href: "/work/home-builders", label: "Home Builder", roles: SALES, group: "Project", icon: "building", system: "work" }, // 1/11/2026
  { href: "/work/sale-home-builder", label: "Sale home builder", roles: SALES, group: "Project", icon: "board", system: "work" },
  { href: "/account/revenue", label: "Revenue", roles: FIN, icon: "chart", system: "account" }, // ย้ายมาอยู่ในระบบบัญชี 5/11/2026 (เดิม /work/sales) — // ยอดขาย FlowAccount (มาจากโครงการหมู่บ้าน) — เปลี่ยนชื่อจาก Sales 31/10/2026
  // ระบบบัญชี + Production (5/11/2026): ดู/ออกเอกสาร = Super Admin, Admin, AE · ยืนยันชำระเงิน/เริ่มงาน/แก้ Job = Super Admin, Admin (ตรวจที่ API)
  { href: "/account/summary", label: "สรุปบัญชี", roles: FIN, icon: "report", system: "account" },
  { href: "/account", label: "เอกสารบัญชี", roles: FIN, icon: "money", system: "account" },
  { href: "/account/customers", label: "รายชื่อลูกค้า", roles: SALES, icon: "users", system: "account" },
  { href: "/account/products", label: "Product", roles: SALES, icon: "board", system: "account" },
  { href: "/production/content", label: "งาน Production", roles: ALL, icon: "board", system: "production" },
  { href: "/settings/production-notes", label: "Production note", roles: ALL, icon: "book", system: "production" }, // ทุกคนดู · Admin+ แก้ · รหัสผ่านต้องใส่รหัสเปิดดู (24/11/2026) · ย้ายมาใต้ งาน Production เฉพาะระบบ Production (10/12/2026)
  { href: "/calendar", label: "ปฏิทินบริษัท", roles: ALL, icon: "calendar", system: "calendar" },
  { href: "/plans", label: "แผนงาน", roles: ALL, icon: "board", system: "plans" }, // ระบบทีม (17/12/2026): ทุกคนดู · Super Admin / Admin สร้าง · คนรับผิดชอบอัปเดตงานตัวเอง
  { href: "/calendar/manual", label: "คู่มือทีมและปฏิทิน", roles: ALL, icon: "book", system: "calendar" }, // เฟส 6 (10/12/2026) // ระบบทีม เฟส 5A (10/12/2026): ทุก Role เปิดได้ · เห็นรายการตามสิทธิ์ (ตรวจที่ API)
  // จัดเมนูใหม่ (10/12/2026): หัวข้อที่มีเมนูย่อย = กดเพื่อเปิด/ปิด (Sidebar) · งาน Admin / ทีม / ตั้งค่า แสดงทุกระบบ
  { href: "/follow-up", label: "งาน Admin", roles: ALL, icon: "board", system: "shared", children: [
    { href: "/settings/company", label: "ข้อมูลบริษัท", roles: DATA, icon: "calendar", system: "shared" }, // อีเวนต์ + วันจัดงาน · วันหยุดบริษัท · สิ่งที่รอจากลูกค้า — Super Admin / Admin
    { href: "/follow-up", label: "งานต้องตาม", roles: ALL, icon: "board", system: "shared" }, // Admin office (2/12/2026) — คนที่ไม่มีตำแหน่ง Admin office เปิดแล้วเห็นข้อความแจ้ง
    { href: "/meetings", label: "บันทึกประชุม", roles: ALL, icon: "book", system: "shared" }, // 8/12/2026 — ทุกคนดู · Admin office / Super Admin สร้าง
    { href: "/dashboard/import", label: "นำเข้า CSV", roles: ALL, icon: "upload", system: "shared" }, // ทุก Role เปิดได้ (ไม่มีสิทธิ์นำเข้า = ดูประวัติอย่างเดียว)
    { href: "/dashboard/export", label: "ส่งออกข้อมูล", roles: DATA, icon: "download", system: "shared" },
  ] },
  // ระบบทีม (10/12/2026): หน้าบุคคล (1:1 · JD · พิชชิ่ง · หน้าที่) · หน้าที่ของทีม (RACI) · ผลงาน / ค่าคอม / ตั้งเป้า / JD — รายการที่เฟสยังไม่ทำซ่อนด้วย TEAM_LIVE
  // ทุก Role เปิดเมนูได้ แต่ข้อมูลรายคนตรวจที่ API/Service ด้วย people-guard.ts (เห็นเฉพาะ Super Admin และเจ้าตัว)
  { href: "/people", label: "ทีม", roles: ALL, icon: "users", system: "shared", children: ([
    { href: "/people", label: "หน้าบุคคล", roles: ALL, icon: "users", system: "shared" },
    { href: "/raci", label: "หน้าที่ของทีม", roles: ALL, icon: "board", system: "shared" },
    { href: "/staff-performance", label: "ประสิทธิภาพรายคน", roles: ALL, icon: "target", system: "shared" }, // Admin เห็นทุกคน / คนอื่นเห็นของตัวเอง
    { href: "/misc-work", label: "งานจิปาถะ", roles: ALL, icon: "book", system: "shared" }, // ย้ายจากท้ายหน้าประสิทธิภาพรายคน (12/12/2026) · Super Admin / Admin เห็นทุกคน คนอื่นเห็นของตัวเอง
    { href: "/commission", label: "ค่าคอม", roles: ALL, icon: "money", system: "shared" }, // พนักงานเห็นของตัวเอง · Super Admin / Admin เห็นทุกคน
    { href: "/settings/performance", label: "ตั้งเป้าประสิทธิภาพรายคน", roles: SUPER, icon: "target", system: "shared" },
    { href: "/settings/jd", label: "เช็กลิสต์ JD", roles: SUPER, icon: "book", system: "shared" }, // แม่แบบ JD · นำเข้าจากข้อความ · ผูกคน
    { href: "/pitching", label: "พิชชิ่ง", roles: SUPER, icon: "target", system: "shared" }, // เฟส 4 (10/12/2026): Super Admin เท่านั้น
    { href: "/pitching/decision", label: "สรุปตัดสิน", roles: SUPER, icon: "chart", system: "shared" },
  ] as NavItem[]).filter((c) => TEAM_LIVE[c.href] !== false) },
  // ตั้งค่า: ตั้งค่าระบบ (Super Admin) · ตั้งเป้าหมายบริษัท (เดิม เป้าหมายรายเดือน) · คู่มือนำเข้าข้อมูล (รวมคำอธิบายตัวเลข 10/12/2026)
  { href: "/settings", label: "ตั้งค่า", roles: ALL, icon: "gear", system: "shared", children: [
    { href: "/settings", label: "ตั้งค่าระบบ", roles: SUPER, icon: "gear", system: "shared" },
    { href: "/settings/targets", label: "ตั้งเป้าหมายบริษัท", roles: ALL, icon: "target", system: "dashboard" },
    { href: "/settings/line-recipients", label: "ผู้รับสรุปทีม (LINE)", roles: SUPER, icon: "chat", system: "shared" }, // ย้ายจาก LILY (17/12/2026)
    { href: "/settings/import-guide", label: "คู่มือนำเข้าข้อมูล", roles: ALL, icon: "book", system: "dashboard" },
  ] },
  // คู่มือการใช้งานแบบเป็นขั้นตอน (5/11/2026): อยู่ล่างสุดของเมนูแต่ละระบบ · Dashboard ไม่มี (มี คู่มือนำเข้าข้อมูล / คำอธิบายตัวเลข อยู่แล้ว)
  { href: "/work/manual", label: "คู่มือการใช้งาน", roles: SALES, icon: "book", system: "work" },
  { href: "/account/manual", label: "คู่มือการใช้งาน", roles: SALES, icon: "book", system: "account" },
  { href: "/production/manual", label: "คู่มือการใช้งาน", roles: ALL, icon: "book", system: "production" },
  { href: "/plans/manual", label: "คู่มือการใช้งาน", roles: ALL, icon: "book", system: "plans" }, // คู่มือแผนงาน (17/12/2026)
];

/** เมนูตาม Role: ตัดเมนูย่อยที่ไม่มีสิทธิ์ · เมนูหลักชี้ไปเมนูย่อยแรกที่เข้าได้ (ไม่มีเมนูย่อยเหลือ = ซ่อน) */
export function navFor(role: Role): NavItem[] {
  return NAV.filter((n) => n.roles.includes(role)).flatMap((n) => {
    if (!n.children) return [n];
    const children = n.children.filter((c) => c.roles.includes(role));
    return children.length ? [{ ...n, href: children[0].href, children }] : [];
  });
}

export type SystemDef = { id: SystemId; label: string; desc: string; href: string; prefix: string; roles: Role[]; soon?: boolean };
/** ระบบย่อยทั้งหมด (ปุ่มแถบด้านบน + หน้าเลือกระบบ "/") · href = หน้าแรกของระบบ (หน้าที่โหลดเบา) */
export const SYSTEMS: SystemDef[] = [
  { id: "dashboard", label: "Dashboard", desc: "การตลาด · Facebook / Google / LINE OA / Website · นำเข้า-ส่งออกข้อมูล", href: "/dashboard/facebook-ads", prefix: "/dashboard", roles: MKT },
  { id: "work", label: "ติดตามงาน", desc: "Leads คนต้องการซื้อ / ขาย · Developer · Home Builder", href: "/work/leads", prefix: "/work", roles: SALES },
  { id: "account", label: "บัญชี", desc: "ใบเสนอราคา · ใบวางบิล · ใบแจ้งหนี้ · ใบเสร็จ · สรุปยอดรอเรียกเก็บ · Revenue", href: "/account", prefix: "/account", roles: SALES },
  { id: "production", label: "Production", desc: "บอร์ด Content ผลิตถึงเผยแพร่ · รายงานลูกค้า · สร้างการ์ดอัตโนมัติเมื่อเปิด Job", href: "/production/content", prefix: "/production", roles: ALL },
  { id: "calendar", label: "ปฏิทิน", desc: "นัดหมาย · งาน Production · งานจากประชุม · นัดลูกค้า · 1:1 · โน้ตส่วนตัว รวมในที่เดียว", href: "/calendar", prefix: "/calendar", roles: ALL },
  { id: "plans", label: "แผนงาน", desc: "แผนงานของทีม · ไทม์ไลน์เฟส · งานย่อยแท็กคน · เป้าและความคืบหน้า · ผูกการ์ด Production", href: "/plans", prefix: "/plans", roles: ALL },
];
/** หน้าแรกของระบบสำหรับ Role = หน้าแรกที่เข้าได้ (เช่น บัญชีของ Role ที่ไม่เห็นการเงิน → รายชื่อลูกค้า) (11/11/2026) */
export const systemHref = (role: Role, x: SystemDef) => {
  if (canAccess(role, x.href)) return x.href;
  return navOfSystem(navFor(role), x.id).flatMap((n) => n.children ?? [n]).find((n) => n.system === x.id)?.href ?? x.href;
};
export const systemsFor = (role: Role) => SYSTEMS.filter((x) => !x.soon && x.roles.includes(role)).map((x) => ({ ...x, href: systemHref(role, x) }));
/** ระบบของ path (หน้าที่ใช้ร่วมกันคืน null) */
export const systemOf = (path: string): SystemId | null => SYSTEMS.find((x) => path === x.prefix || path.startsWith(x.prefix + "/"))?.id ?? null;
/** เมนูของระบบหนึ่ง = เมนูของระบบนั้น + เมนูที่ใช้ร่วมกัน */
export const navOfSystem = (items: NavItem[], sys: SystemId | null) => items.filter((n) => (n.system === "shared" || !n.system || n.system === sys) && !(sys && n.hideIn?.includes(sys)))
  .map((n) => (n.children ? { ...n, children: n.children.filter((c) => c.system === "shared" || !c.system || c.system === sys) } : n))
  .map((n) => (n.children && n.children.length ? { ...n, href: n.children[0].href } : n))
  .filter((n) => !n.children || n.children.length);

/** หน้าแรกหลังเข้าสู่ระบบ = หน้าเลือกระบบ (4/11/2026) */
export const homeFor = (_role?: string) => "/";

/** สิทธิ์เข้าหน้า (ใช้ NAV เป็นที่เดียว) · หน้าย่อยใช้สิทธิ์ของเมนูที่ยาวที่สุดที่ตรงกัน เช่น /settings/metrics/x → /settings/metrics · /sales/import = นำเข้า (DATA) */
const EXTRA: Record<string, Role[]> = { "/account/revenue/import": DATA, "/": ALL, "/production": ALL, "/production/reports": ALL, "/production/costs": ["super_admin", "admin"] }; // ต้นทุนงาน / GP = Admin ขึ้นไป (8/12/2026) // /production = มุมมอง Job ในเมนูเดียวกับบอร์ด Content
/** หน้าที่ไม่มีในเมนูแต่ยังเปิดได้ (รวมหน้าย่อย) · คำอธิบายตัวเลข รวมเข้า คู่มือนำเข้าข้อมูล 10/12/2026 */
const HIDDEN: NavItem[] = [{ href: "/settings/metrics", label: "คำอธิบายตัวเลข", roles: MKT }];
export function canAccess(role: Role | null | undefined, path: string): boolean {
  if (!role) return false;
  if (EXTRA[path]) return EXTRA[path].includes(role);
  const items = [...NAV.flatMap((n) => [n, ...(n.children ?? [])]).filter((n) => !n.children), ...HIDDEN];
  const hit = items.filter((n) => path === n.href || (n.href !== "/" && path.startsWith(n.href + "/"))).sort((a, b) => b.href.length - a.href.length)[0];
  return !!hit && hit.roles.includes(role);
}
