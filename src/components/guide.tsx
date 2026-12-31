import { CampCard } from "@/components/camp-list";
import { Breadcrumbs, JsonLd, ShareBox, SiteFooter, SiteNav, SupportBox } from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { type Page, getUpcomingCamps } from "@/lib/data";
import { guideCamps } from "@/lib/landing";
import { longDate } from "@/lib/seo";
import { OG_IMAGE, SITE_NAME, SITE_URL, abs } from "@/lib/site";

/** A guide article: the body written in Directus, then the upcoming camps that fit it. */
export async function GuideView({ g, preview }: { g: Page; preview?: boolean }) {
  const path = `/guides/${g.slug}`;
  const all = await getUpcomingCamps();
  const matching = guideCamps(all, g.related);
  const shown = matching.slice(0, g.related?.limit ?? 12);
  // a filter with nothing but a limit just shows the next camps to start
  const everything = !!g.related && Object.keys(g.related).every((k) => k === "limit");
  const updated = g.date_updated ? g.date_updated.slice(0, 10) : null;
  const de = g.lang === "de";
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Article", headline: g.title, inLanguage: de ? "de" : "en", description: g.description ?? undefined,
        url: abs(path), mainEntityOfPage: abs(path), image: abs(OG_IMAGE.url),
        ...(g.published_on ? { datePublished: g.published_on } : {}), ...(updated ? { dateModified: updated } : {}),
        author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
        publisher: { "@id": `${SITE_URL}/#organization` }, isPartOf: { "@id": `${SITE_URL}/#website` },
      }} />
      <a className="skip-link" href="#content">Skip to the guide</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1} lang={de ? "de" : undefined}>
        <div className="wrap">
          {preview ? <p className="ended-banner" role="note"><strong>Preview of a draft.</strong> Only people with this link can see it. Set it to published in Directus to put it live.</p> : null}
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "Guides", path: "/guides" }, { name: g.title, path }]} />
          <article className="guide">
            <header className="guide-head">
              <h1>{g.title}</h1>
              {g.published_on ? <p className="guide-date">{longDate(g.published_on)}{updated && updated > g.published_on ? `, updated ${longDate(updated)}` : ""}</p> : null}
            </header>
            {/* The body is written and approved in Directus (ttc_pages) by the site owner. */}
            <div className="prose" dangerouslySetInnerHTML={{ __html: g.body }} />
            {g.related ? (
              <section className="guide-camps" aria-labelledby="gc-h">
                <h2 id="gc-h">{de
                  ? (matching.length ? `${matching.length} passende ${matching.length === 1 ? "Camp" : "Camps"}` : "Kommende Camps")
                  : everything ? "The next camps to start" : matching.length ? `${matching.length} upcoming ${matching.length === 1 ? "camp" : "camps"} that fit` : "Upcoming camps"}</h2>
                {shown.length ? (
                  <>
                    <p className="month-note">{de ? "Diese Liste aktualisiert sich jede Woche von selbst." : "This list updates itself every week as camps are added and finish."}</p>
                    <div className="cards">{shown.map((c) => <CampCard c={c} lang={de ? "de" : "en"} key={c.id} />)}</div>
                    {de ? <p className="guide-more"><a href="/de">Alle Tischtennis-Camps in Deutschland, Österreich und der Schweiz →</a></p>
                      : matching.length > shown.length || everything ? <p className="guide-more"><a href="/">See all {all.length} upcoming camps and filter them →</a></p> : null}
                  </>
                ) : (
                  <p className="empty">No camps listed for this right now. New camps are added every Friday: <a href="/">see every upcoming camp</a>.</p>
                )}
              </section>
            ) : null}
            <ShareBox id="guide" heading="Send this guide to a friend" intro="Know someone choosing a camp? Send them this guide with a short note. You can edit the message first."
              url={abs(path)} subject={g.title} message={`Hi! This guide might help you pick a table tennis camp: ${g.title}. ${abs(path)}`} />
            <SupportBox heading="Did this guide help?" />
          </article>
        </div>
      </main>
      <SiteFooter />
      <LegacyScripts src={["/js/common.js"]} />
    </>
  );
}
