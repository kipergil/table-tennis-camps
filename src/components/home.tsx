import { CampList } from "@/components/camp-list";
import { DataBlob, JsonLd, LEAFLET, LEAFLET_CLUSTER, SiteFooter, SiteNav } from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { getFeed, getUpcomingCamps, today } from "@/lib/data";
import { campListJsonLd, siteJsonLd } from "@/lib/seo";

export type View = "list" | "calendar" | "map";

const fmtUpdated = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** The camp list, calendar and map share one page; `view` picks which one shows first. */
export async function Home({ view }: { view: View }) {
  const [camps, feed] = await Promise.all([getUpcomingCamps(), getFeed()]);
  const t = today();
  const countries = new Set(camps.map((c) => c.country).filter(Boolean)).size;
  const monthEnd = `${t.slice(0, 8)}31`;
  const thisMonth = camps.filter((c) => c.start <= monthEnd).length;
  const updated = feed.updated ? `Updated ${fmtUpdated.format(new Date(feed.updated))}` : "";
  return (
    <>
      <JsonLd data={[...siteJsonLd(), campListJsonLd(camps)]} />
      <a className="skip-link" href="#results">Skip to results</a>
      <header className="site-header">
        <SiteNav active={view} />
        <div className="hero">
          <div className="wrap hero-inner">
            <h1 className="hero-title">Every upcoming table tennis camp, <em>in one place</em></h1>
            <p className="tagline">Holiday camps, club and adult camps, high-performance training and skills clinics for every level, around the world. Free, no account, refreshed every Friday.</p>
            <p className="updated" id="updated">{updated}</p>
            <ul className="kpis" id="kpis" aria-label="At a glance">
              <li className="kpi"><span className="kpi-num">{camps.length}</span><span className="kpi-label">camps listed</span></li>
              <li className="kpi"><span className="kpi-num">{thisMonth}</span><span className="kpi-label">on this month</span></li>
              <li className="kpi"><span className="kpi-num">{countries}</span><span className="kpi-label">countries</span></li>
            </ul>
          </div>
          <span className="hero-ball" aria-hidden="true" />
        </div>
      </header>

      <div className="controls" id="controls">
        <div className="wrap">
          <div className="controls-row">
            <div className="search" role="search">
              <label htmlFor="q" className="visually-hidden">Search camps</label>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
              <input id="q" type="search" placeholder="Search camps, places, organisers" autoComplete="off" enterKeyHint="search" />
              <button type="button" className="icon-btn" id="q-clear" aria-label="Clear search" hidden>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            </div>
            <div className="seg" role="group" aria-label="View">
              {(["list", "calendar", "map"] as const).map((v) => (
                <button type="button" data-view={v} aria-pressed={v === view} key={v}>{v[0]!.toUpperCase() + v.slice(1)}</button>
              ))}
            </div>
            <button type="button" className="style-toggle" id="style-toggle" />
          </div>
          <div className="filters" id="filters" />
        </div>
      </div>

      <main id="results" tabIndex={-1} data-view={view}>
        <div className="wrap">
          <div className="results-head">
            <h2 id="heading" aria-live="polite">All upcoming camps</h2>
            <p className="results-sub" id="subheading">{camps.length} upcoming table tennis camps in {countries} countries</p>
          </div>
          <section id="view-list" hidden={view !== "list"}><CampList camps={camps} today={t} /></section>
          <section id="view-calendar" hidden={view !== "calendar"} />
          <section id="view-map" hidden={view !== "map"}>
            <div id="map" role="region" aria-label="Map of camp venues" />
            <p className="map-note" id="map-note" />
          </section>
          <div id="support-slot" />
        </div>
      </main>

      <SiteFooter />
      <DataBlob data={{ events: feed }} />
      <LegacyScripts src={[LEAFLET, LEAFLET_CLUSTER, "/js/common.js", "/js/app.js"]} />
    </>
  );
}
