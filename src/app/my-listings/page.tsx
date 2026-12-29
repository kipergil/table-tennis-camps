import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Breadcrumbs, SiteFooter, SiteNav } from "@/components/chrome";
import { releaseClaim } from "@/lib/actions";
import { STATUS_LABELS, claimsByMember, currentMember, signInPath, type ClaimStatus } from "@/lib/members";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My listings", robots: { index: false, follow: false } };

const NOTES: Record<ClaimStatus, string> = {
  pending: "We're checking this by hand and may get in touch to confirm. Nothing more to do for now.",
  approved: "You can update the organiser page and its camps whenever you need to.",
  rejected: "We couldn't confirm this claim. If that's a mistake, send it again with more detail.",
  revoked: "Your access to this organiser was removed.",
  released: "You gave this organiser up. You or someone else can claim it again.",
  withdrawn: "You withdrew this claim before it was reviewed.",
};
const DONE: Record<string, string> = {
  released: "Done. You no longer manage that organiser.",
  withdrawn: "Your claim was withdrawn.",
};

type Props = { searchParams: Promise<{ sent?: string; done?: string; error?: string }> };

export default async function MyListings({ searchParams }: Props) {
  const member = await currentMember();
  if (!member) redirect(signInPath("/my-listings"));
  const claims = await claimsByMember(member.id);
  const q = await searchParams;
  const message = q.sent ? "Thanks! Your claim is in. We'll email you when we've checked it." : q.done ? DONE[q.done] : null;

  return (
    <>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap owner-wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "My listings", path: "/my-listings" }]} />
          <h1 className="landing-title">My listings</h1>
          <p className="landing-intro">Organisers you manage on Table Tennis Camps, and claims you&apos;ve sent. Signed in as {member.email}.</p>
          {message ? <p className="owner-flash" role="status">{message}</p> : null}
          {q.error === "access" ? <p className="submit-error" role="alert">You don&apos;t have access to that organiser.</p> : null}
          {member.admin ? <p className="owner-admin"><a className="btn" href="/admin/claims">Claims to review</a></p> : null}

          {claims.length === 0 ? (
            <div className="owner-empty">
              <h2>No organisers yet</h2>
              <p>Run a club, an academy or a camp? Find your organiser page and choose <strong>Claim this page</strong>.</p>
              <p><a className="btn primary" href="/organisers">Find your organiser</a></p>
            </div>
          ) : (
            <ul className="owner-claims">
              {claims.map((c) => (
                <li key={c.id} className={`owner-claim is-${c.status}`}>
                  <div className="owner-claim-head">
                    <h2><a href={`/organisers/${c.organiser}`}>{c.organiser_name}</a></h2>
                    <span className={`claim-badge is-${c.status}`}>{STATUS_LABELS[c.status]}</span>
                  </div>
                  <p className="owner-claim-note">{NOTES[c.status]}</p>
                  {c.status === "rejected" && c.admin_note ? <p className="owner-claim-reason">Our note: {c.admin_note}</p> : null}
                  <p className="owner-claim-date">Sent {new Date(c.date_created).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</p>
                  <div className="owner-claim-actions">
                    {c.status === "approved" ? <a className="btn primary" href={`/my-listings/${c.id}`}>Manage page and camps</a> : null}
                    {c.status === "rejected" || c.status === "released" || c.status === "withdrawn" ? (
                      <a className="btn" href={`/claim/${c.organiser}`}>Claim again</a>
                    ) : null}
                    {c.status === "pending" || c.status === "approved" ? (
                      <details className="owner-release">
                        <summary>{c.status === "approved" ? "Give up this organiser" : "Withdraw claim"}</summary>
                        <form action={releaseClaim.bind(null, c.id)}>
                          <p>{c.status === "approved"
                            ? "You'll no longer be able to edit it. Changes you made stay on the site."
                            : "We'll stop reviewing it. You can send a new claim later."}</p>
                          <button type="submit" className="btn danger">{c.status === "approved" ? "Yes, give it up" : "Yes, withdraw"}</button>
                        </form>
                      </details>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
