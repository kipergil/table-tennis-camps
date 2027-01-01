# SEO audit and plan (December 2026)

This file is the baseline for the SEO work. It records what people search for, what the site looked like before the
changes, what changed, and what is left. Update the "Baseline" numbers when Search Console data is available.

## 1. What people search for

Collected on 31 December 2026 from Google autocomplete (US, GB, DE, FR, ES) and the current results pages. These are
suggestions, not search volumes; confirm the priorities with Search Console (Performance → Queries) once it has
three months of data.

| Cluster | Queries Google suggests | Who ranks now | Our page |
| --- | --- | --- | --- |
| Head terms | table tennis camp(s), table tennis training camp(s), ping pong camp, table tennis boot camp | Butterfly directory, single clubs, ExpertTableTennis list | `/` |
| Year | table tennis camp(s) 2026, training camps 2026 | almost nobody, listings are out of date | every title carries the year from the data (`yearOf`) |
| Adults | table tennis camp(s) for adults, table tennis holidays for adults, coaching holidays | scattered blog posts | `/adults`, `/countries/<c>/adults`, `/types/adult-and-club-camps` |
| Kids | table tennis camp for kids, ping pong camp for kids, junior | local US clubs, ActivityHero, InPlay | `/kids`, `/countries/<c>/kids`, `/types/holiday-camps` |
| Season | summer camp, holiday camp, school holiday program, summer school | single clubs | `/seasons/summer`, `/seasons/easter`, `/seasons/autumn`, `/seasons/christmas` |
| Region and country | camp(s) uk, europe, germany, france, spain, china, japan, usa | ETTU news, ExpertTableTennis | `/regions/<r>`, `/countries/<c>` |
| Cities | camps london, summer camp london, nyc | local clubs | `/countries/<c>/<town>` (towns with 2 or more camps) |
| German | Tischtennis Camp (2027, Erwachsene, Kinder, Herbstferien, Sommerferien, Bayern, Hamburg, Düsseldorf), Tischtenniscamp, Tischtennis Trainingslager (Grenzau, Oberkirch, Tschechien, China), Tischtennis Feriencamp (Berlin, Hamburg, Köln, München, Düsseldorf, Frankfurt) | the venues themselves | `/de`, `/de/<topic>`, `/de/<town>` |
| French | stage tennis de table (adulte, vétéran, Hennebont, Paris, Nantes, Montpellier) | clubs | not yet (France has 42 camps: next language to add) |
| Spanish | campus tenis de mesa (verano, 2026) | clubs | not yet (Spain has 5 camps) |
| Training abroad | table tennis training in china for foreigners, training camp china / japan / taiwan | China Daily, forums, Medium | guide draft (see `docs/seo-outreach.md` and Directus) |
| Near me | table tennis camp near me, summer camp near me | Google Maps | town pages and Place markup; the map pack itself is out of reach |
| Not ours | coaching qualification, lessons near me, academy in Indian cities, equipment | | not targeted |

## 2. Baseline (live site before the changes, 31 December 2026)

Crawl of all 267 sitemap URLs with `scripts/seo_crawl.py`:

- **Pages:** 220 camp pages, 11 countries, 6 types, 19 organisers, 4 guides, plus home, calendar, map and info pages.
  All returned 200. No noindex page was in the sitemap. No duplicate titles or descriptions.
- **Titles:** 137 of 267 were longer than 60 characters (mostly the " · Table Tennis Camps" suffix). The home title
  had no "training camps", year, "adults" or "kids".
- **Descriptions:** 72 were longer than 155 characters.
- **H1:** exactly one on every page.
- **Home page:** 1.5 MB of HTML (every camp rendered twice: as cards and as data for the filters), about 8,000 words.
- **Event markup:** on all 220 camp pages. 47 had no `offers` (no price we can read), 127 had no postal code, 103 no
  street address, 173 offers had no `availability`. `image` was the same site-wide picture for every camp.
- **Structured data:** WebSite + SearchAction and Organization on the home page, ItemList on hubs, BreadcrumbList
  everywhere, Event on camps. No FAQ.
- **Speed** (mobile emulation, 4× CPU slowdown, fast 3G): LCP 1.9 s home, 0.7 s country page, 0.6 s camp page;
  CLS 0.003. Within Google's "good" limits (LCP < 2.5 s, CLS < 0.1).
- **Missing pages for real searches:** no region, town, season, adult or kids pages, no combinations, nothing in German.

Search Console baseline (clicks, impressions, average position per cluster, indexed pages): **to fill in by the
owner** (Search Console isn't reachable from the build environment). Export Performance → Queries and Pages for the
last 3 months and Indexing → Pages, and paste the totals here.

## 3. What changed

### Phase 1: technical and on-page

- **Titles** carry the main keyword first and the year worked out from the camps (never typed by hand), with the
  count when it fits in 60 characters: "Table Tennis Camps in Germany 2027 (89 camps)", "Table Tennis Holiday Camps 2027
  (88 camps)", "Borussia Düsseldorf Table Tennis Camps 2027 (55 camps)". Home: "Table Tennis Camps 2027: Training
  Camps & Holidays Worldwide". Camp titles no longer repeat the year ("Worthing Summer School 2027 – 9–12 Aug").
- **H1s** include the year; countries read "the United Kingdom", "the United States".
- **Descriptions** are limited to 155 characters.
- **FAQ** on every country, type, region, season, audience, town and German page, answered only from the listed
  camps (how many, price range, overnight stays, ages, organisers), with FAQPage markup.
- **Share image per camp** (`/camps/<slug>/opengraph-image`: name, dates, place, organiser), also used as the Event
  `image`.
- **Lighter home page:** the server sends the next 40 camps as HTML (the browser script still draws the full,
  filterable list) plus a "Browse all camps" block linking every region, country, type, season and audience.
  HTML went from 1.5 MB to about 0.7 MB.
- **Internal links:** camp pages link to their town and season pages and show the town in the breadcrumb; country
  pages link to their towns, types, audiences and seasons, their region and their German twin; the footer links
  regions, audiences, seasons and the German pages.

### Phase 2: new landing pages (from the data, never empty)

Each page needs enough upcoming camps to be indexed (3; towns 2). Below that it stays up with `noindex` and is left
out of the sitemap, so links never break.

- `/regions/europe`, `/regions/north-america`, `/regions/asia`, `/regions/oceania`
- `/adults`, `/kids`
- `/seasons`, `/seasons/summer`, `/seasons/easter`, `/seasons/autumn`, `/seasons/christmas`
- `/countries/<country>/<sub>`: types, audiences and seasons that narrow the country's list, and towns
  (e.g. `/countries/germany/adults`, `/countries/germany/dusseldorf`, `/countries/united-kingdom/cambridge`)
- German: `/de` (Germany, Austria, Switzerland), `/de/deutschland`, `/de/schweiz`, `/de/trainingslager`,
  `/de/feriencamps`, `/de/erwachsene`, `/de/kinder`, `/de/sommerferien`, `/de/osterferien`, `/de/herbstferien`,
  `/de/weihnachtsferien` and town pages (`/de/duesseldorf`, `/de/hoehr-grenzhausen`, `/de/hamburg`…). Camp cards,
  dates and prices are shown in German; camp facts stay as the organiser wrote them. Country and town pages carry
  `hreflang` pairs with their English twins (`/de/deutschland` ↔ `/countries/germany`).
- Broad pages (regions, seasons, audiences, German topics) list the next 60 camps; country, town, type and organiser
  pages list every camp.

All new pages are generated by `src/lib/hubs.ts` and `src/components/hubs.tsx`.

## 4. Results (live site after the changes, 1 January 2027)

| Check | Before (31 Dec 2026) | After (1 Jan 2027) |
| --- | --- | --- |
| Pages in the sitemap (all 200, none noindex) | 267 | 345 |
| Duplicate titles / descriptions | 0 / 0 | 0 / 0 |
| Hub titles over 60 characters | 31 | 0 |
| All titles over 60 characters (camp titles may run to 68) | 137 | 109, all camp pages, none over 68 |
| Descriptions over 155 characters | 72 | 3, fixed in the next deploy |
| Pages without exactly one H1 | 0 | 0 |
| Home page HTML | 1,541 KB, 7,984 words | 604 KB, 1,458 words |
| Home page transfer (compressed) | not measured | 57 KB |
| LCP, phone, 4× CPU slowdown: home / country / camp | 1.9 s / 0.7 s / 0.6 s | 0.73 s / 0.77 s / 0.62 s |
| CLS | 0.003 | 0.003 |
| INP (worst of Show more, filter, search, view switch; phone, 4× CPU) | not measured | 168 ms (good is under 200) |

**Structured data** (validator.schema.org, 1 January 2027): 0 errors on every page type checked:

| Page | Types |
| --- | --- |
| Camp | Event, BreadcrumbList |
| Country, German country, region | ItemList, FAQPage, BreadcrumbList |
| Home | WebSite, ItemList |
| Guide | Article, BreadcrumbList |
| Price index | Dataset, BreadcrumbList |

Google's Rich Results Test has no public API, so run it by hand on one camp page
(https://search.google.com/test/rich-results) to see Google's own warnings.

**Also added:** `/llms.txt`, a plain summary of the site and its main pages for AI assistants, built from the data.

## 5. Decisions

- **One sitemap, not an index.** It has about 400 URLs, far below the 50,000 limit; splitting adds nothing.
- **No `offers.availability`.** We can't know whether a camp still has places; Google lists it as recommended, not
  required.
- **No `FAQPage` rich result expected.** Google shows FAQ rich results only for government and health sites; the
  FAQ is there for readers and for AI answers (Google AI Overviews, ChatGPT, Perplexity), which quote clear
  question-and-answer text.
- **French and Spanish pages:** not started (the plan says to ask first). France has 42 camps, so French is the next
  language worth doing.

## 6. How to re-run the checks

```bash
# every sitemap URL: status, title, description, H1, canonical, robots, JSON-LD types, size
python3 scripts/seo_crawl.py out.json https://www.tabletenniscamps.com
```

Checks after each change: no duplicate titles or descriptions, titles ≤ 60 characters (camp titles ≤ 68), every
indexable page in the sitemap and linked from at least two pages, valid JSON-LD (Rich Results Test on a camp, a
country and a German page), no console errors, no horizontal scroll at 360 px.
