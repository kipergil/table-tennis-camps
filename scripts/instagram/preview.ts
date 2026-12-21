// Preview tool: renders the cards and captions the next runs would post, plus a contact sheet.
//   pnpm -s instagram:preview [--count 6] [--ids a,b] [--out DIR]
// --count  how many upcoming posts to preview, in the order the workflow would post them (default 6)
// --ids    preview these camp ids instead
// --out    output folder (default instagram/preview, which git ignores)
// Needs Playwright (preinstalled in Claude cloud sessions).
import fs from "node:fs";
import path from "node:path";
import * as directus from "./directus";
import { ROOT, caption, londonToday, newCardPage, readJson, renderCard, seriesKey } from "./lib";
import { pickCamps } from "./post";

(async () => {
  const v = process.argv.slice(2);
  const opt = (k: string) => { const i = v.indexOf(`--${k}`); return i >= 0 ? v[i + 1] : undefined; };
  const today = opt("today") || londonToday();
  const out = path.resolve(ROOT, opt("out") || "instagram/preview");
  const camps = await directus.upcomingCamps(today);
  const ids = opt("ids")?.split(",");
  // Simulate successive runs: each pick is treated as posted before choosing the next.
  const cfg = readJson(path.join(ROOT, "instagram/config.json"), {});
  const log = await directus.postedLog();
  const picked = ids ? ids.map((id) => camps.find((c) => c.id === id) ?? (() => { throw new Error(`No camp ${id}`); })()) : [];
  for (let i = 0; !ids && i < Number(opt("count") || 6); i++) {
    const [c] = pickCamps(camps, log, today, 1, cfg);
    if (!c) break;
    picked.push(c);
    // Count it as posted, with its series kept back; its organiser isn't blocked, since real runs are days apart
    log.push({ camp_id: c.id, posted_at: new Date().toISOString(), series: seriesKey(c), organiser: "", design: "", slides: 1, media_id: "", permalink: "", location: null });
  }
  fs.mkdirSync(out, { recursive: true });
  const { chromium } = require("playwright") as typeof import("playwright");
  const browser = await chromium.launch();
  const page = await newCardPage(browser);
  const files: string[] = [];
  for (const c of picked) {
    const file = path.join(out, `${c.id}.jpg`);
    await renderCard(page, c, { today, file });
    fs.writeFileSync(path.join(out, `${c.id}.caption.txt`), caption(c, today));
    files.push(file);
    console.log(`${c.start}  ${c.organiser}: ${c.title}`);
  }
  const img = (f: string) => `<img src="data:image/jpeg;base64,${fs.readFileSync(f).toString("base64")}">`;
  await page.setViewportSize({ width: 3 * 360 + 4 * 24, height: 800 });
  await page.setContent(`<style>body{margin:0;padding:24px;background:#e9ecf2;display:flex;flex-wrap:wrap;gap:24px}img{width:360px;height:450px;border-radius:8px;box-shadow:0 4px 14px rgba(0,0,0,.15)}</style>${files.map(img).join("")}`);
  await page.screenshot({ path: path.join(out, "contact-sheet.png"), fullPage: true });
  console.log("wrote", path.relative(ROOT, path.join(out, "contact-sheet.png")));
  await browser.close();
})().catch((err) => { console.error(err); process.exit(1); });
