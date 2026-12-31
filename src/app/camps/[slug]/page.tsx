import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Flag, catClass } from "@/components/camp-list";
import {
  Breadcrumbs, CalIcon, JsonLd, LEAFLET, OrgIcon, OutIcon, PinIcon, ShareBox, ShareIcon, SiteFooter, SiteNav, SupportBox,
} from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { type Camp, getCampBySlug, getUpcomingCamps, isUpcoming, today, getOrganiserProfiles } from "@/lib/data";
import { VerifiedMark } from "@/components/organiser";
import { SEASONS, countrySubHref, countrySubs, facetHref } from "@/lib/hubs";
import { countryHref, organiserHref, rangeLong, season, seriesOf, typeHref, typeOf } from "@/lib/landing";
import {
  campDescription, campHref, campJsonLd, campTitle, days, gcalLink, hostOf, longDate, mapsLink, money, parsePrice, placeText,
  rangeShort, slug, whenText, withUtm,
} from "@/lib/seo";
import { OG_BASE, abs } from "@/lib/site";

export const revalidate = 900; // seconds
export const dynamicParams = true; // archived camps are rendered on first visit, then cached

export async function generateStaticParams() {
  return (await getUpcomingCamps()).map((c) => ({ slug: c.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCampBySlug((await params).slug);
  if (!c) return { title: "Camp not found", robots: { index: false } };
  const description = campDescription(c);
  return {
    title: { absolute: campTitle(c) },
    description,
    alternates: { canonical: campHref(c) },
    // the share image comes from opengraph-image.tsx next to this page
    openGraph: { ...OG_BASE, url: campHref(c), title: c.title, description },
    twitter: { card: "summary_large_image", title: c.title, description },
  };
}

function venueText(c: Camp) {
  if (c.address && c.venue && c.address.toLowerCase().startsWith(c.venue.toLowerCase())) return c.address;
  return [c.venue, c.address].filter(Boolean).join(", ") || placeText(c);
}

/** Up to three other upcoming camps: same country and type first, then close in date. One date per course. */
function similarTo(c: Camp, all: Camp[], skip: Set<string>): Camp[] {
  const t0 = new Date(c.start).getTime();
  const score = (x: Camp) =>
    (x.country === c.country ? 4 : 0) + (x.category === c.category ? 2 : 0) + (Math.abs(new Date(x.start).getTime() - t0) < 75 * 864e5 ? 1 : 0);
  const seen = new Set<string>();
  return all
    .filter((x) => !skip.has(x.id) && x.id !== c.id && !(x.organiser === c.organiser && x.title === c.title))
    .sort((a, b) => score(b) - score(a) || a.start.localeCompare(b.start))
    .filter((x) => {
      const k = `${x.organiser}|${x.title}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, 3);
}

export default async function CampPage({ params }: Props) {
  const c = await getCampBySlug((await params).slug);
  if (!c) notFound();
  const all = await getUpcomingCamps();
  const upcoming = isUpcoming(c);
  const ended = c.end < today();
  const url = abs(campHref(c));
  const place = placeText(c);
  const host = hostOf(c.url);
  const hasPin = c.lat != null && c.lng != null;
  const n = days(c);
  const price = parsePrice(c.price, c.country);

  // Recurring courses (same organiser and title): put the dates in the heading and link the other dates.
  const series = seriesOf(c, all);
  const siblings = series.filter((x) => x.id !== c.id);
  const word = /course/i.test(c.title) ? "course" : "camp";
  const heading = siblings.length ? `${c.title}, ${rangeLong(c)}` : c.title;
  const nextSibling = siblings.find((x) => x.start > c.start);
  const seriesText = upcoming && siblings.length
    ? `This ${n === 1 ? "one-day" : `${n}-day`} ${word} ${n === 1 ? `is on ${longDate(c.start)}` : `runs from ${longDate(c.start)} to ${longDate(c.end)}`}, in ${season(c)} ${c.start.slice(0, 4)}. ` +
      `It is one of ${series.length} upcoming dates for this ${word}${c.organiser ? ` by ${c.organiser}` : ""}` +
      (nextSibling ? `; the next date after it starts on ${longDate(nextSibling.start)}.` : "; it is the last date listed so far.")
    : "";

  const more = c.organiser ? all.filter((x) => x.organiser === c.organiser && x.id !== c.id && !siblings.includes(x)) : [];
  const orgTotal = c.organiser ? all.filter((x) => x.organiser === c.organiser && x.id !== c.id).length : 0;
  const similar = upcoming ? similarTo(c, all, new Set(more.map((x) => x.id))) : [];
  const type = typeOf(c.category);
  const checked = c.updated ? longDate(c.updated.slice(0, 10)) : "";
  const orgKey = c.organiser ? slug(c.organiser) : "";
  const verified = orgKey ? Boolean((await getOrganiserProfiles()).get(orgKey)?.verified) : false;

  // links up to the town and season pages, when they exist
  const townSub = c.city ? countrySubs(c.country, all).find((s) => s.facet.kind === "city" && s.facet.short === c.city.trim()) : undefined;
  const townHref = townSub ? countrySubHref(c.country, townSub.facet) : "";
  const seasonFacet = SEASONS.find((f) => f.test(c));
  const facts: [string, React.ReactNode][] = [
    ["Dates", whenText(c)],
    ["Duration", n === 1 ? "1 day" : `${n} days`],
    ["Starts", c.time ? `${c.time} (local time)` : ""],
    ["Price", c.price],
    ["Who", c.ages],
    ["Level", c.level],
    ["Stay", c.residential ? "Overnight stay included or available" : ""],
    ["Format", c.online ? "Online" : ""],
    ["Season", seasonFacet && upcoming ? <a href={facetHref(seasonFacet)} key="s">{seasonFacet.en}</a> : ""],
    ["Type", <a href={typeHref(c.category)} key="t">{type?.name ?? c.category}</a>],
    ["Organiser", c.organiser ? <a href={organiserHref(c.organiser)} key="o">{c.organiser}</a> : ""],
    ["Venue", venueText(c)],
  ];
  const message =
    `Hi! I found this table tennis camp and thought of you: ${c.title}, ${whenText(c)}` +
    `${place ? `, ${place}` : ""}. All the details are here: ${url}`;

  return (
    <>
      <JsonLd data={campJsonLd(c, url)} />
      <a className="skip-link" href="#content">Skip to the camp</a>
      <header className="site-header"><SiteNav active={null} /></header>

      <main id="content" tabIndex={-1} className={upcoming && c.url ? "has-book-bar" : undefined}>
        <div className="wrap">
          <Breadcrumbs
            items={[
              { name: "Camps", path: "/" },
              ...(c.country ? [{ name: c.country, path: countryHref(c.country) }] : []),
              ...(townHref ? [{ name: c.city.trim(), path: townHref }] : []),
              { name: c.title, path: campHref(c) },
            ]}
          />
          <article className={`detail ${catClass(c)}`}>
            {!upcoming ? (
              <div className="ended-banner" role="note">
                <strong>{ended ? "This camp has ended." : "This camp is no longer listed."}</strong>{" "}
                {ended ? `It ran ${whenText(c)}.` : "It may be fully booked, cancelled or moved to a new page."}{" "}
                {siblings.length
                  ? <a href={campHref(siblings[0]!)}>Next date for this {word}: {rangeLong(siblings[0]!)}</a>
                  : orgTotal
                    ? <a href={organiserHref(c.organiser)}>See {orgTotal} upcoming {orgTotal === 1 ? "camp" : "camps"} by {c.organiser}</a>
                    : <a href="/">See all upcoming camps</a>}
              </div>
            ) : null}

            <header className="detail-head">
              <div className="detail-badges">
                {c.organiser ? (
                  <a className="org-btn" href={organiserHref(c.organiser)} title={`All camps by ${c.organiser}`}>
                    <OrgIcon /><span className="visually-hidden">Organiser: </span><span>{c.organiser}</span>
                  </a>
                ) : null}
                <a className="tag tag-link" href={typeHref(c.category)}>{c.category}</a>
                {verified ? <VerifiedMark small /> : null}
              </div>
              <h1 className="detail-title">{heading}</h1>
              {place ? <p className="detail-place"><Flag country={c.country} /><span>{place}</span></p> : null}
              <p className="detail-when">{whenText(c)}{n > 1 ? `, ${n} days` : ""}{c.time ? `, from ${c.time}` : ""}</p>
            </header>

            <div className="detail-layout">
              <div className="detail-main">
                <section className="detail-section" aria-labelledby="glance-h">
                  <h2 id="glance-h">At a glance</h2>
                  <dl className="glance">
                    {facts.filter(([, v]) => v).map(([k, v]) => (
                      <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
                    ))}
                  </dl>
                </section>

                <section className="detail-section" aria-labelledby="about-h">
                  <h2 id="about-h">About this {word}</h2>
                  {c.summary
                    ? <p className="detail-summary">{c.summary}</p>
                    : <p className="detail-summary muted">The organiser hasn&apos;t published a description we could include. See their page for the full programme.</p>}
                  {seriesText ? <p className="detail-summary">{seriesText}</p> : null}
                </section>

                {siblings.length ? (
                  <section className="detail-section" aria-labelledby="dates-h">
                    <h2 id="dates-h">{upcoming ? `Other dates for this ${word}` : `Upcoming dates for this ${word}`}</h2>
                    <ul className="date-chips">
                      {series.map((x) => (
                        <li key={x.id}>
                          {x.id === c.id
                            ? <span aria-current="page">{rangeShort(x)}</span>
                            : <a href={campHref(x)}>{rangeShort(x)}</a>}
                        </li>
                      ))}
                    </ul>
                  </section>
                ) : null}

                <section className="detail-section" aria-labelledby="where-h">
                  <h2 id="where-h">Where</h2>
                  <p className="where-text">{venueText(c)}{place || hasPin ? <> · <a href={mapsLink(c)} target="_blank" rel="noopener">Directions</a></> : null}</p>
                  {hasPin
                    ? <div id="detail-map" role="region" aria-label="Map of the venue" data-lat={c.lat!} data-lng={c.lng!} data-cat={catClass(c).slice(4)} data-title={c.venue || place} />
                    : <p className="muted">The exact venue isn&apos;t confirmed on a public page, so there&apos;s no map pin. Check the organiser&apos;s page for the address.</p>}
                </section>

                {similar.length ? (
                  <section className="detail-section" aria-labelledby="similar-h">
                    <h2 id="similar-h">Similar camps</h2>
                    <ul className="similar">
                      {similar.map((x) => {
                        const p = parsePrice(x.price, x.country);
                        return (
                          <li className={catClass(x)} key={x.id}>
                            <a href={campHref(x)}>{x.title}</a>
                            <span>{rangeShort(x)}</span>
                            <span><Flag country={x.country} />{[x.city, x.country].filter(Boolean).join(", ")}{p ? ` · from ${money(p)}` : ""}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ) : null}

                {more.length ? (
                  <section className="detail-section" aria-labelledby="more-h">
                    <h2 id="more-h">{upcoming ? "More camps" : "Upcoming camps"} by {c.organiser}</h2>
                    <ul className="more-list">
                      {more.slice(0, 4).map((x) => (
                        <li className={catClass(x)} key={x.id}>
                          <a href={campHref(x)}>{x.title}</a>
                          <span>{days(x) === 1 ? longDate(x.start) : `${longDate(x.start)} to ${longDate(x.end)}`}</span>
                        </li>
                      ))}
                      <li className="more-all"><a href={organiserHref(c.organiser)}>All {orgTotal} upcoming camps by {c.organiser}</a></li>
                    </ul>
                  </section>
                ) : null}

                {upcoming ? (
                  <ShareBox
                    id="camp"
                    heading="Send this camp to a friend"
                    intro="Know someone who'd love this camp? Send it with a short note. You can edit the message first."
                    url={url}
                    subject={c.title}
                    message={message}
                  />
                ) : null}
              </div>

              <aside className="book" aria-label="Booking">
                {upcoming ? (
                  <>
                    <p className="book-price">
                      {price ? <><span className="book-from">From</span><b>{money(price)}</b></> : <span className="book-from">Price on the organiser&apos;s page</span>}
                    </p>
                    <p className="book-when">{rangeShort(c)}{n > 1 ? `, ${n} days` : ""}</p>
                  </>
                ) : null}
                {c.url ? (
                  <a className="cta-original" href={withUtm(c.url)} target="_blank" rel="noopener">
                    <span className="cta-main">{upcoming ? "Book on the organiser's site" : "Open the organiser's page"}<OutIcon /></span>
                    {host ? <span className="cta-host">{host}</span> : null}
                  </a>
                ) : null}
                <p className="cta-note">{upcoming ? "Check the latest dates, prices and places there." : "Check there whether a new date is coming up."}</p>
                {upcoming ? (
                  <div className="book-actions">
                    <a className="btn" href={gcalLink(c)} target="_blank" rel="noopener"><CalIcon /><span>Add to calendar</span></a>
                    {place || hasPin ? <a className="btn" href={mapsLink(c)} target="_blank" rel="noopener"><PinIcon /><span>Directions</span></a> : null}
                    <button type="button" className="btn" id="share"><ShareIcon /><span>Share</span></button>
                    <span className="share-status" id="share-status" role="status" />
                  </div>
                ) : null}
                {checked ? <p className="book-checked">Last checked {checked}. Always confirm the details with the organiser.</p> : null}
                {orgKey ? (
                  <p className="book-claim">
                    {verified
                      ? <>Kept up to date by {c.organiser}.</>
                      : <>Organise this camp? <a href={`/claim/${orgKey}`}>Claim your organiser page</a> to keep it up to date.</>}
                  </p>
                ) : null}
              </aside>
            </div>

            <SupportBox heading="Found this camp useful?" />
          </article>
        </div>
      </main>

      {upcoming && c.url ? (
        <div className="book-bar" aria-label="Book this camp">
          <p>{price ? <><span>From</span> <b>{money(price)}</b></> : <span>{rangeShort(c)}</span>}</p>
          <a className="book-bar-cta" href={withUtm(c.url)} target="_blank" rel="noopener">Book on organiser&apos;s site<OutIcon /></a>
        </div>
      ) : null}

      <SiteFooter>Listings are gathered automatically from public pages and checked by hand where they can&apos;t be. Dates, prices and places can change and may contain errors, so always check the organiser&apos;s page before you book or travel.</SiteFooter>
      <LegacyScripts src={hasPin ? [LEAFLET, "/js/common.js", "/js/camp.js"] : ["/js/common.js", "/js/camp.js"]} />
    </>
  );
}
