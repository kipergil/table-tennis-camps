# Table Tennis Camps

The weekly feed of table tennis camps around the world, for every age and level:
holiday camps, adult and club camps, high-performance camps, residential camps and
skills clinics. Free, no accounts, refreshed every Friday. Every listing links to
a public organiser or booking page.

Live at https://www.tabletenniscamps.com, deployed on Vercel from `main`.

## How it fits together

```
scrapers + hand-checked camps ──> scripts/update_events.py ──> Directus (tt-camps folder)
                                                                    │
                       Next.js 16 on Vercel  <── read-only token ───┘  (pages refresh every 15 min)
```

- **Data**: Directus at https://directus-kips-u25134.vm.elestio.app, folder **tt-camps**,
  collections prefixed `ttc_`. Nothing else in that Directus instance is touched.
- **Site**: Next.js 16 (App Router, React 19). Every page is rendered on the server
  with full metadata, JSON-LD and Open Graph tags, and regenerated from Directus every
  15 minutes (ISR), so new camps go live without a deploy. The interactive list,
  calendar, map and filters are the original plain-JS scripts in `public/js/`, which
  take over after the server-rendered list loads.
- **Refresh**: a scheduled Claude task runs `REFRESH.md` every Friday at 07:13
  Europe/London. It writes to Directus only; nothing is committed to git.

## Directus collections (folder `tt-camps`)

| Collection | What it holds |
| --- | --- |
| `ttc_camps` | Every camp ever listed. `status` is `published` (upcoming and still on its source), `archived` (ended, or dropped out of its source) or `hidden` (a false match). Each has a permanent `slug` for `/camps/<slug>`, plus `origin`, `first_seen`, `last_seen` and `archived_at`. Rows are never deleted. |
| `ttc_curated_camps` | Hand-checked camps from sources that can't be scraped (`published` or `draft`) |
| `ttc_exclusions` | IDs or URLs of scraped false matches |
| `ttc_geocache` | Verified coordinates by query, so venues aren't geocoded twice |
| `ttc_settings` | Singleton: `feed_updated`, `feed_count` |
| `ttc_pages` | Editable page text (`about`) |

Two scoped accounts, created by `scripts/directus/apply-schema.ts`:

- **TT Camps Site**: read-only on `ttc_camps`, `ttc_pages` and `ttc_settings`. Its token
  is the Vercel `DIRECTUS_TOKEN`.
- **TT Camps Service**: read and write on all `ttc_*` collections (no delete on
  `ttc_camps`). For running the scripts outside the Claude cloud environment.

Sponsorship leads, email templates and the outreach flows are described in [scripts/directus/outreach/README.md](scripts/directus/outreach/README.md); the formats themselves are on the `/advertise` page.

To recreate or extend the schema (idempotent; needs an admin token):

```bash
DIRECTUS_TOKEN=<admin> pnpm directus:apply-schema
```

## Archived camps

Ended camps, and camps that disappear from their source, are archived, never
deleted. Their page stays at the same URL with a "This camp has ended" or "no longer
listed" banner and links to the organiser's upcoming camps, and stays in
`/sitemap.xml`. They never appear in the list, calendar, map, search, counts or
"more camps" links.

## Layout

| Path | What it is |
| --- | --- |
| `src/app/` | Routes: `/`, `/calendar`, `/map`, `/camps/[slug]`, `/about`, `/sitemap.xml`, `/robots.txt`, `/data/events.json`; `/event.html?id=` redirects to the camp's page |
| `src/lib/` | Directus client (`directus.ts`), data access (`data.ts`), SEO helpers and JSON-LD (`seo.ts`) |
| `src/components/` | Server-rendered header, footer, list and boxes |
| `public/js/` | Browser behaviour: `common.js`, `app.js` (list, calendar, map, filters), `camp.js` |
| `public/style.css` | All styles |
| `scripts/update_events.py` | Scrapes, merges, geocodes and syncs `ttc_camps` (Python standard library only) |
| `scripts/ttc_data.py` | Export and import the curated camps and exclusions as JSON |
| `scripts/ttc_directus.py` | Small Directus client used by the scripts |
| `scripts/migrate_to_directus.py` | One-off import of the old `data/` files from git history |
| `REFRESH.md` | The weekly refresh playbook |

## Running locally

```bash
pnpm install
DIRECTUS_TOKEN=<site token> pnpm dev      # http://localhost:3000
pnpm build && pnpm typecheck
```

Vercel environment variables: `DIRECTUS_TOKEN` (the site token, sensitive),
`DIRECTUS_URL`, and `NEXT_PUBLIC_SITE_URL` (production). No token is ever committed.

## Data pipeline

```bash
python3 scripts/update_events.py            # full run (about a minute)
python3 scripts/update_events.py --dry-run  # fetch and merge, print the changes, write nothing
```

Automatic sources, each in its own function that logs and skips on failure:

- **Cooke & Deaton** courses and events (UK), from clean card HTML with full dates and postcodes. *Primary.*
- **Tom Lodziak** training camps (Cambridge, UK). The year comes from the page's year headings. *Primary.*
- **Borussia Düsseldorf TT-Schule** (DE), from embedded course JSON (`window.ttschuleData`). Fully booked courses are skipped. *Primary.*
- **Borussia Düsseldorf kids' holiday camps** (DE), from the booking table. Fully booked camps are skipped.
- **Table Tennis America** (Fremont CA), **Maryland Table Tennis Center** and **Paddle Palace** (Portland OR):
  club camp pages with a dated heading such as "2026 WINTER" or "2026 CHRISTMAS CAMP".
- **TT Camps Hungary** summer camps (Budapest).
- **Spanish federation (RFETM) camp agenda**, dated cards for camps across Spain.
- **Bordtennis Danmark** calendar, training-camp category, through The Events Calendar's REST API.
- **Nordic Table Tennis** (Sweden and Spain): camps with open registration, from the camp
  index in the listing page's Next.js payload plus each camp's page. Only camps with an
  English page are taken (written for international players); the start date is
  cross-checked against the site's own timestamp.
- **Butterfly Online** camp directory (US and Canada clubs), using only headings with a full date range and a year.
- **TopSpeed** courses (Germany and Croatia), from the date options on each course's shop page.
- **Zugbrücke Grenzau** table tennis school (DE), from the "Termine" lists on its course packages.
  Packages without printed dates are skipped.

If every primary source loads zero pages, the network is blocked and the script
exits with code 2 without writing anything. If more than half of the live camps
would be archived at once, it exits with code 4, also without writing. Sites that block scripts or have no
reliable dates (B75, Hennebont, Urban TT, BriBar, ETTU, MasterSpin and ZonaTT in Spain,
Fokusleiren and Laksevåg in Norway, HiTT and MITTC in Malta, and others) are checked by
hand every week, along with the public Facebook group "Table Tennis Training Camps".
The group is used for leads only: Facebook forbids automated collection, so camps
found there are listed only once they're confirmed on the organiser's own page.
See `REFRESH.md`.

Relevance: a table tennis keyword *and* a camp keyword must appear, and an
"irrelevant" regex drops social sessions, leagues, pickleball, padel and so on.
Category: strong title wording first, then the description, then the number
of days.

Merge: curated wins; duplicates are matched by
date + normalised title, link + date, or date + time + venue.

Geocoding: UK postcodes via postcodes.io (bulk, then the terminated-postcodes
endpoint), reuse of coordinates from another listing at the same venue, and
otherwise OpenStreetMap Nominatim. A Nominatim result is only accepted when the
house number or the venue name matches. Camps without a verifiable location get
no pin.

City (for the country and city filter): set by the source where it's fixed, otherwise
looked up from the verified pin with Nominatim reverse geocoding (town before city,
so Grantham isn't filed under its district).

## Weekly refresh

A scheduled Claude task follows `REFRESH.md` every Friday at 07:13 Europe/London:
it runs the script, checks the manual sources and the web for new camps, updates the
curated list and exclusions through `scripts/ttc_data.py`, and runs the script again.
In the Claude cloud environment the Directus credential is injected by the network
proxy; elsewhere set `DIRECTUS_TOKEN` to the TT Camps Service token.
