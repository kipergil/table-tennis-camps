# Weekly refresh playbook

Run every Friday at 07:13 Europe/London by a scheduled Claude task. The goal is a
feed of **upcoming table tennis camps worldwide, for every age and level**, where
every listing comes from a public page anyone can open. Never invent or guess data:
leave a field empty rather than fill it from memory.

All data lives in Directus (https://directus-kips-u25134.vm.elestio.app), in the
**tt-camps** folder. Only touch the `ttc_*` collections; never read or change any
other collection. Nothing is committed to git: the site reads Directus and picks up
changes within 15 minutes, with no deploy.

| Collection | Written by | What it holds |
| --- | --- | --- |
| `ttc_camps` | `update_events.py` only | Every camp ever listed. Status `published`, `archived` (ended or gone from its source; the page stays up and in the sitemap) or `hidden`. Never deleted. |
| `ttc_curated_camps` | you, via `ttc_data.py` | Hand-checked camps from sources that can't be scraped |
| `ttc_exclusions` | you, via `ttc_data.py` | IDs or URLs of scraped false matches to hide |
| `ttc_geocache` | `update_events.py` | Verified coordinates |
| `ttc_settings` | `update_events.py` | Last update time and count |
| `ttc_pages` | by hand in Directus | The About page text, and guide articles (`kind` = guide). A guide goes live only when the owner sets it to `published`; never publish one yourself. |
| `ttc_claims`, `ttc_organisers`, `ttc_owner_edits` | the site (verified organisers) | Organisers who claimed their page edit it and its camps on the site. Never change a camp field listed in its `owner_fields`, and leave camps with `source: owner` alone: the organiser keeps those up to date. |
| `ttc_submissions` | the "List your camp" form; the owner reviews | Camps organisers sent in. They arrive as `pending`. The owner sets them to `approved` or `rejected`; you only handle `approved` ones (step 3a). |

Credentials: in the Claude cloud environment the Directus credential is injected
by the network proxy, so no token is needed. Anywhere else, set `DIRECTUS_TOKEN`
to the "TT Camps Service" token. Never print a token or commit one.

## 1. Get the scripts

```bash
git checkout main && git pull --ff-only origin main
```

## 2. Run the script

```bash
python3 scripts/update_events.py
```

- It takes about a minute. Automatic sources: Cooke & Deaton, Tom Lodziak,
  Borussia Düsseldorf (TT-Schule courses and kids' holiday camps), Table Tennis
  America, Maryland Table Tennis Center, Paddle Palace, TT Camps Hungary, the
  Spanish federation (RFETM) agenda, Bordtennis Danmark, Nordic Table Tennis, the
  Butterfly Online directory, TopSpeed (Germany and Croatia) and the Zugbrücke
  Grenzau table tennis school (Germany).
- If the log says TopSpeed has a **new location** or Zugbrücke a **new course page**,
  the camp is still listed but with few details. Mention it in the report so the
  script's table can be extended.
- It merges them with the curated camps, geocodes, and syncs `ttc_camps`: new and
  changed camps are published, camps that ended or vanished from their source are
  archived.
- Exit codes: **2** means every primary source (Cooke & Deaton, Lodziak, Borussia
  TT-Schule) loaded zero pages, so the network is blocked; **4** means more than half
  of the published camps would be archived at once, so a source probably broke.
  In both cases nothing was written. **Stop** and report the failure.
- Read the `[update]` log lines. If a source reports 0 items when it used to report
  several, open its page and check whether the layout changed.

## 3. Look for new camps by hand

Search the web and check the manual sources below for **new, confirmed** camps.
A camp qualifies only if all of these hold:

- It is really a table tennis camp, clinic, course or training week. Leagues,
  social or drop-in sessions, tournaments on their own, and tennis, padel or
  pickleball camps don't count.
- The public can sign up (registration, tickets or free entry), not only a
  selected squad. Expression-of-interest-only proposals don't count.
- The dates are confirmed **including the year**. If the page omits the year, the
  weekday printed next to the date must match the year you assume.
- It hasn't ended.

Manual source groups to check every week (sites that can't be scraped reliably):

1. **UK coaches and clubs**: Planet Table Tennis (planettabletennis.com), BriBar
   Table Tennis (bribartt.co.uk/tournaments-coaching-courses/, which blocks scripts),
   eBaTT (ebatt.co.uk/services/#table-tennis-camps, school-holiday camps in New
   Barnet, North London), and new dates on Cooke & Deaton and Tom Lodziak that the
   script missed.
2. **Europe**: B75 International Camp, Hirtshals, Denmark (b75.dk/arrangementer/sommerlejr,
   every July; registration at b75.nemtilmeld.dk). Ping Center GV Hennebont, France
   (pingcenter-gvhtt.com/en/stages): its colour-coded PDF calendar, linked on that page,
   is the source for the dates, by the owner's decision, although the booking API can't
   confirm which weeks run. List only the holiday (pink), veterans (brown) and summer
   (green) weeks, never the routine technical weeks (blue). The 2026–27 ones are already
   curated (`cur-hennebont-*`); check them against the calendar, add summer 2027 prices
   once published ("coming soon" in December 2026), and add 2027–28 when it comes out. Urban Table Tennis international camps
   (urbantabletennis.com/en/elite/international-camps). TT Camps Hungary, for Eger
   academy and international camps beyond the summer page. ETTU Eurotalents and
   development camps (ettu.org news). HiTT Malta (hittmalta.mt). TTPOR, Setúbal,
   Portugal (www.ttpor.pt/index.php/ttpor/campo-de-treino-ttpor/, over http): training
   is open all year with no set dates, so list it only if a dated camp appears.
   Ferenc Karsai's international camps, Balatonfüred, Hungary
   (tabletennis.hu/angol/main.htm, usually July and August): the 2026 camp was
   cancelled, so wait for new dates on the site.
   - **Germany and Croatia**: TopSpeed (topspeed-tt.com/Lehrgaenge/) is scraped
     automatically: Dachau, Putzbrunn, Utting, Ailingen, Vrsar and Umag. Don't add
     curated entries for new dates. The existing `cur-topspeed-*` entries win over the
     scraped ones, so keep them until they end, and remove one if its date disappears
     from the site. Zugbrücke Grenzau (zugbruecke.de/spa-sport/tischtennis-schule/) is
     scraped too, for its dated courses only. Its regular "Tischtennis-Wochenende" and
     "Tischtennis-Woche" packages print no dates on the page and are left out.
   - **Spain**: the federation's camp agenda (rfetm.es/agenda-campus) is scraped
     automatically. Also check the camp sites it links to, for editions it hasn't
     listed yet: MasterSpin TT, Jávea (masterspintt.com, every August); ZonaTT
     Butterfly International Campus, Calella (every late July); Campus Internacional
     Mar Menor, Los Alcázares (New Year and summer); CTT Valls del Nord (cttvn.club);
     KITT / CTM El Álamo, Madrid; Utebo TM (Easter, summer and Christmas).
   - **Sweden**: Nordic Table Tennis (nordictabletennis.com/en/tour-category/kommande/)
     is scraped automatically, English-language camps only. Its Swedish-only camps
     (Växjö, Söderhamn and Karlsborg youth camps, club camps) are aimed at Swedish club
     players and are left out on purpose.
   - **Norway**: Fokusleiren, Fokus BTK, Larkollen (fokusbtk.no, every year in week
     32, ages 8 to 18, all levels); Laksevåg BTK summer camp, Alvøen, Bergen
     (laksevagbtk.no); Norges Bordtennisforbund news (bordtennis.no/nyheter). None
     publish a feed, and the 2027 dates aren't out yet.
   - **Malta**: HiTT Academy, Had-Dingli (hittmalta.mt: summer programme July to
     September, its ITX training camp, and overseas camps; no published calendar, so
     look for news posts with dates). Malta International Table Tennis Centre (MITTC,
     Easter, July to September and Christmas camps; Facebook page MITTCACADEMY, leads
     only, as with the Facebook group below). Alpha TTK (alphattk.org).
   - **Denmark**: Bordtennis Danmark's calendar of training camps is scraped
     automatically; check club camps it doesn't list.
3. **North America**: Kou Lei TTC (kouleittc.com), NJTTC summer and holiday
   mini-camps (njttc.org/summercamp.html, /holidaycamp.html), Paddle Palace ITTF
   coaching clinics, and the Table Tennis America International Elite Camp.
4. **Directories**: Table Tennis Coach UK's list of camps in the UK and Europe
   (tabletenniscoach.me.uk/table-tennis-camps-in-uk-and-europe/; every organiser on
   it was covered here on 2026-12-29, so look for names that are new since then; its
   links and details are sometimes out of date), Butterfly Online
   camps and classes (butterflyonline.com/we-are-butterfly/camps-classes/, for clubs
   whose dates the script couldn't parse), and Expert Table Tennis camp reviews
   (experttabletennis.com).
5. **Camps already in the curated list**: HITTA (Katy, TX), GTTC Academy (Toronto),
   Chinese Swimming Club (Singapore), and Table Tennis Australia's National Hopes
   Pathways Camps. Check that they're still on and look for new dates.
6. **Facebook group "Table Tennis Training Camps"**
   (facebook.com/groups/1379031555556213/), a public group where coaches and clubs
   advertise camps. Use it for **leads only**:
   - Open it in a normal browser view and read only the few recent posts shown to
     logged-out visitors. Don't log in, don't scroll or page through it, and never
     script it: Facebook's robots.txt forbids automated collection without written
     permission.
   - For each camp mentioned, find the organiser's own public page (club site,
     booking page or federation calendar) and confirm the dates, with year, there.
   - List the camp with that page as its `url`, never the Facebook post. If no such
     page exists yet, skip it and check again next week.
7. **Web search**, rotating through queries such as `table tennis camp <month> <year>`,
   `table tennis training camp <year>`, `Tischtennis Camp <year>`,
   `stage tennis de table <year>` and `bordtennisläger <year>`.

### 3a. Camps sent through the form

Only camps the owner has set to `approved` are handled here. Leave `pending` ones
alone: the owner reviews them first.

```bash
python3 scripts/ttc_data.py export submissions
```

For each approved submission:

- Open its `url` and check it against the rules above, exactly as for any other
  camp. The form is a lead, not a source: take every detail from the organiser's
  page, not from the submission. If the page doesn't confirm it (no dates with
  year, not open to the public, not a camp), don't list it.
- If it qualifies, add it to the curated camps below with that page as its `url`
  and an id like `cur-<organiser>-<short-name>-<yyyy>`, then mark it:
  `python3 scripts/ttc_data.py mark <id> added "cur-..."`.
- If it doesn't, mark it `rejected` with a short reason:
  `python3 scripts/ttc_data.py mark <id> rejected "no dates on the page"`.
- If it is already listed, mark it `added` with the existing camp's id.

Never copy the submitter's name or email anywhere; the export leaves them out.

### 3b. Add or update curated camps

Export the curated camps, edit the file, then import it:

```bash
mkdir -p /tmp/ttc
python3 scripts/ttc_data.py export curated > /tmp/ttc/curated.json
# edit /tmp/ttc/curated.json
python3 scripts/ttc_data.py import curated /tmp/ttc/curated.json --dry-run
python3 scripts/ttc_data.py import curated /tmp/ttc/curated.json
```

Add each new camp as an object with every field the page supports:

```json
{
  "id": "cur-<organiser>-<short-name>-<yyyy>",
  "title": "", "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "time": "HH:MM or empty",
  "venue": "", "area": "Town, region", "address": "street address with postcode",
  "lat": null, "lng": null, "online": false,
  "category": "Holiday camp | Adult & club camp | High-performance camp | Residential camp | Skills clinic",
  "summary": "1-2 sentences in your own words from the page",
  "url": "the most specific organiser or booking page",
  "country": "", "city": "", "ages": "", "level": "", "price": "", "organiser": "",
  "residential": false
}
```

- Leave `lat`/`lng` as null. The script geocodes the address, and places a pin only
  when it can verify the exact place.
- Categories: holiday or school-break camps go under Holiday camp. Multi-day training
  for adult and club players is Adult & club camp. Pro, elite, squad, pathway and
  pre-season camps are High-performance camp. Overnight stays, summer schools and
  training trips are Residential camp. One-day or single-skill sessions are
  Skills clinic.

- A curated camp you remove from the file is set to `draft` in Directus, not
  deleted, and its listing is archived on the next run.

## 4. Tidy up

- Remove curated entries whose `end` date has passed (the script archives them
  anyway, but keep the list short).
- If a scraped item isn't really a camp, add its `id` (from the site's
  `/data/events.json`) to the exclusions and it is hidden on the next run:

  ```bash
  python3 scripts/ttc_data.py export excluded > /tmp/ttc/excluded.json
  # add the id to the list
  python3 scripts/ttc_data.py import excluded /tmp/ttc/excluded.json
  ```
- If a curated camp's page now shows different details (moved, cancelled, sold out
  with no waiting list), update or remove the entry.

## 5. Sync and check

```bash
python3 scripts/update_events.py
curl -s https://www.tabletenniscamps.com/data/events.json | python3 -c "import json,sys; print(json.load(sys.stdin)['count'], 'camps live')"
```

The `feed:` log line gives the number of live camps; it should be similar to last
week's. The live count catches up within 15 minutes.

### 5a. Tell search engines what changed

About 15 minutes after the sync (once the pages have refreshed), ping IndexNow so Bing and other engines
re-crawl the changed camp pages and hubs (Google reads the sitemap on its own):

```bash
python3 scripts/indexnow.py          # 200 or 202 means accepted
```

Then count the indexable pages for the report:

```bash
curl -s https://www.tabletenniscamps.com/sitemap.xml | grep -c "<loc>"
```

Landing pages (regions, seasons, adults and kids, country combinations, towns and the German `/de` pages)
appear and disappear from the sitemap on their own as camps are added and finish; titles roll over to the
next year on their own too. Nothing to edit by hand. Never delete a page: an empty one stays up with
`noindex`.

## 6. Report

There is nothing to commit or push. End with a short report: camps added, updated
and archived, submissions added or rejected, how many submissions are still
`pending` for the owner, the published count, the sitemap count and IndexNow result,
and any source that failed or needs a look.
