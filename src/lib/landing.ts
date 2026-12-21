import "server-only";
import { cache } from "react";
import { readItems } from "@directus/sdk";
import { directus } from "@/lib/directus";
import { type Camp, type GuideFilter, getUpcomingCamps } from "@/lib/data";
import { days, longDate, parseDay, slug } from "@/lib/seo";

/** A landing page is indexed (and listed in the sitemap) only with at least this many upcoming camps. */
export const MIN_INDEX = 3;

export interface CampType {
  slug: string;
  category: string;
  name: string;
  h1: string;
  about: string;
}

/** The five camp types, with the definitions used when camps are sorted into them (see REFRESH.md). */
export const TYPES: CampType[] = [
  {
    slug: "holiday-camps", category: "Holiday camp", name: "Holiday camps", h1: "Table tennis holiday camps",
    about: "Day and stay-over camps during the school holidays, mostly for children and juniors: Christmas, Easter, summer and autumn breaks.",
  },
  {
    slug: "adult-and-club-camps", category: "Adult & club camp", name: "Adult & club camps", h1: "Table tennis camps for adults and club players",
    about: "Coaching courses and training days or weekends for adult and club players, from beginners to league players.",
  },
  {
    slug: "high-performance-camps", category: "High-performance camp", name: "High-performance camps", h1: "High-performance table tennis camps",
    about: "Intensive training for competitive juniors and adults: squad, pathway, elite and pre-season camps.",
  },
  {
    slug: "residential-camps", category: "Residential camp", name: "Residential camps", h1: "Residential table tennis camps",
    about: "Camps where you stay over: summer schools, training trips and camps with accommodation included.",
  },
  {
    slug: "skills-clinics", category: "Skills clinic", name: "Skills clinics", h1: "Table tennis skills clinics",
    about: "One-day or short sessions on one part of the game, such as serves, returns, backhand topspin or footwork.",
  },
];
export const typeOf = (category: string) => TYPES.find((t) => t.category === category);
export const typeHref = (category: string) => `/types/${typeOf(category)?.slug ?? "skills-clinics"}`;
export const countryHref = (country: string) => `/countries/${slug(country)}`;
export const organiserHref = (organiser: string) => `/organisers/${slug(organiser)}`;

export interface Group {
  name: string;
  slug: string;
  count: number;
}

/** Counts by a field, largest first, then by name. */
export function groupBy(camps: Camp[], key: (c: Camp) => string): Group[] {
  const m = new Map<string, number>();
  for (const c of camps) {
    const k = key(c).trim();
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m].map(([name, count]) => ({ name, slug: slug(name), count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** Every organiser and country that has ever had a camp (listed or archived), so their pages never 404. */
export const getKnownNames = cache(async () => {
  const rows = (await directus.request(
    readItems("ttc_camps", { fields: ["organiser", "country"], filter: { status: { _in: ["published", "archived"] } }, limit: -1 }),
  )) as { organiser: string | null; country: string | null }[];
  const organisers = new Map<string, string>();
  const countries = new Map<string, string>();
  for (const r of rows) {
    if (r.organiser) organisers.set(slug(r.organiser), r.organiser);
    if (r.country) countries.set(slug(r.country), r.country);
  }
  return { organisers, countries };
});

export async function upcomingWhere(test: (c: Camp) => boolean) {
  return (await getUpcomingCamps()).filter(test);
}

/** Recurring course: other upcoming dates of the same course (same organiser and title), in date order. */
export function seriesOf(c: Camp, upcoming: Camp[]): Camp[] {
  if (!c.organiser) return [c];
  const list = upcoming.filter((x) => x.organiser === c.organiser && x.title === c.title);
  if (!list.some((x) => x.id === c.id)) list.push(c);
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

const SOUTH = new Set(["Australia", "New Zealand", "Argentina", "Brazil", "Chile", "South Africa"]);
export function season(c: Pick<Camp, "start" | "country">): string {
  const m = parseDay(c.start).getUTCMonth();
  const north = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"][m]!;
  if (!SOUTH.has(c.country)) return north;
  return ({ winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" } as Record<string, string>)[north]!;
}

const fmtDM = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });
const fmtD = new Intl.DateTimeFormat("en-GB", { day: "numeric", timeZone: "UTC" });

/** "8–10 January 2027", "30 April to 2 May 2027", "27 December 2026 to 5 January 2027". */
export function rangeLong(c: Pick<Camp, "start" | "end">): string {
  const end = c.end || c.start;
  if (c.start === end) return longDate(c.start).replace(/^\w+ /, "");
  const a = parseDay(c.start), b = parseDay(end);
  const y = (d: Date) => d.getUTCFullYear();
  if (y(a) !== y(b)) return `${fmtDM.format(a)} ${y(a)} to ${fmtDM.format(b)} ${y(b)}`;
  if (a.getUTCMonth() === b.getUTCMonth()) return `${fmtD.format(a)}–${fmtDM.format(b)} ${y(b)}`;
  return `${fmtDM.format(a)} to ${fmtDM.format(b)} ${y(b)}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listText = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/**
 * A short, factual introduction built only from the listed camps: how many, where, what kinds, how long,
 * and when the next one starts. Nothing here comes from outside the data.
 */
export function introText(camps: Camp[], opts: { where?: string; skipTypes?: boolean } = {}): string {
  if (!camps.length) return "There are no upcoming camps listed right now. New camps are added every Friday, and the pages of past camps stay up.";
  const places = groupBy(camps, (c) => c.city || c.area.split(",")[0] || "");
  const types = groupBy(camps, (c) => c.category);
  const lens = camps.map(days);
  const minLen = Math.min(...lens), maxLen = Math.max(...lens);
  const stay = camps.filter((c) => c.residential).length;
  const next = camps[0]!;
  const parts: string[] = [];
  const whereTxt = opts.where ? ` in ${opts.where}` : "";
  parts.push(
    `${plural(camps.length, "upcoming camp")}${whereTxt}${places.length > 1 ? ` across ${plural(places.length, "town")}` : places.length === 1 ? ` in ${places[0]!.name}` : ""}`
      + (minLen === maxLen ? `, each ${plural(minLen, "day")} long.` : `, from ${plural(minLen, "day")} to ${plural(maxLen, "day")} long.`),
  );
  if (!opts.skipTypes && types.length) parts.push(`${listText(types.slice(0, 3).map((t) => `${t.count} ${(t.count === 1 ? t.name : typeOf(t.name)?.name ?? t.name).toLowerCase()}`))}.`);
  if (stay) parts.push(stay === camps.length ? "All of them offer an overnight stay." : `${plural(stay, "camp")} offer${stay === 1 ? "s" : ""} an overnight stay.`);
  parts.push(`The next one starts on ${longDate(next.start)}.`);
  return parts.join(" ");
}


// ---------- guides: the camps listed under an article ----------
/** Kids (up to 12), juniors (13 to 17), adults: read from the organiser's own wording, same rules as common.js. */
export function whoOf(ages: string): Set<string> {
  const a = ages.toLowerCase(), s = new Set<string>();
  if (!a) return s;
  if (/all ages/.test(a)) return new Set(["kids", "juniors", "adults"]);
  if (/kid|child/.test(a)) s.add("kids");
  if (/junior|youth/.test(a)) s.add("juniors");
  if (/adult/.test(a)) s.add("adults");
  let m: RegExpMatchArray | null, lo: number | null = null, hi = 0;
  if ((m = a.match(/(\d+)\s*(?:to|-|–)\s*(\d+)/))) { lo = +m[1]!; hi = +m[2]!; }
  else if ((m = a.match(/(\d+)\s*(?:\+|and up|and over|or older)/))) { lo = +m[1]!; hi = 99; }
  else if ((m = a.match(/under\s*(\d+)/))) { lo = 0; hi = +m[1]! - 1; }
  else if ((m = a.match(/up to\s*(\d+)/))) { lo = 0; hi = +m[1]!; }
  if (lo != null) {
    if (lo <= 12) s.add("kids");
    if (lo <= 17 && hi >= 13) s.add("juniors");
    if (hi > 18) s.add("adults");
  }
  return s;
}

export function guideCamps(camps: Camp[], f: GuideFilter | null | undefined): Camp[] {
  if (!f) return [];
  const who = f.who ? (Array.isArray(f.who) ? f.who : [f.who]) : [];
  return camps.filter((c) =>
    (!f.countries?.length || f.countries.includes(c.country)) &&
    (!f.categories?.length || f.categories.includes(c.category)) &&
    (!f.from || c.end >= f.from) && (!f.to || c.start <= f.to) &&
    (!who.length || who.some((w) => whoOf(c.ages).has(w))) &&
    (f.residential == null || c.residential === f.residential),
  );
}
