import type { MetadataRoute } from "next";
import { getGuides, getSettings, getSitemapCamps, getUpcomingCamps, today } from "@/lib/data";
import { MIN_INDEX, TYPES, countryHref, groupBy, organiserHref } from "@/lib/landing";
import { deTopics } from "@/components/hubs";
import { countrySubHref, facetHref, getHubIndex, minIndex, regionHref } from "@/lib/hubs";
import { abs } from "@/lib/site";

export const revalidate = 900; // seconds

/**
 * Every page, including every camp ever listed. Archived (ended) camps stay in the sitemap for good:
 * their pages keep working, marked as ended, so the sitemap never points at a 404.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [camps, settings, upcoming, guides] = await Promise.all([getSitemapCamps(), getSettings(), getUpcomingCamps(), getGuides()]);
  const t = today();
  const feedUpdated = settings.feed_updated ? new Date(settings.feed_updated) : new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: abs("/"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 1 },
    { url: abs("/calendar"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/map"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/about"), changeFrequency: "monthly", priority: 0.3 },
    { url: abs("/countries"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/types"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.5 },
    { url: abs("/organisers"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.5 },
    { url: abs("/list-your-camp"), changeFrequency: "yearly", priority: 0.3 },
    { url: abs("/tools"), changeFrequency: "monthly", priority: 0.3 },
    { url: abs("/advertise"), changeFrequency: "monthly", priority: 0.3 },
    { url: abs("/price-index"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/badge"), changeFrequency: "monthly", priority: 0.2 },
    // guides: only once at least one is published
    ...(guides.length ? [{ url: abs("/guides"), changeFrequency: "monthly" as const, priority: 0.5 }] : []),
    ...guides.map((g) => ({
      url: abs(`/guides/${g.slug}`),
      ...(g.date_updated || g.published_on ? { lastModified: new Date(String(g.date_updated || g.published_on)) } : {}),
      changeFrequency: "weekly" as const, priority: 0.6,
    })),
  ];
  // Landing pages are listed only while they have enough camps to be indexed (see MIN_INDEX).
  const landing = (href: string, priority: number) => ({ url: abs(href), lastModified: feedUpdated, changeFrequency: "weekly" as const, priority });
  const landings: MetadataRoute.Sitemap = [
    ...groupBy(upcoming, (c) => c.country).filter((g) => g.count >= MIN_INDEX).map((g) => landing(countryHref(g.name), 0.8)),
    ...TYPES.filter((t) => upcoming.filter((c) => c.category === t.category).length >= MIN_INDEX).map((t) => landing(`/types/${t.slug}`, 0.8)),
    ...groupBy(upcoming, (c) => c.organiser).filter((g) => g.count >= MIN_INDEX).map((g) => landing(organiserHref(g.name), 0.7)),
  ];
  // Regions, audiences, seasons, country combinations and towns, and the German pages: same rule (enough camps to be indexed).
  const hubs = await getHubIndex();
  const de = await deTopics();
  const dachCount = de.filter((t) => ["deutschland", "oesterreich", "schweiz"].includes(t.slug)).reduce((n, t) => n + t.camps.length, 0);
  landings.push(
    landing("/seasons", 0.5),
    ...hubs.regions.filter((r) => r.camps.length >= MIN_INDEX).map((r) => landing(regionHref(r.region), 0.8)),
    ...hubs.globals.filter((g) => g.camps.length >= MIN_INDEX).map((g) => landing(facetHref(g.facet), 0.8)),
    ...hubs.countries.flatMap((c) => c.subs.filter((s) => s.camps.length >= minIndex(s.facet)).map((s) => landing(countrySubHref(c.name, s.facet), 0.7))),
    ...(dachCount >= MIN_INDEX ? [landing("/de", 0.8)] : []),
    ...de.filter((t) => t.camps.length >= t.minIdx).map((t) => landing(`/de/${t.slug}`, 0.7)),
  );
  const campPages: MetadataRoute.Sitemap = camps.map((c) => {
    const upcoming = c.status === "published" && String(c.end || c.start).slice(0, 10) >= t;
    return {
      url: abs(`/camps/${c.slug}`),
      ...(c.date_updated ? { lastModified: new Date(c.date_updated) } : {}),
      changeFrequency: upcoming ? "weekly" : "yearly",
      priority: upcoming ? 0.8 : 0.3,
    };
  });
  return [...fixed, ...landings, ...campPages];
}
