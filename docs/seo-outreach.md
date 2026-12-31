# SEO outreach and search engine setup

What only the owner can do (accounts, emails), in order of value. The site side is ready.

## 1. Search Console (Google)

The property for `https://www.tabletenniscamps.com` is verified with the meta tag.

1. **Sitemaps → add** `https://www.tabletenniscamps.com/sitemap.xml` if it isn't listed, and check that "Discovered
   pages" grows to about 340 after this change.
2. **URL inspection → Request indexing** for the new hubs, one by one (Google allows about 10 a day):
   `/regions/europe`, `/adults`, `/kids`, `/seasons/summer`, `/de`, `/de/deutschland`, `/countries/germany/adults`,
   `/countries/united-kingdom`, `/price-index`, `/guides`.
3. **Performance → Queries**: after 4 weeks, export queries and pages and fill in the baseline in
   `docs/seo-audit.md`. Look for queries with many impressions and position 8–20: those pages are worth a better
   intro or a guide.
4. **Indexing → Pages**: "Crawled, currently not indexed" on hub pages means they look too thin; tell Claude which.

## 2. Bing Webmaster Tools (also feeds ChatGPT search, Copilot and DuckDuckGo)

1. Sign in at https://www.bing.com/webmasters and choose **Import from Google Search Console** (fastest; no extra
   verification).
2. Add the sitemap if it isn't imported.
3. IndexNow is already set up: the key file is `public/00c9ff1208ab3911e72348fcaa9e58b9.txt` (public by design)
   and the weekly refresh runs `scripts/indexnow.py`.

## 3. Links from organisers (the most valuable links)

Each organiser listed here can add the badge from https://www.tabletenniscamps.com/badge to their camp page. Ask
when you first contact them (the "First contact" template in Directus links to the advertising page; add a line):

> Your camps are listed free at {organiser_page_url}. If it helps your players, you're welcome to add our small
> badge to your camp page: https://www.tabletenniscamps.com/badge

Start with organisers with many camps: Borussia Düsseldorf (55), GV Hennebont (19), Tom Lodziak (11), Zugbrücke
Grenzau (11), Tischtennis Zentrum Zürich, XOLAY, ALCR Lyon 4, Triel.

## 4. Associations, directories and media

| Who | Ask | Why |
| --- | --- | --- |
| National associations (Table Tennis England, DTTB regional associations, FFTT leagues, Swiss Table Tennis, USATT) | A link from their "camps and courses" or "holiday activities" page | strongest links in the niche |
| Table tennis blogs and YouTube coaches (Tom Lodziak, ExpertTableTennis, PingSkills, TableTennisDaily) | Mention the price index or the camp map when they write about camps | they already rank for "best camps" |
| Butterfly, andro, Donic, Joola dealers that keep camp lists | A link to the matching country page | relevant directory links |
| Reddit r/tabletennis, TableTennisDaily forum, Facebook groups | Answer "where can I find a camp" questions with the country or adults page (no spam, one useful answer) | traffic and brand searches |
| Local news and club newsletters | The yearly "summer camps" round-up: send the season page | seasonal links |

Quote the **price index** (`/price-index`) as the reason to link: it is the only public comparison of what camps
cost per day, and it updates itself.

## 5. Guides waiting for review in Directus

Seven drafts were written in `ttc_pages` (status **draft**, so not live). Read each in Directus, edit anything you
want, then set **published** to put it live:

- Table tennis camps for adults: what to expect in 2027
- Table tennis training in China, Japan and Taiwan as a foreign player
- Table tennis camps in Europe 2027: how to choose
- Residential table tennis camps: what's included and how to compare
- Table tennis camp packing list
- Tischtennis-Camp für Erwachsene (German)
- Tischtennis-Feriencamps 2027 (German)

The drafts can be previewed with the guide preview link, as before.
