# Instagram auto-posting

Each upcoming camp becomes a 1080×1350 card with a ready-made caption. Posts go out through Meta's
official Instagram API (no unofficial bots, so the account stays safe). It works the same way as the
Turkish Events UK poster.

**Design:** the top of the card is the table seen from above, in the site's blue, with the camp's category
chip in its colour, the title, and the country flag with the city. Under the net come the dates and
length, a "Starts in N days" note for camps within three weeks, the camp's summary, and up to four facts
(organiser, price, ages, level, stay, venue) as far as they fit. Dates and prices use the same formatting as the
camp page on the site.

## How it runs

`.github/workflows/instagram.yml` runs once a day (11:41 UTC) and posts at most 1 camp. Every run, manual
ones included, checks the Directus post log first and posts nothing if the 24-hour cap is reached or the
last post was too recent, because Meta blocks apps that post in bursts.

1. **Pick.** Camps starting 3–75 days from now that haven't been posted. Camps starting within 21 days go
   first, soonest first, then the rest by date. A course that repeats (same organiser and title, such as the
   weekly Borussia Düsseldorf courses) is posted at most once every 35 days, and one organiser at most once
   every 3 days, so the feed stays varied. Online and already-running camps are skipped.
2. **Render.** It makes the card and caption, kept as the `instagram-cards` artifact on every run.
3. **Upload.** It force-pushes the card to a throwaway `instagram-media` branch, so Instagram can fetch it from
   `raw.githubusercontent.com`. This needs the repo to stay **public**. Main never stores the images.
4. **Publish** through the API, then **record** the post in the Directus `ttc_instagram_posts` collection
   (tt-camps folder) so it's never posted twice.
5. **Every Monday,** refresh the 60-day access token.

**Until the Instagram secrets exist, it is a dry run:** cards are rendered and kept as an artifact, nothing is
posted. To post on demand: Actions → *Instagram posts* → *Run workflow*.

## Settings: `instagram/config.json`

| Key | Meaning |
| --- | --- |
| `postsPerRun` | Camps per run (1 run a day) |
| `maxPostsPer24h` | Hard cap on posts in any rolling 24 hours, counted from Directus (default 1) |
| `minHoursBetweenPosts` | Minimum hours since the last post; when set, a run posts at most 1 (default 20) |
| `lookaheadDays` / `minDaysAhead` | The window of start dates to pick from (3 to 75 days ahead) |
| `urgentDays` | Camps starting within this many days go first |
| `seriesGapDays` | Days before another date of the same repeating course can be posted |
| `organiserGapDays` | Days before the same organiser can be posted again |
| `skipCategories` / `skipOrganisers` / `skipIds` | Never post these |
| `priorityIds` | Camp ids to post first, in this order |

## Location tags: `instagram/locations.json`

Posts can be tagged with the venue as their Instagram location, which needs the venue's **Facebook Page ID**
(on its Facebook page: About → Page transparency → Page ID). Keys can be a camp id, the venue name or the
organiser, exactly as on the camp:

```json
{ "Cooke & Deaton Table Tennis": "123456789012345" }
```

Camps not listed are posted without a location. If Instagram refuses an ID, the post goes out without it and
`ttc_instagram_posts` records `location: refused`.

## One-time setup (about 30 minutes)

1. **Create the Instagram account** in the Instagram app, for example `@tabletenniscamps`. Use
   `public/apple-touch-icon.png` as the profile photo, add a bio and `https://www.tabletenniscamps.com` as the link.
2. **Switch it to a Professional account**: Settings → *Account type and tools* → *Switch to professional
   account* → **Creator** or **Business** (category: *Sports* or *Community*). No Facebook Page is needed.
3. **Create a Meta developer app** at <https://developers.facebook.com/apps> → *Create app* → use case
   **"Manage messaging & content on Instagram"**. Open **Instagram → API setup with Instagram login**, click
   **Add account** under *Generate access tokens*, log in with the new account and click **Generate token**.
   The app can stay in Development mode; posting to your own account needs no App Review.
4. **Find the account ID**: open
   `https://graph.instagram.com/me?fields=user_id,username&access_token=YOUR_TOKEN` and copy `user_id`.
5. **Add GitHub secrets** (repo → Settings → Secrets and variables → Actions → *New repository secret*):
   - `IG_ACCESS_TOKEN`: the token from step 3
   - `IG_USER_ID`: the `user_id` from step 4
   - `DIRECTUS_TOKEN`: the "TT Camps Service" token (reads camps, writes the post log; ttc_* only)
   - Optional `GH_SECRETS_PAT`: a fine-grained GitHub token for this repo with **Secrets: Read and write**, so the
     weekly refresh can save a renewed Instagram token by itself.

   Never paste tokens into chat or commit them.
6. Start the first post from Actions → *Instagram posts* → *Run workflow*.

## Local commands

```bash
pnpm -s instagram:preview --count 6          # the next 6 posts, as cards plus contact-sheet.png in instagram/preview/
pnpm -s instagram:preview --ids a,b          # specific camps
pnpm -s instagram prepare --out /tmp/ig      # exactly what the next run would post
```

| File | What it does |
| --- | --- |
| `instagram/card.html` | Card template |
| `scripts/instagram/lib.ts` | Card text, captions, rendering (reuses `src/lib` date, price and flag helpers) |
| `scripts/instagram/post.ts` | prepare / publish / record / check / refresh-token, used by the workflow |
| `scripts/instagram/preview.ts` | Preview tool |
| `scripts/instagram/directus.ts` | Reads camps, reads and writes the post log |

## Notes

- The API allows 100 posts per 24 hours; one a day keeps the account from looking spammy.
- Instagram captions can't contain clickable links, so posts say "link in bio".
- Captions use the organiser's summary as published, sometimes in their language.
