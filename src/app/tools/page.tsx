import type { Metadata } from "next";
import { Breadcrumbs, JsonLd, SiteFooter, SiteNav } from "@/components/chrome";
import { OG_BASE, OG_IMAGE, SITE_URL, UTM, abs } from "@/lib/site";

// The maker's other free table tennis tools. Static: the list changes only when a tool is added.
export const dynamic = "force-static";

const TITLE = "More table tennis tools";
const DESCRIPTION = "Free, ad-free table tennis apps from the maker of Table Tennis Camps: scorecards, an umpire scoreboard, umpire study, gear comparison, venues and a curated directory.";
const ALL_TOOLS = "https://kipergil.github.io/tools/";

interface Tool { name: string; url: string; host: string; tag: string; img: string; text: string; cta?: string; featured?: boolean }

// Same order as the tools page on TT Bench, with this site's own entry left out.
const TOOLS: Tool[] = [
  { name: "Table Tennis Tools", url: "https://table-tennis-tools.vercel.app", host: "table-tennis-tools.vercel.app", tag: "Start here", img: "table-tennis-tools", featured: true,
    text: "The home page for all my table tennis apps, from scorecards to umpiring to gear, in one place." },
  { name: "SnapScoreCard", url: "https://snapscorecard.xyz", host: "snapscorecard.xyz", tag: "Matches", img: "snapscorecard",
    text: "Snap a photo of a paper scorecard and get a clean PDF, a link to share and a result card ready for Instagram. Works for padel and pickleball too." },
  { name: "TT Scoreboard", url: "https://table-tennis-scoreboard-zeta.vercel.app", host: "table-tennis-scoreboard-zeta.vercel.app", tag: "Umpiring", img: "tt-scoreboard",
    text: "A digital scoreboard for umpires that works offline: score, serving order, timers, cards and the full match history." },
  { name: "TT Umpire Study", url: "https://table-tennis-umpire-study.vercel.app", host: "table-tennis-umpire-study.vercel.app", tag: "Umpiring", img: "tt-umpire-study",
    text: "Learn the ITTF laws like an umpire, with daily flashcards that repeat what you miss, practice tests and a doubles serving-order trainer." },
  { name: "TT Bench", url: "https://table-tennis-bench.vercel.app", host: "table-tennis-bench.vercel.app", tag: "Gear", img: "tt-bench",
    text: "Search, filter and compare rubbers, blades, ready-made bats, tables, balls and robots, with review videos and checked places to buy." },
  { name: "TT Venues", url: "https://maps.app.goo.gl/BXR7gQ7UMRn5Qdc67", host: "Google Maps list", tag: "Places to play", img: "map-ttvenues", cta: "Open map",
    text: "36 table tennis clubs, centres and ping-pong bars around the UK, mostly in and around London, on a shared Google Maps list." },
  { name: "Awesome Table Tennis", url: "https://awesome-table-tennis.vercel.app", host: "awesome-table-tennis.vercel.app", tag: "Directory", img: "awesome-table-tennis",
    text: "A hand-picked directory of table tennis creators, pro players, courses, gear reviews, communities and places to play, kept up to date." },
  { name: "Tournament desk", url: "https://tt-batts-tournament.vercel.app", host: "tt-batts-tournament.vercel.app", tag: "Tournaments", img: "tournament-desk",
    text: "Runs a whole tournament in the browser: players, draws, check-in, scores, knockouts, prizes and printing. No server, no sign-up." },
  { name: "Masa Tenisi Türkiye", url: "https://masatenisi-turkiye.vercel.app", host: "masatenisi-turkiye.vercel.app", tag: "Places to play", img: "masatenisi-turkiye",
    text: "A searchable guide, in Turkish, to table tennis clubs, halls, venues and coaches in every province of Türkiye, as a list and a map." },
];

/** Outbound web links carry the site's referral tag, as camp links do (not the Google Maps short link). */
function tagged(url: string) {
  const u = new URL(url);
  if (u.hostname.endsWith("goo.gl")) return url;
  for (const [k, v] of Object.entries(UTM)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
  return u.toString();
}

const External = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tools" },
  openGraph: { ...OG_BASE, url: "/tools", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
};

export default function Tools() {
  return (
    <>
      <a className="skip-link" href="#content">Skip to the tools</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "More tools", path: "/tools" }]} />
          <JsonLd data={{
            "@context": "https://schema.org", "@type": "CollectionPage", name: TITLE, url: abs("/tools"), description: DESCRIPTION,
            isPartOf: { "@id": `${SITE_URL}/#website` },
            mainEntity: {
              "@type": "ItemList", numberOfItems: TOOLS.length,
              itemListElement: TOOLS.map((t, i) => ({
                "@type": "ListItem", position: i + 1,
                item: { "@type": "WebApplication", name: t.name, url: t.url, description: t.text, image: abs(`/img/tools/${t.img}.jpg`), applicationCategory: "SportsApplication", isAccessibleForFree: true },
              })),
            },
          }} />
          <header className="landing-head">
            <h1 className="landing-title">{TITLE}</h1>
            <p className="landing-intro">
              Table Tennis Camps is one of a family of table tennis apps I build for my league, my club mates and anyone who plays.
              They&apos;re all free, open source and ad-free. Pick the one you need.
            </p>
          </header>

          <section className="tool-grid" aria-label="Table tennis tools">
            {TOOLS.map((t) => (
              <article key={t.name} className={`tool-card${t.featured ? " tool-featured" : ""}`}>
                <a className="tool-shot" href={tagged(t.url)} target="_blank" rel="noopener" tabIndex={-1} aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/img/tools/${t.img}.jpg`} alt="" width={640} height={430} loading="lazy" />
                </a>
                <div className="tool-body">
                  <span className={`tool-tag${t.featured ? " accent" : ""}`}>{t.tag}</span>
                  <h2>{t.name}</h2>
                  <p>{t.text}</p>
                </div>
                <div className="tool-foot">
                  <span className="tool-host">{t.host}</span>
                  <a className="btn primary" href={tagged(t.url)} target="_blank" rel="noopener" aria-label={`${t.cta ?? "Open"} ${t.name} (opens in a new tab)`}>
                    {t.cta ?? "Open"}<External />
                  </a>
                </div>
              </article>
            ))}
          </section>

          <section className="tools-more">
            <h2>Not only table tennis</h2>
            <p>See every tool I&apos;ve built, from London trip planning to Turkish community directories, on one map.</p>
            <a className="btn" href={ALL_TOOLS} target="_blank" rel="noopener">All my tools<External /></a>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
