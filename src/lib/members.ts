import "server-only";
import { auth, currentUser } from "@clerk/nextjs/server";
import { createDirectus, createItem, readItem, readItems, rest, staticToken, updateItem } from "@directus/sdk";
import { slug } from "@/lib/seo";

/**
 * Members, claims and owner edits. Everything here reads Directus live (no cache): who may edit
 * what must never come from a cached copy. The public pages keep using the cached client in
 * lib/directus.ts.
 *
 * Members are Clerk accounts, copied into ttc_members on sign-in. They are separate from Directus
 * users and have no access to Directus: every check of who may do what is in this file and in
 * lib/actions.ts, and the site's Directus token is scoped to the ttc_* collections.
 */
const url = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const live = createDirectus<any>(url)
  .with(rest({ onRequest: (o) => ({ ...o, cache: "no-store" }) as RequestInit }))
  .with(staticToken(process.env.DIRECTUS_TOKEN ?? ""));

export type ClaimStatus = "pending" | "approved" | "rejected" | "revoked" | "released" | "withdrawn";
export type Relationship = "owner" | "staff" | "coach" | "agency";

export interface Member {
  id: string;
  email: string;
  name: string;
  blocked: boolean;
  admin: boolean;
}

export interface Claim {
  id: string;
  status: ClaimStatus;
  organiser: string;
  organiser_name: string;
  member: string;
  member_email: string | null;
  relationship: Relationship;
  contact_name: string | null;
  contact_role: string | null;
  contact_email: string;
  contact_phone: string | null;
  website: string | null;
  evidence: string;
  admin_note: string | null;
  reviewed_at: string | null;
  released_at: string | null;
  date_created: string;
}

export interface Organiser {
  id: string;
  name: string;
  status: "published" | "hidden";
  tagline: string | null;
  description: string | null;
  website: string | null;
  booking_url: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  country: string | null;
  founded: string | null;
  coaches: string | null;
  logo_url: string | null;
  instagram: string | null;
  facebook: string | null;
  verified: boolean | null;
  owner: string | null;
}

export const PROFILE_FIELDS = [
  "tagline", "description", "website", "booking_url", "email", "phone", "city", "country", "founded", "coaches",
  "logo_url", "instagram", "facebook",
] as const;

/** Enough for someone who runs a few clubs; a brake on anyone claiming the whole list. */
export const MAX_PENDING_CLAIMS = 5;

export const RELATIONSHIP_LABELS: Record<Relationship, string> = {
  owner: "I own or run it",
  staff: "I work there and look after its camps",
  coach: "I'm a head coach there",
  agency: "I manage its marketing for it",
};

export const STATUS_LABELS: Record<ClaimStatus, string> = {
  pending: "Waiting for review",
  approved: "Approved: you manage this",
  rejected: "Not approved",
  revoked: "Access removed",
  released: "Given up",
  withdrawn: "Withdrawn",
};

export const organiserKey = (name: string) => slug(name);
export const claimPath = (organiserSlug: string) => `/claim/${encodeURIComponent(organiserSlug)}`;
export const signInPath = (returnTo: string) => `/sign-in?redirect_url=${encodeURIComponent(returnTo)}`;

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

/**
 * The signed-in member, or null. Copies the Clerk account into ttc_members (created on the
 * first visit, refreshed at most once an hour), so claims and edits can point at it.
 */
export async function currentMember(): Promise<Member | null> {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await currentUser();
  if (!user) return null;
  const email = (user.primaryEmailAddress?.emailAddress ?? user.emailAddresses[0]?.emailAddress ?? "").toLowerCase();
  const verifiedEmails = user.emailAddresses
    .filter((e) => e.verification?.status === "verified")
    .map((e) => e.emailAddress.toLowerCase());
  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const row = (await live.request(readItem("ttc_members", userId)).catch(() => null)) as
    | { status?: string; last_seen?: string | null }
    | null;
  const now = new Date();
  const data = { email, first_name: user.firstName ?? null, last_name: user.lastName ?? null, image_url: user.imageUrl ?? null, last_seen: now.toISOString() };
  try {
    if (!row) await live.request(createItem("ttc_members", { id: userId, status: "active", ...data }));
    else if (!row.last_seen || now.getTime() - new Date(row.last_seen).getTime() > 3600_000) {
      await live.request(updateItem("ttc_members", userId, data));
    }
  } catch (e) {
    console.error("Couldn't save the member in Directus", e);
  }
  const admins = adminEmails();
  return {
    id: userId,
    email,
    name,
    blocked: row?.status === "blocked",
    // Only an address the member has verified with Clerk counts for admin rights.
    admin: admins.length > 0 && verifiedEmails.some((e) => admins.includes(e)),
  };
}

const CLAIM_FIELDS = ["*"];

export async function claimsByMember(memberId: string): Promise<Claim[]> {
  return (await live.request(
    readItems("ttc_claims", { fields: CLAIM_FIELDS, filter: { member: { _eq: memberId } }, sort: ["-date_created"], limit: -1 }),
  )) as Claim[];
}

export async function claimById(id: string): Promise<Claim | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return ((await live.request(readItem("ttc_claims", id)).catch(() => null)) as Claim | null) ?? null;
}

export async function claimsByStatus(status: ClaimStatus[], limit = -1): Promise<Claim[]> {
  return (await live.request(
    readItems("ttc_claims", { fields: CLAIM_FIELDS, filter: { status: { _in: status } }, sort: ["date_created"], limit }),
  )) as Claim[];
}

/** The approved claim on an organiser, if any: only one member manages an organiser at a time. */
export async function approvedClaimFor(organiserSlug: string): Promise<Claim | null> {
  const rows = (await live.request(
    readItems("ttc_claims", { fields: CLAIM_FIELDS, filter: { organiser: { _eq: organiserSlug }, status: { _eq: "approved" } }, limit: 1 }),
  )) as Claim[];
  return rows[0] ?? null;
}

export async function organiserById(id: string): Promise<Organiser | null> {
  return ((await live.request(readItem("ttc_organisers", id)).catch(() => null)) as Organiser | null) ?? null;
}

/** Makes sure an organiser has a profile row (claims point at it). */
export async function ensureOrganiser(id: string, name: string): Promise<void> {
  if (await organiserById(id)) return;
  await live.request(createItem("ttc_organisers", { id, name, status: "published", verified: false }));
}

export interface OwnerCamp {
  id: string;
  slug: string;
  status: string;
  title: string;
  start: string | null;
  end: string | null;
  time: string | null;
  category: string | null;
  venue: string | null;
  area: string | null;
  city: string | null;
  country: string | null;
  address: string | null;
  online: boolean | null;
  residential: boolean | null;
  summary: string | null;
  url: string | null;
  ages: string | null;
  level: string | null;
  price: string | null;
  organiser: string | null;
  owner_fields: string[] | null;
}

export const CAMP_EDIT_FIELDS = [
  "title", "start", "end", "time", "category", "venue", "area", "city", "country", "address", "summary", "url",
  "ages", "level", "price", "residential", "online",
] as const;

/** Every upcoming or live camp of one organiser (by its exact name), for its owner to manage. */
export async function campsOfOrganiser(name: string): Promise<OwnerCamp[]> {
  return (await live.request(
    readItems("ttc_camps", {
      fields: ["id", "slug", "status", "organiser", "owner_fields", ...CAMP_EDIT_FIELDS],
      filter: { organiser: { _eq: name }, status: { _eq: "published" } },
      sort: ["start", "title"],
      limit: -1,
    }),
  )) as OwnerCamp[];
}
