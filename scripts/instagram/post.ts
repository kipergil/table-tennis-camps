// Instagram auto-posting for upcoming camps, run by .github/workflows/instagram.yml (see instagram/README.md).
//
//   tsx scripts/instagram/post.ts prepare --out DIR [--count N] [--today YYYY-MM-DD]
//       Picks camps not yet posted, renders DIR/<id>.jpg and DIR/<id>.caption.txt, writes DIR/queue.json.
//       Changes nothing anywhere; on its own this is the dry run.
//   tsx scripts/instagram/post.ts publish --queue DIR/queue.json --base-url URL --results FILE
//       Publishes each queued card through the Instagram API. The image must be public at <base-url>/<file>.
//   tsx scripts/instagram/post.ts record --results FILE
//       Adds the published posts to ttc_instagram_posts in Directus, so a camp is never posted twice.
//   tsx scripts/instagram/post.ts check [--github-output FILE]
//       Read-only access check. Writes ok=true|false. If Meta has blocked the app it warns and exits 0.
//   tsx scripts/instagram/post.ts refresh-token [--write FILE]
//       Extends the long-lived token by 60 days; writes the new token to FILE only if it changed.
//
// Run with: pnpm -s instagram <command> ... (sets the react-server condition the site's helpers need)
// Which camps get picked, and how often, is set in instagram/config.json.
import fs from "node:fs";
import path from "node:path";
import * as directus from "./directus";
import type { CampRow, PostRow } from "./directus";
import { ROOT, addDays, caption, londonToday, newCardPage, readJson, renderCard, seriesKey, writeJson } from "./lib";

const CONFIG = path.join(ROOT, "instagram/config.json");
const LOCATIONS = path.join(ROOT, "instagram/locations.json");

interface Config {
  postsPerRun?: number; maxPostsPer24h?: number; minHoursBetweenPosts?: number;
  lookaheadDays?: number; minDaysAhead?: number; urgentDays?: number;
  seriesGapDays?: number; organiserGapDays?: number;
  skipCategories?: string[]; skipOrganisers?: string[]; skipIds?: string[]; priorityIds?: string[];
}
interface QueueItem { id: string; title: string; series: string; organiser: string; design: string; caption: string; files: string[]; location_id?: string }
interface Result { id: string; series: string; organiser: string; design: string; slides: number; posted_at: string; media_id: string; permalink: string; location?: string }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function args() {
  const a: Record<string, string | true> & { _: string[] } = { _: [] } as never;
  const v = process.argv.slice(2);
  for (let i = 0; i < v.length; i++) {
    if (!v[i]!.startsWith("--")) { a._.push(v[i]!); continue; }
    const k = v[i]!.slice(2); const next = v[i + 1];
    a[k] = next && !next.startsWith("--") ? (i++, next) : true;
  }
  return a;
}

// Location tag: instagram/locations.json maps a camp id, venue or organiser to the venue's Facebook Page ID
function locationFor(c: CampRow) {
  const map = readJson<Record<string, string>>(LOCATIONS, {});
  const id = map[c.id] || map[c.venue] || map[c.organiser];
  return id && /^\d+$/.test(String(id)) ? String(id) : "";
}

// ---------- choosing camps ----------

const daysSince = (iso: string) => (Date.now() - Date.parse(iso)) / 864e5;

export function pickCamps(camps: CampRow[], log: PostRow[], today: string, count: number, cfg: Config) {
  const posted = new Set(log.map((r) => r.camp_id));
  const from = addDays(today, cfg.minDaysAhead ?? 3);
  const until = addDays(today, cfg.lookaheadDays ?? 75);
  const urgentUntil = addDays(today, cfg.urgentDays ?? 21);
  const skipCat = new Set(cfg.skipCategories || []);
  const skipOrg = new Set(cfg.skipOrganisers || []);
  const skipId = new Set(cfg.skipIds || []);
  const priority = cfg.priorityIds || [];
  // A weekly course is posted at most once per seriesGapDays; one organiser at most once per organiserGapDays.
  const recentSeries = new Set(log.filter((r) => r.series && daysSince(r.posted_at) < (cfg.seriesGapDays ?? 35)).map((r) => r.series));
  const recentOrg = new Set(log.filter((r) => r.organiser && daysSince(r.posted_at) < (cfg.organiserGapDays ?? 3)).map((r) => r.organiser));

  const eligible = camps.filter((c) =>
    !posted.has(c.id) && !skipId.has(c.id) && !skipCat.has(c.category) && !skipOrg.has(c.organiser) && !c.online &&
    c.slug && c.start >= from && c.start <= until &&
    !recentSeries.has(seriesKey(c)) && !recentOrg.has(c.organiser));
  // Order: priorityIds as listed, then camps starting within urgentDays (soonest first), then the rest by date.
  const tier = (c: CampRow) => (priority.includes(c.id) ? 0 : c.start <= urgentUntil ? 1 : 2);
  const key = (c: CampRow) => (tier(c) === 0 ? String(priority.indexOf(c.id)).padStart(4, "0") : c.start);
  eligible.sort((a, b) => tier(a) - tier(b) || key(a).localeCompare(key(b)) || a.id.localeCompare(b.id));

  // Within one run: one camp per series and per organiser
  const picked: CampRow[] = [];
  const seenSeries = new Set<string>(), seenOrg = new Set<string>();
  for (const c of eligible) {
    if (picked.length >= count) break;
    if (seenSeries.has(seriesKey(c)) || seenOrg.has(c.organiser)) continue;
    picked.push(c); seenSeries.add(seriesKey(c)); seenOrg.add(c.organiser);
  }
  return picked;
}

// Meta blocks apps that post in bursts, so every run, scheduled or manual, stays inside a rolling
// 24-hour cap and a minimum gap between posts, counted from the Directus post log.
function postingBudget(cfg: Config, log: PostRow[], wanted: number) {
  const max = Number(cfg.maxPostsPer24h ?? 1);
  const gapHours = Number(cfg.minHoursBetweenPosts ?? 0);
  const times = log.map((r) => Date.parse(r.posted_at)).filter(Number.isFinite);
  const now = Date.now();
  const last24h = times.filter((t) => now - t < 864e5).length;
  const last = times.length ? Math.max(...times) : 0;
  const hoursSince = (now - last) / 36e5;
  let budget = Math.max(0, Math.min(wanted, max - last24h));
  if (gapHours > 0) budget = last && hoursSince < gapHours ? 0 : Math.min(budget, 1);
  console.log(`Posting budget: ${budget} (asked ${wanted}; ${last24h}/${max} posted in the last 24 h` +
    (last ? `, last post ${hoursSince.toFixed(1)} h ago, minimum gap ${gapHours} h)` : ")"));
  return budget;
}

async function prepare(opt: Record<string, string | true>) {
  const today = String(opt.today && opt.today !== true ? opt.today : londonToday());
  const cfg = readJson<Config>(CONFIG, {});
  const out = path.resolve(String(opt.out && opt.out !== true ? opt.out : "instagram-out"));
  const log = await directus.postedLog();
  const count = postingBudget(cfg, log, Number(opt.count || cfg.postsPerRun || 1));
  const picked = count ? pickCamps(await directus.upcomingCamps(today), log, today, count, cfg) : [];
  fs.mkdirSync(out, { recursive: true });
  const queue: QueueItem[] = [];
  if (picked.length) {
    const { chromium } = require("playwright") as typeof import("playwright");
    const browser = await chromium.launch();
    const page = await newCardPage(browser);
    for (const c of picked) {
      const design = await renderCard(page, c, { today, file: path.join(out, `${c.id}.jpg`) });
      const text = caption(c, today);
      fs.writeFileSync(path.join(out, `${c.id}.caption.txt`), text);
      const location_id = locationFor(c);
      queue.push({ id: c.id, title: c.title, series: seriesKey(c), organiser: c.organiser, design, caption: text, files: [`${c.id}.jpg`], ...(location_id && { location_id }) });
      console.log(`prepared ${c.id}: ${c.title} (${c.start}, ${c.organiser})`);
    }
    await browser.close();
  } else console.log("Nothing to post this run.");
  writeJson(path.join(out, "queue.json"), queue);
}

// ---------- Instagram API ----------

// Instagram-login tokens ("IG...") use graph.instagram.com; Business-login tokens ("EAA...") graph.facebook.com.
const apiBase = (token: string) => process.env.IG_API_BASE ||
  (String(token).startsWith("EAA") ? "https://graph.facebook.com/v22.0" : "https://graph.instagram.com/v22.0");

function creds() {
  const token = process.env.IG_ACCESS_TOKEN, user = process.env.IG_USER_ID;
  if (!token || !user) throw new Error("IG_ACCESS_TOKEN and IG_USER_ID must be set.");
  return { token, user };
}

async function api(method: "GET" | "POST", pathname: string, params: Record<string, string>) {
  const url = new URL(apiBase(params.access_token!) + pathname);
  const init: RequestInit = { method };
  if (method === "GET") Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  else init.body = new URLSearchParams(params);
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(`${method} ${pathname}: ${res.status} ${JSON.stringify(body.error || body)}`);
  return body;
}

async function waitForUrl(url: string, minutes = 5) {
  for (let i = 0; i < minutes * 6; i++) {
    const r = await fetch(url, { method: "HEAD" }).catch(() => null);
    if (r && r.ok) return;
    await sleep(10000);
  }
  throw new Error(`Image never became reachable: ${url}`);
}

async function waitForContainer(token: string, id: string) {
  for (let i = 0; i < 15; i++) {
    const s = await api("GET", `/${id}`, { fields: "status_code,status", access_token: token });
    if (s.status_code === "FINISHED") return;
    if (s.status_code === "ERROR" || s.status_code === "EXPIRED") throw new Error(`Container ${s.status_code}: ${s.status}`);
    await sleep(10000);
  }
  throw new Error(`Container ${id} not ready in time`);
}

async function publishMedia({ token, user }: { token: string; user: string }, item: QueueItem, imageUrls: string[], locationId: string) {
  for (const u of imageUrls) await waitForUrl(u);
  const loc: Record<string, string> = locationId ? { location_id: locationId } : {};
  let container;
  if (imageUrls.length === 1) {
    container = await api("POST", `/${user}/media`, { image_url: imageUrls[0]!, caption: item.caption, ...loc, access_token: token });
  } else {
    const children: string[] = [];
    for (const u of imageUrls) {
      const child = await api("POST", `/${user}/media`, { image_url: u, is_carousel_item: "true", access_token: token });
      await waitForContainer(token, child.id);
      children.push(child.id);
    }
    container = await api("POST", `/${user}/media`, { media_type: "CAROUSEL", children: children.join(","), caption: item.caption, ...loc, access_token: token });
  }
  await waitForContainer(token, container.id);
  const media = await api("POST", `/${user}/media_publish`, { creation_id: container.id, access_token: token });
  const info = await api("GET", `/${media.id}`, { fields: "permalink", access_token: token }).catch(() => ({}));
  return { media_id: String(media.id), permalink: String(info.permalink || "") };
}

// If Instagram refuses the location tag, post again without it rather than not at all.
async function publishOne(c: { token: string; user: string }, item: QueueItem, urls: string[]) {
  if (item.location_id) {
    try { return { ...(await publishMedia(c, item, urls, item.location_id)), location: "tagged" }; }
    catch (err) { console.warn(`Location ${item.location_id} refused for ${item.id}, posting without it: ${(err as Error).message}`); }
  }
  return { ...(await publishMedia(c, item, urls, "")), ...(item.location_id && { location: "refused" }) };
}

async function publish(opt: Record<string, string | true>) {
  const c = creds();
  const queue = readJson<QueueItem[]>(path.resolve(String(opt.queue)), []);
  const base = String(opt["base-url"]).replace(/\/$/, "");
  const results: Result[] = [];
  let failed = 0;
  for (const item of queue) {
    try {
      const r = await publishOne(c, item, item.files.map((f) => `${base}/${f}`));
      results.push({ id: item.id, series: item.series, organiser: item.organiser, design: item.design, slides: item.files.length, posted_at: new Date().toISOString(), ...r });
      console.log(`published ${item.id}: ${r.permalink || r.media_id}`);
    } catch (err) {
      failed++;
      console.error(`FAILED ${item.id}: ${(err as Error).message}`);
    }
  }
  writeJson(path.resolve(String(opt.results)), results);
  if (failed) process.exitCode = 1;
}

async function record(opt: Record<string, string | true>) {
  const results = readJson<Result[]>(path.resolve(String(opt.results)), []);
  await directus.recordPosts(results.map((r) => ({
    camp_id: r.id, posted_at: r.posted_at, series: r.series, organiser: r.organiser, design: r.design,
    slides: r.slides, media_id: r.media_id, permalink: r.permalink, location: r.location ?? null,
  })));
  console.log(`recorded ${results.length} post(s) in Directus`);
}

const BLOCKED_SUBCODE = 5258005;

async function check(opt: Record<string, string | true>) {
  const { token, user } = creds();
  const out = (k: string, v: string) => opt["github-output"] && fs.appendFileSync(String(opt["github-output"]), `${k}=${v}\n`);
  try {
    const me = await api("GET", `/${user}`, { fields: "username", access_token: token });
    const quota = await api("GET", `/${user}/content_publishing_limit`, { fields: "quota_usage,config", access_token: token }).catch(() => ({}));
    const used = quota.data?.[0]?.quota_usage, total = quota.data?.[0]?.config?.quota_total;
    console.log(`Instagram access OK: @${me.username}${used != null ? `, ${used}/${total ?? "?"} posts used in the last 24 hours` : ""}`);
    out("ok", "true");
  } catch (err) {
    out("ok", "false");
    if ((err as Error).message.includes(`"error_subcode":${BLOCKED_SUBCODE}`)) {
      console.log(`::warning::Meta is blocking this app ("API access blocked", subcode ${BLOCKED_SUBCODE}). Nothing was posted. ` +
        "Check developers.facebook.com/apps for alerts or a 'Confirm account' step. Posting resumes once Meta lifts the block.");
      return;
    }
    throw err;
  }
}

async function refreshToken(opt: Record<string, string | true>) {
  const { token } = creds();
  if (token.startsWith("EAA")) { console.log("Business-login token: nothing to refresh."); return; }
  const res = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`);
  const body = await res.json();
  if (!res.ok || !body.access_token) throw new Error(`Token refresh failed: ${JSON.stringify(body.error || body)}`);
  console.log(`Token valid for ${Math.round(body.expires_in / 86400)} more days.`);
  if (opt.write && opt.write !== true && body.access_token !== token) fs.writeFileSync(opt.write, body.access_token, { mode: 0o600 });
}

if (require.main === module) {
  const opt = args();
  const cmd = { prepare, publish, record, check, "refresh-token": refreshToken }[opt._[0] as string];
  if (!cmd) { console.error("Usage: post.ts prepare|publish|record|check|refresh-token [options]"); process.exit(2); }
  Promise.resolve(cmd(opt)).catch((err) => { console.error(err.message); process.exit(1); });
}
