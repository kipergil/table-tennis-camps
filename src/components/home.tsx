import { CampList, Flag, StartingSoon } from "@/components/camp-list";
import { Breadcrumbs, DataBlob, JsonLd, LEAFLET, LEAFLET_CLUSTER, SiteFooter, SiteNav } from "@/components/chrome";
import { LegacyScripts } from "@/components/legacy-scripts";
import { getFeed, getUpcomingCamps, today } from "@/lib/data";
import { AUDIENCES, REGIONS, SEASONS, facetHref, regionHref, yearOf } from "@/lib/hubs";
import { TYPES, countryHref, groupBy } from "@/lib/landing";
import { campListJsonLd, priceLabel, siteJsonLd } from "@/lib/seo";

export type View = "list" | "calendar" | "map";

type Copy = { h1: [string, string]; title: string; tagline: string; path: string; name: string };

function copyFor(n: number, countries: number, year: string): Record<View, Copy> {
  return {
    list: {
      h1: ["Table tennis camps ", "worldwide"],
      title: `Table Tennis Camps${year ? ` ${year}` : ""}: Training Camps & Holidays Worldwide`,
      tagline: `${n} upcoming camps in ${countries} countries, for every age and level: holiday camps, club and adult courses, high-performance training and skills clinics. Free, no account, checked every Friday.`,
      path: "/", name: "Camps",
    },
    calendar: {
      h1: ["Table tennis camps ", "calendar"],
      title: "Calendar of table tennis camps · Table Tennis Camps",
      tagline: "Every upcoming camp on a month-by-month calendar. Pick a day to see what starts then, or filter by type, country, age and level.",
      path: "/calendar", name: "Calendar",
    },
    map: {
      h1: ["Table tennis camps ", "on the map"],
      title: "Map of table tennis camps · Table Tennis Camps",
      tagline: "Every upcoming camp with a confirmed venue, on one map. Zoom in to find camps near you, then open one for the details.",
      path: "/map", name: "Map",
    },
  };
}

const WHEN = [
  ["", "Any time"], ["week", "This week"], ["nextweek", "Next week"], ["month", "This month"], ["nextmonth", "Next month"], ["later", "Later"],
] as const;
const WHO = [["", "Any age"], ["kids", "Kids (up to 12)"], ["juniors", "Juniors (13 to 17)"], ["adults", "Adults"]] as const;

const fmtUpdated = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

const FilterIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
);

const HOME_LIMIT = 40;

/** Links to every landing page, so visitors and search engines can reach every camp from the home page. */
function BrowseLinks({ camps }: { camps: Awaited<ReturnType<typeof getUpcomingCamps>> }) {
  const count = (test: (c: (typeof camps)[number]) => boolean) => camps.filter(test).length;
  const groups: { h: string; links: { href: string; label: string; n: number }[] }[] = [
    { h: "By region", links: REGIONS.map((r) => ({ href: regionHref(r), label: r.name, n: count((c) => r.countries.includes(c.country)) })) },
    { h: "By country", links: groupBy(camps, (c) => c.country).map((g) => ({ href: countryHref(g.name), label: g.name, n: g.count })) },
    { h: "By type", links: TYPES.map((t) => ({ href: `/types/${t.slug}`, label: t.name, n: count((c) => c.category === t.category) })) },
    { h: "By season and age", links: [...SEASONS, ...AUDIENCES].map((f) => ({ href: facetHref(f), label: f.short, n: count(f.test) })) },
  ];
  return (
    <nav className="browse-links" aria-labelledby="browse-h">
      <h2 id="browse-h">Browse all {camps.length} camps</h2>
      {groups.map((g) => (
        <div key={g.h}>
          <h3>{g.h}</h3>
          <ul>{g.links.filter((l) => l.n > 0).map((l) => <li key={l.href}><a href={l.href}>{l.label}</a> <span>{l.n}</span></li>)}</ul>
        </div>
      ))}
      <p><a href="/de" hrefLang="de" lang="de">Tischtennis-Camps auf Deutsch</a></p>
    </nav>
  );
}

/** The camp list, calendar and map share one page; `view` picks which one shows first. */
export async function Home({ view }: { view: View }) {
  const [camps, feed] = await Promise.all([getUpcomingCamps(), getFeed()]);
  const t = today();
  const countries = groupBy(camps, (c) => c.country);
  const COPY = copyFor(camps.length, countries.length, yearOf(camps));
  const updated = feed.updated ? `Updated ${fmtUpdated.format(new Date(feed.updated))}` : "";
  // the browser list shows the same short price as the server cards
  const events = { ...feed, events: feed.events.map((e) => ({ ...e, from: priceLabel(e) })) };
  return (
    <>
      <JsonLd data={view === "list" ? [...siteJsonLd(), campListJsonLd(camps)] : siteJsonLd()} />
      <a className="skip-link" href="#results">Skip to results</a>
      <header className="site-header">
        <SiteNav active={view} />
        {/* app.js swaps the heading and tagline when the List / Calendar / Map switch changes the view without a reload. */}
        <div className={`hero${view === "list" ? " hero--home" : ""}`} data-copy={JSON.stringify(COPY)}>
          <div className="wrap hero-inner">
            <h1 className="hero-title">{COPY[view].h1[0]}<em>{COPY[view].h1[1]}</em></h1>
            <p className="tagline">{COPY[view].tagline}</p>
            {view === "list" ? (
              <>
                {/* Works without JavaScript too: the page reads these from the address. */}
                <form className="finder" action="/" method="get" role="search" aria-label="Find camps">
                  <label className="finder-field">
                    <span>Where</span>
                    <select name="country" defaultValue="">
                      <option value="">Any country</option>
                      {countries.map((g) => <option value={g.slug} key={g.slug}>{g.name} ({g.count})</option>)}
                    </select>
                  </label>
                  <label className="finder-field">
                    <span>When</span>
                    <select name="when" defaultValue="">{WHEN.map(([v, l]) => <option value={v} key={v}>{l}</option>)}</select>
                  </label>
                  <label className="finder-field">
                    <span>Who</span>
                    <select name="who" defaultValue="">{WHO.map(([v, l]) => <option value={v} key={v}>{l}</option>)}</select>
                  </label>
                  <button type="submit" className="finder-go">Find camps</button>
                </form>
                <nav className="hero-countries" aria-label="Popular countries">
                  <ul>
                    {countries.slice(0, 5).map((g) => (
                      <li key={g.slug}><a href={countryHref(g.name)}><Flag country={g.name} />{g.name}<span>{g.count}</span></a></li>
                    ))}
                    <li><a href="/countries">All countries <span aria-hidden="true">→</span></a></li>
                  </ul>
                </nav>
              </>
            ) : null}
            <p className="updated" id="updated">{updated}</p>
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
          </div>
          {/* phones: quick filters in one scrolling row, the full set in a bottom sheet */}
          <div className="quick" id="quick" role="group" aria-label="Quick filters">
            <button type="button" className="quick-open" data-sheet-open="1"><FilterIcon /><span>Filters</span></button>
          </div>
        </div>
      </div>

      <main id="results" tabIndex={-1} data-view={view}>
        <div className="wrap">
          {view !== "list" ? <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: COPY[view].name, path: COPY[view].path }]} /> : null}
          {view === "list" ? <StartingSoon camps={camps} today={t} /> : null}
          <div className="browse">
            <aside className="filter-panel" aria-label="Filters">
              <h2 className="panel-title">Filter camps</h2>
              <div className="panel-body" />
            </aside>
            <div className="browse-main">
              <div className="results-head">
                <div>
                  <h2 id="heading" aria-live="polite" tabIndex={-1}>All upcoming camps</h2>
                  <p className="results-sub" id="subheading">{camps.length} upcoming table tennis camps in {countries.length} countries</p>
                </div>
                <label className="sort" hidden={view !== "list"}>
                  <span>Sort</span>
                  <select id="sort" defaultValue="soon">
                    <option value="soon">Soonest first</option>
                    <option value="new">Recently added</option>
                    <option value="short">Shortest first</option>
                    <option value="long">Longest first</option>
                  </select>
                </label>
              </div>
              {/* Only the list page sends the full list as HTML; the calendar and map draw from the data below. */}
              {/* The server sends the first camps as HTML; app.js draws the full, filterable list from the data. Every camp is also linked from its country, type and organiser pages. */}
              <section id="view-list" hidden={view !== "list"}>{view === "list" ? <CampList camps={camps} today={t} limit={HOME_LIMIT} /> : null}</section>
              {view === "list" ? <BrowseLinks camps={camps} /> : null}
              <section id="view-calendar" hidden={view !== "calendar"} />
              <section id="view-map" hidden={view !== "map"}>
                <div id="map" role="region" aria-label="Map of camp venues" />
                <p className="map-note" id="map-note" />
              </section>
              <div id="support-slot" />
            </div>
          </div>
        </div>
      </main>

      {/* phones: once the quick filters scroll away, a floating button opens the same sheet */}
      <button type="button" className="fab-filters" id="fab-filters" data-sheet-open="1" aria-haspopup="dialog" hidden>
        <FilterIcon /><span>Filters</span>
      </button>

      <dialog className="sheet" id="filter-sheet" aria-labelledby="sheet-h">
        <div className="sheet-head">
          <h2 id="sheet-h">Filters</h2>
          <button type="button" className="icon-btn" data-sheet-close="1" aria-label="Close filters">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <div className="panel-body" />
        <div className="sheet-foot">
          <button type="button" className="btn" data-reset="1">Clear all</button>
          <button type="button" className="btn primary" data-sheet-close="1" id="sheet-show">Show camps</button>
        </div>
      </dialog>

      <SiteFooter />
      <DataBlob data={{ events }} />
      <LegacyScripts src={[LEAFLET, LEAFLET_CLUSTER, "/js/common.js", "/js/app.js"]} />
    </>
  );
}
