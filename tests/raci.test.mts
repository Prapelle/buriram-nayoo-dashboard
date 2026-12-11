// หน้าที่ของทีม RACI (ระบบทีม เฟส 3, 10/12/2026): ข้อมูลตั้งต้นตรง CSV · สิทธิ์แก้ · log · ผู้ใช้ปิดใช้งาน · คำเตือน — รัน: npx tsx tests/raci.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const BOSS = "jsuparkit@gmail.com";
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: BOSS });
install("SHEET");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const S = await import("../src/lib/sheets");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const R = await import("../src/lib/raci-service");
const L = await import("../src/lib/raci");
const { TEAM_NICKNAMES, emailOfNick } = await import("../src/lib/team-nicknames");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };
const fails = async (p: Promise<unknown>, code: string) => { try { await p; } catch (e) { assert.equal((e as { code?: string }).code, code, String(e)); return; } assert.fail("ควรผิดพลาด " + code); };

await initializeSpreadsheet(BOSS);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
const ROLE: Record<string, string> = { "บุ๋มบิ๋ม": "admin", "พิม": "ae", "นุ๊กนิก": "ae", "จ๋า": "ae", "Minta": "ae", "กิว": "marketing" };
for (const n of TEAM_NICKNAMES.filter((x) => x.email !== BOSS)) await saveUser({ email: n.email, display_name: n.aliases[0] ?? n.nick, role: ROLE[n.nick] ?? "production", active: true } as never, BOSS);
await saveUser({ email: "viewer@example.com", display_name: "ผู้ชม", role: "observer", active: true } as never, BOSS);
const boss = { email: BOSS, role: "super_admin" }, bum = { email: emailOfNick("บุ๋มบิ๋ม")!, role: "admin" }, pim = { email: emailOfNick("พิม")!, role: "ae" };

await t("CSV ตั้งต้น: 25 แถว (Production 8 · Lead และงานขาย 10 · Admin office / EA 7) ทุกแถวครบช่อง", () => {
  const rows = L.parseSeed();
  assert.equal(rows.length, 25);
  const by = (g: string) => rows.filter((r) => r.group === g).length;
  assert.deepEqual([by("Production"), by("Lead และงานขาย"), by("Admin office / EA")], [8, 10, 7]);
});
let data: Awaited<ReturnType<typeof R.getRaci>>;
await t("เปิดหน้าครั้งแรกพร้อมกัน 2 คน: ข้อมูลตั้งต้นในฐานข้อมูลมีชุดเดียว (11/12/2026 — เว็บจริงเคยได้ 2 ชุด)", async () => {
  await Promise.all([R.getRaci(pim), R.getRaci(bum)]);
  assert.equal(db.rows("RACI_TASKS").length, 25);
  const k = db.rows("RACI_CELLS").map((c) => `${c.task_id}|${c.user_email}`);
  assert.equal(new Set(k).size, k.length, "ช่องไม่ซ้ำ");
});
await t("ข้อมูลซ้ำที่มีอยู่แล้ว: เปิดหน้าครั้งถัดไปซ่อมให้เอง (เหลือชุดเดียว · รหัสเดิมครบ)", async () => {
  const tk = db.rows("RACI_TASKS"), cl = db.rows("RACI_CELLS");
  const before = cl.length;
  await S.atomicWrite([{ insert: "RACI_TASKS", rows: tk.slice(0, 3).map((r) => S.toRow(Object.keys(r), r)) }, { insert: "RACI_CELLS", rows: cl.filter((c) => tk.slice(0, 3).some((x) => x.task_id === c.task_id)).map((r) => S.toRow(Object.keys(r), r)) }]);
  assert.equal(db.rows("RACI_TASKS").length, 28);
  const d = await R.getRaci(pim);
  assert.equal(d.tasks.length, 25);
  assert.equal(db.rows("RACI_TASKS").length, 25); assert.equal(db.rows("RACI_CELLS").length, before);
});
await t("โหลดครั้งแรกใส่ข้อมูลตั้งต้น · ตรงกับ CSV ทุกช่อง (ช่องว่าง = ไม่มีรหัส) · ทุก Role อ่านได้", async () => {
  data = await R.getRaci({ email: "viewer@example.com", role: "observer" });
  assert.equal(data.tasks.length, 25); assert.equal(data.canEdit, false);
  const seed = L.parseSeed();
  const nicks = "ผู้บริหาร,ต้นสัก,คเชน,ออฟ,น้อง,บุ๋มบิ๋ม,พิม,นุ๊กนิก,จ๋า,Minta".split(",");
  seed.forEach((s, i) => {
    const row = data.tasks[i];
    assert.equal(row.name, s.name); assert.equal(row.group, s.group);
    for (const nick of nicks) assert.equal(row.cells[emailOfNick(nick)!] ?? "", s.cells.find((c) => c.nick === nick)?.code ?? "", `${s.name} · ${nick}`);
  });
  assert.equal(Object.values(data.tasks.find((x) => x.name === "ยิงโฆษณาและคุมงบ")!.cells).filter((c) => c === "R/A").length, 1);
  // โหลดซ้ำไม่ใส่ซ้ำ
  await R.getRaci(pim);
  assert.equal((await S.readTabs(["RACI_TASKS"])).RACI_TASKS.rows.length, 25);
  assert.equal(data.tasks.find((x) => x.name === "ใบเสนอราคา")!.link_path, "/account");
});
await t("คอลัมน์: เรียงตามตารางชื่อเล่น (ผู้บริหารก่อน) · หัวคอลัมน์ = ชื่อเล่น · Observer ที่ไม่มีรหัสไม่เป็นคอลัมน์", () => {
  assert.deepEqual(data.columns.slice(0, 3).map((c) => c.nick), ["ผู้บริหาร", "ต้นสัก", "คเชน"]);
  assert.ok(data.columns.some((c) => c.nick === "กิว"));
  assert.ok(!data.columns.some((c) => c.email === "viewer@example.com"));
});
await t("ข้อมูลตั้งต้นไม่มีคำเตือน (ทุกแถวมี R และมี A คนเดียว)", () => {
  assert.deepEqual(data.tasks.filter((x) => x.warnings.length).map((x) => x.name), []);
});
await t("แก้ได้เฉพาะ Super Admin · Admin (admin_office) / AE → FORBIDDEN", async () => {
  const id = data.tasks[0].task_id;
  await fails(R.setCell(bum, id, pim.email, "R"), "FORBIDDEN");
  await fails(R.setCell(pim, id, pim.email, "R"), "FORBIDDEN");
  await fails(R.setCell(boss, id, pim.email, "X"), "VALIDATION");
  await fails(R.setCell(boss, id, pim.email, "R", "2027-13-01"), "VALIDATION");
});
await t("เปลี่ยนรหัส: เข้า RACI_LOG พร้อมวันที่มีผล + AUDIT · คำเตือนเมื่อ A ≠ 1 หรือไม่มี R (ไม่บล็อก)", async () => {
  const task = data.tasks.find((x) => x.name === "เขียนแคปชัน / สคริปต์")!;
  const tonsak = emailOfNick("ต้นสัก")!;
  const r1 = await R.setCell(boss, task.task_id, tonsak, "", "2027-01-15");
  assert.deepEqual(r1.warnings, ["ไม่มีคนลงมือทำ (R)"]);
  const r2 = await R.setCell(boss, task.task_id, tonsak, "A", "2027-01-15");
  assert.ok(r2.warnings.some((w) => w.includes("A) 2 คน")));
  await R.setCell(boss, task.task_id, tonsak, "R");
  const g = await R.getRaci(pim);
  assert.equal(g.tasks.find((x) => x.task_id === task.task_id)!.cells[tonsak], "R");
  assert.equal(g.log.length, 3);
  assert.deepEqual([g.log[2].from_code, g.log[2].to_code, g.log[2].effective_date, g.log[2].person], ["R", "", "2027-01-15", "ต้นสัก"]);
  assert.equal((await S.readTabs(["AUDIT_LOG"])).AUDIT_LOG.rows.filter((a) => a.action === "raci_cell").length, 3);
  assert.equal((await S.readTabs(["RACI_CELLS"])).RACI_CELLS.rows.filter((c) => c.task_id === task.task_id && c.user_email === tonsak).length, 1, "คีย์ไม่ซ้ำ");
});
await t("วนรหัส: ว่าง → R → A → C → I → ว่าง · R/A → C", () => {
  assert.deepEqual(["", "R", "A", "C", "I", "R/A"].map(L.nextCode), ["R", "A", "C", "I", "", "C"]);
});
await t("ผู้ใช้ที่ปิดการใช้งาน: ไม่เป็นคอลัมน์ แต่รหัสและประวัติยังอยู่", async () => {
  const minta = emailOfNick("Minta")!;
  await R.setCell(boss, data.tasks[0].task_id, minta, "I");
  const u = (await S.readTabs(["APP_USERS"])).APP_USERS.rows.find((x) => x.email === minta)!;
  await saveUser({ user_id: u.user_id, updated_at_seen: u.updated_at, email: minta, display_name: "Minta", role: "ae", active: false } as never, BOSS);
  const g = await R.getRaci(boss);
  assert.ok(!g.columns.some((c) => c.email === minta));
  assert.ok(!Object.keys(g.tasks[0].cells).includes(minta));
  assert.ok(g.log.some((l) => l.person === "Minta"), "ประวัติยังแสดงชื่อ");
  assert.ok((await S.readTabs(["RACI_CELLS"])).RACI_CELLS.rows.some((c) => c.user_email === minta), "ข้อมูลไม่ถูกลบ");
  await fails(R.setCell(boss, g.tasks[0].task_id, minta, "R"), "NOT_FOUND");
});
await t("หน้าที่ของคน (R / A / R/A): ใช้ในแท็บหน้าบุคคลและหน้าประสิทธิภาพรายคน", async () => {
  const d = await R.dutiesOf(emailOfNick("บุ๋มบิ๋ม")!);
  assert.ok(d.some((x) => x.name === "ใบเสนอราคา" && x.code === "R"));
  assert.ok(!d.some((x) => x.name === "ตั้งเวลาโพสต์ + ใส่ Post ID ในการ์ด"), "I ไม่นับ");
  assert.equal((await R.dutiesOf(BOSS)).length, 25, "ผู้บริหารเป็น A ทุกแถว");
});
console.log("raci: ผ่านทั้งหมด");
