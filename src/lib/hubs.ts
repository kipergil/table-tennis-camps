import "server-only";
import { cache } from "react";
import { readItems } from "@directus/sdk";
import { directus } from "@/lib/directus";
import { type Camp, getUpcomingCamps } from "@/lib/data";
import { MIN_INDEX, TYPES, countryHref, groupBy, season, whoOf } from "@/lib/landing";
import { longDate, money, parseDay, parsePrice, slug } from "@/lib/seo";

/**
 * Landing pages built from the data: regions, audiences, seasons, cities and country combinations
 * ("adult camps in Germany"). Every page lists only real camps; a page is indexed only while it has
 * enough upcoming camps (see minIndex), and pages are never removed once they have existed.
 */

// ---------- year in titles ----------
/** The year most of these camps start in, so titles roll over on their own ("2027"). Empty with no camps. */
export function yearOf(camps: Pick<Camp, "start">[]): string {
  const g = groupBy(camps as Camp[], (c) => c.start.slice(0, 4));
  return g[0]?.name ?? "";
}

/** "the United Kingdom", "Germany". */
const THE = new Set(["United Kingdom", "United States", "Czech Republic", "Netherlands", "Philippines", "United Arab Emirates"]);
export const theName = (country: string) => (THE.has(country) ? `the ${country}` : country);

// ---------- regions ----------
export interface Region { slug: string; name: string; countries: string[] }
export const REGIONS: Region[] = [
  {
    slug: "europe", name: "Europe",
    countries: ["United Kingdom", "Ireland", "Germany", "France", "Spain", "Portugal", "Italy", "Netherlands", "Belgium", "Luxembourg",
      "Switzerland", "Austria", "Denmark", "Sweden", "Norway", "Finland", "Iceland", "Poland", "Czech Republic", "Slovakia", "Slovenia",
      "Croatia", "Hungary", "Romania", "Bulgaria", "Serbia", "Greece", "Malta", "Cyprus", "Turkey", "Estonia", "Latvia", "Lithuania"],
  },
  { slug: "north-america", name: "North America", countries: ["United States", "Canada", "Mexico"] },
  {
    slug: "asia", name: "Asia",
    countries: ["China", "Japan", "South Korea", "Taiwan", "Hong Kong", "Singapore", "Malaysia", "Thailand", "India", "Bhutan", "Vietnam",
      "Philippines", "Indonesia", "United Arab Emirates", "Qatar"],
  },
  { slug: "oceania", name: "Australia and New Zealand", countries: ["Australia", "New Zealand"] },
];
export const regionOf = (country: string) => REGIONS.find((r) => r.countries.includes(country));
export const regionHref = (r: Region) => `/regions/${r.slug}`;

// ---------- audiences and seasons ----------
const isAdult = (c: Camp) => whoOf(c.ages).has("adults") || /veteran|senior/i.test(c.ages) || c.category === "Adult & club camp";
const isKid = (c: Camp) => {
  const w = whoOf(c.ages);
  return w.has("kids") || w.has("juniors") || /school/i.test(c.ages) || (c.category === "Holiday camp" && !w.size && !c.ages);
};

/** Easter Sunday (Gregorian), as YYYY-MM-DD. */
function easter(y: number): string {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
const dayDiff = (a: string, b: string) => Math.round((parseDay(a).getTime() - parseDay(b).getTime()) / 864e5);
const isEaster = (c: Camp) => Math.abs(dayDiff(c.start, easter(Number(c.start.slice(0, 4))))) <= 16;
const isChristmas = (c: Camp) => { const md = c.start.slice(5); return md >= "12-15" || md <= "01-06"; };

// ---------- facets: one way of narrowing camps, with its English and German wording ----------
export interface Facet {
  kind: "type" | "audience" | "season" | "city";
  slug: string;
  /** English heading phrase without place or year: "Adult table tennis camps". */
  en: string;
  /** Short label for links: "Adult & club camps", "Summer". */
  short: string;
  /** German phrase, for /de pages. */
  de: string;
  /** German URL part, for /de pages. */
  deSlug: string;
  /** One sentence on what is included, from the definitions used on the site. */
  about: string;
  test: (c: Camp) => boolean;
}

const TYPE_EN: Record<string, string> = {
  "holiday-camps": "Table tennis holiday camps",
  "adult-and-club-camps": "Adult table tennis camps",
  "high-performance-camps": "High-performance table tennis camps",
  "residential-camps": "Residential table tennis camps",
  "skills-clinics": "Table tennis skills clinics",
};
const TYPE_DE: Record<string, [string, string]> = {
  "holiday-camps": ["Tischtennis-Feriencamps", "feriencamps"],
  "adult-and-club-camps": ["Tischtennis-Camps für Erwachsene und Vereinsspieler", "vereinsspieler"],
  "high-performance-camps": ["Leistungs-Trainingslager im Tischtennis", "leistungscamps"],
  "residential-camps": ["Tischtennis-Camps mit Übernachtung", "mit-uebernachtung"],
  "skills-clinics": ["Tischtennis-Lehrgänge und Technik-Kurse", "lehrgaenge"],
};

export const FACETS: Facet[] = [
  ...TYPES.map((t): Facet => ({
    kind: "type", slug: t.slug, en: TYPE_EN[t.slug]!, short: t.name, de: TYPE_DE[t.slug]![0], deSlug: TYPE_DE[t.slug]![1], about: t.about,
    test: (c) => c.category === t.category,
  })),
  {
    kind: "audience", slug: "adults", en: "Table tennis camps for adults", short: "For adults", de: "Tischtennis-Camps für Erwachsene", deSlug: "erwachsene",
    about: "Camps open to adults: adult and club courses, veterans' camps, and camps for juniors and adults together.",
    test: isAdult,
  },
  {
    kind: "audience", slug: "kids", en: "Table tennis camps for kids and juniors", short: "For kids and juniors", de: "Tischtennis-Camps für Kinder und Jugendliche", deSlug: "kinder",
    about: "Camps for children and juniors, going by the ages each organiser gives, plus holiday camps that don't state an age.",
    test: isKid,
  },
  {
    kind: "season", slug: "summer", en: "Summer table tennis camps", short: "Summer", de: "Tischtennis-Camps in den Sommerferien", deSlug: "sommerferien",
    about: "Camps starting in the summer months (June to August in the northern hemisphere, December to February in the southern).",
    test: (c) => season(c) === "summer",
  },
  {
    kind: "season", slug: "easter", en: "Easter table tennis camps", short: "Easter", de: "Tischtennis-Camps in den Osterferien", deSlug: "osterferien",
    about: "Camps starting within about two weeks of Easter Sunday, when most schools have their Easter break.",
    test: isEaster,
  },
  {
    kind: "season", slug: "autumn", en: "Autumn half-term table tennis camps", short: "Autumn half-term", de: "Tischtennis-Camps in den Herbstferien", deSlug: "herbstferien",
    about: "Camps starting in September, October or November (northern hemisphere), the autumn and half-term holidays.",
    test: (c) => season(c) === "autumn",
  },
  {
    kind: "season", slug: "christmas", en: "Christmas table tennis camps", short: "Christmas", de: "Tischtennis-Camps in den Weihnachtsferien", deSlug: "weihnachtsferien",
    about: "Camps starting between 15 December and 6 January, over the Christmas and New Year holidays.",
    test: isChristmas,
  },
];
export const facetBySlug = (s: string) => FACETS.find((f) => f.slug === s);
export const facetByDeSlug = (s: string) => FACETS.find((f) => f.deSlug === s);
export const SEASONS = FACETS.filter((f) => f.kind === "season");
export const AUDIENCES = FACETS.filter((f) => f.kind === "audience");
export const facetHref = (f: Facet) => (f.kind === "type" ? `/types/${f.slug}` : f.kind === "audience" ? `/${f.slug}` : `/seasons/${f.slug}`);

/** Cities need fewer camps than other pages to be worth a page of their own. */
export const MIN_CITY = 2;
export const minIndex = (f: Pick<Facet, "kind">) => (f.kind === "city" ? MIN_CITY : MIN_INDEX);

export function cityFacet(city: string): Facet {
  return {
    kind: "city", slug: slug(city), en: "Table tennis camps", short: city, de: "Tischtennis-Camps", deSlug: deSlug(city),
    about: "", test: (c) => c.city.trim() === city,
  };
}

/** German-style URL part: "Düsseldorf" → "duesseldorf". */
export function deSlug(s: string): string {
  return slug(s.replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue"));
}

/** Every city that has ever had a camp, per country (listed or archived), so city pages never 404 once they exist. */
export const getKnownCities = cache(async () => {
  const rows = (await directus.request(
    readItems("ttc_camps", { fields: ["country", "city"], filter: { status: { _in: ["published", "archived"] } }, limit: -1 }),
  )) as { country: string | null; city: string | null }[];
  const m = new Map<string, Map<string, string>>();
  for (const r of rows) {
    const country = (r.country ?? "").trim(), city = (r.city ?? "").trim();
    if (!country || !city) continue;
    if (!m.has(country)) m.set(country, new Map());
    m.get(country)!.set(slug(city), city);
  }
  return m;
});

/** Sub-pages of a country: types, audiences and seasons with enough camps, and cities with at least MIN_CITY. */
export function countrySubs(country: string, upcoming: Camp[]): { facet: Facet; camps: Camp[] }[] {
  const inCountry = upcoming.filter((c) => c.country === country);
  const out: { facet: Facet; camps: Camp[] }[] = [];
  for (const f of FACETS) {
    const camps = inCountry.filter(f.test);
    // a combination is only useful when it narrows the list
    if (camps.length >= MIN_INDEX && camps.length < inCountry.length) out.push({ facet: f, camps });
  }
  for (const g of groupBy(inCountry, (c) => c.city)) {
    if (g.count >= MIN_CITY) out.push({ facet: cityFacet(g.name), camps: inCountry.filter((c) => c.city.trim() === g.name) });
  }
  return out;
}
export const countrySubHref = (country: string, f: Facet) => `${countryHref(country)}/${f.slug}`;

/** Everything the sitemap and the footer need, computed once per request. */
export const getHubIndex = cache(async () => {
  const upcoming = await getUpcomingCamps();
  const regions = REGIONS.map((r) => ({ region: r, camps: upcoming.filter((c) => r.countries.includes(c.country)) }));
  const globals = FACETS.filter((f) => f.kind !== "type").map((f) => ({ facet: f, camps: upcoming.filter(f.test) }));
  const countries = groupBy(upcoming, (c) => c.country).map((g) => ({ name: g.name, subs: countrySubs(g.name, upcoming) }));
  return { upcoming, regions, globals, countries };
});

// ---------- FAQ built only from the data ----------
export interface Faq { q: string; a: string }

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listText = (xs: string[], and = "and") => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${and} ${xs.at(-1)}`);

/** The lowest listed price of each camp, in the currency most of them use. */
export function priceRange(camps: Camp[]) {
  const ps = camps.map((c) => parsePrice(c.price, c.country)).filter((p): p is { price: number; currency: string } => !!p);
  const counts = new Map<string, number>();
  for (const p of ps) counts.set(p.currency, (counts.get(p.currency) ?? 0) + 1);
  const cur = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
  const same = ps.filter((p) => p.currency === cur).map((p) => p.price).sort((a, b) => a - b);
  if (!cur || same.length < 2) return null;
  return { currency: cur, min: same[0]!, max: same.at(-1)!, n: same.length };
}

export function faqEn(camps: Camp[], where: string, phrase = "table tennis camps"): Faq[] {
  if (!camps.length) return [];
  const year = yearOf(camps);
  const w = where ? ` in ${where}` : "";
  const sorted = [...camps].sort((a, b) => a.start.localeCompare(b.start));
  const last = [...camps].sort((a, b) => b.start.localeCompare(a.start))[0]!;
  const out: Faq[] = [{
    q: `How many ${phrase} are there${w}${year ? ` in ${year}` : ""}?`,
    a: `${plural(camps.length, "upcoming camp")} ${camps.length === 1 ? "is" : "are"} listed${w} right now. The next one starts on ${longDate(sorted[0]!.start)}${camps.length > 1 ? ` and the last one listed starts on ${longDate(last.start)}` : ""}. New camps are added every week.`,
  }];
  const pr = priceRange(camps);
  if (pr) {
    out.push({
      q: `How much do ${phrase}${w} cost?`,
      a: `${pr.n} of these camps list a price. The lowest listed prices run from ${money({ price: pr.min, currency: pr.currency })} to ${money({ price: pr.max, currency: pr.currency })}, depending on how long the camp is and whether meals or accommodation are included. Prices are the organisers' own; check each camp's page for what's included.`,
    });
  }
  const stay = camps.filter((c) => c.residential).length;
  out.push({
    q: `Are there residential ${phrase}${w}, with accommodation?`,
    a: stay ? `Yes: ${plural(stay, "camp")} of the ${camps.length} offer${stay === 1 ? "s" : ""} an overnight stay. The others are day camps, so you arrange your own accommodation.` : `None of the camps listed${w} right now include an overnight stay: they are day camps.`,
  });
  const kids = camps.filter(isKid).length, adults = camps.filter(isAdult).length;
  out.push({
    q: `Are these camps for children or adults?`,
    a: `${plural(kids, "camp")} ${kids === 1 ? "is" : "are"} open to children or juniors and ${plural(adults, "camp")} to adults (some are open to both). Each camp's page gives the ages and level the organiser asks for.`,
  });
  const orgs = groupBy(camps, (c) => c.organiser).slice(0, 4);
  if (orgs.length) {
    out.push({
      q: `Who runs ${phrase}${w}?`,
      a: `${listText(orgs.map((o) => `${o.name} (${plural(o.count, "camp")})`))}${orgs.length < groupBy(camps, (c) => c.organiser).length ? ", among others" : ""}. Every camp links to the organiser's own page for booking.`,
    });
  }
  return out;
}

const DE_MONTH = new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const deDate = (s: string) => DE_MONTH.format(parseDay(s));
const deMoney = (price: number, currency: string) => {
  try { return new Intl.NumberFormat("de-DE", { style: "currency", currency, maximumFractionDigits: price % 1 ? 2 : 0 }).format(price); } catch { return `${price} ${currency}`; }
};
const dePlural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function faqDe(camps: Camp[], where: string, phrase = "Tischtennis-Camps"): Faq[] {
  if (!camps.length) return [];
  const year = yearOf(camps);
  const w = where ? ` ${where}` : "";
  const sorted = [...camps].sort((a, b) => a.start.localeCompare(b.start));
  const out: Faq[] = [{
    q: `Wie viele ${phrase} gibt es${w}${year ? ` ${year}` : ""}?`,
    a: `Aktuell sind ${dePlural(camps.length, "kommendes Camp", "kommende Camps")} eingetragen. Das nächste beginnt am ${deDate(sorted[0]!.start)}. Neue Camps kommen jede Woche hinzu.`,
  }];
  const pr = priceRange(camps);
  if (pr) {
    out.push({
      q: `Was kostet ein Tischtennis-Camp${w}?`,
      a: `${pr.n} dieser Camps nennen einen Preis. Die niedrigsten angegebenen Preise liegen zwischen ${deMoney(pr.min, pr.currency)} und ${deMoney(pr.max, pr.currency)}, je nach Dauer und ob Verpflegung oder Übernachtung enthalten sind. Es sind die Preise der Veranstalter; was genau enthalten ist, steht auf der Seite des Camps.`,
    });
  }
  const stay = camps.filter((c) => c.residential).length;
  out.push({
    q: `Gibt es Camps mit Übernachtung?`,
    a: stay ? `Ja: ${dePlural(stay, "Camp bietet", "Camps bieten")} eine Übernachtung an. Die übrigen sind Tagescamps.` : `Keines der aktuell eingetragenen Camps bietet eine Übernachtung an; es sind Tagescamps.`,
  });
  const kids = camps.filter(isKid).length, adults = camps.filter(isAdult).length;
  out.push({
    q: `Sind die Camps für Kinder oder für Erwachsene?`,
    a: `${dePlural(kids, "Camp ist", "Camps sind")} für Kinder oder Jugendliche offen, ${dePlural(adults, "Camp", "Camps")} für Erwachsene (manche für beide). Alter und Spielstärke stehen auf der Seite jedes Camps.`,
  });
  const orgs = groupBy(camps, (c) => c.organiser).slice(0, 4);
  if (orgs.length) {
    out.push({
      q: `Wer veranstaltet die Camps?`,
      a: `${listText(orgs.map((o) => `${o.name} (${dePlural(o.count, "Camp", "Camps")})`), "und")}${orgs.length < groupBy(camps, (c) => c.organiser).length ? " und weitere" : ""}. Jedes Camp verlinkt auf die Seite des Veranstalters zur Anmeldung.`,
    });
  }
  return out;
}

export function faqJsonLd(faq: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

/** "Adult table tennis camps in Germany 2027", with an optional count if it still fits in about 60 characters. */
export function hubTitle(phrase: string, where: string, camps: Camp[], cap = true): string {
  const year = yearOf(camps);
  const base = `${phrase}${where ? ` in ${where}` : ""}${year ? ` ${year}` : ""}`;
  const t = cap ? titleCase(base) : base;
  const withCount = `${t} (${camps.length} camps)`;
  return camps.length > 1 && withCount.length <= 60 ? withCount : t;
}

/** Title case for search titles, keeping small words and names as they are. */
export function titleCase(s: string): string {
  const small = new Set(["in", "and", "for", "of", "the", "with", "to", "on", "a", "by"]);
  return s.split(" ").map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}
