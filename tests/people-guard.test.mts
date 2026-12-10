// สิทธิ์ข้อมูลรายคน (ระบบทีม เฟส 0, 10/12/2026) · รัน: npx tsx tests/people-guard.test.mts
import assert from "node:assert/strict";
const G = await import("../src/lib/people-guard");
const { ROLES } = await import("../src/lib/roles");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };

const ME = "me@example.com", OTHER = "other@example.com";
const v = (role: string, email = ME) => ({ email, role });
const throwsStatus = (fn: () => void, status: number) => assert.throws(fn, (e) => e instanceof G.PeopleAccessError && e.status === status);

await t("ทุก Role: เห็นของตัวเองได้", () => { for (const r of ROLES) assert.equal(G.canViewPerson(v(r), ME), true, r); });
await t("ทุก Role ยกเว้น Super Admin: เห็นของคนอื่นไม่ได้ (รวม Admin / Observer)", () => {
  for (const r of ROLES) assert.equal(G.canViewPerson(v(r), OTHER), r === "super_admin", r);
});
await t("Admin ที่มีตำแหน่ง admin_office ก็เห็นของคนอื่นไม่ได้ (ตำแหน่งไม่ให้สิทธิ์เพิ่ม)", () => {
  assert.equal(G.canViewPerson({ email: ME, role: "admin", positions: ["admin_office"] } as never, OTHER), false);
  throwsStatus(() => G.requireViewPerson({ email: ME, role: "admin", positions: ["admin_office"] } as never, OTHER), 403);
});
await t("อีเมลไม่สนตัวพิมพ์เล็กใหญ่และช่องว่าง", () => {
  assert.equal(G.canViewPerson(v("ae", " Me@Example.COM "), "me@example.com"), true);
  assert.equal(G.isSelf(v("production"), "ME@EXAMPLE.COM"), true);
});
await t("'sales' เดิม = AE: เห็นเฉพาะของตัวเอง", () => { assert.equal(G.canViewPerson(v("sales"), ME), true); assert.equal(G.canViewPerson(v("sales"), OTHER), false); });
await t("ไม่ได้ล็อกอิน / ไม่มีอีเมล / Role ไม่รู้จัก → ไม่ผ่าน และ 401", () => {
  for (const bad of [null, undefined, {}, { email: ME }, { role: "super_admin" }, { email: "", role: "super_admin" }, { email: ME, role: "boss" }]) {
    assert.equal(G.canViewPerson(bad as never, ME), false);
    throwsStatus(() => G.requireViewPerson(bad as never, ME), 401);
    throwsStatus(() => G.requireSuperAdmin(bad as never), 401);
    throwsStatus(() => G.requireSelf(bad as never, ME), 401);
    throwsStatus(() => G.personScope(bad as never), 401);
  }
});
await t("เป้าหมายว่าง → ไม่ผ่าน แม้เป็น Super Admin", () => { assert.equal(G.canViewPerson(v("super_admin"), ""), false); throwsStatus(() => G.requireViewPerson(v("super_admin"), " "), 403); });
await t("requireSuperAdmin: ผ่านเฉพาะ Super Admin · Role อื่น 403", () => {
  for (const r of ROLES) r === "super_admin" ? G.requireSuperAdmin(v(r)) : throwsStatus(() => G.requireSuperAdmin(v(r)), 403);
});
await t("requireViewPerson: ทุก Role × ของตัวเอง/คนอื่น", () => {
  for (const r of ROLES) { G.requireViewPerson(v(r), ME); r === "super_admin" ? G.requireViewPerson(v(r), OTHER) : throwsStatus(() => G.requireViewPerson(v(r), OTHER), 403); }
});
await t("requireSelf: เขียนได้เฉพาะเจ้าของ · Super Admin แก้ของคนอื่นไม่ได้", () => {
  for (const r of ROLES) { G.requireSelf(v(r), ME); throwsStatus(() => G.requireSelf(v(r), OTHER), 403); }
});
await t("personScope: Super Admin = ทุกคน (null) · Role อื่น = อีเมลตัวเอง (ตัวพิมพ์เล็ก)", () => {
  for (const r of ROLES) assert.equal(G.personScope(v(r, "Me@Example.com")), r === "super_admin" ? null : ME);
});
console.log("people-guard: ผ่านทั้งหมด");

// เมนู "ทีม" (เฟส 0): ทุก Role เห็น หน้าบุคคล · หน้าที่ของทีม ซ่อนจนกว่าเฟส 3 เสร็จ (เข้า /raci ไม่ได้)
const R = await import("../src/lib/roles");
await t("เมนูทีม: ทุก Role เห็น หน้าบุคคล · /people/<อีเมล> ผ่าน canAccess · /raci ซ่อนตาม TEAM_LIVE", () => {
  for (const r of ROLES) {
    const team = R.navFor(r).find((n) => n.label === "ทีม");
    assert.ok(team, r);
    assert.deepEqual(team!.children!.map((c) => c.href), ["/people", ...(R.TEAM_LIVE["/raci"] ? ["/raci"] : []), "/staff-performance", "/commission", ...(r === "super_admin" ? ["/settings/performance", "/settings/jd", "/pitching", "/pitching/decision"] : [])]);
    assert.equal(R.canAccess(r, "/pitching"), r === "super_admin", "พิชชิ่ง = Super Admin เท่านั้น");
    assert.equal(R.canAccess(r, "/people/someone%40example.com"), true);
    assert.equal(R.canAccess(r, "/raci"), !!R.TEAM_LIVE["/raci"]);
  }
});
console.log("เมนูทีม: ผ่าน");

// ตารางชื่อเล่น–อีเมล (ผู้ใช้ยืนยัน 10/12/2026)
const N = await import("../src/lib/team-nicknames");
await t("ชื่อเล่น: ครบ 11 คน · อีเมลไม่ซ้ำ · หาได้จากชื่อเล่น / ชื่ออื่น / อีเมล · ไม่เจอ = null", () => {
  assert.equal(N.TEAM_NICKNAMES.length, 11);
  assert.equal(new Set(N.TEAM_NICKNAMES.map((x) => x.email)).size, 11);
  assert.equal(N.emailOfNick("ปาร์ค"), "jsuparkit@gmail.com");
  assert.equal(N.emailOfNick("ผู้บริหาร"), "jsuparkit@gmail.com");
  assert.equal(N.emailOfNick(" shane "), "kachen.surinnayoo@gmail.com");
  assert.equal(N.emailOfNick("จ๋า"), "porntip.buriramnayoo@gmail.com");
  assert.equal(N.emailOfNick("NOOKNICK.NAYOO@GMAIL.COM"), "nooknick.nayoo@gmail.com");
  assert.equal(N.emailOfNick("ใครก็ไม่รู้"), null); assert.equal(N.emailOfNick(""), null);
  assert.equal(N.nickOfEmail("tonsak.surinnayoo@gmail.com"), "ต้นสัก");
});
