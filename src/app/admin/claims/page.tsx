import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { readItems } from "@directus/sdk";
import { Breadcrumbs, SiteFooter, SiteNav } from "@/components/chrome";
import { moderateClaim } from "@/lib/actions";
import { RELATIONSHIP_LABELS, STATUS_LABELS, claimsByStatus, currentMember, live, signInPath, type Claim } from "@/lib/members";
import { safeUrl } from "@/lib/data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Claims to review", robots: { index: false, follow: false } };

const DIRECTUS = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const DONE: Record<string, string> = { approve: "Approved. The member can edit now and has been emailed.", reject: "Rejected. The member has been emailed.", revoke: "Access removed." };
const ERRORS: Record<string, string> = {
  taken: "Another member already manages that organiser. Revoke their access first.",
  state: "That claim had already changed. Here's the current list.",
  missing: "That claim no longer exists.",
};

const domainOf = (s: string | null) => {
  try {
    return s ? new URL(safeUrl(s.includes("://") ? s : `https://${s}`)).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
};
const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "");

interface Edit { id: number; organiser_name: string; target: string; camp_title: string | null; page_url: string | null; member_email: string | null; changes: { field: string }[] | null; date_created: string }

function ClaimCard({ c, actions }: { c: Claim; actions: "pending" | "approved" }) {
  const mailDomain = c.contact_email.split("@")[1] ?? "";
  const siteDomain = domainOf(c.website);
  const match = siteDomain && mailDomain && (mailDomain === siteDomain || mailDomain.endsWith(`.${siteDomain}`));
  return (
    <li id={`c-${c.id}`} className="owner-claim">
      <div className="owner-claim-head">
        <h3><a href={`/organisers/${c.organiser}`}>{c.organiser_name}</a></h3>
        <span className={`claim-badge is-${c.status}`}>{STATUS_LABELS[c.status]}</span>
      </div>
      <p className="admin-evidence">{c.evidence}</p>
      <dl className="admin-facts">
        <dt>Connection</dt><dd>{RELATIONSHIP_LABELS[c.relationship] ?? c.relationship}{c.contact_role ? ` (${c.contact_role})` : ""}</dd>
        <dt>Name</dt><dd>{c.contact_name || "Not given"}</dd>
        <dt>Contact email</dt><dd><a href={`mailto:${c.contact_email}`}>{c.contact_email}</a></dd>
        <dt>Account email</dt><dd>{c.member_email ?? "unknown"}</dd>
        {c.contact_phone ? <><dt>Phone</dt><dd>{c.contact_phone}</dd></> : null}
        <dt>Website</dt><dd>{c.website ? <a href={safeUrl(c.website)} target="_blank" rel="noopener noreferrer">{c.website}</a> : "Not given"}
          {siteDomain ? <span className={match ? "admin-match" : "admin-nomatch"}>{match ? " Email matches the website" : " Email is not on the website's domain"}</span> : null}</dd>
        <dt>Sent</dt><dd>{fmt(c.date_created)}</dd>
        {c.reviewed_at ? <><dt>Reviewed</dt><dd>{fmt(c.reviewed_at)}</dd></> : null}
      </dl>
      <form className="admin-decide" action={moderateClaim.bind(null, c.id)}>
        <label><span>Note {actions === "pending" ? "(emailed to the member if you reject)" : "(why access is removed)"}</span>
          <textarea name="admin_note" rows={2} maxLength={2000} defaultValue={c.admin_note ?? ""} />
        </label>
        <div className="owner-claim-actions">
          {actions === "pending" ? (
            <>
              <button className="btn primary" name="decision" value="approve">Approve</button>
              <button className="btn danger" name="decision" value="reject">Reject</button>
            </>
          ) : (
            <button className="btn danger" name="decision" value="revoke">Remove access</button>
          )}
          <a className="btn" href={`${DIRECTUS}/admin/content/ttc_claims/${c.id}`} target="_blank" rel="noopener">Open in Directus</a>
        </div>
      </form>
    </li>
  );
}

type Props = { searchParams: Promise<{ done?: string; error?: string }> };

export default async function AdminClaims({ searchParams }: Props) {
  const member = await currentMember();
  if (!member) redirect(signInPath("/admin/claims"));
  if (!member.admin) notFound();
  const [pending, approved, edits] = await Promise.all([
    claimsByStatus(["pending"]),
    claimsByStatus(["approved"]),
    live.request(readItems("ttc_owner_edits", { fields: ["id", "organiser_name", "target", "camp_title", "page_url", "member_email", "changes", "date_created"], sort: ["-date_created"], limit: 30 })) as Promise<Edit[]>,
  ]);
  const q = await searchParams;

  return (
    <>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap owner-wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "Claims to review", path: "/admin/claims" }]} />
          <h1 className="landing-title">Claims to review</h1>
          <p className="landing-intro">
            Approving lets the member edit the organiser page and its camps straight away, and emails them. You get an email for every change an owner saves.
          </p>
          {q.done && DONE[q.done] ? <p className="owner-flash" role="status">{DONE[q.done]}</p> : null}
          {q.error ? <p className="submit-error" role="alert">{ERRORS[q.error] ?? "Something went wrong."}</p> : null}

          <section className="owner-section" aria-labelledby="pending-h">
            <h2 id="pending-h">Waiting ({pending.length})</h2>
            {pending.length ? <ul className="owner-claims">{pending.map((c) => <ClaimCard key={c.id} c={c} actions="pending" />)}</ul>
              : <p className="owner-help">No claims waiting.</p>}
          </section>

          <section className="owner-section" aria-labelledby="approved-h">
            <h2 id="approved-h">Approved owners ({approved.length})</h2>
            {approved.length ? <ul className="owner-claims">{approved.map((c) => <ClaimCard key={c.id} c={c} actions="approved" />)}</ul>
              : <p className="owner-help">Nobody manages an organiser yet.</p>}
          </section>

          <section className="owner-section" aria-labelledby="edits-h">
            <h2 id="edits-h">Latest owner changes</h2>
            {edits.length ? (
              <ul className="admin-edits">
                {edits.map((e) => (
                  <li key={e.id}>
                    <strong>{e.organiser_name}</strong>{" "}
                    {e.target === "profile" ? "updated its page" : e.target === "new_camp" ? "added" : e.target === "hide_camp" ? "removed" : "changed"}
                    {e.camp_title ? <> <a href={e.page_url ?? "#"}>{e.camp_title}</a></> : null}
                    {e.target === "camp" || e.target === "profile" ? <span className="admin-fields"> ({(e.changes ?? []).map((x) => x.field).join(", ")})</span> : null}
                    <span className="admin-when"> {fmt(e.date_created)} by {e.member_email}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="owner-help">No changes yet.</p>}
            <p><a href={`${DIRECTUS}/admin/content/ttc_owner_edits`} target="_blank" rel="noopener">All changes in Directus</a></p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
