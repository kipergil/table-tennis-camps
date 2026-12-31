import { NavMenu } from "@/components/nav-menu";
import { UserMenu } from "@/components/user-menu";
import { CATEGORIES, getGuides, getUpcomingCamps } from "@/lib/data";
import { MIN_INDEX, TYPES, countryHref, groupBy, organiserHref } from "@/lib/landing";
import { AUDIENCES, REGIONS, regionHref } from "@/lib/hubs";
import { breadcrumbJsonLd } from "@/lib/seo";
import { COUNTRY_CODES } from "@/lib/flags";
import { KOFI_URL, safeJson } from "@/lib/site";

type Svg = { className?: string };
const stroke = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

export const CupIcon = ({ className }: Svg) => (
  <svg className={className} viewBox="0 0 24 24" strokeWidth="2.2" {...stroke} aria-hidden="true">
    <path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8z" /><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" /><path d="M8 3.5c0 1 1 1 1 2M12 3.5c0 1 1 1 1 2" />
  </svg>
);
export const OrgIcon = () => (
  <svg className="org-ico" viewBox="0 0 24 24" strokeWidth="2.2" {...stroke} aria-hidden="true">
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
export const OutIcon = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2" {...stroke} aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
);
export const CalIcon = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2" {...stroke} aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" /></svg>
);
export const PinIcon = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2" {...stroke} aria-hidden="true"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="9" r="2.5" /></svg>
);
export const ShareIcon = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2" {...stroke} aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
);
export const ArrowIcon = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2.2" {...stroke} aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);
const SendIcon = () => (
  <svg viewBox="0 0 24 24" strokeWidth="2.2" {...stroke} aria-hidden="true"><path d="M22 2 11 13" /><path d="M22 2 15 22l-4-9-9-4 20-7z" /></svg>
);

export type NavKey = "list" | "countries" | "types" | "calendar" | "map" | "about" | null;
const NAV: { key: Exclude<NavKey, null>; href: string; label: string }[] = [
  { key: "list", href: "/", label: "Camps" },
  { key: "countries", href: "/countries", label: "Countries" },
  { key: "types", href: "/types", label: "Types" },
  { key: "calendar", href: "/calendar", label: "Calendar" },
  { key: "map", href: "/map", label: "Map" },
  { key: "about", href: "/about", label: "About" },
];

/** Top bar: brand, main menu (Camps · Countries · Types · Calendar · Map · About) and the Ko-fi link. */
export function SiteNav({ active }: { active: NavKey }) {
  return (
    <nav className="topbar" aria-label="Main">
      <div className="wrap topbar-inner">
        <a className="brand" href="/"><span className="brand-ball" aria-hidden="true" /><span className="brand-name">Table Tennis Camps</span></a>
        <NavMenu items={NAV} active={active} />
        <a className="topbar-support" href={KOFI_URL} target="_blank" rel="noopener" aria-label="Support Table Tennis Camps on Ko-fi">
          <CupIcon /><span>Support</span>
        </a>
        <UserMenu />
      </div>
    </nav>
  );
}

/** Footer: link lists to the country, type and organiser pages (internal links for visitors and search engines). */
const footFlag = (country: string) => {
  const code = COUNTRY_CODES[country];
  return code ? <span className={`fi fi-${code} flag`} aria-hidden="true" /> : <span className="foot-dot" aria-hidden="true" />;
};

export async function SiteFooter({ children }: { children?: React.ReactNode }) {
  const [camps, guides] = await Promise.all([getUpcomingCamps(), getGuides()]);
  const countries = groupBy(camps, (c) => c.country).filter((g) => g.count >= MIN_INDEX);
  const organisers = groupBy(camps, (c) => c.organiser).filter((g) => g.count >= MIN_INDEX);
  const regions = REGIONS.filter((r) => camps.filter((c) => r.countries.includes(c.country)).length >= MIN_INDEX);
  const year = new Date().getFullYear();
  const col = (id: string, title: string, items: React.ReactNode, more?: { href: string; text: string }) => (
    <section className="foot-col" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <ul>
        {items}
        {more ? <li className="foot-more"><a href={more.href}>{more.text} <span aria-hidden="true">→</span></a></li> : null}
      </ul>
    </section>
  );
  return (
    <footer className="site-foot">
      <div className="foot-band">
        <div className="wrap">
          <div className="foot-top">
            <div className="foot-brand">
              <a className="brand" href="/"><span className="brand-ball" aria-hidden="true" /><span className="brand-name">Table Tennis Camps</span></a>
              <p>Every upcoming table tennis camp in one place: {camps.length} camps in {groupBy(camps, (c) => c.country).length} countries, updated every week. Free, no ads, no account needed.</p>
            </div>
            <div className="foot-actions">
              <a className="foot-cta" href="/list-your-camp">List your camp for free</a>
              <a className="foot-kofi" href={KOFI_URL} target="_blank" rel="noopener"><CupIcon /><span>Support on Ko-fi</span></a>
            </div>
          </div>
          <nav className="foot-menu" aria-label="Footer">
            {col("fm-c", "Countries", countries.map((g) => (
              <li key={g.slug}><a href={countryHref(g.name)}>{footFlag(g.name)}<span>{g.name}</span><span className="foot-n">{g.count}</span></a></li>
            )), { href: "/countries", text: "All countries" })}
            {col("fm-r", "Regions", <>
              {regions.map((r) => <li key={r.slug}><a href={regionHref(r)}><span>{r.name}</span></a></li>)}
              <li><a href="/de" hrefLang="de" lang="de"><span className="fi fi-de flag" aria-hidden="true" /><span>Auf Deutsch</span></a></li>
            </>)}
            {col("fm-t", "Camp types", <>
              {TYPES.map((t) => <li key={t.slug}><a href={`/types/${t.slug}`}><span className="foot-dot" style={CATEGORIES.includes(t.category) ? { background: `var(--c${CATEGORIES.indexOf(t.category)})` } : undefined} aria-hidden="true" /><span>{t.name}</span></a></li>)}
              {AUDIENCES.map((f) => <li key={f.slug}><a href={`/${f.slug}`}><span>Camps {f.short.toLowerCase()}</span></a></li>)}
              <li><a href="/seasons"><span>Summer, Easter and holiday camps</span></a></li>
            </>)}
            {col("fm-o", "Organisers", organisers.slice(0, 8).map((g) => (
              <li key={g.slug}><a href={organiserHref(g.name)}><span>{g.name}</span><span className="foot-n">{g.count}</span></a></li>
            )), { href: "/organisers", text: "All organisers" })}
            {col("fm-g", "Plan and learn", <>
              {guides.slice(0, 4).map((g) => <li key={g.slug}><a href={`/guides/${g.slug}`} lang={g.lang === "de" ? "de" : undefined}><span>{g.title}</span></a></li>)}
              {guides.length ? <li><a href="/guides"><span>All guides</span></a></li> : null}
              <li><a href="/price-index"><span>What camps cost</span></a></li>
              <li><a href="/calendar"><span>Calendar</span></a></li>
              <li><a href="/map"><span>Map</span></a></li>
            </>)}
            {col("fm-x", "For organisers", <>
              <li><a href="/list-your-camp"><span>List your camp</span></a></li>
              <li><a href="/organisers"><span>Claim your organiser page</span></a></li>
              <li><a href="/badge"><span>Badge for your website</span></a></li>
              <li><a href="/advertise"><span>Promote your camps</span></a></li>
            </>)}
          </nav>
        </div>
      </div>
      <div className="foot-base">
        <div className="wrap">
          <p className="foot-note">
            {children ??
              "Listings are gathered automatically from public pages and checked by hand where they can't be. Dates, prices and places can change and may contain errors, so always check the organiser's page (open a camp, then use its big button) before you book or travel."}
          </p>
          <div className="foot-legal">
            <span>© {year} Table Tennis Camps</span>
            <ul>
              <li><a href="/about">About</a></li>
              <li><a href="/tools">More free table tennis tools</a></li>
              <li><a href={KOFI_URL} target="_blank" rel="noopener">Ko-fi</a></li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** The blue Ko-fi box (same markup as common.js supportBoxHTML; camp.js removes it when hidden). */
export function SupportBox({ heading = "Found your next camp here?" }: { heading?: string }) {
  return (
    <aside className="support-box" aria-labelledby="support-h">
      <span className="support-ball" aria-hidden="true" />
      <div className="support-body">
        <h3 id="support-h">{heading}</h3>
        <p>I build Table Tennis Camps and other free tools in my spare time: no ads, no paywall, no sign-up. If this saved you hours of searching, a coffee keeps the camps coming every week.</p>
        <div className="support-actions">
          <a className="support-cta" href={KOFI_URL} target="_blank" rel="noopener"><CupIcon /><span>Support me on Ko-fi</span></a>
          <button type="button" className="support-hide" data-support-hide="1">Hide for now</button>
        </div>
      </div>
    </aside>
  );
}

/** The send-to-a-friend box (same markup as common.js shareBoxHTML, so its click handler works). */
export function ShareBox({ id, heading, intro, url, subject, message }: {
  id: string; heading: string; intro: string; url: string; subject: string; message: string;
}) {
  const ch: [string, string][] = [["whatsapp", "WhatsApp"], ["email", "Email"], ["telegram", "Telegram"], ["facebook", "Facebook"], ["x", "X"]];
  return (
    <aside className="share-box" aria-labelledby={`share-h-${id}`} data-url={url} data-subject={subject}>
      <div className="share-head"><SendIcon /><h3 id={`share-h-${id}`}>{heading}</h3></div>
      <p className="share-intro">{intro}</p>
      <label className="visually-hidden" htmlFor={`share-msg-${id}`}>Message to send</label>
      <textarea id={`share-msg-${id}`} className="share-msg" rows={3} defaultValue={message} />
      <div className="share-channels" role="group" aria-label="Send with">
        {ch.map(([k, label]) => <button type="button" className="share-ch" data-share={k} key={k}>{label}</button>)}
        <button type="button" className="share-ch share-copy" data-share="copy">Copy message</button>
        <button type="button" className="share-ch share-native" data-share="native" hidden>More…</button>
      </div>
      <p className="share-status" role="status" />
    </aside>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson(data) }} />;
}

/** Data for the browser scripts, as an inert JSON block (read by LegacyScripts). */
export type Crumb = { name: string; path: string };

/** Visible breadcrumb trail plus its BreadcrumbList markup. The last item is the current page. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(items)} />
      <nav className="crumbs" aria-label="Breadcrumb">
        <ol>
          {items.map((it, i) => (
            <li key={it.path}>
              {i < items.length - 1 ? <a href={it.path}>{it.name}</a> : <span aria-current="page">{it.name}</span>}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}

export function DataBlob({ data }: { data: unknown }) {
  return <script id="ttc-data" type="application/json" dangerouslySetInnerHTML={{ __html: safeJson(data) }} />;
}

export const LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
export const LEAFLET_CLUSTER = "https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/leaflet.markercluster.min.js";
