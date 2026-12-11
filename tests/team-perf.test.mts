// ความเร็วระบบทีม (11/12/2026): นับจำนวนครั้งที่ต้องคุยกับฐานข้อมูลต่อการเปิดหน้า (round trip) — ตัวกำหนดความเร็วบน Workers + D1
// D1 จำลองหน่วงครั้งละ LAT ms (ใกล้ของจริงจาก Worker ไป D1) · Google Sheets จำลองนับแยก · รัน: npx tsx tests/team-perf.test.mts
import { generateKeyPairSync } from "node:crypto";
import assert from "node:assert/strict";
import { install, stats } from "./integration/fake-sheets.mjs";
import { makeD1 } from "./integration/fake-d1.mjs";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
const BOSS = "boss@example.com", TON = "ton@example.com";
Object.assign(process.env, { GOOGLE_SHEET_ID: "SHEET", GOOGLE_SERVICE_ACCOUNT_EMAIL: "sa@x.iam.gserviceaccount.com", GOOGLE_PRIVATE_KEY: privateKey, INITIAL_ADMIN_EMAIL: BOSS });
install("SHEET");
const D = await import("../src/lib/d1");
const ST = await import("../src/lib/d1-state");
const { initializeSpreadsheet } = await import("../src/lib/init-sheet");
const { saveUser } = await import("../src/lib/users-service");
const { savePositions } = await import("../src/lib/perf-service");
const O = await import("../src/lib/one-on-one-service");
const OO = await import("../src/lib/one-on-one");
const J = await import("../src/lib/jd-service");
const R = await import("../src/lib/raci-service");
const P = await import("../src/lib/pitch-service");
const C = await import("../src/lib/calendar-service");
const L = await import("../src/lib/calendar");

const LAT = Number(process.env.LAT ?? 30);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const base = makeD1();
// หน่วงทุกครั้งที่ไปถึงฐานข้อมูล (คำสั่งเดี่ยว หรือ batch ทั้งชุด = 1 ครั้ง)
const slow = { ...base, prepare: (sql: string) => { const w = (st: any): any => ({ ...st, bind: (...v: unknown[]) => w(st.bind(...v)), all: async () => { await sleep(LAT); return st.all(); }, run: async () => { await sleep(LAT); return st.run(); } }); return w(base.prepare(sql)); },
  batch: async (s: unknown[]) => { await sleep(LAT); return base.batch(s.map((x: any) => x.__raw ?? x)); } };
await initializeSpreadsheet(BOSS);
D.setD1ForTest(slow as never); ST.invalidateD1State();
for (const [e, n, r] of [[TON, "ต้นสัก", "production"], ["a@example.com", "เอ", "ae"], ["m@example.com", "เอ็ม", "marketing"], ["ad@example.com", "แอด", "admin"]]) await saveUser({ email: e, display_name: n, role: r, active: true } as never, BOSS);
await savePositions(TON, ["production"], BOSS);
const boss = { email: BOSS, role: "super_admin" }, ton = { email: TON, role: "production" }, month = OO.monthBkk(), today = L.todayBkk();
await O.createOneOnOne(boss, TON, month);
await O.saveOneOnOne(boss, TON, month, { meeting_date: today, agreements: [{ what: "x", due_date: L.addDays(today, 3) }] }, true);
await J.seedDefaults(boss);
for (let i = 0; i < 20; i++) await C.saveEvent(boss, { title: `นัด ${i}`, start_at: `${L.addDays(today, i % 25)}T10:00`, attendees: [TON] });
for (let i = 0; i < 20; i++) await C.saveNote(ton, { note_date: L.addDays(today, i % 25), text: `โน้ต ${i}` });

const first = `${today.slice(0, 7)}-01`, last = L.addDays(first, 41);
type Case = [string, () => Promise<unknown>, number, number]; // ชื่อ · ฟังก์ชัน · จำนวนคำสั่งสูงสุด · จำนวนรอบที่ต้องรอต่อกันสูงสุด
const CASES: Case[] = [
  ["หน้าบุคคล (ผู้บริหาร): ภาพรวมทีม", () => O.teamOverview(boss), 5, 2],
  ["หน้าบุคคล: ไทม์ไลน์ 1:1", () => O.personTimeline(ton, TON), 3, 1],
  ["1:1 รายเดือน (ข้อมูลสด KPI)", () => O.getOneOnOne(boss, TON, month), 4, 2],
  ["เช็กลิสต์ JD ของฉัน", () => J.personJd(ton, TON), 3, 1],
  ["หน้าที่ของทีม", () => R.getRaci(ton), 3, 1],
  ["พิชชิ่ง: รายการรอบ", () => P.listRounds(boss), 3, 1],
  ["ปฏิทินบริษัท (ทุกชั้น · เดือน)", () => C.calendarFeed(ton, { from: first, to: last }), 10, 2],
  ["ปฏิทิน: โน้ตของฉัน", () => C.myNotes(ton, first, last), 3, 1],
  ["cron ปฏิทิน (ทุก 15 นาที)", () => C.runCalendarReminders(), 4, 2],
  ["cron ทีมรายวัน", () => O.runOneOnOneDaily(), 7, 6],
];
const out: string[] = [];
for (const [name, fn, budget, stages] of CASES) {
  await fn(); // อุ่นเครื่อง (cache รายชื่อคอลัมน์ / state) เหมือนเครื่องที่เปิดใช้อยู่แล้ว
  const s0 = stats.calls, t0 = Date.now();
  D.startTrace(); await fn(); const tr = D.stopTrace();
  const ms = Date.now() - t0, sheets = stats.calls - s0;
  out.push(`${name.padEnd(36)} D1 ${String(tr.length).padStart(2)} ครั้ง · Sheets ${sheets} · ${ms} ms (หน่วง ${LAT} ms/ครั้ง)`);
  if (process.env.SHOW) for (const e of tr) out.push(`     ${e.startMs}ms +${e.ms} ${e.sql}`);
  if (!process.env.NOASSERT) {
    assert.ok(tr.length + sheets <= budget, `${name}: คุยกับฐานข้อมูล ${tr.length + sheets} ครั้ง เกินงบ ${budget}`);
    assert.ok(ms <= stages * LAT + LAT * 0.8, `${name}: ใช้ ${ms} ms ≈ รอต่อกัน ${Math.round(ms / LAT)} รอบ เกินงบ ${stages}`);
  }
}
console.log(out.join("\n"));
console.log("team-perf: ผ่าน");
