/**
 * ดึงข้อมูล Website จากต้นทางอัตโนมัติ (17/12/2026) — GA4 Data API + Search Console API
 * - ใช้ Service Account เดิมของระบบ (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY) ขอสิทธิ์อ่านอย่างเดียว
 *   ตั้งค่าเพิ่ม: GA4_PROPERTY_ID (ตัวเลข) · GSC_SITE_URL (เช่น sc-domain:nayoo.co หรือ https://nayoo.co/)
 * - สร้างชุดข้อมูลรูปแบบเดียวกับการนำเข้าไฟล์ (UploadBatch) แล้วบันทึกผ่าน commitWebsite → กันซ้ำด้วย row_key เดิม
 *   GA4 = ga4_snapshot (ยอดรวม + Page title / First user source / Session source / City) + ga4_pages (รายหน้า)
 *   Search Console = รายวัน + Pages / Queries / Countries / Devices / Search appearance
 * - Cron: ทุกวัน 05:00 น. เช็ก — วันที่ 3–7 ของเดือน ถ้าเดือนที่แล้วยังดึงไม่สำเร็จ → ดึงทั้งเดือน (Search Console ข้อมูลช้า ~2 วัน)
 * - ไม่ลบข้อมูลเดิม · Search Console ใช้ property ว่าง ("") เหมือนการนำเข้าไฟล์ เพื่อให้แถวรายวันอัปเดตแถวเดิม ไม่นับซ้ำ
 */
import { SignJWT, importPKCS8 } from "jose";
import { appendRows, readTab, toRow, updateById } from "../sheets";
import { writeAudit } from "../audit";
import { logError } from "../log";
import { commitWebsite, WebError } from "./service";
import { OTHERS, TOP_N, type DimRow, type SummaryRow, type UploadBatch, type WebKind } from "./parse";

export const WEB_ACTOR = "web-sync";
const LAST_KEY = "web_sync_last";
export class WebSyncError extends Error { constructor(message: string, public code = "WEB") { super(message); } }

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;
let fetcher: Fetcher = (u, i) => fetch(u, i);
export function setWebFetchForTest(f: Fetcher | null) { fetcher = f ?? ((u, i) => fetch(u, i)); tokens.clear(); }

function pem(raw: string) {
  const body = raw.trim().replace(/^["']|["'],?$/g, "").replace(/\\n/g, "\n").replace(/-----(BEGIN|END) [A-Z ]*PRIVATE KEY-----/g, "").replace(/\s+/g, "");
  return `-----BEGIN PRIVATE KEY-----\n${(body.match(/.{1,64}/g) ?? []).join("\n")}\n-----END PRIVATE KEY-----\n`;
}
export function webConfig() {
  const email = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "").trim(), key = (process.env.GOOGLE_PRIVATE_KEY ?? "").trim();
  const ga4 = (process.env.GA4_PROPERTY_ID ?? "").trim().replace(/^properties\//, "");
  const gsc = (process.env.GSC_SITE_URL ?? "").trim();
  // WEB_PATH_FILTER (22/12/2026): ดึงเฉพาะหน้าที่ URL มีคำนี้ เช่น "buriram" → Search Console กรอง Page contains · GA4 กรอง pagePath contains
  // ค่าเริ่มต้น "buriram" (22/12/2026: ผู้ใช้เลือกดึงเฉพาะส่วนบุรีรัมย์) · ตั้ง WEB_PATH_FILTER=* = ทั้งเว็บ
  const rawPath = (process.env.WEB_PATH_FILTER ?? "").trim().slice(0, 100), path = rawPath === "*" ? "" : rawPath || "buriram";
  const sa = !!(email && key);
  return { email, key, sa, path, ga4: /^\d+$/.test(ga4) ? ga4 : "", gsc: /^(sc-domain:[a-z0-9.-]+|https?:\/\/\S+)$/i.test(gsc) ? gsc : "", ready: sa && (/^\d+$/.test(ga4) || !!gsc) };
}

// ---------- token ของ Service Account (อ่านอย่างเดียว) ----------
const SCOPES = "https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly";
const tokens = new Map<string, { token: string; exp: number }>();
async function accessToken(cfg: ReturnType<typeof webConfig>) {
  const c = tokens.get(cfg.email);
  if (c && c.exp > Date.now() + 60_000) return c.token;
  let assertion: string;
  try {
    const now = Math.floor(Date.now() / 1000);
    assertion = await new SignJWT({ scope: SCOPES }).setProtectedHeader({ alg: "RS256", typ: "JWT" }).setIssuer(cfg.email).setSubject(cfg.email)
      .setAudience("https://oauth2.googleapis.com/token").setIssuedAt(now).setExpirationTime(now + 3600).sign(await importPKCS8(pem(cfg.key), "RS256"));
  } catch (e) { throw new WebSyncError(`GOOGLE_PRIVATE_KEY ไม่ถูกต้อง (${e instanceof Error ? e.message : e})`, "KEY"); }
  const r = await call("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }).toString() }, "Google");
  const t = { token: String(r.access_token ?? ""), exp: Date.now() + Number(r.expires_in ?? 3600) * 1000 };
  tokens.set(cfg.email, t);
  return t.token;
}

type Json = Record<string, unknown>;
async function call(url: string, init: RequestInit, who: "Google" | "GA4" | "Search Console", email = ""): Promise<Json> {
  let r: Response;
  try { r = await fetcher(url, init); } catch (e) { throw new WebSyncError(`เชื่อมต่อ ${who} ไม่ได้: ${e instanceof Error ? e.message : e}`, "NETWORK"); }
  const j = (await r.json().catch(() => ({}))) as Json;
  if (r.ok) return j;
  const err = (j.error ?? {}) as { message?: string; status?: string };
  const msg = String(err.message ?? (typeof j.error === "string" ? `${j.error} ${j.error_description ?? ""}` : `HTTP ${r.status}`)).slice(0, 300);
  if (/has not been used in project|is disabled|SERVICE_DISABLED/i.test(msg)) throw new WebSyncError(`ยังไม่ได้เปิด API ของ ${who} ในโปรเจกต์ Google Cloud ของ Service Account — เปิด ${who === "GA4" ? "Google Analytics Data API" : "Google Search Console API"} แล้วรอ 2–3 นาที (${msg})`, "API_DISABLED");
  if (r.status === 403 || err.status === "PERMISSION_DENIED") throw new WebSyncError(who === "GA4"
    ? `Service Account ยังไม่มีสิทธิ์ใน GA4 property นี้ — GA4 → Admin → Property access management → เพิ่ม ${email || "อีเมล Service Account"} เป็น Viewer (${msg})`
    : `Service Account ยังไม่มีสิทธิ์ใน Search Console — Search Console → Settings → Users and permissions → Add user ${email || "อีเมล Service Account"} (Restricted) (${msg})`, "PERMISSION");
  if (who === "Google") throw new WebSyncError(`ขอสิทธิ์จาก Google ไม่ได้ — ตรวจ GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY (${msg})`, "TOKEN");
  throw new WebSyncError(`${who} ตอบผิดพลาด: ${msg}`, "API");
}
async function api(cfg: ReturnType<typeof webConfig>, url: string, body: unknown, who: "GA4" | "Search Console") {
  return call(url, { method: "POST", headers: { authorization: `Bearer ${await accessToken(cfg)}`, "content-type": "application/json" }, body: JSON.stringify(body) }, who, cfg.email);
}

// ---------- ช่วงเวลา (เวลาไทย) ----------
const todayBkk = (now = new Date()) => new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
export function prevMonthBkk(now = new Date()) { const [y, m] = todayBkk(now).split("-").map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`; }
/** ช่วงของเดือน — เดือนปัจจุบันตัดที่เมื่อวาน */
export function webRange(month: string, now = new Date()) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new WebSyncError("เดือนต้องเป็นรูปแบบ YYYY-MM", "BAD_MONTH");
  const [y, m] = month.split("-").map(Number), full = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
  const yest = new Date(Date.parse(todayBkk(now) + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
  const end = full < yest ? full : yest;
  if (end < `${month}-01`) throw new WebSyncError(`เดือน ${month} ยังไม่มีวันที่จบแล้ว`, "BAD_MONTH");
  return { start: `${month}-01`, end, full: end === full };
}

const r2 = (n: number) => Math.round(n * 100) / 100, r4 = (n: number) => Math.round(n * 10000) / 10000;
const N = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
async function sha(o: unknown) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(o))); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join(""); }

// ---------- GA4 ----------
type GaRow = { dim: string; m: number[] };
async function ga4Report(cfg: ReturnType<typeof webConfig>, p: { start: string; end: string }, dimension: string | null, metrics: string[], limit = TOP_N) {
  const body: Json = { dateRanges: [{ startDate: p.start, endDate: p.end }], metrics: metrics.map((name) => ({ name })), keepEmptyRows: false };
  if (cfg.path) body.dimensionFilter = { filter: { fieldName: "pagePath", stringFilter: { matchType: "CONTAINS", value: cfg.path, caseSensitive: false } } };
  if (dimension) Object.assign(body, { dimensions: [{ name: dimension }], limit, orderBys: [{ metric: { metricName: metrics[0] }, desc: true }], metricAggregations: ["TOTAL"] });
  const j = await api(cfg, `https://analyticsdata.googleapis.com/v1beta/properties/${cfg.ga4}:runReport`, body, "GA4");
  const rows: GaRow[] = ((j.rows as Json[]) ?? []).map((r) => ({ dim: String((((r.dimensionValues as Json[]) ?? [])[0] ?? {}).value ?? "").trim() || "(not set)", m: ((r.metricValues as Json[]) ?? []).map((v) => N(v.value)) }));
  const totals = (((j.totals as Json[]) ?? [])[0]?.metricValues as Json[] | undefined)?.map((v) => N(v.value)) ?? (dimension ? metrics.map((_, i) => rows.reduce((s, r) => s + r.m[i], 0)) : rows[0]?.m ?? metrics.map(() => 0));
  return { rows, totals, rowCount: N(j.rowCount ?? rows.length) };
}
/** แถวรายละเอียด N อันดับแรก + (อื่น ๆ) = ยอดรวม − อันดับแรก (ยอดรวมจึงตรงกับยอดสรุป) */
function dimsOf(base: Omit<DimRow, "dimension_type" | "dimension_value">, type: string, rep: Awaited<ReturnType<typeof ga4Report>>, fields: (keyof DimRow)[], unit: string, round: (keyof DimRow)[] = []): DimRow[] {
  const seen = new Set<string>();
  const out: DimRow[] = [];
  for (const r of rep.rows) { if (seen.has(r.dim)) continue; seen.add(r.dim); out.push({ ...base, dimension_type: type, dimension_value: r.dim.slice(0, 1000), ...Object.fromEntries(fields.map((f, i) => [f, round.includes(f) ? r2(r.m[i]) : r.m[i]])) } as DimRow); }
  const rest = rep.rowCount - out.length;
  if (rest > 0) out.push({ ...base, dimension_type: type, dimension_value: `${OTHERS} ${rest} ${unit}`, ...Object.fromEntries(fields.map((f, i) => [f, Math.max(0, r2(rep.totals[i] - rep.rows.reduce((s, r) => s + r.m[i], 0)))])) } as DimRow);
  return out;
}
export async function fetchGa4(cfg: ReturnType<typeof webConfig>, p: { start: string; end: string }, label = ""): Promise<UploadBatch[]> {
  const property = label || `GA4 ${cfg.ga4}`;
  const base = { property, report_start: p.start, report_end: p.end };
  const tot = await ga4Report(cfg, p, null, ["activeUsers", "newUsers", "eventCount", "keyEvents", "userEngagementDuration", "totalRevenue"]);
  const [users, newUsers, events, keyEvents, eng, revenue] = tot.totals;
  const pt = await ga4Report(cfg, p, "pageTitle", ["screenPageViews", "activeUsers", "eventCount"]);
  const fu = await ga4Report(cfg, p, "firstUserSourceMedium", ["activeUsers"]);
  const ss = await ga4Report(cfg, p, "sessionSourceMedium", ["sessions"]);
  const ct = await ga4Report(cfg, p, "city", ["activeUsers"]);
  const sb = { ...base, source: "ga4_snapshot" as const };
  const snapDims = [...dimsOf(sb, "ga4_page_title", pt, ["views", "users", "event_count"], "หน้า"), ...dimsOf(sb, "ga4_first_user_source", fu, ["users"], "แหล่ง"), ...dimsOf(sb, "ga4_session_source", ss, ["sessions"], "แหล่ง"), ...dimsOf(sb, "ga4_city", ct, ["users"], "เมือง")];
  const snap: SummaryRow = { ...sb, granularity: "period", website_users: Math.round(users), new_users: newUsers, avg_engagement_sec_per_user: users > 0 ? r4(eng / users) : 0, event_count: events, key_events: keyEvents,
    page_views: pt.totals[0], sessions: ss.totals[0], pages_count: pt.rowCount, user_engagement_sec: r2(eng), total_revenue: r2(revenue), notes: "GA4 Data API (ดึงอัตโนมัติ)" };
  const pg = await ga4Report(cfg, p, "pagePath", ["screenPageViews", "userEngagementDuration", "eventCount", "keyEvents", "totalRevenue"]);
  const pb = { ...base, source: "ga4" as const };
  const pages: SummaryRow = { ...pb, granularity: "period", website_users: "", page_views: pg.totals[0], user_engagement_sec: r2(pg.totals[1]), avg_engagement_sec_per_user: "", event_count: pg.totals[2], key_events: pg.totals[3], total_revenue: r2(pg.totals[4]), pages_count: pg.rowCount, notes: "GA4 Data API (ดึงอัตโนมัติ)" };
  const pageDims = dimsOf(pb, "ga4_page", { ...pg, rows: pg.rows.map((r) => ({ ...r, m: r.m.slice(0, 4) })), totals: pg.totals.slice(0, 4) }, ["views", "user_engagement_sec", "event_count", "key_events"], "หน้า", ["user_engagement_sec"]);
  const mk = async (kind: WebKind, summary: SummaryRow[], dims: DimRow[]): Promise<UploadBatch> => ({ kind, filename: `google-api_${kind}_${p.start}_${p.end}`, sha256: await sha({ kind, p, summary, dims }), period: p, property, summary, dims });
  return [await mk("ga4_snapshot", [snap], snapDims), await mk("ga4_pages", [pages], pageDims)];
}

// ---------- Search Console ----------
type GscRow = { keys: string[]; clicks: number; impressions: number; position: number };
async function gscQuery(cfg: ReturnType<typeof webConfig>, p: { start: string; end: string }, dimension: string, rowLimit: number): Promise<GscRow[]> {
  const j = await api(cfg, `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(cfg.gsc)}/searchAnalytics/query`, { startDate: p.start, endDate: p.end, dimensions: [dimension], rowLimit, dataState: "final", type: "web", ...(cfg.path ? { dimensionFilterGroups: [{ filters: [{ dimension: "page", operator: "contains", expression: cfg.path }] }] } : {}) }, "Search Console");
  return ((j.rows as Json[]) ?? []).map((r) => ({ keys: ((r.keys as string[]) ?? []).map(String), clicks: N(r.clicks), impressions: N(r.impressions), position: N(r.position) }));
}
const ctr = (c: number, i: number) => (i > 0 ? r2((c / i) * 100) : "");
const wpos = (rows: GscRow[]) => { const im = rows.reduce((s, x) => s + x.impressions, 0); return im > 0 ? r4(rows.reduce((s, x) => s + x.position * x.impressions, 0) / im) : 0; };
const GSC_DIMS: [WebKind, string, string][] = [["gsc_pages", "page", "search_page"], ["gsc_queries", "query", "search_query"], ["gsc_countries", "country", "search_country"], ["gsc_devices", "device", "search_device"], ["gsc_appearance", "searchAppearance", "search_appearance"]];
export async function fetchGsc(cfg: ReturnType<typeof webConfig>, p: { start: string; end: string }): Promise<UploadBatch[]> {
  // ชื่อ property เหมือนการนำเข้าไฟล์: ไม่กรอง = "" · กรองหน้า = "Page: +คำ" (รูปแบบเดียวกับแผ่น Filters ของไฟล์) → แถวรายวันเดิมถูกอัปเดต ไม่ซ้ำ
  const property = cfg.path ? `Page: +${cfg.path}` : "";
  const out: UploadBatch[] = [];
  const days = (await gscQuery(cfg, p, "date", 400)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.keys[0] ?? "") && d.keys[0] >= p.start && d.keys[0] <= p.end);
  const summary: SummaryRow[] = days.map((d) => ({ source: "search_console", property, granularity: "day", report_start: d.keys[0], report_end: d.keys[0], search_clicks: d.clicks, search_impressions: d.impressions, search_ctr_pct: ctr(d.clicks, d.impressions), search_position: r4(d.position) }));
  if (summary.length) out.push({ kind: "gsc_chart", filename: `google-api_gsc_chart_${p.start}_${p.end}`, sha256: await sha({ k: "gsc_chart", p, summary }), period: p, property, summary, dims: [] });
  for (const [kind, dim, type] of GSC_DIMS) {
    const rows = (await gscQuery(cfg, p, dim, 5000)).sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
    if (!rows.length) continue;
    const seen = new Set<string>(), uniq = rows.filter((r) => { const v = (r.keys[0] ?? "").trim() || "(not set)"; if (seen.has(v)) return false; seen.add(v); return true; });
    const top = uniq.slice(0, TOP_N), rest = uniq.slice(TOP_N);
    const base = { source: "search_console" as const, property, report_start: p.start, report_end: p.end, dimension_type: type };
    const dims: DimRow[] = top.map((r) => ({ ...base, dimension_value: ((r.keys[0] ?? "").trim() || "(not set)").slice(0, 1000), clicks: r.clicks, impressions: r.impressions, ctr_pct: ctr(r.clicks, r.impressions), position: r4(r.position) }));
    if (rest.length) { const c = rest.reduce((s, x) => s + x.clicks, 0), i = rest.reduce((s, x) => s + x.impressions, 0); dims.push({ ...base, dimension_value: `${OTHERS} ${rest.length} รายการ`, clicks: c, impressions: i, ctr_pct: ctr(c, i), position: wpos(rest) }); }
    out.push({ kind, filename: `google-api_${kind}_${p.start}_${p.end}`, sha256: await sha({ kind, p, dims }), period: p, property, summary: [], dims });
  }
  return out;
}

// ---------- รวม: ดึง + บันทึก ----------
export type WebPart = { part: string; status: "ok" | "skip" | "error"; rows?: number; inserted?: number; updated?: number; message?: string };
const LABEL: Record<string, string> = { ga4_snapshot: "GA4 ยอดรวม + ตารางสรุป", ga4_pages: "GA4 รายหน้า", gsc_chart: "Search Console รายวัน", gsc_pages: "Search Console หน้า", gsc_queries: "Search Console คำค้นหา", gsc_countries: "Search Console ประเทศ", gsc_devices: "Search Console อุปกรณ์", gsc_appearance: "Search Console ลักษณะการแสดงผล" };
async function save(b: UploadBatch): Promise<WebPart> {
  const part = LABEL[b.kind] ?? b.kind, rows = b.summary.length + b.dims.length;
  try {
    const r = (await commitWebsite([b], WEB_ACTOR, "super_admin")).results[0];
    return { part, status: "ok", rows, inserted: r.inserted, updated: r.updated, message: r.inserted + r.updated === 0 ? "ข้อมูลเหมือนเดิม" : undefined };
  } catch (e) {
    if (e instanceof WebError && e.code === "DUPLICATE_FILE") return { part, status: "skip", rows, message: "ข้อมูลเหมือนรอบก่อน ไม่มีอะไรเปลี่ยน" };
    return { part, status: "error", rows, message: e instanceof Error ? e.message : String(e) };
  }
}
export async function runWebSync(month: string, actor: string, now = new Date()) {
  const cfg = webConfig();
  if (!cfg.sa) throw new WebSyncError("ยังไม่ได้ตั้งค่า Service Account (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY)", "NOT_CONFIGURED");
  if (!cfg.ready) throw new WebSyncError("ยังไม่ได้ตั้ง GA4_PROPERTY_ID หรือ GSC_SITE_URL", "NOT_CONFIGURED");
  const rg = webRange(month, now), p = { start: rg.start, end: rg.end };
  const parts: WebPart[] = [];
  const src = async (name: string, on: string, fn: () => Promise<UploadBatch[]>) => {
    if (!on) { parts.push({ part: name, status: "skip", message: `ยังไม่ได้ตั้ง ${name === "GA4" ? "GA4_PROPERTY_ID" : "GSC_SITE_URL"}` }); return; }
    let batches: UploadBatch[];
    try { batches = await fn(); } catch (e) { logError(`web-sync.${name}`, e); parts.push({ part: name, status: "error", message: e instanceof Error ? e.message : String(e) }); return; }
    if (!batches.length) { parts.push({ part: name, status: "skip", rows: 0, message: "ไม่มีข้อมูลในช่วงนี้" }); return; }
    for (const b of batches) parts.push(await save(b));
  };
  await src("GA4", cfg.ga4, async () => fetchGa4(cfg, p, await ga4Label()));
  await src("Search Console", cfg.gsc, () => fetchGsc(cfg, p));
  const result = { month, start: p.start, end: p.end, full: rg.full, at: new Date().toISOString(), by: actor, parts };
  await saveLast(result);
  await writeAudit(actor, "web_sync", "import", month, parts.map((x) => `${x.part}: ${x.status}${x.rows !== undefined ? ` ${x.rows} แถว` : ""}${x.message ? ` (${x.message.slice(0, 80)})` : ""}`).join(" · "));
  return result;
}

/** Cron รายวัน 05:00: วันที่ 3–7 ของเดือน และเดือนที่แล้วยังไม่สำเร็จครบเดือน → ดึง (ไม่ใช่ → ข้าม) */
export async function cronWebSync(now = new Date()) {
  const day = Number(todayBkk(now).slice(8, 10)), month = prevMonthBkk(now);
  if (day < 3 || day > 7) return { skipped: `วันที่ ${day} — ดึงเฉพาะวันที่ 3–7 ของเดือน` };
  const last = (await lastWebSync()) as { month?: string; full?: boolean; parts?: WebPart[] } | null;
  if (last?.month === month && last.full && (last.parts ?? []).every((x) => x.status !== "error")) return { skipped: `เดือน ${month} ดึงครบแล้ว` };
  return runWebSync(month, "cron", now);
}

/** ทดสอบการเชื่อมต่อ (ไม่บันทึกอะไร) */
export async function testWeb() {
  const cfg = webConfig();
  if (!cfg.sa) throw new WebSyncError("ยังไม่ได้ตั้งค่า Service Account (GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY)", "NOT_CONFIGURED");
  const out: { ga4?: string; gsc?: string; errors: string[]; email: string } = { errors: [], email: cfg.email };
  const y = new Date(Date.parse(todayBkk() + "T00:00:00Z") - 864e5).toISOString().slice(0, 10), w = new Date(Date.parse(y + "T00:00:00Z") - 6 * 864e5).toISOString().slice(0, 10);
  if (cfg.ga4) { try { const r = await ga4Report(cfg, { start: w, end: y }, null, ["activeUsers"]); out.ga4 = `property ${cfg.ga4} · ผู้ใช้ 7 วันล่าสุด ${Math.round(r.totals[0]).toLocaleString("en-US")}`; } catch (e) { out.errors.push(`GA4: ${e instanceof Error ? e.message : e}`); } }
  else out.errors.push("ยังไม่ได้ตั้ง GA4_PROPERTY_ID");
  if (cfg.gsc) { try { const r = await gscQuery(cfg, { start: w, end: y }, "date", 10); out.gsc = `${cfg.gsc} · คลิก 7 วันล่าสุด ${r.reduce((s, x) => s + x.clicks, 0).toLocaleString("en-US")}`; } catch (e) { out.errors.push(`Search Console: ${e instanceof Error ? e.message : e}`); } }
  else out.errors.push("ยังไม่ได้ตั้ง GSC_SITE_URL");
  return out;
}

/** ชื่อ property GA4: GA4_PROPERTY_LABEL หรือชื่อที่ใช้ตอนนำเข้าไฟล์ล่าสุด (เช่น "buriram") — ให้ตัวเลือก property ในหน้า Website ไม่แตกเป็น 2 ชื่อ */
async function ga4Label() {
  const env = (process.env.GA4_PROPERTY_LABEL ?? "").trim();
  if (env) return env.slice(0, 100);
  try {
    const rows = (await readTab("WEBSITE_ANALYTICS")).rows.filter((r) => r.source === "ga4_snapshot" && r.property).sort((a, b) => String(b.report_end).localeCompare(String(a.report_end)));
    return rows[0]?.property ?? "";
  } catch { return ""; }
}

async function saveLast(v: unknown) {
  try {
    const t = await readTab("APP_CONFIG"), now = new Date().toISOString();
    const row = { config_key: LAST_KEY, config_value: JSON.stringify(v).slice(0, 4000), description: "ผลการดึงข้อมูล Website (GA4 / Search Console) อัตโนมัติล่าสุด", updated_at: now };
    const cur = t.rows.find((r) => r.config_key === LAST_KEY);
    if (!(cur && (await updateById("APP_CONFIG", t.headers, "config_key", LAST_KEY, toRow(t.headers, { ...cur, ...row }))))) await appendRows("APP_CONFIG", [toRow(t.headers, row)]);
  } catch (e) { logError("web-sync.saveLast", e); }
}
export async function lastWebSync(): Promise<unknown> {
  try { const v = (await readTab("APP_CONFIG")).rows.find((r) => r.config_key === LAST_KEY)?.config_value; return v ? JSON.parse(v) : null; } catch { return null; }
}
