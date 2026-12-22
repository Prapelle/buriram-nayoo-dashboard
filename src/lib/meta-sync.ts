/**
 * ดึงข้อมูล Facebook Ads + Facebook Page จาก Meta Graph API อัตโนมัติ (2/12/2026)
 * - ทำงานทุกวัน 05:00 น. (Cron ใน worker.ts · 17/12/2026) ดึงเดือนของเมื่อวาน ตั้งแต่วันที่ 1 ถึงเมื่อวาน (เดิม: วันที่ 1 ดึงเดือนที่แล้ว) · Super Admin กดดึงเองได้ที่ ตั้งค่าระบบ
 * - แปลงเป็นไฟล์รูปแบบเดียวกับที่ส่งออกจาก Meta แล้วนำเข้าผ่านระบบนำเข้า CSV เดิม (กันซ้ำ / ประวัติการนำเข้า / ลบทั้งชุดได้)
 *   · Facebook Ads (ระดับแอด ทั้งเดือน) → META_ADS
 *   · โพสต์เพจที่ลงในเดือนนั้น (ยอดสะสม Lifetime ณ วันที่ดึง) → FB_PAGE_POSTS
 *   · ผู้ชมเพจรายวัน (Viewers) → FB_PAGE_INSIGHTS
 * - ตั้งค่า (Cloudflare → Worker → Variables and Secrets): META_ACCESS_TOKEN (Secret: System User token)
 *   · META_AD_ACCOUNT_ID (เช่น act_1234567890) · META_PAGE_ID (ตัวเลข ID เพจ) · META_GRAPH_VERSION (ไม่บังคับ ค่าเริ่ม v25.0)
 */
import { appendRows, readTab, readTabs, toRow, updateById } from "./sheets";
import { deleteBatchData, runCommit, HttpError } from "./import/service";
import { writeAudit } from "./audit";
import { logError } from "./log";

export const META_ACTOR = "meta-sync";
const LAST_KEY = "meta_sync_last";
export class MetaError extends Error { constructor(message: string, public code = "META") { super(message); } }

type Fetcher = (url: string) => Promise<Response>;
let fetcher: Fetcher = (u) => fetch(u);
export function setMetaFetchForTest(f: Fetcher | null) { fetcher = f ?? ((u) => fetch(u)); }

export function metaConfig() {
  const token = (process.env.META_ACCESS_TOKEN ?? "").trim();
  const acct = (process.env.META_AD_ACCOUNT_ID ?? "").trim().replace(/^(?!act_)/, "act_");
  const page = (process.env.META_PAGE_ID ?? "").trim();
  const ver = (process.env.META_GRAPH_VERSION ?? "v25.0").trim();
  return { token, ads: token && /^act_\d+$/.test(acct) ? acct : "", page: token && /^\d+$/.test(page) ? page : "", ver: /^v\d+\.\d+$/.test(ver) ? ver : "v25.0", ready: !!token };
}

type Json = Record<string, unknown>;
async function graph(path: string, params: Record<string, string>, token: string, ver: string): Promise<Json> {
  const u = new URL(`https://graph.facebook.com/${ver}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  u.searchParams.set("access_token", token);
  return getUrl(u.toString());
}
async function getUrl(url: string): Promise<Json> {
  let r: Response;
  try { r = await fetcher(url); } catch (e) { throw new MetaError(`เชื่อมต่อ Meta ไม่ได้: ${e instanceof Error ? e.message : e}`, "NETWORK"); }
  const j = (await r.json().catch(() => ({}))) as Json;
  if (!r.ok || j.error) {
    const err = (j.error ?? {}) as { message?: string; code?: number; error_subcode?: number };
    const msg = String(err.message ?? `HTTP ${r.status}`);
    if (err.code === 190) throw new MetaError(`รหัสเชื่อมต่อ Meta หมดอายุหรือไม่ถูกต้อง — สร้าง System User token ใหม่ (${msg})`, "TOKEN");
    if (err.code === 10 || err.code === 200) throw new MetaError(`รหัสเชื่อมต่อไม่มีสิทธิ์พอ — ตรวจสิทธิ์ ads_read / pages_read_engagement / read_insights และการมอบหมายเพจ/บัญชีโฆษณาให้ System User (${msg})`, "PERMISSION");
    throw new MetaError(`Meta ตอบผิดพลาด: ${msg}`, "API");
  }
  return j;
}
/** อ่านทุกหน้า (paging.next) · กันวนไม่จบด้วยเพดาน */
async function allPages(first: Json, max = 40): Promise<Json[]> {
  const out: Json[] = []; let cur: Json | null = first;
  for (let i = 0; cur && i < max; i++) {
    out.push(...((cur.data as Json[]) ?? []));
    const next: string | undefined = (cur.paging as { next?: string } | undefined)?.next;
    cur = next ? await getUrl(next) : null;
  }
  return out;
}

// ---------- ช่วงเวลา (เวลาไทย) ----------
/** ช่วงวันของเดือน · upTo (YYYY-MM-DD) = ตัดปลายไม่เกินวันนั้น (ดึงรายวัน: ต้นเดือน → เมื่อวาน · 17/12/2026) */
export function monthRange(month: string, upTo?: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new MetaError("เดือนต้องเป็นรูปแบบ YYYY-MM", "BAD_MONTH");
  const [y, m] = month.split("-").map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const full = `${month}-${String(last).padStart(2, "0")}`;
  const end = upTo && /^\d{4}-\d{2}-\d{2}$/.test(upTo) && upTo >= `${month}-01` && upTo < full ? upTo : full;
  const endNext = Date.parse(end + "T00:00:00Z") + 864e5; // เที่ยงคืนวันถัดไป (เวลาไทย)
  return { start: `${month}-01`, end, sinceUnix: Date.UTC(y, m - 1, 1) / 1000 - 7 * 3600, untilUnix: endNext / 1000 - 7 * 3600 };
}
/** เมื่อวาน (เวลาไทย) — รอบรายวันดึงเดือนของเมื่อวาน ตั้งแต่วันที่ 1 ถึงเมื่อวาน (วันที่ 1 = เดือนที่แล้วครบเดือน) */
export function yesterdayBkk(now = new Date()) { return new Date(now.getTime() + 7 * 3600_000 - 864e5).toISOString().slice(0, 10); }
export function previousMonth(now = new Date()) {
  const bkk = new Date(now.getTime() + 7 * 3600_000), y = bkk.getUTCFullYear(), m = bkk.getUTCMonth(); // m = เดือนนี้ (0-11)
  return m === 0 ? `${y - 1}-12` : `${y}-${String(m).padStart(2, "0")}`;
}
const bkkParts = (iso: string) => { const d = new Date(Date.parse(iso) + 7 * 3600_000); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; };
const p2 = (n: number) => String(n).padStart(2, "0");
/** รูปแบบเดียวกับไฟล์ส่งออกของ Meta: MM/DD/YYYY HH:mm (เวลาไทย) */
export const mdyTime = (iso: string) => { const t = bkkParts(iso); return `${p2(t.mo)}/${p2(t.d)}/${t.y} ${p2(t.h)}:${p2(t.mi)}`; };

// ---------- CSV ----------
const cell = (v: unknown) => { const s = v === null || v === undefined ? "" : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (headers: string[], rows: (string | number | null | undefined)[][]) => [headers, ...rows].map((r) => r.map(cell).join(",")).join("\n");

// ---------- Facebook Ads ----------
type ResultVal = { indicator?: string; values?: { value?: string | number }[] };
const firstResult = (v: unknown) => { const r = (Array.isArray(v) ? v[0] : undefined) as ResultVal | undefined; return { indicator: r?.indicator ?? "", value: r?.values?.[0]?.value ?? "" }; };
const money = (minor: unknown) => (minor === undefined || minor === null || minor === "" ? "" : String(Number(minor) / 100));
export const ADS_HEADERS = ["Reporting starts", "Reporting ends", "Campaign name", "Ad set name", "Ad name", "Account name", "Ad delivery", "Attribution setting", "Results", "Result indicator", "Cost per results",
  "Ad set budget", "Ad set budget type", "Amount spent (THB)", "Impressions", "Reach", "Clicks (all)", "CPC (all)", "Ends", "Bid type", "Quality ranking", "Engagement rate ranking", "Conversion rate ranking"];
export async function fetchAdsCsv(month: string, cfg = metaConfig(), upTo?: string) {
  const r = monthRange(month, upTo);
  const insights = await allPages(await graph(`${cfg.ads}/insights`, {
    level: "ad", time_range: JSON.stringify({ since: r.start, until: r.end }), limit: "500",
    fields: "ad_id,ad_name,adset_name,campaign_name,account_name,spend,impressions,reach,clicks,cpc,quality_ranking,engagement_rate_ranking,conversion_rate_ranking,results,cost_per_result,attribution_setting,date_start,date_stop",
  }, cfg.token, cfg.ver));
  const ads = new Map<string, Json>();
  if (insights.length) for (const a of await allPages(await graph(`${cfg.ads}/ads`, { fields: "id,effective_status,adset{daily_budget,lifetime_budget,end_time,bid_strategy}", limit: "500", effective_status: JSON.stringify(["ACTIVE", "PAUSED", "ARCHIVED", "CAMPAIGN_PAUSED", "ADSET_PAUSED", "DISAPPROVED", "WITH_ISSUES", "IN_PROCESS", "PENDING_REVIEW"]) }, cfg.token, cfg.ver))) ads.set(String(a.id), a);
  const rows = insights.filter((x) => Number(x.spend ?? 0) > 0 || Number(x.impressions ?? 0) > 0).map((x) => {
    const a = ads.get(String(x.ad_id)), set = (a?.adset ?? {}) as Json, res = firstResult(x.results), cpr = firstResult(x.cost_per_result);
    const daily = set.daily_budget, life = set.lifetime_budget;
    return [r.start, r.end, x.campaign_name, x.adset_name, x.ad_name, x.account_name, String(a?.effective_status ?? "").toLowerCase(), Array.isArray(x.attribution_setting) ? "" : x.attribution_setting,
      res.value, res.indicator, cpr.value, daily ? money(daily) : life ? money(life) : "", daily ? "Daily" : life ? "Lifetime" : "",
      x.spend, x.impressions, x.reach, x.clicks, x.cpc, set.end_time ? String(set.end_time).slice(0, 10) : "Ongoing", set.bid_strategy ?? "",
      x.quality_ranking, x.engagement_rate_ranking, x.conversion_rate_ranking] as (string | number)[];
  });
  return { csv: toCsv(ADS_HEADERS, rows), rows: rows.length, start: r.start, end: r.end };
}

// ---------- Facebook Page ----------
async function pageToken(cfg: ReturnType<typeof metaConfig>) {
  const p = await graph(cfg.page, { fields: "name,access_token" }, cfg.token, cfg.ver);
  return { name: String(p.name ?? ""), token: String(p.access_token ?? "") || cfg.token, pageToken: !!p.access_token }; // pageToken=false: ใช้ token ระบบแทน (ตัวชี้วัดโพสต์มักอ่านไม่ได้)
}
export const POST_HEADERS = ["Post ID", "Page ID", "Page name", "Title", "Description", "Publish time", "Permalink", "Post type", "Date", "Views", "Reach", "Reactions, Comments and Shares", "Reactions", "Comments", "Shares", "Total clicks", "Link Clicks", "Other Clicks"];
/** ตัวชี้วัดโพสต์ (ชื่อใหม่หลัง Meta เลิก post_impressions_* ปี 2026) — ตัวไหนใช้ไม่ได้จะข้ามไป */
export const POST_METRICS = ["post_media_view", "post_total_media_view_unique", "post_clicks_by_type"];
const POST_TYPE: Record<string, string> = { added_photos: "Photo", added_video: "Video", shared_story: "Link", mobile_status_update: "Text", created_event: "Event", published_story: "Text" };
export async function fetchPostsCsv(month: string, cfg = metaConfig(), upTo?: string) {
  const r = monthRange(month, upTo), pg = await pageToken(cfg);
  // คอมเมนต์ต้องใช้สิทธิ์ pages_read_user_content (บางครั้งรีแอ็กชันด้วย) — ถ้า token ไม่มี ลดฟิลด์ทีละขั้น แล้วแจ้งในผล (17/12/2026)
  const BASE = "id,created_time,message,permalink_url,status_type,shares";
  const tries: [string, string[]][] = [[`${BASE},comments.summary(true).limit(0),reactions.summary(true).limit(0)`, []], [`${BASE},reactions.summary(true).limit(0)`, ["comments"]], [BASE, ["comments", "reactions"]]];
  let posts: Json[] = [], lacking: string[] = [];
  for (let i = 0; i < tries.length; i++) {
    try { posts = await allPages(await graph(`${cfg.page}/posts`, { since: String(r.sinceUnix), until: String(r.untilUnix), limit: "100", fields: tries[i][0] }, pg.token, cfg.ver)); lacking = tries[i][1]; break; }
    catch (e) {
      if (!(e instanceof MetaError && e.code === "PERMISSION")) throw e;
      if (i === tries.length - 1) throw new MetaError(`${e.message} — ถ้ายังไม่ได้ ให้สร้าง token ใหม่โดยติ๊กสิทธิ์ pages_read_user_content เพิ่ม และมอบหมายเพจให้ System User`, "PERMISSION");
    }
  }
  // ตัวชี้วัดของแต่ละโพสต์ — ขอผ่าน field expansion ของ /posts (insights.metric(...)) แทน ?ids= ที่ Meta เลิกใช้ใน v26 (23/12/2026)
  // ถ้ามีตัวชี้วัดที่ Meta ไม่รับ → ลองทีละตัว แล้วใช้เฉพาะตัวที่ได้
  let metrics = [...POST_METRICS]; const skipped: string[] = []; let skipWhy = "";
  const ins = new Map<string, Record<string, unknown>>();
  const load = async (ms: string[]) => allPages(await graph(`${cfg.page}/posts`, { since: String(r.sinceUnix), until: String(r.untilUnix), limit: "100", fields: `id,insights.metric(${ms.join(",")})` }, pg.token, cfg.ver));
  if (posts.length) {
    let got: Json[] | null = null;
    try { got = await load(metrics); }
    catch (e) {
      if (!(e instanceof MetaError) || e.code !== "API") throw e;
      const ok: string[] = [];
      for (const m of metrics) { try { await load([m]); ok.push(m); } catch (e2) { if (e2 instanceof MetaError && e2.code !== "API") throw e2; skipped.push(m); if (!skipWhy && e2 instanceof Error) skipWhy = e2.message.slice(0, 200); } }
      metrics = ok;
      if (metrics.length) got = await load(metrics);
    }
    for (const p of got ?? []) {
      const vals: Record<string, unknown> = {};
      for (const it of (((p.insights as Json)?.data as Json[]) ?? [])) vals[String(it.name)] = ((it.values as Json[]) ?? [])[0]?.value;
      ins.set(String(p.id), vals);
    }
  }
  const n = (v: unknown) => (v === undefined || v === null || v === "" ? "" : Number(v));
  const rows = posts.map((p) => {
    const id = String(p.id), [pageId, postId] = id.includes("_") ? id.split("_") : [cfg.page, id], v = ins.get(id) ?? {};
    const clicks = (v.post_clicks_by_type ?? null) as Record<string, number> | null;
    const total = clicks ? Object.values(clicks).reduce((s, x) => s + Number(x || 0), 0) : "", link = clicks ? Number(clicks["link clicks"] ?? 0) : "";
    const noR = lacking.includes("reactions"), noC = lacking.includes("comments");
    const reacts = Number(((p.reactions as Json)?.summary as Json)?.total_count ?? 0), comments = Number(((p.comments as Json)?.summary as Json)?.total_count ?? 0), shares = Number((p.shares as Json)?.count ?? 0);
    const msg = String(p.message ?? "");
    return [postId, pageId, pg.name, msg.split("\n")[0].slice(0, 200), msg.slice(0, 500), mdyTime(String(p.created_time)), p.permalink_url, POST_TYPE[String(p.status_type)] ?? String(p.status_type ?? ""), "Lifetime",
      n(v.post_media_view), n(v.post_total_media_view_unique), noR || noC ? "" : reacts + comments + shares, noR ? "" : reacts, noC ? "" : comments, shares, total, link, total === "" ? "" : Number(total) - Number(link)] as (string | number)[];
  });
  return { csv: toCsv(POST_HEADERS, rows), rows: rows.length, skippedMetrics: [...new Set(skipped)], lacking, skipWhy, pageToken: pg.pageToken };
}
/** ผู้ชมเพจรายวัน (Unique viewers) */
export async function fetchViewersCsv(month: string, cfg = metaConfig(), upTo?: string) {
  const r = monthRange(month, upTo), pg = await pageToken(cfg);
  const j = await graph(`${cfg.page}/insights`, { metric: "page_total_media_view_unique", period: "day", since: String(r.sinceUnix), until: String(r.untilUnix + 86400) }, pg.token, cfg.ver);
  const vals = (((j.data as Json[]) ?? [])[0]?.values as { value: number; end_time: string }[]) ?? [];
  // end_time = สิ้นวันตามเวลาแปซิฟิก → วันของค่านั้น = end_time − 1 วัน
  const rows = vals.map((v) => [new Date(Date.parse(v.end_time) - 864e5).toISOString().slice(0, 10), v.value] as (string | number)[]).filter((x) => String(x[0]) >= r.start && String(x[0]) <= r.end);
  return { csv: toCsv(["Date", "Viewers"], rows), rows: rows.length };
}

// ---------- รวม: ดึง + นำเข้า ----------
export type PartResult = { part: string; status: "ok" | "skip" | "error"; rows?: number; inserted?: number; updated?: number; message?: string };
async function commit(part: string, specId: string, file: { csv: string; rows: number }, month: string, extra: { reportStart?: string; reportEnd?: string; snapshotDate?: string } = {}): Promise<PartResult> {
  if (!file.rows) return { part, status: "skip", rows: 0, message: "ไม่มีข้อมูลในเดือนนี้" };
  try {
    const r = await runCommit({ filename: `meta-api_${specId}_${month}_${new Date().toISOString().slice(0, 10)}.csv`, text: file.csv, specId, ...extra, allowMissing: true }, META_ACTOR, "super_admin") as { counts?: { insert?: number; update?: number } };
    return { part, status: "ok", rows: file.rows, inserted: r.counts?.insert ?? 0, updated: r.counts?.update ?? 0 };
  } catch (e) {
    if (e instanceof HttpError && (e.code === "DUPLICATE_FILE" || e.code === "NOTHING_TO_IMPORT")) return { part, status: "skip", rows: file.rows, message: e.code === "DUPLICATE_FILE" ? "ข้อมูลเหมือนรอบก่อน ไม่มีอะไรใหม่" : e.message };
    return { part, status: "error", rows: file.rows, message: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * ดึง + นำเข้า เดือนหนึ่ง · ตัดปลายที่เมื่อวานเสมอ (วันนี้ยังไม่จบ) — เดือนที่ผ่านไปแล้วได้ครบเดือน
 * โฆษณา: รายงานช่วง ต้นเดือน → เมื่อวาน · หลังนำเข้าสำเร็จ ลบชุดที่ระบบดึงไว้ก่อนหน้าของเดือนเดียวกัน (ช่วงสั้นกว่า) กันยอดนับซ้ำ
 */
export async function runMetaSync(month: string, actor: string, upTo = yesterdayBkk()) {
  const cfg = metaConfig();
  if (!cfg.ready) throw new MetaError("ยังไม่ได้ตั้งค่า META_ACCESS_TOKEN", "NOT_CONFIGURED");
  const rg = monthRange(month, upTo);
  if (rg.start > upTo) throw new MetaError(`เดือน ${month} ยังไม่มีวันที่จบแล้ว — ดึงได้ตั้งแต่พรุ่งนี้`, "BAD_MONTH");
  const parts: PartResult[] = [];
  const guard = async (part: string, fn: () => Promise<PartResult>) => { try { parts.push(await fn()); } catch (e) { logError(`meta-sync.${part}`, e); parts.push({ part, status: "error", message: e instanceof Error ? e.message : String(e) }); } };
  if (cfg.ads) await guard("Facebook Ads", async () => {
    // เดือนนี้มีโฆษณาที่คนนำเข้าเองจากไฟล์ CSV อยู่แล้ว → ข้าม ไม่ปนกับข้อมูลดึงอัตโนมัติ (กันยอดซ้ำ · 23/12/2026)
    const manual = await manualAdsBatches(month);
    if (manual) return { part: "Facebook Ads", status: "skip" as const, message: `เดือนนี้มีไฟล์โฆษณาที่นำเข้าเองอยู่แล้ว (${manual}) — ข้ามเพื่อไม่ให้ยอดซ้ำ` };
    const f = await fetchAdsCsv(month, cfg, upTo); const r = await commit("Facebook Ads", "fb_ads", f, month, { reportStart: f.start, reportEnd: f.end });
    if (r.status === "ok") { const n = await dropOlderAdsBatches(f.start, f.end); if (n) r.message = `แทนที่ข้อมูลรอบก่อนของเดือนนี้ ${n} ชุด`; }
    return r;
  });
  else parts.push({ part: "Facebook Ads", status: "skip", message: "ยังไม่ได้ตั้ง META_AD_ACCOUNT_ID" });
  if (cfg.page) {
    await guard("โพสต์ Facebook Page", async () => { const f = await fetchPostsCsv(month, cfg, upTo); const r = await commit("โพสต์ Facebook Page", "fb_page", f, month, { snapshotDate: rg.end }); /* ยอดสะสม ณ วันสุดท้ายของช่วง (เดือนที่แล้ว = วันสิ้นเดือน) → นับอยู่ในเดือนของโพสต์ ไม่ไหลไปเดือนถัดไป (22/12/2026) */ if (f.skippedMetrics.length) r.message = `${r.message ? r.message + " · " : ""}Meta ไม่มีตัวชี้วัด: ${f.skippedMetrics.join(", ")}${f.skipWhy ? ` (${f.skipWhy})` : ""}${f.pageToken ? "" : " — ไม่ได้ Page access token: มอบหมายเพจให้ System User (สิทธิ์ดูผล/Insights) แล้วสร้าง token ใหม่ที่ติ๊ก pages_show_list + read_insights"}`; if (f.lacking.length) r.message = `${r.message ? r.message + " · " : ""}ไม่ได้ยอด${f.lacking.map((x) => x === "comments" ? "คอมเมนต์" : "รีแอ็กชัน").join("/")} (token ยังไม่มีสิทธิ์ pages_read_user_content)`; return r; });
    await guard("ผู้ชมเพจรายวัน", async () => commit("ผู้ชมเพจรายวัน", "fb_page_viewers", await fetchViewersCsv(month, cfg, upTo), month, { reportStart: rg.start, reportEnd: rg.end }));
  } else parts.push({ part: "Facebook Page", status: "skip", message: "ยังไม่ได้ตั้ง META_PAGE_ID" });
  const result = { month, at: new Date().toISOString(), by: actor, parts };
  await saveLast(result);
  await writeAudit(actor, "meta_sync", "import", month, parts.map((p) => `${p.part}: ${p.status}${p.rows !== undefined ? ` ${p.rows} แถว` : ""}${p.message ? ` (${p.message.slice(0, 80)})` : ""}`).join(" · "));
  return result;
}

/** ไฟล์โฆษณาที่คนนำเข้าเอง (ไม่ใช่ระบบดึง) ที่ยังมีแถวอยู่ในเดือนนี้ — คืนชื่อไฟล์ หรือ "" */
async function manualAdsBatches(month: string): Promise<string> {
  const { META_ADS: A, IMPORT_BATCHES: B } = await readTabs(["META_ADS", "IMPORT_BATCHES"]);
  const ids = new Set(A.rows.filter((r) => String(r.report_start ?? "").startsWith(month) && r.source_batch_id).map((r) => r.source_batch_id));
  const files = B.rows.filter((b) => ids.has(b.batch_id) && b.uploaded_by !== META_ACTOR).map((b) => b.filename || b.batch_id);
  return files.slice(0, 2).join(", ");
}

/** ลบชุดโฆษณาที่ระบบดึงไว้ก่อนหน้า (เดือนเดียวกัน เริ่มวันเดียวกัน แต่จบก่อน) — ไม่แตะไฟล์ที่คนนำเข้าเอง */
async function dropOlderAdsBatches(start: string, end: string): Promise<number> {
  const { IMPORT_BATCHES: B } = await readTabs(["IMPORT_BATCHES"]);
  const old = B.rows.filter((b) => b.status === "success" && b.report_type === "fb_ads" && b.uploaded_by === META_ACTOR && b.report_start === start && b.report_end && b.report_end < end);
  let n = 0;
  for (const b of old) { try { await deleteBatchData(b.batch_id, META_ACTOR, true); n++; } catch (e) { if (!(e instanceof HttpError && e.code === "ALREADY_DELETED")) logError("meta-sync.dropOlder", e); } }
  return n;
}

/** ทดสอบการเชื่อมต่อ: ชื่อบัญชีโฆษณา / ชื่อเพจ (ไม่นำเข้าอะไร) */
export async function testMeta() {
  const cfg = metaConfig();
  if (!cfg.ready) throw new MetaError("ยังไม่ได้ตั้งค่า META_ACCESS_TOKEN", "NOT_CONFIGURED");
  const out: { ads?: string; page?: string; sample?: string; errors: string[] } = { errors: [] };
  if (cfg.ads) { try { const a = await graph(cfg.ads, { fields: "name,currency,account_status" }, cfg.token, cfg.ver); out.ads = `${a.name} (${a.currency})`; } catch (e) { out.errors.push(`บัญชีโฆษณา: ${e instanceof Error ? e.message : e}`); } }
  else out.errors.push("ยังไม่ได้ตั้ง META_AD_ACCOUNT_ID");
  if (cfg.page) { try { const pt = await pageToken(cfg); out.page = pt.name; if (!pt.pageToken) out.errors.push("เพจ: ไม่ได้ Page access token — ยอดวิว/Reach/คลิกของโพสต์จะอ่านไม่ได้ · มอบหมายเพจให้ System User แล้วสร้าง token ใหม่ (pages_show_list, pages_read_engagement, read_insights)"); } catch (e) { out.errors.push(`เพจ: ${e instanceof Error ? e.message : e}`); } }
  else out.errors.push("ยังไม่ได้ตั้ง META_PAGE_ID");
  // ตัวอย่างค่าที่ Meta ส่งมาจริงของโพสต์ล่าสุด (ตรวจว่า Reach = 0 เพราะ Meta หรือเพราะระบบ · 23/12/2026) — เฉพาะชื่อตัวชี้วัด/ช่วง/ตัวเลข
  if (cfg.page && out.page) {
    try {
      const pt = await pageToken(cfg);
      const j = await graph(`${cfg.page}/posts`, { limit: "1", fields: `id,created_time,insights.metric(${POST_METRICS.join(",")})` }, pt.token, cfg.ver);
      const p0 = ((j.data as Json[]) ?? [])[0];
      if (p0) out.sample = `โพสต์ ${String(p0.created_time ?? "").slice(0, 10)}: ` + ((((p0.insights as Json)?.data as Json[]) ?? []).map((it) => `${it.name}[${it.period}]=${JSON.stringify(((it.values as Json[]) ?? []).map((v) => v.value))}`).join(" · ") || "ไม่มีข้อมูล insights");
    } catch (e) { out.errors.push(`ตัวอย่างตัวชี้วัดโพสต์: ${e instanceof Error ? e.message : e}`); }
  }
  return out;
}

async function saveLast(v: unknown) {
  try {
    const t = await readTab("APP_CONFIG"), now = new Date().toISOString();
    const row = { config_key: LAST_KEY, config_value: JSON.stringify(v).slice(0, 4000), description: "ผลการดึงข้อมูล Meta อัตโนมัติล่าสุด", updated_at: now };
    const cur = t.rows.find((r) => r.config_key === LAST_KEY);
    if (!(cur && (await updateById("APP_CONFIG", t.headers, "config_key", LAST_KEY, toRow(t.headers, { ...cur, ...row }))))) await appendRows("APP_CONFIG", [toRow(t.headers, row)]);
  } catch (e) { logError("meta-sync.saveLast", e); }
}
export async function lastMetaSync(): Promise<unknown> {
  try { const v = (await readTab("APP_CONFIG")).rows.find((r) => r.config_key === LAST_KEY)?.config_value; return v ? JSON.parse(v) : null; } catch { return null; }
}
