// สร้าง src/lib/jd-seed-data.ts จาก seed/jd/*.md (Worker อ่านไฟล์ตอนรันไม่ได้ จึงฝังเป็นโมดูล)
// รัน: node scripts/gen-jd-seed.mjs   ·   ตรวจว่าตรงกัน: node scripts/gen-jd-seed.mjs --check
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const ORDER = ["content-creator", "production-lead", "art-director", "sale-developer", "sales-lead", "admin-office", "executive-assistant", "graphic-designer", "video-creator", "sale-home-builder", "ae-sell", "ae-buy"];
const dir = "seed/jd", out = "src/lib/jd-seed-data.ts";
const files = readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const keys = [...ORDER.filter((k) => files.includes(k)), ...files.filter((k) => !ORDER.includes(k)).sort()];
const docs = keys.map((k) => {
  const raw = readFileSync(join(dir, `${k}.md`), "utf8").replace(/\r\n?/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${k}.md: ไม่มี frontmatter`);
  const meta = Object.fromEntries(m[1].split("\n").map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  if (meta.jd_key !== k) throw new Error(`${k}.md: jd_key ไม่ตรงชื่อไฟล์`);
  if (!meta.title || !["current", "promotion"].includes(meta.kind)) throw new Error(`${k}.md: title/kind ไม่ถูกต้อง`);
  return { jd_key: k, title: meta.title, kind: meta.kind, position_key: meta.position_key ?? "", source_link: meta.source_link ?? "", text: m[2].trim() + "\n" };
});
const body = `/** สร้างอัตโนมัติจาก seed/jd/*.md โดย scripts/gen-jd-seed.mjs — ห้ามแก้ไฟล์นี้ตรง ๆ (แก้ที่ไฟล์ .md แล้วรันสคริปต์ใหม่) */
export type JdSeedDoc = { jd_key: string; title: string; kind: "current" | "promotion"; position_key: string; source_link: string; text: string };
export const JD_SEED_DOCS: JdSeedDoc[] = ${JSON.stringify(docs, null, 2)};
`;
if (process.argv.includes("--check")) {
  if (readFileSync(out, "utf8") !== body) { console.error(`${out} ไม่ตรงกับ seed/jd/*.md — รัน node scripts/gen-jd-seed.mjs`); process.exit(1); }
  console.log(`${out} ตรงกับ seed/jd (${docs.length} ฉบับ)`);
} else { writeFileSync(out, body); console.log(`เขียน ${out} (${docs.length} ฉบับ)`); }
