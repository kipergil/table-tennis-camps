import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Flag, catClass } from "@/components/camp-list";
import {
  CalIcon, JsonLd, LEAFLET, OrgIcon, OutIcon, PinIcon, ShareBox, ShareIcon, SiteFooter, SiteNav, SupportBox,
} from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { type Camp, getCampBySlug, getUpcomingCamps, isUpcoming, today } from "@/lib/data";
import {
  breadcrumbJsonLd, campDescription, campHref, campJsonLd, clip, days, gcalLink, hostOf, longDate, mapsLink, placeText,
  shortDate, whenText, withUtm,
} from "@/lib/seo";
import { OG_BASE, OG_IMAGE, abs } from "@/lib/site";

export const revalidate = 900; // seconds
export const dynamicParams = true; // archived camps are rendered on first visit, then cached

export async function generateStaticParams() {
  return (await getUpcomingCamps()).map((c) => ({ slug: c.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCampBySlug((await params).slug);
  if (!c) return { title: "Camp not found", robots: { index: false } };
  const where = [c.city || c.area, c.country].filter(Boolean)[0];
  const title = clip(`${c.title}${where && !c.title.includes(where) ? `, ${where}` : ""} · ${shortDate(c.start)}`, 70);
  const description = campDescription(c);
  return {
    title,
    description,
    alternates: { canonical: campHref(c) },
    openGraph: { ...OG_BASE, url: campHref(c), title: c.title, description, images: [OG_IMAGE] },
    twitter: { card: "summary_large_image", title: c.title, description },
  };
}

function venueText(c: Camp) {
  if (c.address && c.venue && c.address.toLowerCase().startsWith(c.venue.toLowerCase())) return c.address;
  return [c.venue, c.address].filter(Boolean).join(", ") || placeText(c);
}

export default async function CampPage({ params }: Props) {
  const c = await getCampBySlug((await params).slug);
  if (!c) notFound();
  const upcoming = isUpcoming(c);
  const ended = c.end < today();
  const url = abs(campHref(c));
  const place = placeText(c);
  const host = hostOf(c.url);
  const hasPin = c.lat != null && c.lng != null;
  const more = c.organiser
    ? (await getUpcomingCamps()).filter((x) => x.organiser === c.organiser && x.id !== c.id)
    : [];
  const n = days(c);
  const facts: [string, string][] = [
    ["Dates", whenText(c)],
    ["Duration", n === 1 ? "1 day" : `${n} days`],
    ["Starts", c.time ? `${c.time} (local time)` : ""],
    ["Ages", c.ages],
    ["Level", c.level],
    ["Price", c.price],
    ["Stay", c.residential ? "Overnight stay included or available" : ""],
    ["Format", c.online ? "Online" : ""],
    ["Type", c.category],
    ["Organiser", c.organiser],
    ["Venue", venueText(c)],
  ];
  const message =
    `Hi! I found this table tennis camp and thought of you: ${c.title}, ${whenText(c)}` +
    `${place ? `, ${place}` : ""}. All the details are here: ${url}`;

  return (
    <>
      <JsonLd data={[campJsonLd(c, url), breadcrumbJsonLd([{ name: "Camps", path: "/" }, { name: c.title, path: campHref(c) }])]} />
      <a className="skip-link" href="#content">Skip to the camp</a>
      <header className="site-header"><SiteNav active={null} /></header>

      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <p className="back-link"><a href="/">← All camps</a></p>
          <article className={`detail ${catClass(c)}`}>
            {!upcoming ? (
              <div className="ended-banner" role="note">
                <strong>{ended ? "This camp has ended." : "This camp is no longer listed."}</strong>{" "}
                {ended
                  ? `It ran ${whenText(c)}.`
                  : "It may be fully booked, cancelled or moved to a new page."}{" "}
                {more.length
                  ? <a href={`/?q=${encodeURIComponent(c.organiser)}`}>See {more.length} upcoming {more.length === 1 ? "camp" : "camps"} by {c.organiser}</a>
                  : <a href="/">See all upcoming camps</a>}
              </div>
            ) : null}
            <header className="detail-head">
              <div className="detail-badges">
                {c.organiser ? (
                  <a className="org-btn" href={`/?q=${encodeURIComponent(c.organiser)}`} title={`Show all camps by ${c.organiser}`}>
                    <OrgIcon /><span className="visually-hidden">Organiser: </span><span>{c.organiser}</span>
                  </a>
                ) : null}
                <span className="tag">{c.category}</span>
              </div>
              <h1 className="detail-title">{c.title}</h1>
              {place ? <p className="detail-place"><Flag country={c.country} /><span>{place}</span></p> : null}
              <p className="detail-when">{whenText(c)}{n > 1 ? `, ${n} days` : ""}{c.time ? `, from ${c.time}` : ""}</p>
            </header>

            {c.url ? (
              <div className="detail-cta">
                <a className="cta-original" href={withUtm(c.url)} target="_blank" rel="noopener">
                  <span className="cta-main">Open the organiser&apos;s page<OutIcon /></span>
                  {host ? <span className="cta-host">{host}</span> : null}
                </a>
                <p className="cta-note">{upcoming ? "Book and check the latest dates, prices and places there." : "Check there whether a new date is coming up."}</p>
              </div>
            ) : null}

            {upcoming ? (
              <div className="detail-actions">
                <a className="btn" href={gcalLink(c)} target="_blank" rel="noopener"><CalIcon /><span>Add to calendar</span></a>
                {place || hasPin ? <a className="btn" href={mapsLink(c)} target="_blank" rel="noopener"><PinIcon /><span>Directions</span></a> : null}
                <button type="button" className="btn" id="share"><ShareIcon /><span>Share</span></button>
                <span className="share-status" id="share-status" role="status" />
              </div>
            ) : null}

            <div className="detail-grid">
              <section className="detail-section" aria-labelledby="about-h">
                <h2 id="about-h">About this camp</h2>
                {c.summary
                  ? <p className="detail-summary">{c.summary}</p>
                  : <p className="detail-summary muted">The organiser hasn&apos;t published a description we could include. See their page for the full programme.</p>}
              </section>
              <section className="detail-section" aria-labelledby="facts-h">
                <h2 id="facts-h">Key facts</h2>
                <dl className="detail-facts">
                  {facts.filter(([, v]) => v).map(([k, v]) => (
                    <div className="fact" key={k}><dt>{k}</dt><dd>{v}</dd></div>
                  ))}
                </dl>
              </section>
            </div>

            <section className="detail-section" aria-labelledby="where-h">
              <h2 id="where-h">Where</h2>
              {hasPin
                ? <div id="detail-map" role="region" aria-label="Map of the venue" data-lat={c.lat!} data-lng={c.lng!} data-cat={catClass(c).slice(4)} data-title={c.venue || place} />
                : <p className="muted">The exact venue isn&apos;t confirmed on a public page, so there&apos;s no map pin. Check the organiser&apos;s page for the address.</p>}
            </section>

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
                  {more.length > 4 ? (
                    <li className="more-all"><a href={`/?q=${encodeURIComponent(c.organiser)}`}>See all {more.length} upcoming camps by {c.organiser}</a></li>
                  ) : null}
                </ul>
              </section>
            ) : null}

            <SupportBox heading="Found this camp useful?" />
          </article>
        </div>
      </main>

      <SiteFooter>Listings are gathered automatically from public pages and checked by hand where they can&apos;t be. Dates, prices and places can change and may contain errors, so always check the organiser&apos;s page with the button above before you book or travel.</SiteFooter>
      <LegacyScripts src={hasPin ? [LEAFLET, "/js/common.js", "/js/camp.js"] : ["/js/common.js", "/js/camp.js"]} />
    </>
  );
}
