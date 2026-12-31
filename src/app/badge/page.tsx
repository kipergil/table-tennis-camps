import type { Metadata } from "next";
import { Breadcrumbs, SiteFooter, SiteNav } from "@/components/chrome";
import { getUpcomingCamps } from "@/lib/data";
import { groupBy, organiserHref } from "@/lib/landing";
import { OG_BASE, OG_IMAGE, abs } from "@/lib/site";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Badge for organisers",
  description: "A free badge for clubs and coaches whose camps are listed on Table Tennis Camps: copy the code to show players where to find all your camps.",
  alternates: { canonical: "/badge" },
  openGraph: { ...OG_BASE, url: "/badge", title: "Badge for organisers", images: [OG_IMAGE] },
};

const snippet = (href: string) =>
  `<a href="${href}"><img src="${abs("/badge.svg")}" alt="Find our camps on Table Tennis Camps" width="240" height="64"></a>`;

export default async function Badge() {
  const orgs = groupBy(await getUpcomingCamps(), (c) => c.organiser);
  return (
    <>
      <a className="skip-link" href="#content">Skip to the badge</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap prose-page">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "Badge for organisers", path: "/badge" }]} />
          <header className="landing-head">
            <h1 className="landing-title">A badge for your website</h1>
            <p className="landing-intro">
              Your camps are listed here for free. Add this badge to your camp or club page so players can see all your dates in one place, compare them and share them with friends.
            </p>
          </header>
          <div className="badge-preview">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/badge.svg" alt="Find our camps on Table Tennis Camps" width={240} height={64} />
          </div>
          <h2>Copy the code</h2>
          <p>Paste this into your page&apos;s HTML (or an &quot;HTML&quot; or &quot;embed&quot; block in WordPress, Wix or Squarespace). It links to all your camps.</p>
          <ul className="badge-list">
            {orgs.map((o) => (
              <li key={o.slug}>
                <label htmlFor={`b-${o.slug}`}><strong>{o.name}</strong> ({o.count} {o.count === 1 ? "camp" : "camps"})</label>
                <textarea id={`b-${o.slug}`} className="badge-code" rows={2} readOnly defaultValue={snippet(abs(organiserHref(o.name)))} />
              </li>
            ))}
          </ul>
          <p>Not listed yet? <a href="/list-your-camp">List your camp for free</a>. Run one of these camps? <a href="/organisers">Claim your organiser page</a> to keep your dates and details up to date yourself.</p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
