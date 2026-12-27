import type { Metadata } from "next";
import { Breadcrumbs, JsonLd, SiteFooter, SiteNav } from "@/components/chrome";
import { OG_BASE, OG_IMAGE, SITE_URL, UTM, abs } from "@/lib/site";

// The maker's other free table tennis tools. Static: the list changes only when a tool is added.
export const dynamic = "force-static";

const TITLE = "More free table tennis tools";
const DESCRIPTION = "Free table tennis tools from the maker of Table Tennis Camps: umpire study cards, a scoreboard, a tournament desk, a scorecard reader, gear comparison and more.";

type Icon = "cards" | "board" | "bracket" | "camera" | "scan" | "bat" | "star" | "map";
interface Tool { name: string; url: string; text: string; who: string; icon: Icon }

const GROUPS: { title: string; intro: string; tone: number; tools: Tool[] }[] = [
  {
    title: "Learn the rules and keep score",
    intro: "For umpires, players and anyone running a match.",
    tone: 1,
    tools: [
      { name: "TT Umpire Study", url: "https://table-tennis-umpire-study.vercel.app", icon: "cards", who: "Umpires and players",
        text: "Flashcards, exam-style tests and a doubles serving-order trainer, built on the ITTF Laws. Every card cites its clause." },
      { name: "TT Scoreboard", url: "https://table-tennis-scoreboard-zeta.vercel.app", icon: "board", who: "Umpires and clubs",
        text: "A digital umpire scoreboard for your phone: scoring, service order, timers, cards and match history. Works offline." },
      { name: "RallyTrack", url: "https://table-tennis-rally-track.vercel.app", icon: "camera", who: "Players and coaches",
        text: "Point one phone camera at the table and get rallies, shots per player, estimated speeds and landing spots. A working prototype; video stays on your device." },
    ],
  },
  {
    title: "Run a tournament or a league",
    intro: "For organisers, captains and club secretaries.",
    tone: 2,
    tools: [
      { name: "Tournament desk", url: "https://tt-batts-tournament.vercel.app", icon: "bracket", who: "Tournament organisers",
        text: "Runs a whole tournament in the browser: players, draws, check-in, scores, knockouts, prizes and printing. No server, no sign-up." },
      { name: "SnapScoreCard", url: "https://snapscorecard.xyz", icon: "scan", who: "Captains and leagues",
        text: "Take a photo of a match scorecard and get a digital copy to export as PDF, Word or CSV, plus a result image ready for social media." },
    ],
  },
  {
    title: "Find gear and places to play",
    intro: "For players choosing equipment or looking for a table.",
    tone: 3,
    tools: [
      { name: "TT Bench", url: "https://table-tennis-bench.vercel.app", icon: "bat", who: "Players buying gear",
        text: "Search, filter and compare rubbers, blades, ready-made bats, tables, balls and robots, with review videos and checked places to buy." },
      { name: "Awesome Table Tennis", url: "https://awesome-table-tennis.vercel.app", icon: "star", who: "Everyone",
        text: "A hand-picked directory of the best table tennis creators, coaches, courses, gear shops, clubs and ping pong venues." },
      { name: "Masa Tenisi Türkiye", url: "https://masatenisi-turkiye.vercel.app", icon: "map", who: "Players in Türkiye",
        text: "A searchable guide, in Turkish, to table tennis clubs, halls, venues and coaches in every province of Türkiye, as a list and a map." },
    ],
  },
];

const HUB = "https://table-tennis-tools.vercel.app";

/** Outbound links carry the site's referral tag, as camp links do. */
function tagged(url: string) {
  const u = new URL(url);
  for (const [k, v] of Object.entries(UTM)) if (!u.searchParams.has(k)) u.searchParams.set(k, v);
  return u.toString();
}

function ToolIcon({ name }: { name: Icon }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const paths: Record<Icon, React.ReactNode> = {
    cards: <><rect x="4" y="6" width="12" height="15" rx="2" {...p} /><path d="M8 3h10a2 2 0 0 1 2 2v13" {...p} /><path d="M7 11h6M7 15h4" {...p} /></>,
    board: <><rect x="3" y="5" width="18" height="14" rx="2" {...p} /><path d="M12 5v14M7 10v4M17 10v4" {...p} /></>,
    camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" {...p} /><circle cx="12" cy="13" r="3.5" {...p} /></>,
    bracket: <><path d="M3 5h5v6h5M3 17h5v-6M13 11h3v-4h5M16 11v4h5" {...p} /></>,
    scan: <><path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3" {...p} /><path d="M8 10h8M8 14h5" {...p} /></>,
    bat: <><circle cx="10" cy="10" r="6" {...p} /><path d="M14.5 14.5 20 20" {...p} /><circle cx="18.5" cy="5.5" r="1.6" {...p} /></>,
    star: <><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" {...p} /></>,
    map: <><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z" {...p} /><circle cx="12" cy="10" r="2.2" {...p} /></>,
  };
  return <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">{paths[name]}</svg>;
}

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/tools" },
  openGraph: { ...OG_BASE, url: "/tools", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
};

export default function Tools() {
  const all = GROUPS.flatMap((g) => g.tools);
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
              "@type": "ItemList", numberOfItems: all.length,
              itemListElement: all.map((t, i) => ({
                "@type": "ListItem", position: i + 1,
                item: { "@type": "WebApplication", name: t.name, url: t.url, description: t.text, applicationCategory: "SportsApplication", isAccessibleForFree: true, offers: { "@type": "Offer", price: 0, priceCurrency: "GBP" } },
              })),
            },
          }} />
          <header className="landing-head">
            <h1 className="landing-title">{TITLE}</h1>
            <p className="landing-intro">
              Table Tennis Camps is one of several free tools I build for players, umpires, coaches and clubs.
              None of them has ads or needs an account. Pick the one you need below.
            </p>
          </header>

          {GROUPS.map((g) => (
            <section key={g.title} className={`tool-group cat-${g.tone}`} aria-labelledby={`tg-${g.tone}`}>
              <h2 id={`tg-${g.tone}`}>{g.title}</h2>
              <p className="tool-group-intro">{g.intro}</p>
              <ul className="tool-list">
                {g.tools.map((t) => (
                  <li key={t.name} className="tool">
                    <span className="tool-icon"><ToolIcon name={t.icon} /></span>
                    <div className="tool-body">
                      <h3><a href={tagged(t.url)} target="_blank" rel="noopener">{t.name}</a></h3>
                      <p className="tool-who">{t.who}</p>
                      <p>{t.text}</p>
                    </div>
                    <a className="btn tool-open" href={tagged(t.url)} target="_blank" rel="noopener" aria-label={`Open ${t.name} (opens in a new tab)`}>
                      Open<span aria-hidden="true"> ↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <aside className="tool-hub">
            <div>
              <h2>All the tools in one place</h2>
              <p>Table Tennis Tools lists everything I&apos;ve built, including the newest projects, with links to the code. Every tool is open source.</p>
            </div>
            <a className="btn primary" href={tagged(HUB)} target="_blank" rel="noopener">Visit Table Tennis Tools<span aria-hidden="true"> ↗</span></a>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
