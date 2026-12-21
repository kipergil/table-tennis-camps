import type { Metadata } from "next";
import { Breadcrumbs, SiteFooter, SiteNav } from "@/components/chrome";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const dynamic = "force-dynamic"; // the form carries the time it was opened (a simple bot check)

export const metadata: Metadata = {
  title: "List your table tennis camp for free",
  description: "Run a table tennis camp? Send it to Table Tennis Camps. Listing is free; we check every camp against its public page before it goes live.",
  alternates: { canonical: "/list-your-camp" },
  openGraph: { ...OG_BASE, url: "/list-your-camp", title: "List your table tennis camp for free", images: [OG_IMAGE] },
};

const ERRORS: Record<string, string> = {
  missing: "Please fill in the camp's name, the organiser, the link to its page and your email.",
  url: "The link to the camp's page doesn't look right. It should start with https://",
  email: "That email address doesn't look right.",
  save: "Sorry, we couldn't save that just now. Please try again in a few minutes.",
  form: "Sorry, something went wrong. Please try again.",
};

type Props = { searchParams: Promise<{ sent?: string; error?: string }> };

export default async function ListYourCamp({ searchParams }: Props) {
  const q = await searchParams;
  const sent = q.sent === "1";
  const error = q.error ? ERRORS[q.error] ?? ERRORS.form : null;
  return (
    <>
      <a className="skip-link" href="#content">Skip to the form</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "List your camp", path: "/list-your-camp" }]} />
          <div className="submit-layout">
            <header className="landing-head">
              <h1 className="landing-title">List your table tennis camp</h1>
              <p className="landing-intro">
                Run a camp, a course or a clinic? Send it here and it can appear on Table Tennis Camps, next to camps from around the world.
                Listing is free, with no account.
              </p>
              <ul className="submit-points">
                <li>Every camp is checked by hand against its public page before it goes live, usually within a week.</li>
                <li>Each listing links straight to your page for booking. We never take bookings or payments.</li>
                <li>Your email is only used to ask about this camp. It is never shown on the site.</li>
              </ul>
            </header>

            <section id="form" className="submit-card" aria-labelledby="form-h">
              <h2 id="form-h">{sent ? "Thank you!" : "Your camp"}</h2>
              {sent ? (
                <div className="submit-done" role="status">
                  <p>We have your camp. We&apos;ll check it against its page and add it, usually within a week. If anything is unclear we&apos;ll email you.</p>
                  <p><a className="btn primary" href="/list-your-camp">Send another camp</a> <a className="btn" href="/">Browse camps</a></p>
                </div>
              ) : (
                <form className="submit-form" action="/api/submissions" method="post">
                  {error ? <p className="submit-error" role="alert">{error}</p> : null}
                  <input type="hidden" name="t" value={Date.now()} />
                  <div className="hp" aria-hidden="true">
                    <label>Leave this empty <input type="text" name="website" tabIndex={-1} autoComplete="off" /></label>
                  </div>
                  <label className="f-full">Name of the camp <b aria-hidden="true">*</b>
                    <input name="camp_title" required maxLength={200} placeholder="Summer junior camp 2027" />
                  </label>
                  <label>Organiser or club <b aria-hidden="true">*</b>
                    <input name="organiser" required maxLength={160} autoComplete="organization" />
                  </label>
                  <label>Link to the camp&apos;s page <b aria-hidden="true">*</b>
                    <input name="url" type="url" required maxLength={500} placeholder="https://" inputMode="url" />
                    <small>The page with the dates, price and how to book.</small>
                  </label>
                  <label>First day <input name="start" type="date" /></label>
                  <label>Last day <input name="end" type="date" /></label>
                  <label>Town or city <input name="city" maxLength={120} autoComplete="address-level2" /></label>
                  <label>Country <input name="country" maxLength={80} autoComplete="country-name" /></label>
                  <label className="f-full">Venue <input name="venue" maxLength={200} placeholder="Club or hall, with the address if you can" /></label>
                  <label>Ages <input name="ages" maxLength={80} placeholder="e.g. 8 to 14, adults" /></label>
                  <label>Level <input name="level" maxLength={80} placeholder="e.g. beginners, all levels" /></label>
                  <label>Price <input name="price" maxLength={200} placeholder="e.g. €250, or €390 with overnight stay" /></label>
                  <label className="f-check"><input type="checkbox" name="residential" /> Players can stay overnight</label>
                  <label className="f-full">Anything else <textarea name="notes" rows={4} maxLength={2000} placeholder="Coaches, daily schedule, what to bring…" /></label>
                  <label>Your name <input name="contact_name" maxLength={120} autoComplete="name" /></label>
                  <label>Your email <b aria-hidden="true">*</b>
                    <input name="contact_email" type="email" required maxLength={200} autoComplete="email" />
                  </label>
                  <p className="f-full submit-note"><b aria-hidden="true">*</b> Required. We only publish what your camp&apos;s own page confirms.</p>
                  <button type="submit" className="btn primary f-full submit-go">Send my camp</button>
                </form>
              )}
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
