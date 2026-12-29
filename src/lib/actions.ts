"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { createItem, updateItem } from "@directus/sdk";
import { CATEGORIES } from "@/lib/data";
import { getKnownNames } from "@/lib/landing";
import {
  CAMP_EDIT_FIELDS, MAX_PENDING_CLAIMS, PROFILE_FIELDS, RELATIONSHIP_LABELS,
  approvedClaimFor, campsOfOrganiser, claimById, claimsByMember, currentMember, ensureOrganiser, live, organiserById,
  signInPath, type Claim, type Member, type OwnerCamp, type Relationship,
} from "@/lib/members";
import { slug } from "@/lib/seo";
import { abs } from "@/lib/site";

/*
 * Server actions for claims and owner edits. Nothing here trusts the form: every action reads
 * the signed-in member again, and every owner action checks, on that very request, that the
 * claim is theirs and still approved. Revoking a claim therefore takes effect on the next save.
 */

const text = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const PHONE = /^\+?[0-9 ()./-]{6,30}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function webUrl(v: string): string | null {
  if (!v) return "";
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Change = { field: string; old: unknown; new: unknown };
const show = (v: unknown) => (v === true ? "yes" : v === false ? "no" : v == null || v === "" ? "(empty)" : String(v));
const summaryHtml = (changes: Change[]) =>
  `<ul>${changes.map((c) => `<li><strong>${esc(c.field)}</strong>: ${esc(show(c.old))} → ${esc(show(c.new))}</li>`).join("")}</ul>`;

async function requireMember(returnTo: string): Promise<Member> {
  const m = await currentMember();
  if (!m) redirect(signInPath(returnTo));
  return m;
}

/** The member's approved claim, or a redirect. Re-checked on every owner save. */
async function requireOwner(claimId: string): Promise<{ member: Member; claim: Claim; name: string }> {
  const member = await requireMember(`/my-listings/${claimId}`);
  const claim = await claimById(claimId);
  if (!claim || claim.member !== member.id || claim.status !== "approved" || member.blocked) redirect("/my-listings?error=access");
  const org = await organiserById(claim.organiser);
  return { member, claim, name: org?.name ?? claim.organiser_name };
}

async function logEdit(o: { member: Member; claim: Claim; name: string }, target: string, changes: Change[], camp?: { id: string; title: string; slug?: string }) {
  await live.request(
    createItem("ttc_owner_edits", {
      claim: o.claim.id,
      member: o.member.id,
      member_email: o.member.email,
      organiser: o.claim.organiser,
      organiser_name: o.name,
      target,
      camp_id: camp?.id ?? null,
      camp_title: camp?.title ?? null,
      page_url: camp?.slug ? abs(`/camps/${camp.slug}`) : abs(`/organisers/${o.claim.organiser}`),
      changes,
      summary: summaryHtml(changes),
    }),
  );
}

/** Fresh data and pages after a change: the Directus reads (tag) and the pages that show it. */
function refresh(organiserSlug: string, campSlugs: string[] = []) {
  updateTag("ttc");
  for (const p of ["/", "/calendar", "/map", "/organisers", `/organisers/${organiserSlug}`, ...campSlugs.map((x) => `/camps/${x}`)]) {
    revalidatePath(p);
  }
}

// ---------- claims ----------

export async function submitClaim(organiserSlug: string, fd: FormData): Promise<void> {
  const back = `/claim/${organiserSlug}`;
  const member = await requireMember(back);
  if (member.blocked) redirect(`${back}?error=blocked`);
  const name = (await getKnownNames()).organisers.get(organiserSlug);
  if (!name) redirect("/organisers");

  const relationship = text(fd, "relationship") as Relationship;
  const contact_email = text(fd, "contact_email").toLowerCase();
  const contact_phone = text(fd, "contact_phone", 40);
  const website = webUrl(text(fd, "website", 300));
  const evidence = text(fd, "evidence", 2000);
  if (!(relationship in RELATIONSHIP_LABELS)) redirect(`${back}?error=relationship`);
  if (!EMAIL.test(contact_email)) redirect(`${back}?error=email`);
  if (contact_phone && !PHONE.test(contact_phone)) redirect(`${back}?error=phone`);
  if (website === null) redirect(`${back}?error=website`);
  if (evidence.length < 20) redirect(`${back}?error=evidence`);

  const mine = await claimsByMember(member.id);
  if (mine.some((c) => c.organiser === organiserSlug && (c.status === "pending" || c.status === "approved"))) redirect("/my-listings");
  if (mine.filter((c) => c.status === "pending").length >= MAX_PENDING_CLAIMS) redirect(`${back}?error=limit`);

  await ensureOrganiser(organiserSlug, name);
  await live.request(
    createItem("ttc_claims", {
      status: "pending",
      organiser: organiserSlug,
      organiser_name: name,
      member: member.id,
      member_email: member.email,
      relationship,
      contact_name: text(fd, "contact_name", 120) || member.name || null,
      contact_role: text(fd, "contact_role", 120) || null,
      contact_email,
      contact_phone: contact_phone || null,
      website: website || null,
      evidence,
    }),
  );
  redirect("/my-listings?sent=1");
}

/** A member withdraws a pending claim, or gives up an organiser they manage. */
export async function releaseClaim(claimId: string): Promise<void> {
  const member = await requireMember("/my-listings");
  const claim = await claimById(claimId);
  if (!claim || claim.member !== member.id || (claim.status !== "pending" && claim.status !== "approved")) redirect("/my-listings?error=access");
  const status = claim.status === "approved" ? "released" : "withdrawn";
  await live.request(updateItem("ttc_claims", claimId, { status, released_at: new Date().toISOString() }));
  if (status === "released") {
    await live.request(updateItem("ttc_organisers", claim.organiser, { verified: false, owner: null }));
    refresh(claim.organiser, (await campsOfOrganiser(claim.organiser_name)).map((c) => c.slug));
  }
  redirect(`/my-listings?done=${status}`);
}

/** Admin only: approve or reject a pending claim, or revoke an approved one. */
export async function moderateClaim(claimId: string, fd: FormData): Promise<void> {
  const member = await requireMember("/admin/claims");
  if (!member.admin) redirect("/");
  const claim = await claimById(claimId);
  if (!claim) redirect("/admin/claims?error=missing");
  const decision = text(fd, "decision");
  const note = text(fd, "admin_note", 2000) || null;
  const now = new Date().toISOString();

  if (decision === "approve" && claim.status === "pending") {
    const other = await approvedClaimFor(claim.organiser);
    if (other && other.id !== claim.id) redirect(`/admin/claims?error=taken#c-${claim.id}`);
    await ensureOrganiser(claim.organiser, claim.organiser_name);
    await live.request(updateItem("ttc_claims", claimId, { status: "approved", reviewed_at: now, admin_note: note }));
    await live.request(updateItem("ttc_organisers", claim.organiser, { verified: true, owner: claim.member }));
  } else if (decision === "reject" && claim.status === "pending") {
    await live.request(updateItem("ttc_claims", claimId, { status: "rejected", reviewed_at: now, admin_note: note }));
  } else if (decision === "revoke" && claim.status === "approved") {
    await live.request(updateItem("ttc_claims", claimId, { status: "revoked", reviewed_at: now, admin_note: note ?? claim.admin_note }));
    await live.request(updateItem("ttc_organisers", claim.organiser, { verified: false, owner: null }));
  } else {
    redirect("/admin/claims?error=state");
  }
  refresh(claim.organiser, (await campsOfOrganiser(claim.organiser_name)).map((c) => c.slug));
  redirect(`/admin/claims?done=${decision}`);
}

// ---------- owner edits ----------

const PROFILE_LIMITS: Record<(typeof PROFILE_FIELDS)[number], number> = {
  tagline: 160, description: 4000, website: 300, booking_url: 300, email: 200, phone: 40, city: 120, country: 80,
  founded: 20, coaches: 1000, logo_url: 500, instagram: 300, facebook: 300,
};
const URL_FIELDS = new Set(["website", "booking_url", "logo_url", "instagram", "facebook"]);

export async function saveProfile(claimId: string, fd: FormData): Promise<void> {
  const o = await requireOwner(claimId);
  const back = `/my-listings/${claimId}`;
  const current = await organiserById(o.claim.organiser);
  const next: Record<string, string | null> = {};
  for (const f of PROFILE_FIELDS) {
    let v: string | null = text(fd, f, PROFILE_LIMITS[f]);
    if (URL_FIELDS.has(f)) {
      v = webUrl(v);
      if (v === null) redirect(`${back}?error=url&field=${f}#profile`);
    }
    if (f === "email" && v && !EMAIL.test(v)) redirect(`${back}?error=email#profile`);
    if (f === "phone" && v && !PHONE.test(v)) redirect(`${back}?error=phone#profile`);
    next[f] = v || null;
  }
  const changes: Change[] = PROFILE_FIELDS.filter((f) => (current?.[f] ?? null) !== next[f]).map((f) => ({
    field: f, old: current?.[f] ?? null, new: next[f],
  }));
  if (!changes.length) redirect(`${back}?saved=none#profile`);
  await live.request(updateItem("ttc_organisers", o.claim.organiser, Object.fromEntries(changes.map((c) => [c.field, c.new]))));
  await logEdit(o, "profile", changes);
  refresh(o.claim.organiser);
  redirect(`${back}?saved=profile#profile`);
}

type CampInput = Partial<Record<(typeof CAMP_EDIT_FIELDS)[number], string | boolean | null>>;

/** Reads and checks the camp fields of a form; returns the values or an error code. */
function parseCamp(fd: FormData): { ok: true; v: CampInput } | { ok: false; error: string } {
  const v: CampInput = {
    title: text(fd, "title", 200),
    start: text(fd, "start", 10) || null,
    end: text(fd, "end", 10) || null,
    time: text(fd, "time", 5) || null,
    category: text(fd, "category", 40) || null,
    venue: text(fd, "venue", 200) || null,
    area: text(fd, "area", 120) || null,
    city: text(fd, "city", 120) || null,
    country: text(fd, "country", 80) || null,
    address: text(fd, "address", 300) || null,
    summary: text(fd, "summary", 1500) || null,
    url: text(fd, "url", 500),
    ages: text(fd, "ages", 80) || null,
    level: text(fd, "level", 80) || null,
    price: text(fd, "price", 200) || null,
    residential: fd.get("residential") === "on",
    online: fd.get("online") === "on",
  };
  if (!v.title) return { ok: false, error: "title" };
  if (!v.start || !DAY.test(String(v.start)) || (v.end && !DAY.test(String(v.end)))) return { ok: false, error: "dates" };
  if (!v.end) v.end = v.start;
  if (String(v.end) < String(v.start)) return { ok: false, error: "dates" };
  if (v.time && !TIME.test(String(v.time))) return { ok: false, error: "time" };
  if (v.category && !CATEGORIES.includes(String(v.category))) return { ok: false, error: "category" };
  const u = webUrl(String(v.url));
  if (!u) return { ok: false, error: "url" };
  v.url = u;
  return { ok: true, v };
}

const norm = (k: string, x: unknown) => (x == null || x === "" ? null : k === "start" || k === "end" ? String(x).slice(0, 10) : x);

async function ownedCamp(name: string, campId: string): Promise<OwnerCamp | undefined> {
  return (await campsOfOrganiser(name)).find((c) => c.id === campId);
}

export async function saveCamp(claimId: string, campId: string, fd: FormData): Promise<void> {
  const o = await requireOwner(claimId);
  const back = `/my-listings/${claimId}`;
  const camp = await ownedCamp(o.name, campId);
  if (!camp) redirect(`${back}?error=camp`);
  const p = parseCamp(fd);
  if (!p.ok) redirect(`${back}?error=${p.error}&camp=${encodeURIComponent(campId)}#camp-${campId}`);
  const changes: Change[] = CAMP_EDIT_FIELDS
    .filter((k) => norm(k, camp[k]) !== norm(k, p.v[k]) && !(typeof p.v[k] === "boolean" && Boolean(camp[k]) === p.v[k]))
    .map((k) => ({ field: k, old: norm(k, camp[k]), new: norm(k, p.v[k]) }));
  if (!changes.length) redirect(`${back}?saved=none&camp=${encodeURIComponent(campId)}#camp-${campId}`);
  const ownerFields = [...new Set([...(camp.owner_fields ?? []), ...changes.map((c) => c.field)])];
  await live.request(
    updateItem("ttc_camps", campId, {
      ...Object.fromEntries(changes.map((c) => [c.field, c.new])),
      owner_fields: ownerFields,
      owner_updated_at: new Date().toISOString(),
    }),
  );
  await logEdit(o, "camp", changes, { id: campId, title: String(p.v.title), slug: camp.slug });
  refresh(o.claim.organiser, [camp.slug]);
  redirect(`${back}?saved=camp&camp=${encodeURIComponent(campId)}#camp-${campId}`);
}

/** The same slug rule as scripts/ttc_directus.py camp_slug(): title, year, short hash of the id. */
function campSlug(id: string, title: string, start: string) {
  const year = start.slice(0, 4);
  const full = slug(title);
  let base = (full.length > 60 ? full.slice(0, 60).replace(/-[^-]*$/, "") : full) || "camp";
  if (year && !base.includes(year)) base = `${base}-${year}`;
  return `${base}-${createHash("sha1").update(id).digest("hex").slice(0, 6)}`;
}

export async function addCamp(claimId: string, fd: FormData): Promise<void> {
  const o = await requireOwner(claimId);
  const back = `/my-listings/${claimId}`;
  const p = parseCamp(fd);
  if (!p.ok) redirect(`${back}?error=${p.error}&camp=new#add`);
  const id = `own-${o.claim.organiser.slice(0, 40)}-${randomBytes(3).toString("hex")}`;
  const today = new Date().toISOString().slice(0, 10);
  const fields = Object.fromEntries(Object.entries(p.v).filter(([, x]) => x !== null && x !== ""));
  // ttc_curated_camps keeps it in the feed on every refresh; ttc_camps shows it straight away.
  await live.request(
    createItem("ttc_curated_camps", {
      id, status: "published", checked: today, ...fields, organiser: o.name, source: "owner",
      note: `Added on the site by the organiser's verified owner (${o.member.email}).`,
    }),
  );
  const campSlugValue = campSlug(id, String(p.v.title), String(p.v.start));
  await live.request(
    createItem("ttc_camps", {
      id, status: "published", slug: campSlugValue, ...fields, organiser: o.name, source: "owner", origin: "curated",
      first_seen: today, last_seen: today, owner_fields: Object.keys(fields), owner_updated_at: new Date().toISOString(),
    }),
  );
  await logEdit(o, "new_camp", Object.entries(fields).map(([k, x]) => ({ field: k, old: null, new: x })), {
    id, title: String(p.v.title), slug: campSlugValue,
  });
  refresh(o.claim.organiser, [campSlugValue]);
  redirect(`${back}?saved=added#camps`);
}

/** Takes a camp off the site for good (it's cancelled, a duplicate or not really a camp). */
export async function hideCamp(claimId: string, campId: string, fd: FormData): Promise<void> {
  const o = await requireOwner(claimId);
  const back = `/my-listings/${claimId}`;
  const camp = await ownedCamp(o.name, campId);
  if (!camp) redirect(`${back}?error=camp`);
  const reason = text(fd, "reason", 500) || "Removed by the organiser";
  await live.request(
    createItem("ttc_exclusions", { value: campId, note: `Removed by the organiser's verified owner (${o.member.email}): ${reason}` }),
  ).catch(() => undefined); // already excluded
  await live.request(updateItem("ttc_camps", campId, { status: "hidden", owner_updated_at: new Date().toISOString() }));
  await logEdit(o, "hide_camp", [{ field: "status", old: camp.status, new: "hidden" }, { field: "reason", old: null, new: reason }], {
    id: campId, title: camp.title, slug: camp.slug,
  });
  refresh(o.claim.organiser, [camp.slug]);
  redirect(`${back}?saved=hidden#camps`);
}
