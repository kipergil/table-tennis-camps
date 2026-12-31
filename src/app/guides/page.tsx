import type { Metadata } from "next";
import { Breadcrumbs, JsonLd, SiteFooter, SiteNav } from "@/components/chrome";
import { getGuides } from "@/lib/data";
import { longDate } from "@/lib/seo";
import { OG_BASE, OG_IMAGE, SITE_URL, abs } from "@/lib/site";

export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  const guides = await getGuides();
  return {
    title: "Guides to table tennis camps",
    description: "How to choose a table tennis camp, and where to find camps for kids, juniors and adults around the world.",
    alternates: { canonical: "/guides" },
    // an empty index has nothing worth indexing
    robots: guides.length ? undefined : { index: false, follow: true },
    openGraph: { ...OG_BASE, url: "/guides", title: "Guides to table tennis camps", images: [OG_IMAGE] },
  };
}

export default async function Guides() {
  const guides = await getGuides();
  return (
    <>
      <a className="skip-link" href="#content">Skip to the guides</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "Guides", path: "/guides" }]} />
          <JsonLd data={{
            "@context": "https://schema.org", "@type": "CollectionPage", name: "Guides to table tennis camps", url: abs("/guides"),
            isPartOf: { "@id": `${SITE_URL}/#website` },
          }} />
          <header className="landing-head">
            <h1 className="landing-title">Guides to table tennis camps</h1>
            <p className="landing-intro">Practical help for picking a camp, and round-ups of upcoming camps that update themselves as new ones are listed.</p>
          </header>
          {guides.length ? (
            <ul className="guide-list">
              {guides.map((g) => (
                <li key={g.slug}>
                  <a href={`/guides/${g.slug}`} lang={g.lang === "de" ? "de" : undefined}>{g.title}</a>
                  {g.description ? <p>{g.description}</p> : null}
                  {g.published_on ? <span className="guide-date">{longDate(g.published_on)}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">The first guides are on their way. Meanwhile, <a href="/">browse every upcoming camp</a>.</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
