import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Breadcrumbs, SiteFooter, SiteNav } from "@/components/chrome";
import { addCamp, hideCamp, saveCamp, saveProfile } from "@/lib/actions";
import { CATEGORIES } from "@/lib/data";
import { campsOfOrganiser, claimById, currentMember, organiserById, signInPath, type OwnerCamp } from "@/lib/members";
import { longDate } from "@/lib/seo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Manage your organiser page", robots: { index: false, follow: false } };

const ERRORS: Record<string, string> = {
  title: "Every camp needs a name.",
  dates: "Check the dates: use the date pickers, and the last day can't be before the first.",
  time: "Write the start time as HH:MM, e.g. 09:30.",
  category: "Pick a type from the list.",
  url: "A link doesn't look right. It should be a web address starting with https://",
  email: "The email address doesn't look right.",
  phone: "Enter the phone number with digits, spaces and an optional leading +.",
  camp: "That camp isn't one of yours, or it's no longer listed.",
};
const SAVED: Record<string, string> = {
  profile: "Saved. Your organiser page is up to date.",
  camp: "Saved. The camp page shows your changes now, and the weekly refresh won't overwrite them.",
  added: "Added. Your new camp is live on the site.",
  hidden: "Done. That camp is no longer on the site.",
  none: "Nothing had changed, so there was nothing to save.",
};

type Props = { params: Promise<{ claim: string }>; searchParams: Promise<{ saved?: string; error?: string; camp?: string; field?: string }> };

function CampFields({ c }: { c?: Partial<OwnerCamp> }) {
  return (
    <>
      <label className="f-full"><span>Name of the camp <b aria-hidden="true">*</b></span>
        <input name="title" required maxLength={200} defaultValue={c?.title ?? ""} />
      </label>
      <label><span>First day <b aria-hidden="true">*</b></span><input name="start" type="date" required defaultValue={c?.start?.slice(0, 10) ?? ""} /></label>
      <label><span>Last day</span><input name="end" type="date" defaultValue={c?.end?.slice(0, 10) ?? ""} /></label>
      <label><span>Start time</span><input name="time" type="time" defaultValue={c?.time ?? ""} /></label>
      <label><span>Type</span>
        <select name="category" defaultValue={c?.category ?? ""}>
          <option value="">Choose…</option>
          {CATEGORIES.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </label>
      <label className="f-full"><span>Link to book or read more <b aria-hidden="true">*</b></span>
        <input name="url" required maxLength={500} inputMode="url" placeholder="https://" defaultValue={c?.url ?? ""} />
      </label>
      <label className="f-full"><span>Description</span>
        <textarea name="summary" rows={4} maxLength={1500} defaultValue={c?.summary ?? ""} placeholder="Who it's for, what players do each day, coaches…" />
      </label>
      <label><span>Venue</span><input name="venue" maxLength={200} defaultValue={c?.venue ?? ""} /></label>
      <label><span>Address</span><input name="address" maxLength={300} defaultValue={c?.address ?? ""} /></label>
      <label><span>Town or city</span><input name="city" maxLength={120} defaultValue={c?.city ?? ""} /></label>
      <label><span>Region</span><input name="area" maxLength={120} defaultValue={c?.area ?? ""} /></label>
      <label><span>Country</span><input name="country" maxLength={80} defaultValue={c?.country ?? ""} /></label>
      <label><span>Price</span><input name="price" maxLength={200} defaultValue={c?.price ?? ""} placeholder="e.g. €250, or €390 with overnight stay" /></label>
      <label><span>Ages</span><input name="ages" maxLength={80} defaultValue={c?.ages ?? ""} placeholder="e.g. 8 to 14, adults" /></label>
      <label><span>Level</span><input name="level" maxLength={80} defaultValue={c?.level ?? ""} placeholder="e.g. beginners, all levels" /></label>
      <label className="f-check"><input type="checkbox" name="residential" defaultChecked={Boolean(c?.residential)} /> Players can stay overnight</label>
      <label className="f-check"><input type="checkbox" name="online" defaultChecked={Boolean(c?.online)} /> Online</label>
    </>
  );
}

export default async function ManageListing({ params, searchParams }: Props) {
  const claimId = (await params).claim;
  const member = await currentMember();
  if (!member) redirect(signInPath(`/my-listings/${claimId}`));
  const claim = await claimById(claimId);
  if (!claim || claim.member !== member.id || claim.status !== "approved") redirect("/my-listings?error=access");
  const org = await organiserById(claim.organiser);
  const name = org?.name ?? claim.organiser_name;
  const camps = await campsOfOrganiser(name);
  const upcoming = camps.filter((c) => (c.end ?? c.start ?? "") >= new Date().toISOString().slice(0, 10));
  const q = await searchParams;
  const error = q.error ? ERRORS[q.error] ?? "Sorry, something went wrong. Please try again." : null;
  const top = q.saved === "added" || q.saved === "hidden" ? SAVED[q.saved] : null;
  const saved = q.saved && !top ? SAVED[q.saved] : null;
  const where = q.camp === "new" ? "add" : q.camp ? `camp-${q.camp}` : "profile";
  const flash = (here: string) =>
    where === here ? (
      <>
        {error ? <p className="submit-error" role="alert">{error}</p> : null}
        {saved ? <p className="owner-flash" role="status">{saved}</p> : null}
      </>
    ) : null;

  return (
    <>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap owner-wrap">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "My listings", path: "/my-listings" }, { name, path: `/my-listings/${claimId}` }]} />
          <h1 className="landing-title">{name}</h1>
          <p className="landing-intro">
            You manage this organiser. Changes show on the site straight away, and the weekly refresh keeps what you&apos;ve changed.
            {" "}<a href={`/organisers/${claim.organiser}`}>See your public page</a>
          </p>
          {top ? <p className="owner-flash" role="status">{top}</p> : null}

          <section id="profile" className="submit-card owner-section" aria-labelledby="profile-h">
            <h2 id="profile-h">Organiser page</h2>
            <p className="owner-help">Shown at the top of your organiser page. Leave anything you don&apos;t want to show empty.</p>
            <form className="submit-form" action={saveProfile.bind(null, claimId)}>
              {flash("profile")}
              <label className="f-full"><span>Tagline</span><input name="tagline" maxLength={160} defaultValue={org?.tagline ?? ""} placeholder="e.g. Junior academy and holiday camps in Bristol since 1998" /></label>
              <label className="f-full"><span>About</span><textarea name="description" rows={6} maxLength={4000} defaultValue={org?.description ?? ""} placeholder="Who you are, who your camps are for, your coaches and venue." /></label>
              <label><span>Website</span><input name="website" maxLength={300} inputMode="url" defaultValue={org?.website ?? ""} placeholder="https://" /></label>
              <label><span>Booking page</span><input name="booking_url" maxLength={300} inputMode="url" defaultValue={org?.booking_url ?? ""} placeholder="https://" /></label>
              <label><span>Public email</span><input name="email" type="email" maxLength={200} defaultValue={org?.email ?? ""} /></label>
              <label><span>Public phone</span><input name="phone" type="tel" maxLength={40} defaultValue={org?.phone ?? ""} /></label>
              <label><span>Town or city</span><input name="city" maxLength={120} defaultValue={org?.city ?? ""} /></label>
              <label><span>Country</span><input name="country" maxLength={80} defaultValue={org?.country ?? ""} /></label>
              <label><span>Founded</span><input name="founded" maxLength={20} defaultValue={org?.founded ?? ""} placeholder="e.g. 1998" /></label>
              <label><span>Logo (image link)</span><input name="logo_url" maxLength={500} inputMode="url" defaultValue={org?.logo_url ?? ""} placeholder="https://…/logo.png" /></label>
              <label className="f-full"><span>Head coaches</span><textarea name="coaches" rows={3} maxLength={1000} defaultValue={org?.coaches ?? ""} placeholder="One per line" /></label>
              <label><span>Instagram</span><input name="instagram" maxLength={300} inputMode="url" defaultValue={org?.instagram ?? ""} placeholder="https://instagram.com/…" /></label>
              <label><span>Facebook</span><input name="facebook" maxLength={300} inputMode="url" defaultValue={org?.facebook ?? ""} placeholder="https://facebook.com/…" /></label>
              <button type="submit" className="btn primary f-full submit-go">Save organiser page</button>
            </form>
          </section>

          <section id="camps" className="owner-section" aria-labelledby="camps-h">
            <h2 id="camps-h">Your camps ({upcoming.length})</h2>
            <p className="owner-help">Open a camp to change its details. Please keep everything in line with your own booking page.</p>
            {upcoming.length === 0 ? <p className="owner-help">No upcoming camps are listed for {name} yet. Add one below.</p> : null}
            <ul className="owner-camps">
              {upcoming.map((c) => (
                <li key={c.id} id={`camp-${c.id}`} className="owner-camp">
                  <details open={where === `camp-${c.id}`}>
                    <summary>
                      <span className="owner-camp-title">{c.title}</span>
                      <span className="owner-camp-when">{c.start ? longDate(c.start.slice(0, 10)) : "No date"}{c.city ? `, ${c.city}` : ""}</span>
                      {c.owner_fields?.length ? <span className="claim-badge is-approved">Edited by you</span> : null}
                    </summary>
                    <form className="submit-form" action={saveCamp.bind(null, claimId, c.id)}>
                      {flash(`camp-${c.id}`)}
                      <CampFields c={c} />
                      <p className="f-full owner-camp-links"><a href={`/camps/${c.slug}`}>See the camp page</a></p>
                      <button type="submit" className="btn primary f-full submit-go">Save camp</button>
                    </form>
                    <details className="owner-release">
                      <summary>Remove this camp from the site</summary>
                      <form action={hideCamp.bind(null, claimId, c.id)}>
                        <p>For a camp that&apos;s cancelled, a duplicate or not really a camp. This can&apos;t be undone on the site; email us if you change your mind.</p>
                        <label><span>Why (optional)</span><input name="reason" maxLength={500} /></label>
                        <button type="submit" className="btn danger">Remove camp</button>
                      </form>
                    </details>
                  </details>
                </li>
              ))}
            </ul>
          </section>

          <section id="add" className="submit-card owner-section" aria-labelledby="add-h">
            <h2 id="add-h">Add a camp</h2>
            <p className="owner-help">It goes live straight away with your Verified organiser mark.</p>
            <form className="submit-form" action={addCamp.bind(null, claimId)}>
              {flash("add")}
              <CampFields />
              <button type="submit" className="btn primary f-full submit-go">Add camp</button>
            </form>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
