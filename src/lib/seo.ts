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

export function clip(text: string, max = 158): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

export function campDescription(c: Camp): string {
  const where = [c.city || c.area, c.country].filter(Boolean).join(", ");
  const lead = `${shortDate(c.start)}${days(c) > 1 ? ` to ${shortDate(c.end)}` : ""}${where ? `, ${where}` : ""}.`;
  const by = c.organiser ? ` By ${c.organiser}.` : "";
  return clip(`${lead}${by} ${c.summary || `${c.category} for table tennis players.`}`);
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
      ...(c.city || c.area ? { addressLocality: c.city || c.area.split(",")[0] } : {}),
      ...(ISO[c.country] ? { addressCountry: ISO[c.country] } : c.country ? { addressCountry: c.country } : {}),
    },
    ...(c.lat != null && c.lng != null ? { geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lng } } : {}),
  };
}

const iso = (day: string, time?: string) => (time && /^\d{1,2}:\d{2}$/.test(time) ? `${day}T${time.padStart(5, "0")}` : day);

export function campJsonLd(c: Camp, pageUrl: string) {
  const upcoming = isUpcoming(c);
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: c.title,
    description: c.summary || campDescription(c),
    startDate: iso(c.start, c.time),
    endDate: c.end,
    url: pageUrl,
    eventAttendanceMode: c.online ? "https://schema.org/OnlineEventAttendanceMode" : "https://schema.org/OfflineEventAttendanceMode",
    ...(upcoming ? { eventStatus: "https://schema.org/EventScheduled" } : {}),
    location: c.online ? { "@type": "VirtualLocation", url: c.url } : place(c),
    ...(c.organiser ? { organizer: { "@type": "Organization", name: c.organiser, ...(c.url ? { url: new URL(c.url).origin } : {}) } } : {}),
    ...(upcoming && c.url ? { offers: { "@type": "Offer", url: c.url, ...(c.price ? { description: c.price } : {}) } } : {}),
    image: [abs(OG_IMAGE.url)],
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

export function campListJsonLd(camps: Camp[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Upcoming table tennis camps",
    numberOfItems: camps.length,
    itemListElement: camps.slice(0, 100).map((c, i) => ({ "@type": "ListItem", position: i + 1, url: abs(campHref(c)), name: c.title })),
  };
}
