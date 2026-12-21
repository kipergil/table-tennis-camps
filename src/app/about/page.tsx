import type { Metadata } from "next";
import { Breadcrumbs, JsonLd, SiteFooter, SiteNav } from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { getPage } from "@/lib/data";
import { OG_BASE, OG_IMAGE, SITE_URL, abs } from "@/lib/site";

export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage("about");
  return {
    title: page?.title ?? "About Table Tennis Camps",
    description: page?.description ?? "What Table Tennis Camps is, how the camp categories work, how to use the filters, and what to do if a camp is missing.",
    alternates: { canonical: "/about" },
    openGraph: { ...OG_BASE, url: "/about", title: page?.title ?? "About Table Tennis Camps", images: [OG_IMAGE] },
  };
}

export default async function About() {
  const page = await getPage("about");
  return (
    <>
      <a className="skip-link" href="#content">Skip to content</a>
      <header className="site-header">
        <SiteNav active="about" />
        <div className="hero hero--compact">
          <div className="wrap hero-inner">
            <p className="hero-title">How Table Tennis Camps works</p>
            <p className="tagline">About the feed, and how to get the most out of it.</p>
          </div>
          <span className="hero-ball" aria-hidden="true" />
        </div>
      </header>
      <main id="content" tabIndex={-1}>
        <div className="wrap prose">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "About", path: "/about" }]} />
          <JsonLd data={{ "@context": "https://schema.org", "@type": "AboutPage", name: page?.title ?? "About Table Tennis Camps", url: abs("/about"), isPartOf: { "@id": `${SITE_URL}/#website` } }} />
          <h1>{page?.title ?? "About Table Tennis Camps"}</h1>
          {/* The body is edited in Directus (ttc_pages) by the site owner. */}
          <div dangerouslySetInnerHTML={{ __html: page?.body ?? "" }} />
          <div data-share-slot="" data-heading="Tell a friend about Table Tennis Camps" />
          <p><a href="/">← Back to all camps</a></p>
        </div>
      </main>
      <SiteFooter>Listings are gathered automatically from public pages, can change and may contain errors. Open a camp and use its button to check the organiser&apos;s page.</SiteFooter>
      <LegacyScripts src={["/js/common.js"]} />
    </>
  );
}
