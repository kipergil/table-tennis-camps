import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Breadcrumbs, SiteFooter, SiteNav } from "@/components/chrome";
import { submitClaim } from "@/lib/actions";
import { getKnownNames, organiserHref } from "@/lib/landing";
import { RELATIONSHIP_LABELS, approvedClaimFor, claimsByMember, currentMember, signInPath } from "@/lib/members";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Claim your organiser page", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  relationship: "Tell us how you're connected to this organiser.",
  email: "Enter an email address we can reach you on.",
  phone: "Enter the phone number with digits, spaces and an optional leading +.",
  website: "The website address doesn't look right.",
  evidence: "Tell us a little more (at least a sentence) so we can confirm the organiser is yours.",
  limit: "You have several claims waiting already. We'll review those first.",
  blocked: "This account can't send claims. Get in touch if you think that's a mistake.",
};

type Props = { params: Promise<{ organiser: string }>; searchParams: Promise<{ error?: string }> };

export default async function ClaimPage({ params, searchParams }: Props) {
  const key = (await params).organiser;
  const name = (await getKnownNames()).organisers.get(key);
  if (!name) notFound();
  const member = await currentMember();
  if (!member) redirect(signInPath(`/claim/${key}`));
  const mine = await claimsByMember(member.id);
  if (mine.some((c) => c.organiser === key && (c.status === "pending" || c.status === "approved"))) redirect("/my-listings");
  const managed = await approvedClaimFor(key);
  const q = await searchParams;
  const error = q.error ? ERRORS[q.error] ?? "Sorry, something went wrong. Please try again." : null;
  const action = submitClaim.bind(null, key);

  return (
    <>
      <a className="skip-link" href="#content">Skip to the form</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "Organisers", path: "/organisers" }, { name, path: organiserHref(name) }, { name: "Claim", path: `/claim/${key}` }]} />
          <div className="submit-layout">
            <header className="landing-head">
              <h1 className="landing-title">Claim {name}</h1>
              <p className="landing-intro">
                Run {name}? Once we&apos;ve confirmed it&apos;s yours, you can keep its page and camps up to date yourself:
                dates, prices, ages, descriptions, booking links, and new camps.
              </p>
              <ul className="submit-points">
                <li>We check every claim by hand, usually within a few days, and may get in touch to confirm.</li>
                <li>An email address on the organiser&apos;s own website domain makes it quicker.</li>
                <li>Only our team sees what you send here. Your page shows a <strong>Verified organiser</strong> mark once approved.</li>
              </ul>
              {managed ? (
                <p className="claim-note" role="note">
                  Someone already manages this organiser on the site. If you think that&apos;s wrong, send your claim and we&apos;ll look into it.
                </p>
              ) : null}
            </header>
            <section className="submit-card" aria-labelledby="claim-h">
              <h2 id="claim-h">Your claim</h2>
              <form className="submit-form" action={action}>
                {error ? <p className="submit-error" role="alert">{error}</p> : null}
                <fieldset className="f-full f-radios">
                  <legend>How are you connected to {name}? <b aria-hidden="true">*</b></legend>
                  {Object.entries(RELATIONSHIP_LABELS).map(([value, label], i) => (
                    <label key={value} className="f-check">
                      <input type="radio" name="relationship" value={value} required defaultChecked={i === 0} /> {label}
                    </label>
                  ))}
                </fieldset>
                <label><span>Your name</span><input name="contact_name" maxLength={120} autoComplete="name" defaultValue={member.name} /></label>
                <label><span>Your role</span><input name="contact_role" maxLength={120} placeholder="e.g. head coach, club secretary" /></label>
                <label><span>Email to reach you <b aria-hidden="true">*</b></span>
                  <input name="contact_email" type="email" required maxLength={200} autoComplete="email" defaultValue={member.email} />
                </label>
                <label><span>Phone</span><input name="contact_phone" type="tel" maxLength={40} autoComplete="tel" /></label>
                <label className="f-full"><span>Official website</span><input name="website" maxLength={300} inputMode="url" placeholder="https://" /></label>
                <label className="f-full"><span>How can we confirm it&apos;s yours? <b aria-hidden="true">*</b></span>
                  <textarea name="evidence" rows={5} required minLength={20} maxLength={2000}
                    placeholder="For example: I'm named as head coach on the club's website (link), or I can reply from the club's email address." />
                </label>
                <p className="f-full submit-note">
                  Signed in as {member.email}. <b aria-hidden="true">*</b> Required.
                </p>
                <button type="submit" className="btn primary f-full submit-go">Send my claim</button>
              </form>
            </section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
