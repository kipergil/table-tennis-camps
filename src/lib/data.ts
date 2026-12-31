import "server-only";
import { cache } from "react";
import { readItems, readSingleton } from "@directus/sdk";
import { directus } from "@/lib/directus";

export type CampStatus = "published" | "archived" | "hidden";

export const CATEGORIES = ["Holiday camp", "Adult & club camp", "High-performance camp", "Residential camp", "Skills clinic"];

/** A camp as the site and its browser scripts use it (same shape as the old data/events.json, plus slug). */
export interface Camp {
  id: string;
  slug: string;
  status: CampStatus;
  title: string;
  start: string;
  end: string;
  time: string;
  category: string;
  organiser: string;
  venue: string;
  area: string;
  city: string;
  country: string;
  address: string;
  online: boolean;
  residential: boolean;
  summary: string;
  url: string;
  ages: string;
  level: string;
  price: string;
  lat: number | null;
  lng: number | null;
  /** The day it was first listed here, YYYY-MM-DD. */
  added: string;
  updated?: string | null;
  archivedAt?: string | null;
}

export interface Page {
  slug: string;
  title: string;
  kind?: "page" | "guide" | null;
  /** Language of the text; German guides render with German labels. */
  lang?: "en" | "de" | null;
  published_on?: string | null;
  description: string | null;
  body: string;
  related?: GuideFilter | null;
  date_updated: string | null;
}

/** Which upcoming camps a guide lists under the article (all parts optional, all must match). */
export interface GuideFilter {
  countries?: string[];
  categories?: string[];
  from?: string;
  to?: string;
  who?: string | string[];
  residential?: boolean;
  limit?: number;
}

export interface Settings {
  feed_updated: string | null;
  feed_count: number | null;
}

/** Today's date as YYYY-MM-DD (UTC: camps are worldwide; a camp counts until its last day ends). */
export function today(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Only web links may reach href/src, whatever ends up in Directus. */
export function safeUrl(u: unknown): string {
  try {
    const x = new URL(String(u ?? ""));
    return x.protocol === "https:" || x.protocol === "http:" ? x.href : "";
  } catch {
    return "";
  }
}

const CAMP_FIELDS = [
  "id", "slug", "status", "title", "start", "end", "time", "category", "organiser", "venue", "area", "city",
  "country", "address", "online", "residential", "summary", "url", "ages", "level", "price", "lat", "lng",
  "first_seen", "date_updated", "archived_at",
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toCamp(r: any): Camp {
  const s = (v: unknown) => (v == null ? "" : String(v));
  return {
    id: r.id,
    slug: r.slug,
    status: r.status,
    title: s(r.title),
    start: s(r.start).slice(0, 10),
    end: s(r.end || r.start).slice(0, 10),
    time: s(r.time),
    category: CATEGORIES.includes(r.category) ? r.category : "Skills clinic",
    organiser: s(r.organiser),
    venue: s(r.venue),
    area: s(r.area),
    city: s(r.city),
    country: s(r.country),
    address: s(r.address),
    online: Boolean(r.online),
    residential: Boolean(r.residential),
    summary: s(r.summary),
    url: safeUrl(r.url),
    ages: s(r.ages),
    level: s(r.level),
    price: s(r.price),
    lat: typeof r.lat === "number" ? r.lat : null,
    lng: typeof r.lng === "number" ? r.lng : null,
    added: s(r.first_seen).slice(0, 10),
    updated: r.date_updated ?? null,
    archivedAt: r.archived_at ?? null,
  };
}

const sortCamps = (a: Camp, b: Camp) =>
  a.start.localeCompare(b.start) || (a.time || "99:99").localeCompare(b.time || "99:99") || a.title.localeCompare(b.title);

/** Listed camps: published and not over yet. The refresh archives finished ones; this also hides
 *  camps that ended since its last run. */
export const getUpcomingCamps = cache(async (): Promise<Camp[]> => {
  const rows = await directus.request(
    readItems("ttc_camps", {
      fields: CAMP_FIELDS,
      filter: { status: { _eq: "published" }, end: { _gte: today() } },
      sort: ["start", "time", "title"],
      limit: -1,
    }),
  );
  return rows.map(toCamp).sort(sortCamps);
});

/** One camp page: published or archived (archived pages stay up, marked as ended). */
export const getCampBySlug = cache(async (slug: string): Promise<Camp | null> => {
  const rows = await directus.request(
    readItems("ttc_camps", {
      fields: CAMP_FIELDS,
      filter: { slug: { _eq: slug }, status: { _in: ["published", "archived"] } },
      limit: 1,
    }),
  );
  return rows[0] ? toCamp(rows[0]) : null;
});

export const getCampById = cache(async (id: string): Promise<Camp | null> => {
  const rows = await directus.request(
    readItems("ttc_camps", { fields: CAMP_FIELDS, filter: { id: { _eq: id }, status: { _in: ["published", "archived"] } }, limit: 1 }),
  );
  return rows[0] ? toCamp(rows[0]) : null;
});

/** Every camp page that exists (listed and archived), for the sitemap. Never shrinks. */
export const getSitemapCamps = cache(async () => {
  const rows = await directus.request(
    readItems("ttc_camps", {
      fields: ["slug", "status", "start", "end", "date_updated"],
      filter: { status: { _in: ["published", "archived"] } },
      sort: ["-start"],
      limit: -1,
    }),
  );
  return rows as { slug: string; status: CampStatus; start: string; end: string; date_updated: string | null }[];
});

export const getPage = cache(async (slug: string): Promise<Page | null> => {
  const rows = await directus.request(
    readItems("ttc_pages", { filter: { slug: { _eq: slug }, status: { _eq: "published" } }, limit: 1 }),
  );
  return (rows[0] as Page) ?? null;
});

/** Any guide, draft or published, for the owner's preview link (never cached). */
export async function getGuideForPreview(slug: string): Promise<Page | null> {
  const rows = await directus.request(
    readItems("ttc_pages", { filter: { slug: { _eq: slug }, kind: { _eq: "guide" } }, limit: 1 }),
  );
  return (rows[0] as Page) ?? null;
}

/** Published guide articles, newest first. */
export const getGuides = cache(async (): Promise<Page[]> => {
  const rows = await directus.request(
    readItems("ttc_pages", {
      filter: { kind: { _eq: "guide" }, status: { _eq: "published" } },
      fields: ["slug", "title", "description", "published_on", "date_updated", "related", "lang"],
      sort: ["-published_on", "title"],
      limit: -1,
    }),
  );
  return rows as Page[];
});

export const getSettings = cache(async (): Promise<Settings> => {
  return (await directus.request(readSingleton("ttc_settings"))) as Settings;
});

/** Is this camp listed right now (published and not over)? */
export const isUpcoming = (c: Camp) => c.status === "published" && c.end >= today();

/** The feed in the old data/events.json shape, for the browser scripts and /data/events.json. */
export async function getFeed() {
  const [camps, settings] = await Promise.all([getUpcomingCamps(), getSettings()]);
  return {
    updated: settings.feed_updated ?? null,
    count: camps.length,
    categories: CATEGORIES,
    events: camps.map(publicCamp),
  };
}

/** What the browser needs per camp (drops bookkeeping fields). */
export function publicCamp(c: Camp) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { status, updated, archivedAt, ...rest } = c;
  return rest;
}

/** Public profile fields of an organiser (ttc_organisers), written by its verified owner. */
export interface OrganiserProfile {
  id: string;
  name: string;
  tagline: string | null;
  description: string | null;
  website: string | null;
  booking_url: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  country: string | null;
  founded: string | null;
  coaches: string | null;
  logo_url: string | null;
  instagram: string | null;
  facebook: string | null;
  verified: boolean;
}

export const getOrganiserProfiles = cache(async (): Promise<Map<string, OrganiserProfile>> => {
  const rows = (await directus.request(
    readItems("ttc_organisers", {
      fields: ["id", "name", "tagline", "description", "website", "booking_url", "email", "phone", "city", "country", "founded", "coaches", "logo_url", "instagram", "facebook", "verified"],
      filter: { status: { _eq: "published" } },
      limit: -1,
    }),
  ).catch(() => [])) as OrganiserProfile[];
  return new Map(rows.map((r) => [r.id, { ...r, verified: Boolean(r.verified) }]));
});
