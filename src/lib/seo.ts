import { type Camp, isUpcoming } from "@/lib/data";
import { KOFI_URL, OG_IMAGE, SITE_NAME, SITE_URL, UTM, abs } from "@/lib/site";

// ---------- dates (date-only strings, formatted in UTC so they never shift a day) ----------
const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!, 12));
};
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" });
const fmtLong = fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
const fmtShort = fmt({ day: "numeric", month: "long", year: "numeric" });
const fmtCard = fmt({ weekday: "short", day: "numeric", month: "short" });

export const days = (c: Pick<Camp, "start" | "end">) =>
  Math.round((parse(c.end || c.start).getTime() - parse(c.start).getTime()) / 864e5) + 1;
export const longDate = (s: string) => fmtLong.format(parse(s));
export const shortDate = (s: string) => fmtShort.format(parse(s));
export const cardDate = (s: string) => fmtCard.format(parse(s));
export const parseDay = parse;

/** "Sunday 27 December 2026 to Monday 28 December 2026" or one long date. */
export function whenText(c: Camp): string {
  return days(c) === 1 ? longDate(c.start) : `${longDate(c.start)} to ${longDate(c.end)}`;
}

/** "Sun 27 Dec to Mon 28 Dec, 2 days", as on the cards. */
export function spanText(c: Camp): string {
  const n = days(c);
  return n === 1 ? cardDate(c.start) : `${cardDate(c.start)} to ${cardDate(c.end)}, ${n} days`;
}

/** "Venue, Area, Country" without repeats such as "Amber Road, Singapore, Singapore". */
export function placeText(c: Camp): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of [c.venue, c.area, c.country].flatMap((x) => (x || "").split(","))) {
    const k = part.trim().toLowerCase();
    if (k && !seen.has(k)) {
      seen.add(k);
      out.push(part.trim());
    }
  }
  return out.join(", ");
}

/** Same rules as slug() in public/js/app.js, so ?country=… links match the filters. */
export function slug(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[øØ]/g, "o").replace(/[æÆ]/g, "ae")
    .replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const fmtD = fmt({ day: "numeric" });
const fmtDM = fmt({ day: "numeric", month: "short" });
const fmtDMY = fmt({ day: "numeric", month: "short", year: "numeric" });

/** Compact range for titles: "27 Dec 2026", "8–10 Jan 2027", "30 Jan – 2 Feb 2027", "27 Dec 2026 – 5 Jan 2027". */
export function rangeShort(c: Pick<Camp, "start" | "end">): string {
  const a = parse(c.start), b = parse(c.end || c.start);
  if (c.start === (c.end || c.start)) return fmtDMY.format(a);
  if (c.start.slice(0, 4) !== (c.end || c.start).slice(0, 4)) return `${fmtDMY.format(a)} – ${fmtDMY.format(b)}`;
  if (c.start.slice(0, 7) === c.end.slice(0, 7)) return `${fmtD.format(a)}–${fmtDMY.format(b)}`;
  return `${fmtDM.format(a)} – ${fmtDMY.format(b)}`;
}

/** Search-result title: "BATTS Christmas Camp, Harlow – 27–28 Dec 2026 · Table Tennis Camps", kept near 65 characters. */
export function campTitle(c: Camp): string {
  const where = c.city || c.area.split(",")[0]?.trim() || c.country;
  const name = where && !c.title.toLowerCase().includes(where.toLowerCase()) ? `${c.title}, ${where}` : c.title;
  // "Worthing Summer School 2027 – 9–12 Aug" rather than repeating the year
  const range = c.start.slice(0, 4) === (c.end || c.start).slice(0, 4) && c.title.includes(c.start.slice(0, 4)) ? rangeShort(c).replace(/ \d{4}$/, "") : rangeShort(c);
  const base = `${name} – ${range}`;
  const full = `${base} · ${SITE_NAME}`;
  if (full.length <= 68) return full;
  if (base.length <= 68) return base;
  const bare = `${c.title} – ${range}`;
  if (bare.length <= 68) return bare;
  return `${clip(c.title, 66 - range.length - 3).replace(/[,:;\s]+…$/, "…")} – ${range}`;
}

export function clip(text: string, max = 158): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export function campDescription(c: Camp): string {
  const where = [c.city || c.area, c.country].filter(Boolean).join(", ");
  const lead = `${shortDate(c.start)}${days(c) > 1 ? ` to ${shortDate(c.end)}` : ""}${where ? `, ${where}` : ""}.`;
  const by = c.organiser ? ` By ${c.organiser}.` : "";
  return clip(`${lead}${by} ${c.summary || `${c.category} for table tennis players.`}`, 155);
}

// ---------- links ----------
export function withUtm(raw: string): string {
  try {
    const u = new URL(raw);
    for (const [k, v] of Object.entries(UTM)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
    return u.toString();
  } catch {
    return "";
  }
}

export const hostOf = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

export function mapsLink(c: Camp): string {
  if (c.lat != null && c.lng != null) return `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.venue, c.address || c.area, c.country].filter(Boolean).join(", "))}`;
}

export function gcalLink(c: Camp): string {
  const d = (s: string) => s.replace(/-/g, "");
  const next = parse(c.end || c.start);
  next.setUTCDate(next.getUTCDate() + 1);
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: c.title,
    dates: `${d(c.start)}/${d(next.toISOString().slice(0, 10))}`,
    details: `${c.summary ? `${c.summary}\n\n` : ""}${c.time ? `Starts ${c.time} (local time).\n` : ""}Check the details and book: ${c.url}`,
    location: [c.venue, c.address || c.area, c.country].filter(Boolean).join(", "),
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export const campHref = (c: Pick<Camp, "slug">) => `/camps/${c.slug}`;

// ---------- structured data ----------
const ISO: Record<string, string> = {
  "United Kingdom": "GB", "United States": "US", Canada: "CA", Australia: "AU", "New Zealand": "NZ", Ireland: "IE",
  Singapore: "SG", Germany: "DE", Netherlands: "NL", France: "FR", Spain: "ES", Sweden: "SE", Denmark: "DK",
  Norway: "NO", Malta: "MT", Hungary: "HU", Austria: "AT", Switzerland: "CH", Italy: "IT", Portugal: "PT",
  Belgium: "BE", Croatia: "HR", "Hong Kong": "HK", China: "CN", Japan: "JP",
};

function place(c: Camp) {
  return {
    "@type": "Place",
    name: c.venue || c.city || c.area || c.country,
    address: {
      "@type": "PostalAddress",
      ...(c.address ? { streetAddress: c.address } : {}),
      ...(postcode(c) ? { postalCode: postcode(c) } : {}),
      ...(c.city || c.area ? { addressLocality: c.city || c.area.split(",")[0] } : {}),
      ...(ISO[c.country] ? { addressCountry: ISO[c.country] } : c.country ? { addressCountry: c.country } : {}),
    },
    ...(c.lat != null && c.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lng } } : {}),
  };
}

// ---------- time zones, prices and postcodes for Event markup ----------
const ZONE: Record<string, string> = {
  "United Kingdom": "Europe/London", Ireland: "Europe/Dublin", Portugal: "Europe/Lisbon", Germany: "Europe/Berlin",
  France: "Europe/Paris", Spain: "Europe/Madrid", Netherlands: "Europe/Amsterdam", Belgium: "Europe/Brussels",
  Denmark: "Europe/Copenhagen", Sweden: "Europe/Stockholm", Norway: "Europe/Oslo", Malta: "Europe/Malta",
  Hungary: "Europe/Budapest", Austria: "Europe/Vienna", Switzerland: "Europe/Zurich", Italy: "Europe/Rome",
  Croatia: "Europe/Zagreb", Singapore: "Asia/Singapore", "Hong Kong": "Asia/Hong_Kong", China: "Asia/Shanghai",
  Japan: "Asia/Tokyo", "New Zealand": "Pacific/Auckland",
};

/** IANA zone for a camp; countries with several zones need a map pin. */
export function campZone(c: Camp): string {
  if (ZONE[c.country]) return ZONE[c.country]!;
  const lng = c.lng;
  if (lng == null) return "";
  if (c.country === "United States") return lng > -87 ? "America/New_York" : lng > -101 ? "America/Chicago" : lng > -115 ? "America/Denver" : "America/Los_Angeles";
  if (c.country === "Canada") return lng > -90 ? "America/Toronto" : lng > -102 ? "America/Winnipeg" : lng > -120 ? "America/Edmonton" : "America/Vancouver";
  if (c.country === "Australia") return lng > 141 ? "Australia/Sydney" : lng > 129 ? "Australia/Adelaide" : "Australia/Perth";
  return "";
}

/** "+01:00" for a local wall-clock time on that day in that zone. */
function offsetFor(zone: string, day: string, time: string): string {
  const [h, m] = time.split(":").map(Number);
  const guess = new Date(`${day}T00:00:00Z`);
  guess.setUTCHours(h!, m!);
  const name = new Intl.DateTimeFormat("en-GB", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(guess).find((p) => p.type === "timeZoneName")?.value ?? "";
  const o = name.replace("GMT", "");
  return o === "" ? "+00:00" : o;
}

/** "2026-12-27T10:00:00+00:00" when time and zone are known, otherwise the plain date. */
export function startIso(c: Camp): string {
  if (!c.time || !/^\d{1,2}:\d{2}$/.test(c.time)) return c.start;
  const t = c.time.padStart(5, "0");
  const zone = campZone(c);
  return zone ? `${c.start}T${t}:00${offsetFor(zone, c.start, t)}` : c.start;
}

const KR: Record<string, string> = { Denmark: "DKK", Sweden: "SEK", Norway: "NOK" };
const DOLLAR: Record<string, string> = { "United States": "USD", Canada: "CAD", Australia: "AUD", Singapore: "SGD", "New Zealand": "NZD", "Hong Kong": "HKD" };

/** First price in the organiser's own wording: "From €70 (1 day)" → 70 EUR. Empty when unclear. */
export function parsePrice(text: string, country: string): { price: number; currency: string } | null {
  if (!text) return null;
  const n = (s: string) => Number(s.replace(/[\s,.](?=\d{3}\b)/g, "").replace(",", "."));
  const rules: [RegExp, (m: RegExpMatchArray) => string][] = [
    [/(C\$|CA\$|A\$|AU\$|US\$|S\$|NZ\$|HK\$)\s?(\d[\d,.\s]*)/i, (m) => ({ C: "CAD", CA: "CAD", A: "AUD", AU: "AUD", US: "USD", S: "SGD", NZ: "NZD", HK: "HKD" } as Record<string, string>)[m[1]!.toUpperCase().replace("$", "")]!],
    [/£\s?(\d[\d,.]*)/, () => "GBP"],
    [/€\s?(\d[\d,.]*)|(\d[\d,.]*)\s?€|(\d[\d,.]*)\s?(?:EUR|euros?)\b/i, () => "EUR"],
    [/\$\s?(\d[\d,.]*)/, () => DOLLAR[country] ?? ""],
    [/\b(SEK|DKK|NOK|HUF|CHF|USD|GBP|EUR|CAD|AUD)\s?(\d[\d,.\s]*)|(\d[\d,.\s]*)\s?(SEK|DKK|NOK|HUF|CHF|Ft)\b/i, (m) => (m[1] || m[4] || "").toUpperCase().replace("FT", "HUF")],
    [/(\d[\d,.\s]*)\s?(?:kr|kroner|kronor)\b/i, () => KR[country] ?? ""],
  ];
  for (const [re, cur] of rules) {
    const m = text.match(re);
    if (!m) continue;
    const currency = cur(m);
    const raw = m.slice(1).find((g) => g && /\d/.test(g));
    const price = raw ? n(raw.trim()) : NaN;
    if (currency && Number.isFinite(price) && price > 0) return { price, currency };
  }
  return null;
}

/** "€139", "C$318": the currency's own symbol, no decimals for whole amounts. */
export function money(p: { price: number; currency: string }): string {
  try {
    return new Intl.NumberFormat("en-GB", { style: "currency", currency: p.currency, maximumFractionDigits: p.price % 1 ? 2 : 0 }).format(p.price);
  } catch {
    return `${p.price} ${p.currency}`;
  }
}

/** Short price for cards: "From €139" when the text lists several prices, "£75 a day", or "€279". Empty if none. */
export function priceLabel(c: Pick<Camp, "price" | "country">): string {
  const p = parsePrice(c.price, c.country);
  if (!p) return "";
  const m = money(p);
  if (/per day|a day|daily/i.test(c.price) && !/\(2 hours daily\)/i.test(c.price)) return `${m} a day`;
  if (/^from|without|with |after|,\s*[€£$]|\bor\b/i.test(c.price)) return `From ${m}`;
  return m;
}

const POSTCODE: Record<string, RegExp> = {
  "United Kingdom": /\b([A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})\b/i,
  "United States": /\b(\d{5})(?:-\d{4})?\s*$/,
  Canada: /\b([A-Z]\d[A-Z] ?\d[A-Z]\d)\b/i,
  Germany: /\b(\d{5})\b/, France: /\b(\d{5})\b/, Spain: /\b(\d{5})\b/, Italy: /\b(\d{5})\b/, Croatia: /\b(\d{5})\b/,
  Sweden: /\b(\d{3} ?\d{2})\b/, Denmark: /\b(\d{4})\b/, Norway: /\b(\d{4})\b/, Australia: /\b(\d{4})\s*$/,
  Hungary: /\b(\d{4})\b/, Austria: /\b(\d{4})\b/, Switzerland: /\b(\d{4})\b/, Singapore: /\b(\d{6})\b/,
};
export function postcode(c: Camp): string {
  const re = POSTCODE[c.country];
  const m = re && c.address ? c.address.match(re) : null;
  return m ? m[1]!.toUpperCase() : "";
}

export function campJsonLd(c: Camp, pageUrl: string) {
  const upcoming = isUpcoming(c);
  const price = parsePrice(c.price, c.country);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: c.title,
    description: c.summary || campDescription(c),
    startDate: startIso(c),
    endDate: c.end,
    url: pageUrl,
    eventAttendanceMode: c.online ? "https://schema.org/OnlineEventAttendanceMode" : "https://schema.org/OfflineEventAttendanceMode",
    ...(upcoming ? { eventStatus: "https://schema.org/EventScheduled" } : {}),
    location: c.online ? { "@type": "VirtualLocation", url: c.url } : place(c),
    ...(c.organiser ? { organizer: { "@type": "Organization", name: c.organiser, ...(c.url ? { url: new URL(c.url).origin } : {}) } } : {}),
    ...(upcoming && c.url && price
      ? { offers: { "@type": "Offer", url: c.url, price: price.price, priceCurrency: price.currency, ...(c.price ? { description: c.price } : {}) } }
      : {}),
    image: [abs(`${campHref(c)}/opengraph-image`), abs(OG_IMAGE.url)],
    ...(c.ages ? { typicalAgeRange: c.ages } : {}),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

export function siteJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: ["TT Camps", "Table Tennis Camps worldwide"],
      url: `${SITE_URL}/`,
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/?q={search_term_string}`, "query-input": "required name=search_term_string" },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
      sameAs: [KOFI_URL],
    },
  ];
}

export function campListJsonLd(camps: Camp[], name = "Upcoming table tennis camps") {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: camps.length,
    itemListElement: camps.slice(0, 100).map((c, i) => ({ "@type": "ListItem", position: i + 1, url: abs(campHref(c)), name: c.title })),
  };
}
