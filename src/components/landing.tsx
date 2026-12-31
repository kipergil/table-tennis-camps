import { CampList, Flag, type Lang } from "@/components/camp-list";
import { LegacyScripts } from "@/components/legacy-scripts";
import { Breadcrumbs, type Crumb, JsonLd, type NavKey, SiteFooter, SiteNav, SupportBox } from "@/components/chrome";
import { type Camp, today } from "@/lib/data";
import type { Group } from "@/lib/landing";
import { type Faq, faqJsonLd } from "@/lib/hubs";
import { campListJsonLd } from "@/lib/seo";

/** Questions and answers built from the listed camps, shown on the page and as FAQPage markup. */
export function FaqSection({ faq, heading = "Questions about these camps", lang = "en" }: { faq: Faq[]; heading?: string; lang?: Lang }) {
  if (!faq.length) return null;
  return (
    <section className="landing-faq" aria-labelledby="faq-h" lang={lang === "de" ? "de" : undefined}>
      <JsonLd data={faqJsonLd(faq)} />
      <h2 id="faq-h">{heading}</h2>
      <dl>
        {faq.map((f) => (
          <div key={f.q}>
            <dt>{f.q}</dt>
            <dd>{f.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export interface ChipRow {
  label: string;
  items: (Group & { href: string; current?: boolean; flag?: string })[];
}

/** Links shown as pills with a count, e.g. towns in a country or camp types. */
export function ChipLinks({ row }: { row: ChipRow }) {
  if (!row.items.length) return null;
  return (
    <nav className="chip-row" aria-label={row.label}>
      <span className="chip-row-label">{row.label}</span>
      <ul>
        {row.items.map((it) => (
          <li key={it.href + it.name}>
            <a className="chip-link" href={it.href} aria-current={it.current ? "page" : undefined}>
              {it.flag ? <Flag country={it.flag} /> : null}
              <span>{it.name}</span>
              <span className="chip-count">{it.count}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Country, type and organiser pages: heading, a factual intro, shortcuts, then the camps as plain HTML. */
export function LandingPage(props: {
  nav?: NavKey;
  crumbs: Crumb[];
  h1: string;
  flag?: string;
  intro: string;
  about?: React.ReactNode;
  rows: ChipRow[];
  camps: Camp[];
  listName: string;
  after?: React.ReactNode;
  faq?: Faq[];
  faqHeading?: string;
  lang?: Lang;
  /** Show only the next camps, with a note pointing to the full lists. */
  limit?: number;
}) {
  const { crumbs, h1, flag, intro, about, rows, camps, listName, after, faq, faqHeading, lang = "en", limit } = props;
  const cut = limit && camps.length > limit;
  return (
    <>
      <JsonLd data={campListJsonLd(camps, listName)} />
      <a className="skip-link" href="#content">Skip to the camps</a>
      <header className="site-header"><SiteNav active={props.nav ?? null} /></header>
      <main id="content" tabIndex={-1} lang={lang === "de" ? "de" : undefined}>
        <div className="wrap">
          <Breadcrumbs items={crumbs} />
          <header className="landing-head">
            <h1 className="landing-title">{flag ? <Flag country={flag} /> : null}{h1}</h1>
            <p className="landing-intro">{intro}</p>
            {about}
            {rows.map((r) => <ChipLinks row={r} key={r.label} />)}
          </header>
          <section className="landing-list" aria-labelledby="list-h">
            <h2 id="list-h" className="visually-hidden">{listName}</h2>
            <CampList camps={camps} today={today()} lang={lang} limit={limit} />
            {cut ? (
              <p className="list-more">
                {lang === "de"
                  ? `Hier stehen die nächsten ${limit} von ${camps.length} Camps. Alle Camps finden Sie über die Länder, Orte und Themen oben.`
                  : `These are the next ${limit} of ${camps.length} camps. Every camp is listed on its country, town and type pages, linked above.`}
              </p>
            ) : null}
          </section>
          {faq ? <FaqSection faq={faq} heading={faqHeading} lang={lang} /> : null}
          {after}
          <SupportBox />
        </div>
      </main>
      <SiteFooter />
      {/* common.js: the Save buttons on the cards and the Ko-fi box's "Hide for now" */}
      <LegacyScripts src={["/js/common.js"]} />
    </>
  );
}

/** Index pages (/countries, /types, /organisers): one tile per entry with its count. */
export function IndexPage(props: {
  nav?: NavKey;
  crumbs: Crumb[];
  h1: string;
  intro: string;
  tiles: { href: string; name: string; count: number; note?: string; flag?: string }[];
}) {
  return (
    <>
      <a className="skip-link" href="#content">Skip to the list</a>
      <header className="site-header"><SiteNav active={props.nav ?? null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <Breadcrumbs items={props.crumbs} />
          <header className="landing-head">
            <h1 className="landing-title">{props.h1}</h1>
            <p className="landing-intro">{props.intro}</p>
          </header>
          <ul className="index-grid">
            {props.tiles.map((t) => (
              <li key={t.href}>
                <a className="index-tile" href={t.href}>
                  <span className="index-name">{t.flag ? <Flag country={t.flag} /> : null}{t.name}</span>
                  <span className="index-count">{t.count} upcoming {t.count === 1 ? "camp" : "camps"}</span>
                  {t.note ? <span className="index-note">{t.note}</span> : null}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
