import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Scripts, styles and data stay crawlable: Google renders the interactive parts with them.
    // Sign-in-only pages redirect to /sign-in; keeping them out of the crawl stops "Page with redirect" reports.
    rules: [{ userAgent: "*", allow: "/", disallow: ["/claim/", "/my-listings", "/sign-in", "/sign-up", "/admin/", "/api/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
