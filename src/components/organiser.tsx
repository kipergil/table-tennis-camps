import type { OrganiserProfile } from "@/lib/data";
import { safeUrl } from "@/lib/data";
import { hostOf, withUtm } from "@/lib/seo";

export const VerifiedMark = ({ small }: { small?: boolean }) => (
  <span className={`verified-mark${small ? " is-small" : ""}`} title="The organiser has confirmed this page is theirs and keeps it up to date">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="m9 12 2 2 4-4" />
    </svg>
    Verified organiser
  </span>
);

/** The owner's own profile on /organisers/<slug>: shown only when there is something to show. */
export function OrganiserAbout({ p, fallbackSite }: { p: OrganiserProfile | undefined; fallbackSite: string }) {
  const site = safeUrl(p?.website) || fallbackSite;
  const booking = safeUrl(p?.booking_url);
  const logo = safeUrl(p?.logo_url);
  const coaches = (p?.coaches ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
  const social = [["Instagram", safeUrl(p?.instagram)], ["Facebook", safeUrl(p?.facebook)]].filter(([, u]) => u);
  const where = [p?.city, p?.country].filter(Boolean).join(", ");
  return (
    <div className="org-about">
      {p?.verified ? <VerifiedMark /> : null}
      {logo || p?.tagline ? (
        <div className="org-about-head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img className="org-logo" src={logo} alt="" width={64} height={64} loading="lazy" referrerPolicy="no-referrer" /> : null}
          {p?.tagline ? <p className="org-tagline">{p.tagline}</p> : null}
        </div>
      ) : null}
      {p?.description ? p.description.split(/\n{2,}/).map((para, i) => <p key={i} className="org-desc">{para}</p>) : null}
      {coaches.length || where || p?.founded ? (
        <dl className="org-facts">
          {where ? <><dt>Based in</dt><dd>{where}</dd></> : null}
          {p?.founded ? <><dt>Founded</dt><dd>{p.founded}</dd></> : null}
          {coaches.length ? <><dt>{coaches.length === 1 ? "Head coach" : "Head coaches"}</dt><dd>{coaches.join(", ")}</dd></> : null}
        </dl>
      ) : null}
      {site || booking || p?.email || p?.phone || social.length ? (
        <ul className="org-contact">
          {booking ? <li><a className="btn primary" href={withUtm(booking)} target="_blank" rel="noopener">Book a camp</a></li> : null}
          {site ? <li>Organiser&apos;s site: <a href={withUtm(site)} target="_blank" rel="noopener">{hostOf(site)}</a></li> : null}
          {p?.email ? <li>Email: <a href={`mailto:${p.email}`}>{p.email}</a></li> : null}
          {p?.phone ? <li>Phone: <a href={`tel:${p.phone.replace(/[^+\d]/g, "")}`}>{p.phone}</a></li> : null}
          {social.map(([label, u]) => <li key={label}><a href={u} target="_blank" rel="noopener">{label}</a></li>)}
        </ul>
      ) : null}
    </div>
  );
}
