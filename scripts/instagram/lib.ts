// Shared helpers for the Instagram cards: picking, captions and rendering.
// Reuses the site's own formatting (dates, prices, flags), so a card says exactly what the camp page says.
import fs from "node:fs";
import path from "node:path";
import { COUNTRY_CODES } from "../../src/lib/flags";
import { priceLabel, rangeShort } from "../../src/lib/seo";
import type { CampRow } from "./directus";

export const ROOT = path.resolve(__dirname, "../..");
export const SITE = "https://www.tabletenniscamps.com";
const CARD_HTML = "file://" + path.join(ROOT, "instagram/card.html");
const FLAGS = "https://cdnjs.cloudflare.com/ajax/libs/flag-icons/7.2.3/flags/4x3";

export const londonToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
export const addDays = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);

// Same colours as the site (public/style.css, light theme)
const COLOR: Record<string, string> = {
  "Holiday camp": "#c4510f", "Adult & club camp": "#1f56c2", "High-performance camp": "#c0182f",
  "Residential camp": "#16794d", "Skills clinic": "#7340c4",
};
export const colorFor = (category: string) => COLOR[category] || "#1f56c2";

const CATEGORY_TAG: Record<string, string> = {
  "Holiday camp": "#HolidayCamp", "Adult & club camp": "#TableTennisClub", "High-performance camp": "#HighPerformance",
  "Residential camp": "#SummerCamp", "Skills clinic": "#TableTennisCoaching",
};

/** A course that runs every week shares organiser and title; it is posted only now and then. */
export const seriesKey = (c: Pick<CampRow, "organiser" | "title">) =>
  `${c.organiser} ${c.title}`.toLowerCase().replace(/\b(19|20)\d\d\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();

export const campUrl = (c: CampRow) => `${SITE}/camps/${c.slug}`;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The text shown on the card, in display order. Empty facts are left out. */
export function cardFields(c: CampRow, today: string) {
  const len = dayDiff(c.start, c.end) + 1;
  const until = dayDiff(today, c.start);
  const price = priceLabel(c);
  const stay = c.residential ? "Overnight stays" : "";
  const facts: [string, string][] = [
    ["Organiser", c.organiser],
    ["Price", price],
    ["Ages", c.ages],
    ["Level", c.level],
    ["Stay", stay],
    ["Venue", c.venue && c.venue !== c.organiser ? c.venue : ""],
  ].filter(([, v]) => v) as [string, string][];
  return {
    title: c.title,
    category: c.category,
    where: [c.city || c.area.split(",")[0]?.trim(), c.country].filter(Boolean).join(", "),
    dates: rangeShort(c),
    length: len > 1 ? plural(len, "day") : c.time ? `Starts ${c.time}` : "One day",
    summary: c.summary,
    soon: until <= 0 ? "" : until === 1 ? "Starts tomorrow" : until <= 21 ? `Starts in ${until} days` : "",
    facts,
  };
}

export function caption(c: CampRow, today: string): string {
  const f = cardFields(c, today);
  const price = priceLabel(c);
  const country = c.country.replace(/[^A-Za-z]/g, "");
  const tags = ["#TableTennis", "#TableTennisCamp", "#PingPong", "#TableTennisTraining"];
  if (CATEGORY_TAG[c.category]) tags.push(CATEGORY_TAG[c.category]!);
  if (country) tags.push(`#TableTennis${country}`);
  if (c.country === "Germany") tags.push("#Tischtennis");
  if (c.country === "France") tags.push("#TennisDeTable");
  if (c.country === "Spain") tags.push("#TenisDeMesa");
  if (["Sweden", "Norway", "Denmark"].includes(c.country)) tags.push("#Bordtennis");
  return [
    `${c.title} 🏓`,
    "",
    c.summary || null,
    c.summary ? "" : null,
    `🗓 ${f.dates} (${f.length.toLowerCase()})`,
    `📍 ${[c.venue && c.venue !== c.organiser ? c.venue : "", f.where].filter(Boolean).join(", ")}`,
    c.organiser ? `👥 Run by ${c.organiser}` : null,
    c.ages ? `🎯 Ages: ${c.ages}` : null,
    c.level ? `📈 Level: ${c.level}` : null,
    price ? `💳 ${price}` : null,
    c.residential ? "🛏 Overnight stays available" : null,
    "",
    `Details and booking: link in bio, or ${campUrl(c)}`,
    "Always check dates and prices with the organiser before you book.",
    "",
    tags.join(" "),
  ].filter((l) => l !== null).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

async function flagData(page: import("playwright").Page, country: string) {
  const code = COUNTRY_CODES[country];
  if (!code) return "";
  try {
    const r = await page.request.get(`${FLAGS}/${code}.svg`, { timeout: 20000 });
    return r.ok() ? `data:image/svg+xml;base64,${(await r.body()).toString("base64")}` : "";
  } catch {
    return "";
  }
}

/** Renders one card to `file` (JPEG). Returns the design name. */
export async function renderCard(page: import("playwright").Page, c: CampRow, { today, file }: { today: string; file: string }) {
  const flag = await flagData(page, c.country);
  await page.goto(CARD_HTML, { waitUntil: "networkidle" });
  const used = await page.evaluate(async (card) => {
    (window as unknown as { CARD: unknown }).CARD = card;
    return (window as unknown as { render: () => Promise<string> }).render();
  }, { camp: cardFields(c, today), color: colorFor(c.category), flag });
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, type: "jpeg", quality: 92 });
  return used;
}

export async function newCardPage(browser: import("playwright").Browser) {
  return browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
}

export const readJson = <T>(f: string, fallback: T): T => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : fallback);
export const writeJson = (f: string, v: unknown) => fs.writeFileSync(f, JSON.stringify(v, null, 1) + "\n");
