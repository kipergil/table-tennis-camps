/**
 * Idempotently creates every Directus collection Table Tennis Camps needs, all nested
 * under the "tt-camps" folder (collections prefixed ttc_) so they stay apart from the
 * other apps on this shared instance, plus two scoped service accounts:
 *
 *   - "TT Camps Site"    read-only, used by the Next.js site (Vercel)
 *   - "TT Camps Service" read/write on ttc_* only, for jobs that shouldn't use an admin token
 *
 * Safe to re-run: creates what's missing, updates field `meta` on what exists,
 * never changes column types or data, and never touches other collections.
 * Tokens for the service users are only set when SET_SERVICE_TOKENS_FILE is
 * given (they are written to that file, never printed).
 *
 * Usage: DIRECTUS_URL=... DIRECTUS_TOKEN=<admin> pnpm directus:apply-schema
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import {
  createCollection,
  createDirectus,
  createField,
  createPermission,
  createPolicy,
  createRole,
  createRelation,
  createUser,
  readCollections,
  readFieldsByCollection,
  readPermissions,
  readPolicies,
  readRelations,
  readRoles,
  readUsers,
  rest,
  staticToken,
  updateCollection,
  updateField,
  updateUser,
} from "@directus/sdk";
import type { DirectusField, NestedPartial } from "@directus/sdk";

const GROUP = "tt-camps";
const GROUP_NOTE = "Table Tennis Camps: the camps feed, hand-checked camps, exclusions, geocode cache and site pages";

const url = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const token = process.env.DIRECTUS_TOKEN;
if (!token) throw new Error("DIRECTUS_TOKEN (an admin token) must be set.");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const directus = createDirectus<any>(url).with(rest()).with(staticToken(token));

type FieldDef = NestedPartial<DirectusField>;
type Choice = { text: string; value: string };
interface Opts {
  required?: boolean;
  note?: string;
  choices?: Choice[];
  tags?: boolean;
  unique?: boolean;
  default?: unknown;
  special?: string[];
  hidden?: boolean;
  readonly?: boolean;
  width?: "half" | "full";
}

function field(name: string, type: string, o: Opts = {}): FieldDef {
  let iface = "input";
  const options: Record<string, unknown> = {};
  if (o.choices) {
    iface = "select-dropdown";
    options.choices = o.choices;
  } else if (o.tags) iface = "tags";
  else if (type === "text") iface = "input-multiline";
  else if (type === "boolean") iface = "boolean";
  else if (type === "date" || type === "timestamp") iface = "datetime";
  else if (type === "json") iface = "input-code";
  return {
    field: name,
    type,
    meta: {
      note: o.note ?? null,
      required: o.required ?? false,
      interface: iface,
      ...(Object.keys(options).length ? { options } : {}),
      ...(o.special ? { special: o.special } : {}),
      hidden: o.hidden ?? false,
      readonly: o.readonly ?? false,
      width: o.width ?? "full",
    },
    schema: {
      is_nullable: !o.required,
      ...(o.unique ? { is_unique: true } : {}),
      ...(o.default !== undefined ? { default_value: o.default } : {}),
    },
  };
}

const stringPk = (name: string, note: string): FieldDef => ({
  field: name,
  type: "string",
  meta: { interface: "input", note, readonly: false },
  schema: { is_primary_key: true, has_auto_increment: false, is_nullable: false },
});
const intPk = (): FieldDef => ({
  field: "id",
  type: "integer",
  meta: { interface: "input", readonly: true, hidden: true },
  schema: { is_primary_key: true, has_auto_increment: true },
});
const uuidPk = (): FieldDef => ({
  field: "id",
  type: "uuid",
  meta: { interface: "input", readonly: true, hidden: true, special: ["uuid"] },
  schema: { is_primary_key: true, is_nullable: false },
});
const updatedAt = (): FieldDef => field("date_updated", "timestamp", { special: ["date-updated"], readonly: true, hidden: true });

const choices = (...v: string[]): Choice[] => v.map((x) => ({ text: x[0]!.toUpperCase() + x.slice(1), value: x }));
const CATEGORIES = ["Holiday camp", "Adult & club camp", "High-performance camp", "Residential camp", "Skills clinic"]
  .map((c) => ({ text: c, value: c }));
const ORIGINS = [
  "cookeanddeaton", "lodziak", "borussia", "ttamerica", "mdttc", "paddlepalace", "ttcampshungary",
  "rfetm", "bordtennisdanmark", "nordic", "butterfly", "topspeed", "zugbruecke", "curated",
].map((v) => ({ text: v, value: v }));

// Fields every camp-shaped collection shares (the feed and the hand-curated input).
const campFields = (): FieldDef[] => [
  field("title", "string", { required: true }),
  field("start", "date", { note: "First day (YYYY-MM-DD)", width: "half" }),
  field("end", "date", { note: "Last day; same as start for one-day camps", width: "half" }),
  field("time", "string", { note: "Start time, HH:MM (local to the venue)", width: "half" }),
  field("category", "string", { choices: CATEGORIES, width: "half" }),
  field("organiser", "string", { width: "half" }),
  field("venue", "string", { width: "half" }),
  field("area", "string", { note: "Town, region", width: "half" }),
  field("city", "string", { note: "For the city filter", width: "half" }),
  field("country", "string", { width: "half" }),
  field("address", "string", { note: "Street address with postcode" }),
  field("online", "boolean", { default: false, width: "half" }),
  field("residential", "boolean", { default: false, note: "Overnight stay included or available", width: "half" }),
  field("summary", "text"),
  field("url", "text", { note: "The most specific organiser or booking page" }),
  field("ages", "string", { width: "half" }),
  field("level", "string", { width: "half" }),
  field("price", "string", { width: "half" }),
  field("source", "string", { width: "half" }),
  field("lat", "float", { width: "half" }),
  field("lng", "float", { width: "half" }),
];

interface CollectionDef {
  collection: string;
  note: string;
  icon: string;
  singleton?: boolean;
  archive?: { field: string; value: string; unarchive: string };
  sort?: string;
  template?: string;
  fields: FieldDef[];
}

const COLLECTIONS: CollectionDef[] = [
  {
    collection: "ttc_camps",
    note: "The published feed: every camp the site has ever listed. Ended camps are archived, never deleted, so their pages and sitemap entries stay. Written by scripts/update_events.py; edit ttc_curated_camps for hand-kept camps.",
    icon: "sports_tennis",
    archive: { field: "status", value: "archived", unarchive: "published" },
    template: "{{title}} · {{start}}",
    fields: [
      stringPk("id", "Stable id from the source, e.g. bor-tts-…, tl-…, cd-…, or the curated id"),
      field("status", "string", {
        required: true,
        default: "published",
        choices: [
          { text: "Published (listed)", value: "published" },
          { text: "Archived (ended: page kept, not listed)", value: "archived" },
          { text: "Hidden (page and listing off)", value: "hidden" },
        ],
        width: "half",
      }),
      field("slug", "string", { unique: true, note: "URL: /camps/<slug>. Set once, never changed.", width: "half" }),
      ...campFields(),
      field("origin", "string", { choices: ORIGINS, width: "half" }),
      field("first_seen", "date", { width: "half", readonly: true }),
      field("last_seen", "date", { width: "half", readonly: true, note: "Last day a source still listed it" }),
      field("archived_at", "timestamp", { width: "half", readonly: true }),
      field("owner_fields", "json", { tags: true, note: "Fields the organiser's verified owner changed on the site. The refresh job keeps these values and doesn't overwrite them." }),
      field("owner_updated_at", "timestamp", { width: "half", readonly: true, note: "Last change by the organiser's owner" }),
      updatedAt(),
    ],
  },
  {
    collection: "ttc_curated_camps",
    note: "Hand-checked camps from sources the scraper can't read (REFRESH.md step 3). scripts/update_events.py merges these into ttc_camps; hand-checked details win over scraped duplicates.",
    icon: "edit_calendar",
    archive: { field: "status", value: "draft", unarchive: "published" },
    template: "{{title}} · {{start}}",
    fields: [
      stringPk("id", "Short unique id, e.g. cur-hitta-pro-winter-2026"),
      field("status", "string", { required: true, default: "published", choices: choices("published", "draft"), width: "half" }),
      field("checked", "date", { note: "Date last checked against the organiser's page", width: "half" }),
      ...campFields(),
      field("note", "text", { note: "Internal note, not shown on the site" }),
      updatedAt(),
    ],
  },
  {
    collection: "ttc_exclusions",
    note: "Scraped camps that aren't really camps (or are fully booked/members-only): a camp id or its URL. The job skips these.",
    icon: "block",
    template: "{{value}}",
    fields: [stringPk("value", "Camp id or URL"), field("note", "text"), updatedAt()],
  },
  {
    collection: "ttc_geocache",
    note: "Verified coordinates and city names already looked up (postcodes.io and OpenStreetMap), so venues aren't geocoded twice.",
    icon: "place",
    template: "{{key}}",
    fields: [
      stringPk("key", "pc:<postcode>, q:<country>:<query> or rev:<lat>,<lng>"),
      field("lat", "float", { width: "half" }),
      field("lng", "float", { width: "half" }),
      field("city", "string", { note: "For rev: keys", width: "half" }),
      field("checked", "date", { width: "half" }),
    ],
  },
  {
    collection: "ttc_pages",
    note: "Editable site pages (About) and guide articles. The body is HTML. Guides go live when set to published.",
    icon: "article",
    archive: { field: "status", value: "draft", unarchive: "published" },
    template: "{{title}}",
    fields: [
      stringPk("slug", "URL path, e.g. about"),
      field("status", "string", { required: true, default: "published", choices: choices("published", "draft"), width: "half" }),
      field("title", "string", { required: true, width: "half" }),
      field("kind", "string", { default: "page", choices: choices("page", "guide"), width: "half", note: "page: a fixed page such as About. guide: listed under /guides" }),
      field("published_on", "date", { width: "half", note: "Guides: the date shown on the article" }),
      field("description", "text", { note: "Meta description for search results (about 150 characters)" }),
      { ...field("body", "text"), meta: { interface: "input-rich-text-html", note: "Page content" } },
      field("lang", "string", { default: "en", choices: choices("en", "de"), width: "half", note: "Language of the text: en (English) or de (German)" }),
      field("related", "json", {
        note: 'Guides: which upcoming camps to list under the article, e.g. {"countries":["Germany"],"categories":["Holiday camp"],"from":"2027-06-01","to":"2027-08-31","who":"kids"}',
      }),
      updatedAt(),
    ],
  },
  {
    collection: "ttc_submissions",
    note: "Camps sent in through the site's \"List your camp\" form. Check each one against its public page, then set approved or rejected; the Friday refresh adds approved camps.",
    icon: "inbox",
    archive: { field: "status", value: "rejected", unarchive: "pending" },
    template: "{{camp_title}} ({{organiser}})",
    fields: [
      intPk(),
      field("status", "string", { required: true, default: "pending", choices: choices("pending", "approved", "added", "rejected"), width: "half",
        note: "pending: new. approved: checked, the Friday refresh will add it. added: now a listed camp. rejected: not listed" }),
      field("date_created", "timestamp", { special: ["date-created"], readonly: true, width: "half" }),
      field("camp_title", "string", { required: true }),
      field("organiser", "string", { required: true, width: "half" }),
      field("url", "string", { required: true, width: "half", note: "The public page with the camp's details and booking" }),
      field("start", "date", { width: "half" }),
      field("end", "date", { width: "half" }),
      field("city", "string", { width: "half" }),
      field("country", "string", { width: "half" }),
      field("venue", "string" ),
      field("ages", "string", { width: "half" }),
      field("level", "string", { width: "half" }),
      field("price", "string", { width: "half" }),
      field("residential", "boolean", { width: "half", default: false }),
      field("notes", "text", { note: "Anything else the organiser told us" }),
      field("contact_name", "string", { width: "half" }),
      field("contact_email", "string", { required: true, width: "half", note: "Only for questions about this camp. Never shown on the site" }),
      field("review_note", "text", { note: "Your note: why it was rejected, or what was checked" }),
    ],
  },
  {
    collection: "ttc_instagram_posts",
    note: "Camps already posted to Instagram, written by .github/workflows/instagram.yml. Keeps a camp from being posted twice and paces the account.",
    icon: "photo_camera",
    template: "{{camp_id}}",
    fields: [
      intPk(),
      field("camp_id", "string", { required: true, unique: true, width: "half", note: "ttc_camps id" }),
      field("posted_at", "timestamp", { width: "half" }),
      field("series", "string", { width: "half", note: "Organiser and title, so a course that repeats every week is posted only now and then" }),
      field("organiser", "string", { width: "half" }),
      field("design", "string", { width: "half" }),
      field("slides", "integer", { width: "half" }),
      field("media_id", "string", { width: "half" }),
      field("permalink", "string", { width: "half" }),
      field("location", "string", { width: "half", note: "tagged, refused (the Page ID in instagram/locations.json was rejected) or empty" }),
    ],
  },
  {
    collection: "ttc_leads",
    note: "Sponsorship leads: camp organisers to contact about featured listings and other formats (see /advertise). Contacts come only from the organiser's own public pages (source_url), or from the site's enquiry form. Use the flow \"Draft outreach email\" to fill a template for selected leads, send it from your own inbox, then run \"Mark outreach sent\".",
    icon: "campaign",
    archive: { field: "status", value: "lost", unarchive: "new" },
    sort: "priority",
    template: "{{organiser}} · {{status}}",
    fields: [
      intPk(),
      field("status", "string", { required: true, default: "new", width: "half",
        choices: choices("new", "researching", "ready", "drafted", "contacted", "follow_up", "replied", "interested", "won", "lost", "do_not_contact"),
        note: "new → ready (contact found) → drafted → contacted → follow_up / replied → interested → won or lost. do_not_contact: never email again" }),
      field("priority", "integer", { width: "half", default: 3, note: "1 = contact first … 5 = later" }),
      field("organiser", "string", { required: true, width: "half", note: "As named on the site" }),
      field("organiser_slug", "string", { width: "half", note: "Their page on the site: /organisers/<slug>" }),
      field("website", "string", { width: "half" }),
      field("country", "string", { width: "half" }),
      field("city", "string", { width: "half" }),
      field("language", "string", { width: "half", default: "en", choices: choices("en", "de", "es", "da", "sv", "hu", "fr"), note: "Language to write in" }),
      field("contact_name", "string", { width: "half", note: "Only a name the organiser publishes as a contact" }),
      field("contact_role", "string", { width: "half" }),
      field("email", "string", { width: "half", note: "Business address published on their own site" }),
      field("phone", "string", { width: "half" }),
      field("contact_page_url", "string", { width: "half", note: "Their contact form, if there's no email" }),
      field("source_url", "string", { width: "half", note: "Page the contact details were taken from" }),
      field("source", "string", { width: "half", default: "site_organiser", choices: choices("site_organiser", "enquiry_form", "manual") }),
      field("camps_listed", "integer", { width: "half", note: "Upcoming camps on the site when the lead was made" }),
      field("camp_example", "string", { width: "half", note: "One upcoming camp's title, for the email" }),
      field("camp_example_url", "string", { width: "half", note: "Its page on the site" }),
      field("interest", "json", { tags: true, note: "Formats they asked about or that suit them (featured, spotlight, takeover, instagram, offer, verified, enquiries…)" }),
      field("message", "text", { note: "What they wrote in the enquiry form" }),
      field("notes", "text", { note: "Your notes" }),
      field("last_contacted_at", "timestamp", { width: "half" }),
      field("next_follow_up", "date", { width: "half" }),
      field("email_subject_draft", "string", { note: "Filled by the \"Draft outreach email\" flow" }),
      field("email_body_draft", "text", { note: "Filled by the flow. Copy it, or use the mailto link" }),
      field("mailto_link", "text", { note: "Opens the draft in your own email app" }),
      field("last_template", "string", { width: "half" }),
      field("date_created", "timestamp", { special: ["date-created"], readonly: true, width: "half" }),
      updatedAt(),
      { field: "activity", type: "alias", meta: { special: ["o2m"], interface: "list-o2m", options: { template: "{{type}} · {{date_created}} · {{subject}}", enableCreate: true, enableSelect: false }, note: "History: drafts, sends, replies, notes", width: "full" } },
    ],
  },
  {
    collection: "ttc_email_templates",
    note: "Outreach email templates for ttc_leads. Placeholders in single braces: {contact_name} {greeting} {organiser} {camps_listed} {camp_example} {camp_example_url} {organiser_page_url} {country} {advertise_url} {personal_note} {sender_name}. Empty placeholders are dropped with their line.",
    icon: "mail",
    sort: "sort",
    template: "{{name}} ({{language}})",
    fields: [
      stringPk("key", "Short id, e.g. first_contact_en"),
      field("status", "string", { required: true, default: "active", width: "half", choices: choices("active", "draft", "retired") }),
      field("sort", "integer", { hidden: true }),
      field("name", "string", { required: true, width: "half" }),
      field("purpose", "string", { width: "half", choices: choices("first_contact", "follow_up", "offer", "enquiry_reply", "welcome") }),
      field("language", "string", { width: "half", default: "en", choices: choices("en", "de", "es", "da", "sv", "hu", "fr") }),
      field("subject", "string", { required: true }),
      field("body", "text", { required: true, note: "Plain text. Keep it short: no attachments, no tracking" }),
      field("follow_up_days", "integer", { width: "half", note: "Days until next_follow_up when sent with this template" }),
      updatedAt(),
    ],
  },
  {
    collection: "ttc_lead_activity",
    note: "History for each lead: drafts made, emails marked sent, replies and notes. Written by the outreach flows; add replies and notes by hand.",
    icon: "history",
    template: "{{type}} · {{lead}}",
    fields: [
      intPk(),
      { ...field("lead", "integer", { required: true, width: "half", note: "The lead this belongs to" }), meta: { ...field("lead", "integer", { required: true, width: "half" }).meta, interface: "select-dropdown-m2o", display: "related-values", display_options: { template: "{{organiser}}" }, options: { template: "{{organiser}}" } } },
      field("type", "string", { required: true, width: "half", choices: choices("drafted", "sent", "reply", "call", "note", "status") }),
      field("template", "string", { width: "half" }),
      field("subject", "string"),
      field("body", "text"),
      field("date_created", "timestamp", { special: ["date-created"], readonly: true, width: "half" }),
    ],
  },
  {
    collection: "ttc_members",
    note: "Site members: a copy of each Clerk account (separate from Directus users), made when someone signs in on the site. Claims and owner edits point here.",
    icon: "group",
    template: "{{email}}",
    fields: [
      stringPk("id", "Clerk user id (user_...)"),
      field("email", "string", { required: true, width: "half" }),
      field("first_name", "string", { width: "half" }),
      field("last_name", "string", { width: "half" }),
      field("image_url", "string", { width: "half" }),
      field("status", "string", { width: "half", default: "active", choices: choices("active", "blocked"), note: "blocked: can sign in but can't claim or edit" }),
      field("last_seen", "timestamp", { width: "half", readonly: true }),
      field("date_created", "timestamp", { special: ["date-created"], readonly: true, width: "half" }),
      updatedAt(),
    ],
  },
  {
    collection: "ttc_organisers",
    note: "Organiser profiles shown on /organisers/<slug>. One row per organiser that has been claimed or given a profile. The id is the slug in the URL. An approved owner edits this on the site under My listings.",
    icon: "storefront",
    template: "{{name}}",
    fields: [
      stringPk("id", "The organiser's slug, as in /organisers/<slug>"),
      field("name", "string", { required: true, width: "half", note: "Exactly as on its camps (the organiser field)" }),
      field("status", "string", { required: true, default: "published", width: "half", choices: choices("published", "hidden"), note: "hidden: profile text not shown (camps still are)" }),
      field("tagline", "string", { note: "One line under the name" }),
      field("description", "text", { note: "About the organiser, plain text, a few paragraphs" }),
      field("website", "string", { width: "half" }),
      field("booking_url", "string", { width: "half", note: "Where people book or ask about camps" }),
      field("email", "string", { width: "half", note: "Public contact email (shown on the page)" }),
      field("phone", "string", { width: "half", note: "Public phone (shown on the page)" }),
      field("city", "string", { width: "half" }),
      field("country", "string", { width: "half" }),
      field("founded", "string", { width: "half" }),
      field("coaches", "text", { note: "Head coaches, one per line" }),
      field("logo_url", "string", { width: "half", note: "https link to a logo image" }),
      field("instagram", "string", { width: "half" }),
      field("facebook", "string", { width: "half" }),
      field("verified", "boolean", { default: false, width: "half", note: "Shown as Verified organiser: set when a claim is approved" }),
      field("owner", "string", { width: "half", note: "ttc_members id of the approved owner" }),
      field("date_created", "timestamp", { special: ["date-created"], readonly: true, width: "half" }),
      updatedAt(),
    ],
  },
  {
    collection: "ttc_claims",
    note: "Requests to manage an organiser and its camps. Review them on the site at /admin/claims (or here). approved = the member can edit the organiser profile and its camps; set to revoked to take that away.",
    icon: "verified_user",
    archive: { field: "status", value: "withdrawn", unarchive: "pending" },
    template: "{{organiser_name}} · {{status}}",
    fields: [
      uuidPk(),
      field("status", "string", { required: true, default: "pending", width: "half",
        choices: choices("pending", "approved", "rejected", "revoked", "released", "withdrawn"),
        note: "pending → approved or rejected. revoked: you took access away. released: the owner gave it up. withdrawn: cancelled before review" }),
      field("organiser", "string", { required: true, width: "half", note: "Organiser slug (ttc_organisers id)" }),
      field("organiser_name", "string", { width: "half" }),
      field("member", "string", { required: true, width: "half", note: "ttc_members id (Clerk user id)" }),
      field("member_email", "string", { width: "half", note: "The email the member signed in with" }),
      field("relationship", "string", { required: true, width: "half", choices: choices("owner", "staff", "coach", "agency") }),
      field("contact_name", "string", { width: "half" }),
      field("contact_role", "string", { width: "half" }),
      field("contact_email", "string", { required: true, width: "half" }),
      field("contact_phone", "string", { width: "half" }),
      field("website", "string", { width: "half", note: "Their official site, to check the email domain against" }),
      field("evidence", "text", { required: true, note: "How we can confirm they run it" }),
      field("admin_note", "text", { note: "Your note. The reason is emailed to the member if the claim is rejected" }),
      field("reviewed_at", "timestamp", { width: "half", readonly: true }),
      field("released_at", "timestamp", { width: "half", readonly: true }),
      field("date_created", "timestamp", { special: ["date-created"], readonly: true, width: "half" }),
      updatedAt(),
    ],
  },
  {
    collection: "ttc_owner_edits",
    note: "Every change an approved owner saved on the site, old → new. Written by the site; a flow emails each one to the admin.",
    icon: "history_edu",
    template: "{{organiser_name}} · {{target}} · {{date_created}}",
    fields: [
      intPk(),
      field("claim", "string", { required: true, width: "half", note: "ttc_claims id that allowed the change" }),
      field("member", "string", { required: true, width: "half" }),
      field("member_email", "string", { width: "half" }),
      field("organiser", "string", { required: true, width: "half" }),
      field("organiser_name", "string", { width: "half" }),
      field("target", "string", { required: true, width: "half", choices: choices("profile", "camp", "new_camp", "hide_camp") }),
      field("camp_id", "string", { width: "half" }),
      field("camp_title", "string", { width: "half" }),
      field("page_url", "string", { width: "half" }),
      field("changes", "json", { note: "[{field, old, new}]" }),
      { ...field("summary", "text", { note: "What changed, as HTML" }), meta: { ...field("summary", "text").meta, interface: "input-rich-text-html" } },
      field("date_created", "timestamp", { special: ["date-created"], readonly: true, width: "half" }),
    ],
  },
  {
    collection: "ttc_settings",
    note: "One row of site-wide values written by the refresh job.",
    icon: "settings",
    singleton: true,
    fields: [
      intPk(),
      field("feed_updated", "timestamp", { note: "When the refresh job last updated the feed" }),
      field("feed_count", "integer"),
    ],
  },
];

async function ensureCollections() {
  const existing = new Map((await directus.request(readCollections())).map((c: { collection: string }) => [c.collection, c]));
  if (!existing.has(GROUP)) {
    await directus.request(createCollection({ collection: GROUP, meta: { note: GROUP_NOTE, icon: "sports_tennis", collapse: "open" }, schema: null } as never));
    console.log(`created folder ${GROUP}`);
  }
  for (const [i, def] of COLLECTIONS.entries()) {
    const meta = {
      group: GROUP,
      sort: i + 1,
      note: def.note,
      icon: def.icon,
      singleton: def.singleton ?? false,
      display_template: def.template ?? null,
      sort_field: def.sort ?? null,
      archive_field: def.archive?.field ?? null,
      archive_value: def.archive?.value ?? null,
      unarchive_value: def.archive?.unarchive ?? null,
      archive_app_filter: Boolean(def.archive),
    };
    if (!existing.has(def.collection)) {
      await directus.request(createCollection({ collection: def.collection, meta, schema: {}, fields: def.fields } as never));
      console.log(`created ${def.collection}`);
      continue;
    }
    await directus.request(updateCollection(def.collection, { meta } as never));
    const have = new Map(
      (await directus.request(readFieldsByCollection(def.collection))).map((f: { field: string }) => [f.field, f]),
    );
    for (const f of def.fields) {
      if (!have.has(f.field!)) {
        await directus.request(createField(def.collection, f as never));
        console.log(`  + ${def.collection}.${f.field}`);
      } else {
        await directus.request(updateField(def.collection, f.field!, { meta: f.meta } as never));
      }
    }
    console.log(`updated ${def.collection}`);
  }
}

const SITE_READ = ["ttc_camps", "ttc_pages", "ttc_settings", "ttc_organisers"];
const ALL = COLLECTIONS.map((c) => c.collection);

interface Account {
  name: string;
  email: string;
  icon: string;
  perms: { collection: string; action: "create" | "read" | "update" | "delete"; fields?: string[]; presets?: Record<string, unknown> }[];
  tokenKey: string;
}
const ACCOUNTS: Account[] = [
  {
    name: "TT Camps Site",
    email: "site@table-tennis-camps.dev",
    icon: "public",
    tokenKey: "SITE_TOKEN",
    perms: [
      ...SITE_READ.map((collection) => ({ collection, action: "read" as const })),
      // the "List your camp" form: the site may only add new submissions, always as pending, and can't read them back
      {
        collection: "ttc_submissions", action: "create" as const, presets: { status: "pending" },
        fields: ["camp_title", "organiser", "url", "start", "end", "city", "country", "venue", "ages", "level", "price", "residential", "notes", "contact_name", "contact_email"],
      },
      // the /advertise enquiry form: create only, always as a new enquiry, never read back
      {
        collection: "ttc_leads", action: "create" as const, presets: { status: "new", source: "enquiry_form", priority: 1 },
        fields: ["organiser", "website", "contact_name", "contact_role", "email", "phone", "country", "interest", "message"],
      },
      // members and claims (Clerk sign-in on the site): every check of who may do what is in the site's server code
      ...(["create", "read", "update"] as const).flatMap((action) =>
        ["ttc_members", "ttc_claims", "ttc_organisers", "ttc_curated_camps"].map((collection) => ({ collection, action })),
      ),
      { collection: "ttc_owner_edits", action: "create" as const },
      { collection: "ttc_owner_edits", action: "read" as const },
      { collection: "ttc_exclusions", action: "create" as const },
      { collection: "ttc_exclusions", action: "read" as const },
      // owners change their own camps; the site limits which camps and fields
      {
        collection: "ttc_camps", action: "update" as const,
        fields: ["title", "start", "end", "time", "category", "venue", "area", "city", "country", "address", "online", "residential",
          "summary", "url", "ages", "level", "price", "status", "owner_fields", "owner_updated_at"],
      },
      {
        collection: "ttc_camps", action: "create" as const,
      },
    ],
  },
  {
    name: "TT Camps Service",
    email: "service@table-tennis-camps.dev",
    icon: "smart_toy",
    tokenKey: "SERVICE_TOKEN",
    perms: ALL.flatMap((collection): Account["perms"] => [
      ...(["create", "read", "update"] as const).map((action) => ({ collection, action })),
      // Camps are never deleted (archived instead); the other lists can be pruned.
      ...(collection === "ttc_camps" ? [] : [{ collection, action: "delete" as const }]),
    ]),
  },
];

async function ensureAccounts(tokenFile?: string) {
  const tokens: Record<string, string> = {};
  for (const acc of ACCOUNTS) {
    let [policy] = await directus.request(readPolicies({ filter: { name: { _eq: acc.name } }, fields: ["id"] }));
    if (!policy) {
      policy = await directus.request(
        createPolicy({ name: acc.name, icon: acc.icon, admin_access: false, app_access: false, description: `Scoped to the ${GROUP} collections only.` } as never),
      );
      console.log(`created policy ${acc.name}`);
    }
    const have = await directus.request(
      readPermissions({ filter: { policy: { _eq: policy.id } }, fields: ["collection", "action"], limit: -1 }),
    );
    const key = (p: { collection: string; action: string }) => `${p.collection}:${p.action}`;
    const haveKeys = new Set(have.map(key));
    for (const p of acc.perms) {
      if (haveKeys.has(key(p))) continue;
      await directus.request(createPermission({ policy: policy.id, collection: p.collection, action: p.action, fields: p.fields ?? ["*"], permissions: {}, validation: {}, presets: p.presets ?? null } as never));
      console.log(`  + ${acc.name}: ${p.action} ${p.collection}`);
    }
    let [role] = await directus.request(readRoles({ filter: { name: { _eq: acc.name } }, fields: ["id"] }));
    if (!role) {
      role = await directus.request(createRole({ name: acc.name, icon: acc.icon, policies: { create: [{ policy: policy.id }] } } as never));
      console.log(`created role ${acc.name}`);
    }
    let [user] = await directus.request(readUsers({ filter: { email: { _eq: acc.email } }, fields: ["id"] }));
    if (!user) {
      user = await directus.request(createUser({ email: acc.email, first_name: acc.name, role: role.id, status: "active" } as never));
      console.log(`created user ${acc.email}`);
    }
    if (tokenFile) {
      const t = randomBytes(32).toString("base64url");
      await directus.request(updateUser(user.id, { token: t } as never));
      tokens[acc.tokenKey] = t;
    }
  }
  if (tokenFile) {
    writeFileSync(tokenFile, Object.entries(tokens).map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });
    console.log(`service tokens written to ${tokenFile}`);
  }
}

/** Links each activity row to its lead (and the o2m "activity" list on the lead). */
async function ensureRelations() {
  const have = await directus.request(readRelations());
  const exists = have.some((r: { collection: string; field: string }) => r.collection === "ttc_lead_activity" && r.field === "lead");
  if (exists) return;
  await directus.request(createRelation({
    collection: "ttc_lead_activity", field: "lead", related_collection: "ttc_leads",
    meta: { one_field: "activity", sort_field: null, one_deselect_action: "delete" },
    schema: { on_delete: "CASCADE" },
  } as never));
  console.log("created relation ttc_lead_activity.lead → ttc_leads");
}

async function main() {
  await ensureCollections();
  await ensureRelations();
  await ensureAccounts(process.env.SET_SERVICE_TOKENS_FILE);
  console.log("done");
}
main().catch((e) => {
  console.error(e?.errors ?? e);
  process.exit(1);
});
