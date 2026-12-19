import type { MetadataRoute } from "next";
import { getSettings, getSitemapCamps, today } from "@/lib/data";
import { abs } from "@/lib/site";

export const revalidate = 900; // seconds

/**
 * Every page, including every camp ever listed. Archived (ended) camps stay in the sitemap for good:
 * their pages keep working, marked as ended, so the sitemap never points at a 404.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [camps, settings] = await Promise.all([getSitemapCamps(), getSettings()]);
  const t = today();
  const feedUpdated = settings.feed_updated ? new Date(settings.feed_updated) : new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: abs("/"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 1 },
    { url: abs("/calendar"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/map"), lastModified: feedUpdated, changeFrequency: "weekly", priority: 0.6 },
    { url: abs("/about"), changeFrequency: "monthly", priority: 0.3 },
  ];
  const campPages: MetadataRoute.Sitemap = camps.map((c) => {
    const upcoming = c.status === "published" && String(c.end || c.start).slice(0, 10) >= t;
    return {
      url: abs(`/camps/${c.slug}`),
      ...(c.date_updated ? { lastModified: new Date(c.date_updated) } : {}),
      changeFrequency: upcoming ? "weekly" : "yearly",
      priority: upcoming ? 0.8 : 0.3,
    };
  });
  return [...fixed, ...campPages];
}
