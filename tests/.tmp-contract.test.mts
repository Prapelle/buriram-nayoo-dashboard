// รับนัดจาก LILY (ระบบทีม เฟส 5C, 10/12/2026): คีย์ · request_id ซ้ำ · ชื่อที่ไม่รู้จัก · แจ้งเตือนเหมือนสร้างในแดชบอร์ด · GET รายวัน — รัน: npx tsx tests/lily-external.test.mts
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
const { savePositions } = await import("../src/lib/perf-service");
const R = await import("../src/app/api/calendar/events/external/route");
const X = await import("../src/lib/calendar-external");
const C = await import("../src/lib/calendar-service");
const L = await import("../src/lib/calendar");
const { emailOfNick } = await import("../src/lib/team-nicknames");
const t = async (name: string, fn: () => Promise<void> | void) => { await fn(); console.log("  ✓", name); };

await initializeSpreadsheet(BOSS);
