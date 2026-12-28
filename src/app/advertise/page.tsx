import type { Metadata } from "next";
import { Breadcrumbs, JsonLd, SiteFooter, SiteNav } from "@/components/chrome";
import { FORMATS, GROUPS, type Format } from "@/lib/advertise";
import { OG_BASE, OG_IMAGE, SITE_URL, abs } from "@/lib/site";

export const dynamic = "force-dynamic"; // the form carries the time it was opened (a simple bot check)

const TITLE = "Promote your table tennis camps";
const DESCRIPTION = "Listing a camp on Table Tennis Camps is free. Featured camps, organiser profiles, page partnerships, Instagram features, player offers and more help organisers reach more players.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/advertise" },
  openGraph: { ...OG_BASE, url: "/advertise", title: TITLE, description: DESCRIPTION, images: [OG_IMAGE] },
};

const ERRORS: Record<string, string> = {
  missing: "Please fill in the organiser, your name and your email.",
  email: "That email address doesn't look right.",
  save: "Sorry, we couldn't save that just now. Please try again in a few minutes.",
  form: "Sorry, something went wrong. Please try again.",
};

/* ---------- small, illustrative examples of each format (example data, not real camps) ---------- */

const Pin = () => <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z" fill="none" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="10" r="2" fill="currentColor" /></svg>;
const Check = () => <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="m7.5 12.5 3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;

function Row({ title, meta, cat = 0, dim = false }: { title: string; meta: string; cat?: number; dim?: boolean }) {
  return (
    <div className={`mk-row cat-${cat}${dim ? " dim" : ""}`}>
      <span className="mk-date">12<small>Jul</small></span>
      <span className="mk-row-body"><b>{title}</b><small>{meta}</small></span>
    </div>
  );
}

function Mock({ id }: { id: string }) {
  switch (id) {
    case "featured":
      return (
        <div className="mk-frame">
          <div className="mk-feat cat-0">
            <div className="mk-photo"><span className="mk-flag">Featured</span></div>
            <div className="mk-feat-body">
              <small className="mk-org">Your Academy</small>
              <b>Summer Junior Camp 2027</b>
              <small><Pin /> Your town, Germany · 12–17 Jul · ages 8–16</small>
              <span className="mk-btn">Book on your site ↗</span>
            </div>
          </div>
          <Row title="Holiday camp, week 1" meta="Another club · Spain" cat={1} dim />
          <Row title="High-performance camp" meta="Another academy · Sweden" cat={2} dim />
        </div>
      );
    case "spotlight":
      return (
        <div className="mk-frame">
          <div className="mk-prof">
            <span className="mk-logo">YA</span>
            <div><b>Your Academy</b><small className="mk-ok"><Check /> Verified organiser</small></div>
          </div>
          <p className="mk-text">Run by former national-team players since 2009. Small groups, video analysis every day.</p>
          <div className="mk-tiles"><span /><span /><span className="mk-play">▶</span></div>
          <div className="mk-chips"><span>6 camps</span><span>4 coaches</span><span>Ages 7–18</span></div>
        </div>
      );
    case "partner":
      return (
        <div className="mk-frame">
          <b className="mk-h">Table tennis camps in Germany</b>
          <div className="mk-partner">
            <span className="mk-logo sm">YA</span>
            <p><small>In partnership with Your Academy</small>Planning a camp in Germany? Our coaches share what to look for, from levels to travel.</p>
          </div>
          <Row title="Easter course" meta="Club in Bavaria" cat={1} dim />
        </div>
      );
    case "instagram":
      return (
        <div className="mk-frame mk-phone">
          <div className="mk-ig-head"><span className="mk-ball" /> <span><b>tabletenniscamps</b><small>Paid partnership with youracademy</small></span></div>
          <div className="mk-ig-card"><small>12–17 JUL 2027 · GERMANY</small><b>Summer Junior Camp</b><span>Your Academy</span></div>
          <div className="mk-ig-dots"><i className="on" /><i /><i /></div>
        </div>
      );
    case "offer":
      return (
        <div className="mk-frame">
          <div className="mk-row cat-3"><span className="mk-date">3<small>Aug</small></span>
            <span className="mk-row-body"><b>Residential summer week</b><small>Your Academy · Denmark</small>
              <span className="mk-ticket">10% off with code <code>TTCAMPS</code></span></span></div>
          <Row title="Adult weekend clinic" meta="Another club · UK" cat={1} dim />
        </div>
      );
    case "map":
      return (
        <div className="mk-frame mk-map">
          <span className="mk-dot" style={{ left: "18%", top: "30%" }} /><span className="mk-dot" style={{ left: "70%", top: "22%" }} />
          <span className="mk-dot" style={{ left: "35%", top: "70%" }} /><span className="mk-dot" style={{ left: "82%", top: "66%" }} />
          <span className="mk-bigpin" style={{ left: "50%", top: "44%" }}>YA</span>
          <span className="mk-maptip"><b>Your Academy</b><small>3 camps this summer</small></span>
        </div>
      );
    case "similar":
      return (
        <div className="mk-frame">
          <b className="mk-h sm">More camps like this</b>
          <div className="mk-mini">
            <span className="cat-0"><small>Sponsored</small><b>Your Summer Camp</b><i>12–17 Jul</i></span>
            <span className="cat-0 dim"><b>Junior week</b><i>19–23 Jul</i></span>
            <span className="cat-0 dim"><b>Holiday camp</b><i>2–6 Aug</i></span>
          </div>
        </div>
      );
    case "verified":
      return (
        <div className="mk-frame">
          <div className="mk-row cat-1"><span className="mk-date">9<small>Apr</small></span>
            <span className="mk-row-body"><b>Easter training camp</b><small>Your Academy · Austria</small>
              <span className="mk-ok"><Check /> Details confirmed by the organiser · 12 Jan 2027</span></span></div>
        </div>
      );
    case "places":
      return (
        <div className="mk-frame">
          <div className="mk-row cat-2"><span className="mk-date">20<small>Jul</small></span>
            <span className="mk-row-body"><b>Elite summer camp</b><small>Your Academy · Hungary</small>
              <span className="mk-alert">Few places left</span> <span className="mk-alert soft">Early booking ends 31 Mar</span></span></div>
        </div>
      );
    case "story":
      return (
        <div className="mk-frame">
          <div className="mk-article"><div className="mk-photo sm" /><div><small className="mk-org">Partner story</small><b>A week at Your Academy&apos;s summer camp</b><small>What players do from 9 to 5, and what they take home.</small></div></div>
        </div>
      );
    case "enquiries":
      return (
        <div className="mk-frame">
          <b className="mk-h sm">Ask Your Academy a question</b>
          <div className="mk-field">My son is 9 and has played for a year. Is the camp right for him?</div>
          <span className="mk-btn">Send to the organiser</span>
        </div>
      );
    case "brand":
      return (
        <div className="mk-frame">
          <div className="mk-cal">{Array.from({ length: 14 }, (_, i) => <span key={i} className={[2, 3, 9].includes(i) ? "on" : ""}>{i + 1}</span>)}</div>
          <p className="mk-support"><small>Camp calendar supported by</small> <b>YOUR BRAND</b></p>
        </div>
      );
    default:
      return null;
  }
}

function FormatCard({ f }: { f: Format }) {
  return (
    <article className="adv-card" id={`f-${f.id}`}>
      <div className="adv-mock" aria-hidden="true"><Mock id={f.id} /></div>
      <div className="adv-body">
        <h3>{f.name}</h3>
        <p className="adv-label">Shown as: <span>{f.label}</span></p>
        <p>{f.summary}</p>
        <dl>
          <dt>Where</dt><dd>{f.where.join(" · ")}</dd>
          <dt>Why it works</dt><dd>{f.why}</dd>
          <dt>Best for</dt><dd>{f.bestFor}</dd>
        </dl>
      </div>
    </article>
  );
}

type Props = { searchParams: Promise<{ sent?: string; error?: string }> };

export default async function Advertise({ searchParams }: Props) {
  const q = await searchParams;
  const sent = q.sent === "1";
  const error = q.error ? ERRORS[q.error] ?? ERRORS.form : null;
  const groups = Object.entries(GROUPS) as [Format["group"], (typeof GROUPS)[Format["group"]]][];
  return (
    <>
      <a className="skip-link" href="#content">Skip to the formats</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "Promote your camps", path: "/advertise" }]} />
          <JsonLd data={{ "@context": "https://schema.org", "@type": "WebPage", name: TITLE, url: abs("/advertise"), description: DESCRIPTION, isPartOf: { "@id": `${SITE_URL}/#website` } }} />

          <header className="landing-head adv-head">
            <h1 className="landing-title">{TITLE}</h1>
            <p className="landing-intro">
              Table Tennis Camps brings camps from around the world into one list, calendar and map. Listing your camps is free and always will be.
              If you&apos;d like more players to find you, here are the ways to stand out, well beyond a &ldquo;sponsored&rdquo; tag.
            </p>
            <div className="adv-cta"><a className="btn primary" href="#enquire">Ask about a format</a><a className="btn" href="/list-your-camp">List a camp for free</a></div>
          </header>

          <section className="adv-rules" aria-labelledby="rules-h">
            <h2 id="rules-h">How promotion works here</h2>
            <ul>
              <li><b>Always labelled.</b> Every paid placement says so, with a label like &ldquo;Featured&rdquo; or &ldquo;Partner story&rdquo;, and its links are marked sponsored for search engines.</li>
              <li><b>The free list stays fair.</b> Free listings keep their date order. Paid formats sit in their own, marked places.</li>
              <li><b>Only what&apos;s true.</b> Offers, &ldquo;few places left&rdquo; and dates appear only when you confirm them, and come down on time.</li>
              <li><b>You see the results.</b> Views of your camp from our analytics, and the bookings you can trace by offer code or by <code>utm_source=tabletenniscamps</code> in your own statistics.</li>
            </ul>
          </section>

          <nav className="adv-index" aria-label="Formats">
            {FORMATS.map((f) => <a key={f.id} href={`#f-${f.id}`}>{f.name}</a>)}
          </nav>

          {groups.map(([g, meta]) => (
            <section key={g} className="adv-group" aria-labelledby={`g-${g}`}>
              <h2 id={`g-${g}`}>{meta.title}</h2>
              <p className="adv-group-intro">{meta.intro}</p>
              <div className="adv-grid">{FORMATS.filter((f) => f.group === g).map((f) => <FormatCard key={f.id} f={f} />)}</div>
            </section>
          ))}

          <section className="adv-combos" aria-labelledby="combo-h">
            <h2 id="combo-h">Good combinations</h2>
            <div className="adv-combo-grid">
              <div><h3>Fill one camp</h3><p>Featured camp + Places and deadline alerts + Instagram feature, in the four to six weeks before it starts.</p></div>
              <div><h3>Become the name in your country</h3><p>Page partner + Organiser spotlight + Verified organiser, for a season.</p></div>
              <div><h3>Pay for results</h3><p>Player offer + Ask the organiser: you count bookings by code and answer families directly.</p></div>
            </div>
          </section>

          <section id="enquire" className="submit-card adv-form" aria-labelledby="enq-h">
            <h2 id="enq-h">{sent ? "Thank you!" : "Ask about promoting your camps"}</h2>
            {sent ? (
              <div className="submit-done" role="status">
                <p>We have your message and will reply by email, usually within a few days.</p>
                <p><a className="btn" href="/">Browse camps</a></p>
              </div>
            ) : (
              <form className="submit-form" action="/api/enquiry" method="post">
                {error ? <p className="submit-error" role="alert">{error}</p> : null}
                <p className="f-full adv-form-intro">Tell us which camps you&apos;d like to promote and what interests you. There&apos;s no commitment; we&apos;ll reply with what fits and what it costs.</p>
                <input type="hidden" name="t" value={Date.now()} />
                <div className="hp" aria-hidden="true"><label>Leave this empty <input type="text" name="company_url" tabIndex={-1} autoComplete="off" /></label></div>
                <label><span>Organiser, club or brand <b aria-hidden="true">*</b></span><input name="organiser" required maxLength={160} autoComplete="organization" /></label>
                <label>Website <input name="website" maxLength={300} inputMode="url" placeholder="https://" /></label>
                <label><span>Your name <b aria-hidden="true">*</b></span><input name="contact_name" required maxLength={120} autoComplete="name" /></label>
                <label>Your role <input name="contact_role" maxLength={80} placeholder="e.g. head coach, club secretary" autoComplete="organization-title" /></label>
                <label><span>Email <b aria-hidden="true">*</b></span><input name="email" type="email" required maxLength={200} autoComplete="email" /></label>
                <label>Phone <input name="phone" type="tel" maxLength={40} autoComplete="tel" /></label>
                <label>Country <input name="country" maxLength={80} autoComplete="country-name" /></label>
                <fieldset className="f-full adv-interests">
                  <legend>Interested in</legend>
                  {FORMATS.map((f) => (
                    <label key={f.id} className="adv-check"><input type="checkbox" name="interest" value={f.id} /> {f.name}</label>
                  ))}
                </fieldset>
                <label className="f-full">Message <textarea name="message" rows={4} maxLength={3000} placeholder="Which camps and dates, and anything you'd like to know" /></label>
                <p className="f-full submit-note"><b aria-hidden="true">*</b> Required. We only use your details to reply to this message.</p>
                <button type="submit" className="btn primary f-full submit-go">Send</button>
              </form>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
