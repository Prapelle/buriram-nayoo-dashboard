// ใส่ JD ทีม Fact digital จาก seed/jd (12/12/2026) — จำลองสภาพฐานข้อมูลจริงก่อนใส่ แล้วตรวจตามตาราง "ตรวจรับ" · รัน: npx tsx tests/jd-seed.test.mts
import { generateKeyPairSync } from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { install } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: "jsuparkit@gmail.com" });
install("SHEET");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const S = await import("../src/lib/sheets");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const J = await import("../src/lib/jd-service");
const R = await import("../src/lib/raci-service");
const L = await import("../src/lib/jd");
const SD = await import("../src/lib/jd-seed");
const { TEAM_NICKNAMES } = await import("../src/lib/team-nicknames");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };

const SUPER = "jsuparkit@gmail.com", sup = { email: SUPER, role: "super_admin" };
await initializeSpreadsheet(SUPER);
const db = makeD1(); D.setD1ForTest(db as never); ST.invalidateD1State();
const DISPLAY: Record<string, string> = { "ต้นสัก": "tonsak", "คเชน": "Shane", "ออฟ": "Aof", "น้อง": "Nong", "บุ๋มบิ๋ม": "Bumbim", "พิม": "Pim", "นุ๊กนิก": "Nooknick", "จ๋า": "Jar", "Minta": "Minta", "กิว": "กิว" };
const tables = async () => S.readTabs(["JD_TEMPLATES", "JD_ITEMS", "JD_ASSIGNMENTS", "AUDIT_LOG"]);

// ตารางตรวจรับท้ายเอกสาร
const ACCEPT: [string, number, number, string[]][] = [
  ["content-creator", 12, 6, ["ต้นสัก"]], ["production-lead", 27, 22, ["ต้นสัก", "คเชน"]], ["art-director", 13, 9, ["คเชน"]], ["sale-developer", 14, 8, ["พิม"]],
  ["sales-lead", 20, 20, ["พิม"]], ["admin-office", 9, 7, ["บุ๋มบิ๋ม"]], ["executive-assistant", 21, 21, ["บุ๋มบิ๋ม"]], ["graphic-designer", 12, 6, ["คเชน", "ออฟ"]],
  ["video-creator", 12, 6, ["น้อง"]], ["sale-home-builder", 14, 7, ["Minta"]], ["ae-sell", 13, 6, ["นุ๊กนิก"]], ["ae-buy", 13, 6, ["จ๋า"]],
];

await t("ไฟล์ seed/jd ตรงกับโมดูลที่ฝังในแอป", () => { execFileSync("node", ["scripts/gen-jd-seed.mjs", "--check"], { stdio: "pipe" }); });

await t("parse: [baseline] ท้าย section = baseline ทุกข้อ · ตัดป้ายออก · section ไม่มีป้าย = ไม่ใช่ baseline (แม้ขึ้นต้นด้วย A)", () => {
  const p = L.parseImport("# A. พื้นฐาน [baseline]\n- [ ] ข้อ 1\n# B. ขั้นต่อไป\n- [ ] ข้อ 2\n# A2 อื่น\n- [ ] ข้อ 3");
  assert.deepEqual(p.map((s) => [s.section, s.baseline]), [["A. พื้นฐาน", true], ["B. ขั้นต่อไป", false], ["A2 อื่น", false]]);
  assert.equal(L.parseImport("# A. พื้นฐาน\n- ข้อ")[0].baseline, true, "ไม่มีป้ายเลย = ค่าเริ่มต้นเดิม");
  assert.equal(L.parseImport("# 1. Dashboard [Baseline]\n- ข้อ")[0].section, "1. Dashboard");
  assert.equal(SD.beMonthToCe("2570-06"), "2027-06"); assert.equal(SD.beMonthToCe(""), ""); assert.equal(SD.beMonthToCe("2027-03"), "2027-03");
});

await t("จำนวนข้อ/baseline ของแต่ละไฟล์ตรงตารางตรวจรับ (รวม 180 / 124 · 14 การผูก)", () => {
  const docs = SD.seedDocsParsed();
  assert.deepEqual(docs.map((d) => [d.jd_key, d.total, d.baseline]), ACCEPT.map(([k, a, b]) => [k, a, b]));
  assert.equal(docs.reduce((n, d) => n + d.total, 0), 180); assert.equal(docs.reduce((n, d) => n + d.baseline, 0), 124);
  assert.equal(SD.SEED_JD_ASSIGNMENTS.length, 14);
  for (const d of docs) for (const s of d.sections) assert.ok(!/\[baseline\]/i.test(s.section), d.jd_key);
});

await t("ชื่อเล่นหาไม่เจอ = หยุด ไม่เขียนอะไร", async () => {
  await J.saveTemplate(sup, { title: "ทดสอบ", kind: "current" }); // ให้ตารางเกิด
  const before = (await tables()).JD_ITEMS.rows.length;
  await assert.rejects(J.seedFactDigitalJd(sup), (e: { code?: string; message: string }) => e.code === "USER_MATCH" && /ต้นสัก/.test(e.message));
  assert.equal((await tables()).JD_ITEMS.rows.length, before);
  await assert.rejects(J.seedFactDigitalJd({ email: "x@example.com", role: "admin" }), (e: { code?: string }) => e.code === "FORBIDDEN");
});

// ── จำลองสภาพจริง 12/12/2026 ──
for (const n of TEAM_NICKNAMES.filter((x) => DISPLAY[x.nick])) await saveUser({ email: n.email, display_name: DISPLAY[n.nick], role: "production", active: true } as never, SUPER);
await J.seedDefaults(sup); // 10 JD เปล่า + 12 การผูก (เหมือนที่กดไว้เมื่อ 10/12)
let adm = await J.getJdAdmin(sup);
const gd = adm.templates.find((x) => x.title === "Graphic designer")!;
await J.importItems(sup, gd.jd_id, "# พื้นฐานของตำแหน่ง\n" + SD.REPLACE_LEGACY["graphic-designer"][0].slice(0, 6).join("\n") + "\n# ขั้นต่อไป\n" + SD.REPLACE_LEGACY["graphic-designer"][0].slice(6).join("\n"), ["พื้นฐานของตำแหน่ง"]);
const kachenGd = adm.assignments.find((a) => a.jd_id === gd.jd_id && a.user_email === "kachen.surinnayoo@gmail.com")!;
await J.updateAssignment(sup, kachenGd.assign_id, { status: "passed" });
const before = await tables();

await t("ตัวอย่าง (dry run) ไม่เขียนอะไร", async () => {
  const r = await J.seedFactDigitalJd(sup, { dryRun: true });
  assert.equal(r.dryRun, true);
  const after = await tables();
  assert.equal(after.JD_ITEMS.rows.length, before.JD_ITEMS.rows.length); assert.equal(after.AUDIT_LOG.rows.length, before.AUDIT_LOG.rows.length);
});

await t("ใส่จริง: ผลตรงตารางตรวจรับ · เติม JD เดิม · แทน Graphic · เปลี่ยนชื่อ 3 ชุด · ผูกคนใหม่ 3 รายการ · audit ทุกการเขียน", async () => {
  const r = await J.seedFactDigitalJd(sup);
  console.table(r.rows.map((x) => ({ jd: x.jd_key, title: x.title, ผล: x.action, ข้อ: x.total, baseline: x.baseline, ผูกกับ: x.people.join(", "), ใหม่: x.newAssignments.join(", ") })));
  assert.deepEqual(r.rows.map((x) => [x.jd_key, x.total, x.baseline, x.people]), ACCEPT.map(([k, a, b, p]) => [k, a, b, p]));
  assert.deepEqual(r.totals, { total: 180, baseline: 124, people: 14, newAssignments: 3, written: 12 });
  assert.deepEqual(Object.fromEntries(r.rows.map((x) => [x.jd_key, x.action])), {
    "content-creator": "created", "production-lead": "filled", "art-director": "filled", "sale-developer": "created", "sales-lead": "filled", "admin-office": "created",
    "executive-assistant": "filled", "graphic-designer": "replaced", "video-creator": "filled", "sale-home-builder": "filled", "ae-sell": "filled", "ae-buy": "filled" });
  adm = await J.getJdAdmin(sup);
  const byTitle = (s: string) => adm.templates.filter((x) => x.title === s);
  for (const d of SD.seedDocsParsed()) {
    const [tp] = byTitle(d.title); assert.ok(tp, d.title); assert.equal(byTitle(d.title).length, 1);
    assert.equal(tp.items.length, d.total, d.title); assert.equal(tp.items.filter((i) => i.baseline).length, d.baseline, d.title);
    assert.equal(tp.kind, d.kind); assert.equal(tp.position_key, d.position_key); assert.equal(tp.source_link, d.source_link);
    assert.ok(tp.items.every((i, n) => n === 0 || i.sort_order > tp.items[n - 1].sort_order)); assert.deepEqual(tp.items.map((i) => i.text), d.sections.flatMap((s) => s.items), d.title);
  }
  assert.equal(byTitle("Executive Assistant").length, 0); assert.equal(byTitle("AE คนต้องการขาย (AE Listing)").length, 0);
  assert.equal(adm.templates.find((x) => x.jd_id === gd.jd_id)!.items.length, 12, "Graphic ใช้ JD เดิม");
  assert.equal(adm.templates.length, 14, "10 เดิม + ทดสอบ + 3 ใหม่ (นักศึกษาฝึกงานคงอยู่)");
  const ea = byTitle("ผู้ช่วยผู้บริหาร (Executive Assistant)")[0];
  assert.equal(adm.assignments.find((a) => a.jd_id === ea.jd_id)?.target_month, "2027-03", "การผูกเดิมคงอยู่");
  assert.equal(adm.assignments.find((a) => a.assign_id === kachenGd.assign_id)?.status, "passed", "ไม่แตะการผูกที่ผ่านแล้ว");
  const after = await tables();
  assert.equal(after.JD_ITEMS.rows.filter((i) => i.jd_id === gd.jd_id && i.active === "n").length, 10, "ข้อเดิมปิดใช้ ไม่ลบ");
  const newAud = after.AUDIT_LOG.rows.slice(before.AUDIT_LOG.rows.length);
  assert.equal(newAud.length, 12 * 2 + 3); assert.ok(newAud.every((a) => a.actor_email === SUPER));
  const newAs = after.JD_ASSIGNMENTS.rows.slice(before.JD_ASSIGNMENTS.rows.length);
  assert.ok(newAs.every((a) => a.created_by === SUPER && a.status === "in_progress" && a.target_month === ""));
});

await t("รันซ้ำ: ข้ามทั้งหมด ไม่สร้างซ้ำ · ปุ่มข้อมูลตั้งต้นเดิมไม่สร้าง Executive Assistant ซ้ำ", async () => {
  const snap = await tables();
  const r = await J.seedFactDigitalJd(sup);
  assert.ok(r.rows.every((x) => x.action === "skipped")); assert.equal(r.totals.newAssignments, 0); assert.equal(r.totals.total, 180);
  const s2 = await J.seedDefaults(sup); assert.equal(s2.templates, 0); assert.equal(s2.assignments, 0);
  const now = await tables();
  for (const k of ["JD_TEMPLATES", "JD_ITEMS", "JD_ASSIGNMENTS", "AUDIT_LOG"] as const) assert.equal(now[k].rows.length, snap[k].rows.length, k);
});

await t("ไม่ทับ JD ที่มีคนประเมินแล้ว", async () => {
  const tp = adm.templates.find((x) => x.title === "Video creator")!;
  const a = adm.assignments.find((x) => x.jd_id === tp.jd_id)!;
  await J.assess(sup, a.assign_id, tp.items[0].item_id, "passed", "");
  const r = await J.seedFactDigitalJd(sup, { dryRun: true });
  assert.match(r.rows.find((x) => x.jd_key === "video-creator")!.reason, /ประเมินแล้ว/);
});
await t("RACI: เพิ่ม 3 งาน · รายงานผลลูกค้าไปที่พิม/Minta · สรุป KPI ปาร์คทำ · ลง RACI_LOG · ทำซ้ำไม่ซ้ำ · ไม่ทับช่องที่มีคนแก้", async () => {
  const P = "jsuparkit@gmail.com", BB = "peerasudanayoo@gmail.com", PIM = "chnikarnpim.buriramnayoo@gmail.com", MT = "hatailuk.surinnayoo@gmail.com", TS = "tonsak.surinnayoo@gmail.com";
  const g0 = await R.getRaci(sup); // ใส่ข้อมูลตั้งต้น RACI (เหมือนในระบบจริง)
  const logs0 = (await S.readTabs(["RACI_LOG"])).RACI_LOG.rows.length;
  // มีคนแก้ช่องหนึ่งไปก่อน → ต้องไม่ทับ
  const kpi = (g0 as { tasks: { task_id: string; name: string }[] }).tasks.find((x) => x.name === "สรุป KPI รายเดือนให้ผู้บริหาร")!;
  const dry = await R.alignRaciWithJd(sup, { dryRun: true });
  assert.equal(dry.changes, 8); assert.equal((await S.readTabs(["RACI_LOG"])).RACI_LOG.rows.length, logs0);
  const r = await R.alignRaciWithJd(sup);
  assert.equal(r.changes, 8);
  const g = await R.getRaci(sup) as { tasks: { task_id: string; name: string; group: string; cells: Record<string, string> }[] };
  const task = (n: string) => g.tasks.find((x) => x.name === n)!;
  assert.deepEqual(task("รายงานผลให้ลูกค้าโครงการ").cells[PIM], "R"); assert.equal(task("รายงานผลให้ลูกค้าโครงการ").cells[MT], "R"); assert.equal(task("รายงานผลให้ลูกค้าโครงการ").cells[BB], "C");
  assert.equal(task("รายงานผลให้ลูกค้าโครงการ").cells[TS], "C", "ช่องอื่นไม่เปลี่ยน");
  assert.equal(task("สรุป KPI รายเดือนให้ผู้บริหาร").cells[P], "R/A"); assert.equal(task("สรุป KPI รายเดือนให้ผู้บริหาร").cells[BB], "I");
  assert.equal(task("เขียนบรีฟให้กราฟิกและวิดีโอ").cells[TS], "R"); assert.equal(task("อัปเดตสถานะการ์ดในบอร์ด Content").cells[TS], "R"); assert.equal(task("จัดเก็บเอกสาร สัญญา และไฟล์ให้เป็นระบบ").cells[BB], "R");
  const names = g.tasks.map((x) => x.name);
  assert.ok(names.indexOf("เขียนบรีฟให้กราฟิกและวิดีโอ") === names.indexOf("เขียนแคปชัน / สคริปต์") + 1, "แทรกต่อจากงานแคปชัน");
  assert.equal((await S.readTabs(["RACI_LOG"])).RACI_LOG.rows.length, logs0 + 5 + 9);
  const again = await R.alignRaciWithJd(sup); assert.equal(again.changes, 0); assert.equal(g.tasks.length, (await R.getRaci(sup) as { tasks: unknown[] }).tasks.length);
  await R.setCell(sup, kpi.task_id, P, "A"); // มีคนแก้กลับ
  const d3 = await R.alignRaciWithJd(sup, { dryRun: true });
  assert.equal(d3.changes, 0, "เคยเปลี่ยนแล้ว มีคนแก้กลับ → ไม่ทับ");
});
await t("JD ในระบบเป็นฉบับแรก (dc6ecba) → แทนด้วยฉบับล่าสุด 5 ชุด · ชุดอื่นข้าม · ข้อเดิมปิดใช้", async () => {
  const V1: [string, string][] = [["admin-office", "Admin office"], ["sale-developer", "Sale developer"], ["sale-home-builder", "Sale home builder"], ["ae-sell", "AE คนต้องการขาย"], ["ae-buy", "AE คนต้องการซื้อ"]];
  let a = await J.getJdAdmin(sup);
  for (const [k, title] of V1) { // ทำให้ข้อในระบบเป็นฉบับแรก
    const tp = a.templates.find((x) => x.title === title)!;
    for (const i of tp.items) await J.removeItem(sup, i.item_id);
    await J.importItems(sup, tp.jd_id, SD.REPLACE_LEGACY[k][0].join("\n"), []);
  }
  const r = await J.seedFactDigitalJd(sup);
  assert.deepEqual(r.rows.filter((x) => x.action === "replaced").map((x) => x.jd_key).sort(), V1.map(([k]) => k).sort());
  assert.ok(r.rows.filter((x) => !V1.some(([k]) => k === x.jd_key)).every((x) => x.action === "skipped"));
  assert.equal(r.totals.total, 180); assert.equal(r.totals.baseline, 124); assert.equal(r.totals.newAssignments, 0);
  a = await J.getJdAdmin(sup);
  for (const d of SD.seedDocsParsed()) { const tp = a.templates.find((x) => x.title === d.title)!; assert.deepEqual(tp.items.map((i) => i.text), d.sections.flatMap((s) => s.items), d.title); }
  assert.equal((await J.seedFactDigitalJd(sup)).totals.written, 0, "กดซ้ำไม่เปลี่ยนอีก");
});
console.log("jd-seed: ผ่านทั้งหมด");
