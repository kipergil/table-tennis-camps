#!/usr/bin/env python3
"""Refresh the Table Tennis Camps feed in Directus (ttc_camps).

Python standard library only. Every listing must come from a public page we can link to.
Automatic sources each live in their own function and fail safely (log and skip). Hand-checked
camps live in ttc_curated_camps; scraped false matches are hidden through ttc_exclusions.

The merged feed is synced to ttc_camps:
  - camps still listed are "published" (with a stable slug for /camps/<slug>);
  - camps that ended or dropped out of every source become "archived": never deleted, so their
    pages and sitemap entries stay; excluded ids become "hidden";
  - ttc_settings gets the feed's update time and count.

Usage:  python3 scripts/update_events.py [--dry-run]
  --dry-run   fetch and merge everything, print what would change, write nothing.
Needs DIRECTUS_TOKEN (the "TT Camps Service" token) outside the Claude cloud environment.
"""

import datetime as dt
import hashlib
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ttc_directus as directus  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA_BROWSER = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
UA_BOT = "table-tennis-camps-feed/1.0 (static site data refresh)"
TODAY = dt.date.today()

FIELDS = ["id", "title", "start", "end", "time", "venue", "area", "address",
          "lat", "lng", "online", "category", "summary", "url", "source",
          # topic-specific
          "country", "city", "ages", "level", "price", "organiser", "residential"]

CATEGORIES = ["Holiday camp", "Adult & club camp", "High-performance camp",
              "Residential camp", "Skills clinic"]

# --------------------------------------------------------------------------
# helpers
# --------------------------------------------------------------------------

STATS = {}


def log(*a):
    print("[update]", *a, file=sys.stderr, flush=True)


def fetch(url, ua=UA_BROWSER, timeout=30, accept="text/html,application/json"):
    req = urllib.request.Request(url, headers={
        "User-Agent": ua, "Accept": accept,
        "Accept-Language": "en-GB,en;q=0.9"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", errors="replace")


def post_json(url, payload, ua=UA_BOT, timeout=30):
    body = json.dumps(payload).encode()
    req = urllib.request.Request(url, data=body, headers={
        "User-Agent": ua, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode())


def text_of(fragment):
    t = re.sub(r"<script.*?</script>|<style.*?</style>", " ", fragment, flags=re.S | re.I)
    t = re.sub(r"<br\s*/?>|</p>|</li>|</h\d>|</div>", "\n", t, flags=re.I)
    t = re.sub(r"<[^>]+>", " ", t)
    t = html.unescape(t)
    t = re.sub(r"[ \t ]+", " ", t)
    return "\n".join(l.strip() for l in t.split("\n") if l.strip())


def clean(s):
    return re.sub(r"\s+", " ", html.unescape(s or "")).strip()


def norm_title(s):
    s = (s or "").lower()
    s = re.sub(r"\b(20\d\d)\b", " ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def make_id(*parts):
    return hashlib.sha1("|".join(str(p) for p in parts).encode()).hexdigest()[:12]


def summarise(s, limit=500):
    s = clean(s)
    if len(s) <= limit:
        return s
    cut = s[:limit]
    m = re.search(r"^(.*[.!?])\s", cut)
    return (m.group(1) if m and len(m.group(1)) > 60 else cut.rsplit(" ", 1)[0] + "…")


MONTHS = {m: i for i, m in enumerate(
    ["january", "february", "march", "april", "may", "june", "july",
     "august", "september", "october", "november", "december"], 1)}
MONTHS.update({k[:3]: v for k, v in list(MONTHS.items())})
MONTHS["sept"] = 9
WEEKDAYS = {d: i for i, d in enumerate(
    ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"])}
WEEKDAYS.update({k[:3]: v for k, v in list(WEEKDAYS.items())})


def month_num(name):
    return MONTHS.get((name or "").lower().rstrip("."))


def confirm_date(day, month, year=None, weekday=None):
    """Return a date only when its year is confirmed.

    With an explicit year we trust it. Without one we accept the date only if
    a weekday was given and exactly one of this year / next year matches it.
    """
    try:
        day, month = int(day), int(month)
    except (TypeError, ValueError):
        return None
    if year:
        try:
            return dt.date(int(year), month, day)
        except ValueError:
            return None
    if weekday is None:
        return None
    wd = WEEKDAYS.get(weekday.lower()[:3]) if isinstance(weekday, str) else weekday
    hits = []
    for y in (TODAY.year, TODAY.year + 1):
        try:
            d = dt.date(y, month, day)
        except ValueError:
            continue
        if d.weekday() == wd and d >= TODAY - dt.timedelta(days=60):
            hits.append(d)
    return hits[0] if len(hits) == 1 else None


# --------------------------------------------------------------------------
# relevance + category
# --------------------------------------------------------------------------

TOPIC_RE = re.compile(
    r"table[\s-]?tennis|ping[\s-]?pong|\bpong\b|tischtennis|tennis de table|"
    r"bordtennis|tenis de mesa|tennistavolo|tafeltennis|\btt\b", re.I)
CAMP_RE = re.compile(
    r"\bcamps?\b|boot ?camp|intensive|clinic|summer school|winter school|"
    r"training (day|days|week|course|programme|program)|coaching (day|course|weekend)|"
    r"holiday (programme|program|course|club|training)|masterclass|academy week|"
    r"\bstage\b|lehrgang|feriencamp|läger|lager\b|kamp\b|campus", re.I)
IRRELEVANT_RE = re.compile(
    r"pickleball|padel|beer[\s-]?pong|speed dating|networking|stallholder|"
    r"\bsocial\b|\bpayg\b|pay as you go|casual|drop[\s-]?in|league night|"
    r"fundraiser|quiz|bar crawl|pub|tennis camp(?!.*table)|lawn tennis|"
    r"badminton(?!.*table tennis camp)|chess camp|coding|robotics|"
    r"wellbeing|tarot|book boot ?camp|lgbtq", re.I)


def is_relevant(title, summary=""):
    blob = f"{title} {summary}"
    if not TOPIC_RE.search(blob) or not CAMP_RE.search(blob):
        return False
    if IRRELEVANT_RE.search(title):
        return False
    return True


CAT_RULES = [
    ("High-performance camp", re.compile(
        r"high[\s-]?performance|elite|\bpro camp\b|pathway|hopes|national (team|squad|coach)|"
        r"selection|talent|squad|pre[\s-]?season|alto rendimiento|"
        r"talentudvikling|eliteleir|perfectionnement", re.I)),
    ("Residential camp", re.compile(
        r"residential|summer school|boarding|overnight|full board|accommodation included|"
        r"training (camp )?in china|abroad|resort|residencia|internat|overnatning", re.I)),
    ("Holiday camp", re.compile(
        r"\bkids?\b|junior|child|children|youth|school holiday|holiday camp|winter (break )?camp|"
        r"spring break|march break|half[\s-]?term|christmas|easter|summer camp|year[\s-]?end|"
        r"fun camp|rising stars|ages? \d|navidad|semana santa|verano|jul(e|i)?lejr|juleleir|julecamp|ungdom|"
        r"sommerlejr|sommerleir|påske|ferien|vacances|campus", re.I)),
    ("Adult & club camp", re.compile(
        r"adult|club players?|intermediate|advanced|league|veteran|masters|over \d\d", re.I)),
    ("Skills clinic", re.compile(
        r"clinic|workshop|masterclass|one[\s-]day|1[\s-]day|skills day|coaching day|"
        r"multi[\s-]?ball|serves?|returning serves|technique day", re.I)),
]

def categorise(title, summary="", fmt="", days=1):
    blob = f"{title} {summary}"
    # strong wording on the title beats everything
    for cat, rx in CAT_RULES:
        if rx.search(title):
            return cat
    for cat, rx in CAT_RULES:
        if rx.search(blob):
            return cat
    return "Skills clinic" if days <= 1 else "Adult & club camp"



def blank(**kw):
    item = {f: "" for f in FIELDS}
    item["lat"] = item["lng"] = None
    item["online"] = False
    item["residential"] = False
    item.update(kw)
    return item


# --------------------------------------------------------------------------
# automatic sources
# --------------------------------------------------------------------------

# --- Cooke & Deaton (UK coaching school; clean card HTML) -----------------

CD_URL = "https://www.cookeanddeaton.com/courses-events"
CD_DATE = re.compile(
    r"From\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})\s+(\d{1,2}:\d{2})\s+To\s+(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})")


def source_cooke_deaton():
    items = []
    try:
        page = fetch(CD_URL)
    except (urllib.error.URLError, OSError) as e:
        log("cooke&deaton failed", e)
        return items, 0
    blocks = re.split(r'<div class="row align-items-top', page)[1:]
    for b in blocks:
        m_link = re.search(r'<h3[^>]*>\s*<a href="([^"]+)"[^>]*>(.*?)</a>', b, re.S)
        if not m_link:
            continue
        url, title = m_link.group(1), clean(m_link.group(2))
        if re.search(r"non[\s-]?participant", title, re.I):
            continue  # spectator ticket for the same course
        txt = text_of(b)
        m = CD_DATE.search(txt)
        if not m:
            continue
        d1 = confirm_date(m.group(1), month_num(m.group(2)), m.group(3))
        d2 = confirm_date(m.group(5), month_num(m.group(6)), m.group(7))
        if not d1 or not d2:
            continue
        lines = txt.split("\n")
        venue_line = ""
        for i, l in enumerate(lines):
            if CD_DATE.search(l) and i + 1 < len(lines):
                venue_line = lines[i + 1]
                break
        parts = [p.strip() for p in venue_line.split(",") if p.strip()]
        venue = parts[0] if parts else ""
        postcode = ""
        pm = re.search(r"\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b", venue_line)
        if pm:
            postcode = pm.group(1)
        area = next((p for p in parts[1:] if not re.search(r"\d", p)), "")
        detail = _detail(url)
        title_clean = re.sub(r"\s*-\s*PARTICIPANT\s*$", "", title, flags=re.I)
        summary = detail.get("summary") or ""
        cat = categorise(title_clean, summary, "", (d2 - d1).days + 1)
        items.append(blank(
            id="cd-" + make_id(url, d1),
            title=title_clean, start=d1.isoformat(), end=d2.isoformat(),
            time=m.group(4), venue=venue, area=area, address=venue_line,
            category=cat, summary=summarise(summary), url=url,
            source="cookeanddeaton", country="United Kingdom",
            price=detail.get("price", ""), organiser="Cooke & Deaton Table Tennis",
            residential=cat == "Residential camp",
        ))
    log(f"cooke&deaton: {len(items)} items")
    return items, 1


def _detail(url):
    """Pull a short description and price from a Cooke & Deaton event page."""
    out = {}
    try:
        t = text_of(fetch(url))
    except (urllib.error.URLError, OSError):
        return out
    m = re.search(r"Event Price\s*\n?\s*(£\s?[\d,.]+)", t)
    if m:
        out["price"] = m.group(1).replace(" ", "")
    m = re.search(r"Checkout\s*\n(.+)", t)
    if m:
        out["summary"] = m.group(1)
    return out


# --- Tom Lodziak training camps (Cambridge, UK; WordPress page) -----------

TL_URL = "https://www.tabletenniscoach.me.uk/training-camps/"
TL_LINE = re.compile(
    r"^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?\s+([A-Za-z]+)"
    r"(?:\s*[-–]\s*(\d{1,2})\s+([A-Za-z]+))?\s*[–-]\s*(.+?)\s*\((\d+)\s*days?\)")


def source_lodziak():
    items = []
    try:
        page = fetch(TL_URL)
    except (urllib.error.URLError, OSError) as e:
        log("lodziak failed", e)
        return items, 0
    m = re.search(r"Below is the list of upcoming(.*?)(expression of interest|</article>)", page, re.S)
    body = m.group(1) if m else ""
    year = None
    for tag in re.finditer(r"<(h2|p)[^>]*>(.*?)</\1>", body, re.S):
        kind, inner = tag.group(1), tag.group(2)
        txt = clean(re.sub(r"<[^>]+>", "", inner))
        if kind == "h2":
            ym = re.fullmatch(r"(20\d\d)", txt)
            year = int(ym.group(1)) if ym else None
            continue
        lm = TL_LINE.match(txt)
        if not lm or not year:
            continue
        link = re.search(r'href="([^"]+)"', inner)
        if not link:
            continue
        d1day, d2day, mon1, d2day_b, mon2, name, ndays = lm.groups()
        m1 = month_num(mon1)
        d1 = confirm_date(d1day, m1, year)
        if d2day_b:
            d2 = confirm_date(d2day_b, month_num(mon2), year)
        else:
            d2 = confirm_date(d2day or d1day, m1, year)
        if not d1 or not d2:
            continue
        url = link.group(1)
        det = _lodziak_detail(url)
        ndays = int(ndays)
        title = name.strip()
        if not re.search(r"camp|day|training", title, re.I):
            title = f"{title}: {ndays}-day training camp" if ndays > 1 else f"{title}: 1-day training camp"
        cat = "Skills clinic" if ndays == 1 else "Adult & club camp"
        items.append(blank(
            id="tl-" + make_id(url, d1),
            title=title, start=d1.isoformat(), end=d2.isoformat(),
            time=det.get("time", ""), venue=det.get("venue", ""), area="Cambridge", city="Cambridge",
            address=det.get("address", ""), category=cat,
            summary=summarise(det.get("summary", "")), url=url, source="lodziak",
            country="United Kingdom", level="Intermediate to advanced",
            ages="Adults", price=det.get("price", ""), organiser="Tom Lodziak",
        ))
        time.sleep(0.5)
    log(f"lodziak: {len(items)} items")
    return items, 1


def _lodziak_detail(url):
    out = {}
    try:
        t = text_of(fetch(url))
    except (urllib.error.URLError, OSError):
        return out
    m = re.search(r"Venue:\s*\n?(.+)", t)
    if m:
        addr = m.group(1).strip()
        out["address"] = addr
        out["venue"] = addr.split(",")[0].strip()
    m = re.search(r"Start / finish time:\s*\n?(.+)", t)
    if m:
        tm = re.search(r"(\d{1,2})(?:[.:](\d{2}))?\s*(am|pm)", m.group(1), re.I)
        if tm:
            h = int(tm.group(1)) % 12 + (12 if tm.group(3).lower() == "pm" else 0)
            out["time"] = f"{h:02d}:{tm.group(2) or '00'}"
    m = re.search(r"Cost:\s*\n?(.+)", t)
    if m:
        out["price"] = m.group(1).strip()
    m = re.search(r"\n(In this training camp.+|This (?:training camp|coaching day).+)", t)
    if m:
        out["summary"] = m.group(1)
    return out


# --- Butterfly Online camp directory (US / Canada clubs) ------------------

BF_URL = "https://butterflyonline.com/we-are-butterfly/camps-classes/"
BF_RANGE = re.compile(
    r"([A-Z][a-z]{2,8})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s*(?:[-–]|to)\s*"
    r"(?:([A-Z][a-z]{2,8})\.?\s+)?(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)")


def source_butterfly():
    """Club camp headings that carry a full date range with a year."""
    items = []
    try:
        page = fetch(BF_URL)
    except (urllib.error.URLError, OSError) as e:
        log("butterfly failed", e)
        return items, 0
    for hm in re.finditer(r"<h[2-4][^>]*>(.*?)</h[2-4]>", page, re.S):
        head = clean(re.sub(r"<[^>]+>", "", hm.group(1)))
        if "coming soon" in head.lower() or not re.search(r"camp", head, re.I):
            continue
        m = BF_RANGE.search(head)
        if not m:
            continue
        mon1, day1, mon2, day2, year = m.groups()
        d1 = confirm_date(day1, month_num(mon1), year)
        d2 = confirm_date(day2, month_num(mon2 or mon1), year)
        if not d1 or not d2 or d2 < d1:
            continue
        # the "More Info HERE" link that follows the heading
        tail = page[hm.end(): hm.end() + 6000]
        nxt = re.search(r"<h[2-4]", tail)
        seg = tail[: nxt.start()] if nxt else tail
        links = [u for u in re.findall(r'href="(https?://[^"]+)"', seg)
                 if "butterflyonline.com" not in u]
        if not links:
            continue
        club = re.split(r"\s+[–-]\s+", head)[0]
        summary = summarise(text_of(seg).replace("\n", " "), 200)
        items.append(blank(
            id="bf-" + make_id(links[0], d1),
            title=head.split(" – ")[0] + (" " + re.split(r"\s+[–-]\s+", head)[1]
                                           if len(re.split(r"\s+[–-]\s+", head)) > 2 else ""),
            start=d1.isoformat(), end=d2.isoformat(),
            category=categorise(head, summary, "", (d2 - d1).days + 1),
            summary=summary, url=links[0], source="butterfly",
            organiser=club,
        ))
    log(f"butterfly: {len(items)} items")
    return items, 1


# --- Borussia Düsseldorf (DE) ---------------------------------------------
# Both feeds are structured: the TT-Schule embeds its course list as JSON
# (window.ttschuleData) and the kids' holiday camps are a plain booking table.

BOR_VENUE = dict(venue="Borussia Düsseldorf",
                 area="Deutsches Tischtennis-Zentrum, Düsseldorf",
                 address="", country="Germany", city="Düsseldorf",
                 organiser="Borussia Düsseldorf")
TTS_URL = "https://tt-schule.borussia-duesseldorf.com/kurse/kurstermine-anmeldung"
TTS_INFO = "https://tt-schule.borussia-duesseldorf.com/"
BFC_URL = "https://www.borussia-duesseldorf.com/applications/feriencamp/"
BFC_INFO = "https://www.borussia-duesseldorf.com/verein/ihr-teamevent/feriencamps-fuer-kinder"


def _de_date(s):
    m = re.fullmatch(r"(\d{1,2})[./](\d{1,2})[./](20\d\d)", s.strip())
    return confirm_date(m.group(1), m.group(2), m.group(3)) if m else None


def _euro(p):
    try:
        v = float(p)
    except (TypeError, ValueError):
        return ""
    return f"€{v:.0f}" if v.is_integer() else f"€{v:.2f}"


def source_borussia_ttschule():
    items = []
    try:
        page = fetch(TTS_URL)
    except (urllib.error.URLError, OSError) as e:
        log("borussia tt-schule failed", e)
        return items, 0
    marker = "window.ttschuleData = "
    i = page.find(marker)
    if i < 0:
        log("borussia tt-schule: data block not found")
        return items, 0
    try:
        data = json.JSONDecoder().raw_decode(page, i + len(marker))[0]
    except ValueError:
        return items, 0
    for k in data.get("kurse") or []:
        d1, d2 = _de_date(k.get("dateStart", "")), _de_date(k.get("dateEnd", ""))
        rates = list((k.get("rates") or {}).values())
        open_rates = [r for r in rates if r.get("availability") != 0]
        if not d1 or not d2 or not open_rates:
            continue  # fully booked: the public can't sign up
        feats = clean(k.get("features"))
        days = (d2 - d1).days + 1
        title = f"Borussia Düsseldorf TT-Schule {days}-day course"
        extras = []
        if re.search(r"damenkurs", feats, re.I):
            title += " for women"
            extras.append("A women-only course.")
        if re.search(r"heimspiel", feats, re.I):
            extras.append("Includes a ticket to a Borussia home match.")
        no_night = [r for r in open_rates if str(r.get("isOvernight")) == "0"]
        night = [r for r in open_rates if str(r.get("isOvernight")) == "1"]
        price = []
        if no_night:
            price.append(_euro(no_night[0]["price"]) + " without overnight stay")
        if night:
            price.append(_euro(night[0]["price"]) + " with overnight stay")
        summary = ("Coaching course for amateur players at the German Table Tennis Centre, "
                   "home of Borussia Düsseldorf's table tennis school. " + " ".join(extras)).strip()
        items.append(blank(
            id="bor-tts-" + re.sub(r"\W+", "-", k.get("courseId", "")) + "-" + d1.isoformat(),
            title=title, start=d1.isoformat(), end=d2.isoformat(),
            category="Residential camp" if night and not no_night else "Adult & club camp",
            summary=summary, url=TTS_URL, source="borussia",
            ages="Juniors and adults", level="All levels",
            price=", ".join(price), residential=bool(night), **BOR_VENUE,
        ))
    log(f"borussia tt-schule: {len(items)} bookable courses")
    return items, 1


def source_borussia_feriencamp():
    items = []
    try:
        page = fetch(BFC_URL)
    except (urllib.error.URLError, OSError) as e:
        log("borussia feriencamp failed", e)
        return items, 0
    seasons = {"Neujahresferiencamp": "New Year", "Osterferiencamp": "Easter",
               "Sommerferiencamp": "Summer", "Herbstferiencamp": "Autumn",
               "Weihnachtsferiencamp": "Christmas", "Pfingstferiencamp": "Whitsun"}
    for block in re.split(r'<div class="kurs">', page)[1:]:
        def field(cls):
            m = re.search(r'<div class="' + cls + r'">(.*?)</div>', block, re.S)
            return clean(re.sub(r"<[^>]+>", " ", m.group(1))) if m else ""
        dm = re.search(r"(\d{2}\.\d{2}\.20\d\d)\s*-\s*(\d{2}\.\d{2}\.20\d\d)", field("kurs_datum"))
        pm = re.search(r"(\d+)", field("kurs_plaetze"))
        if not dm or not pm or int(pm.group(1)) == 0:
            continue  # unparseable or fully booked
        d1, d2 = _de_date(dm.group(1)), _de_date(dm.group(2))
        if not d1 or not d2:
            continue
        name = re.sub(r"^Kurs-Nummer:\s*", "", field("kurs_nummer"))
        season = seasons.get(re.sub(r"\s*\d+$", "", name), "")
        price = re.search(r"(\d+)", field("kurs_preis"))
        items.append(blank(
            id="bor-fc-" + d1.isoformat(),
            title=f"Borussia Düsseldorf {season + ' ' if season else ''}holiday camp for kids",
            start=d1.isoformat(), end=d2.isoformat(), time="08:30",
            category="Holiday camp",
            summary=("Table tennis and movement holiday camp for 8 to 12-year-olds with little or no club "
                     "experience: at least two hours of table tennis a day plus games, with lunch included."),
            url=BFC_INFO, source="borussia", ages="8 to 12", level="Beginner",
            price="€" + price.group(1) if price else "",
            **BOR_VENUE,
        ))
    log(f"borussia feriencamp: {len(items)} bookable camps")
    return items, 1


# --- club pages with a dated heading ("2026 WINTER", "2026 CHRISTMAS CAMP") ---

MON = r"(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?"
RANGE_RX = re.compile(
    MON + r"\s+(\d{1,2})(?:st|nd|rd|th)?"
    r"((?:\s*(?:,|and|&|-|–|to)\s*(?:" + MON + r"\s+)?\d{1,2}(?:st|nd|rd|th)?)+)", re.I)
HEAD_RX = re.compile(r"\b(20\d\d)\b", re.I)
HEAD_WORDS = re.compile(r"camp|winter|summer|spring|christmas|holiday|break|easter|thanksgiving", re.I)
STOP_RX = re.compile(r"previous camps|past camps|testimonials", re.I)


def _dated_ranges(text):
    """Yield (heading, start, end) for date ranges under a heading with a year."""
    lines = text.split("\n")
    out, seen = [], set()
    i = 0
    while i < len(lines):
        line = lines[i]
        hm = HEAD_RX.search(line)
        if hm and HEAD_WORDS.search(line + " " + " ".join(lines[i + 1:i + 2])) and len(line) < 70 \
                and not RANGE_RX.search(line):
            year = int(hm.group(1))
            heading = line
            for j in range(i + 1, min(i + 30, len(lines))):
                if STOP_RX.search(lines[j]):
                    break
                if j > i + 1 and HEAD_RX.search(lines[j]) and HEAD_WORDS.search(lines[j]) \
                        and len(lines[j]) < 70 and not RANGE_RX.search(lines[j]):
                    break
                # "July 25 – August 1 and August 1 – August 8": split separate ranges
                parts = re.split(r"\s+and\s+(?=" + MON + r"\s+\d)|\s*/\s*|;", lines[j], flags=re.I)
                for m in (mm for part in parts if part for mm in RANGE_RX.finditer(part)):
                    m1, day1, tail = month_num(m.group(1)[:3]), m.group(2), m.group(3)
                    toks = re.findall(MON + r"|\d{1,2}", tail, re.I)
                    m2, day2 = m1, day1
                    for tk in re.finditer(MON + r"|(\d{1,2})", tail, re.I):
                        if tk.group(0)[0].isalpha():
                            m2 = month_num(tk.group(0)[:3])
                        else:
                            day2 = tk.group(0)
                    del toks
                    d1 = confirm_date(day1, m1, year)
                    y2 = year + 1 if m2 < m1 else year
                    d2 = confirm_date(day2, m2, y2)
                    if not d1 or not d2 or not (0 < (d2 - d1).days <= 21):
                        continue
                    if (d1, d2) in seen:
                        continue
                    seen.add((d1, d2))
                    out.append((heading, d1, d2))
        i += 1
    return out


def _club_source(name, pages, base):
    """pages: list of (url, title_fn). base: fixed fields for every item."""
    items, loaded = [], 0
    for url in pages:
        try:
            t = text_of(fetch(url))
        except (urllib.error.URLError, OSError) as e:
            log(f"{name} failed {url}: {e}")
            continue
        loaded += 1
        ranges = _dated_ranges(t)
        by_head = {}
        for h, d1, d2 in ranges:
            by_head.setdefault(h, []).append((d1, d2))
        for h, lst in by_head.items():
            lst.sort()
            for n, (d1, d2) in enumerate(lst, 1):
                title = base["title_fn"](h)
                if len(lst) > 1:
                    title += f" (week {n})"
                fields = {k: v for k, v in base.items() if k != "title_fn"}
                items.append(blank(
                    id=f"{name}-" + make_id(url, d1, d2),
                    title=title, start=d1.isoformat(), end=d2.isoformat(), url=url,
                    source=name,
                    category=fields.pop("category", None) or categorise(title, fields.get("summary", ""), "", (d2 - d1).days + 1),
                    **fields))
    log(f"{name}: {len(items)} items from {loaded} pages")
    return items, loaded


def _title_case_heading(h):
    h = clean(h)
    if h.isupper():
        h = h.title()
    return h


def source_ttamerica():
    return _club_source("ttamerica", [
        "https://www.ttamerica.org/winter-camp",
        "https://www.ttamerica.org/thanksgiving-camp",
        "https://www.ttamerica.org/summer-camp",
        "https://www.ttamerica.org/spring-camp",
    ], dict(
        title_fn=lambda h: "Table Tennis America " + re.sub(r"\b20\d\d\b\s*", "", _title_case_heading(h)).strip() +
        ("" if re.search(r"camp", h, re.I) else " camp"),
        venue="Table Tennis America", area="Fremont, California",
        address="42670 Albrae St, Fremont, CA 94538", country="United States", city="Fremont",
        summary="Full-day camp for players aged 5 and up, from complete beginners to competitive juniors, 9:30am to 4pm with half-day options.",
        ages="5 and up", level="All levels", organiser="Table Tennis America", time="09:30",
        category="Holiday camp"))


def source_mdttc():
    return _club_source("mdttc", ["https://www.mdttc.com/table-tennis-camps"], dict(
        title_fn=lambda h: "Maryland Table Tennis Center " + re.sub(r"\b20\d\d\b\s*", "", _title_case_heading(h)).strip(),
        venue="Maryland Table Tennis Center", area="Gaithersburg, Maryland",
        address="18761 North Frederick Avenue, Gaithersburg, MD 20879", country="United States", city="Gaithersburg",
        summary="Full and half-day holiday camp at one of the longest-running US camp programmes, with 2 to 3 coaches per session.",
        level="All levels", organiser="Maryland Table Tennis Center", category="Holiday camp"))


def source_paddlepalace():
    return _club_source("paddlepalace", ["https://paddlepalaceclub.com/camps/"], dict(
        title_fn=lambda h: "Paddle Palace " + re.sub(r"\b20\d\d\b\s*", "", _title_case_heading(h)).strip(),
        venue="Paddle Palace Club", area="Tigard, Oregon",
        address="12230 SW Main Street, Tigard, OR 97223", country="United States", city="Tigard",
        summary="Youth table tennis camp at the historic Paddle Palace club for ages 7 to 18 and all skill levels.",
        ages="7 to 18", level="All levels", organiser="Paddle Palace Club", category="Holiday camp"))


def source_ttcampshungary():
    return _club_source("ttcampshungary", ["https://www.ttcampshungary.com/summertrainingcamps"], dict(
        title_fn=lambda h: "TT Camps Hungary: " + re.sub(r"\s*\b20\d\d\b", "", _title_case_heading(h)).strip(),
        venue="SPINCITY Buda", area="Budapest", address="", country="Hungary", city="Budapest",
        summary="Week-long training camp for players of all ages and standards, limited to 16 players a week, led by coaches with Olympic experience.",
        ages="All ages", level="All standards", organiser="TT Camps Hungary", category="Residential camp"))


# --- Spanish federation (RFETM) camp agenda: dated cards, all of Spain -----

RFETM_URL = "https://rfetm.es/agenda-campus"
RFETM_DATE = re.compile(r"Del\s+(\d{2})-(\d{2})-(20\d\d)\s+al\s+(\d{2})-(\d{2})-(20\d\d)")


def _rfetm_place(lugar):
    """'Pabellón Las Fuentes, Utebo (Zaragoza)' -> venue, city, address."""
    lugar = clean(lugar)
    m = re.match(r"^(.*?)\s*\(([^)]*)\)\s*$", lugar)
    if m:
        parts = [p.strip() for p in m.group(1).split(",") if p.strip()]
        city = parts[-1] if parts else ""
        venue = ", ".join(parts[:-1])
        return venue, city, lugar
    if "," not in lugar:
        return "", lugar, lugar
    return lugar.split(",")[0].strip(), "", lugar


def source_rfetm():
    items = []
    try:
        page = fetch(RFETM_URL)
    except (urllib.error.URLError, OSError) as e:
        log("rfetm failed", e)
        return items, 0
    for card in re.split(r'<div class="col-12 col-lg-6 card', page)[1:]:
        card = re.split(r"Otros contenidos|<footer", card)[0]  # last card runs into the footer
        tm = re.search(r'<h5[^>]*>(.*?)</h5>', card, re.S)
        txt = text_of(card)
        dm = RFETM_DATE.search(txt)
        if not tm or not dm:
            continue
        d1 = confirm_date(dm.group(1), dm.group(2), dm.group(3))
        d2 = confirm_date(dm.group(4), dm.group(5), dm.group(6))
        if not d1 or not d2 or d2 < d1:
            continue
        title = clean(re.sub(r"<[^>]+>", " ", tm.group(1)))
        org = re.search(r"Organiza:\s*([^\n]+)", txt)
        lug = re.search(r"Lugar:\s*([^\n]+)", txt)
        venue, city, address = _rfetm_place(lug.group(1) if lug else "")
        desc = re.search(r'<div class="mt-2">(.*?)</div>', card, re.S)
        summary = summarise(text_of(desc.group(1)).replace("\n", " ")) if desc else ""
        links = re.findall(r'href="([^"]+)"', card)
        ext = [u for u in links if u.startswith("http") and "rfetm.es" not in u]
        pdf = [urllib.parse.quote(urllib.parse.urljoin(RFETM_URL, html.unescape(u)), safe=":/%?=&")
               for u in links if u.lower().endswith(".pdf")]
        url = ext[0] if ext else (pdf[0] if pdf else RFETM_URL)
        items.append(blank(
            id="rfetm-" + make_id(title, d1),
            title=title, start=d1.isoformat(), end=d2.isoformat(),
            venue=venue, area=clean(lug.group(1)) if lug else "", address=address,
            city=city, country="Spain",
            category=categorise(title, summary, "", (d2 - d1).days + 1),
            summary=summary, url=url, source="rfetm",
            organiser=clean(org.group(1)) if org else "",
        ))
    log(f"rfetm: {len(items)} items")
    return items, 1


# --- Bordtennis Danmark calendar (The Events Calendar REST API) -----------

DK_API = "https://bordtennisdanmark.dk/wp-json/tribe/events/v1/events"
DK_CAMP_CATS = {"5-traeningslejre-camps-festivaler"}


def source_bordtennisdanmark():
    items, loaded = [], 0
    url = DK_API + "?per_page=50&start_date=" + TODAY.isoformat()
    for _ in range(10):  # pages
        try:
            data = json.loads(fetch(url, accept="application/json"))
        except (urllib.error.URLError, OSError, ValueError) as e:
            log("bordtennisdanmark failed", e)
            break
        loaded += 1
        for e in data.get("events") or []:
            cats = {c.get("slug") for c in e.get("categories") or []}
            if not cats & DK_CAMP_CATS:
                continue
            title = clean(e.get("title"))
            try:
                d1 = dt.date.fromisoformat(e["start_date"][:10])
                d2 = dt.date.fromisoformat(e["end_date"][:10])
            except (KeyError, ValueError):
                continue
            v = e.get("venue") or {}
            if isinstance(v, list):
                v = v[0] if v else {}
            summary = summarise(text_of(e.get("description") or "").replace("\n", " "))
            addr = ", ".join(x for x in [v.get("address"), " ".join(y for y in [v.get("zip"), v.get("city")] if y)] if x)
            t = e["start_date"][11:16] if not e.get("all_day") else ""
            items.append(blank(
                id="dk-" + str(e.get("id")),
                title=title, start=d1.isoformat(), end=d2.isoformat(),
                time=t if t and t != "00:00" else "",
                venue=clean(v.get("venue")), area=clean(v.get("city")), address=clean(addr),
                city=clean(v.get("city")), country="Denmark",
                category=categorise(title, summary, "", (d2 - d1).days + 1),
                summary=summary, url=e.get("website") or e.get("url") or "",
                source="bordtennisdanmark",
                organiser=clean(((e.get("organizer") or [{}]) or [{}])[0].get("organizer", ""))
                if isinstance(e.get("organizer"), list) else "",
            ))
        url = data.get("next_rest_url")
        if not url:
            break
        time.sleep(0.5)
    log(f"bordtennisdanmark: {len(items)} camps from {loaded} pages")
    return items, loaded


# --- Nordic Table Tennis (SE / ES): camps with open registration -----------
# The listing page embeds its camp index in the Next.js payload (route, country,
# category, start timestamp, badge). Dates, venue and price come from each camp's
# page. Only camps with an English page are taken: those are the ones written
# for international players; Swedish-only pages target Swedish club players.

NORDIC_BASE = "https://nordictabletennis.com"
NORDIC_LIST = NORDIC_BASE + "/en/tour-category/kommande/"
NORDIC_COUNTRY = {"sweden": "Sweden", "spain": "Spain"}
EN_MONTHS = r"(January|February|March|April|May|June|July|August|September|October|November|December)"
NORDIC_RANGE = re.compile(
    EN_MONTHS + r"\s+(\d{1,2})\s*(?:[-–]|to)\s*(?:" + EN_MONTHS + r"\s+)?(\d{1,2})(?:,\s*(20\d\d))?", re.I)


def _next_payload(page):
    chunks = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)</script>', page, re.S)
    out = []
    for c in chunks:
        try:
            out.append(json.loads('"' + c + '"'))
        except ValueError:
            pass
    return "".join(out)


def _nordic_fields(text):
    """Label/value pairs from the camp page's information table."""
    lines = text.split("\n")
    fields = []
    labels = re.compile(r"^(Location|Dates?\b.*|Who(?:’s| is| would)? ?(?:it|is it)? for.*|Who’s it for|"
                        r"(?:Total )?Cost\b.*)$", re.I)
    for i, l in enumerate(lines[:-1]):
        if labels.match(l) and len(l) < 40:
            fields.append((l.strip(), lines[i + 1].strip()))
    return fields


def source_nordic():
    items = []
    try:
        page = fetch(NORDIC_LIST)
    except (urllib.error.URLError, OSError) as e:
        log("nordic failed", e)
        return items, 0
    txt = _next_payload(page)
    i = txt.find('"pages":[')
    if i < 0:
        log("nordic: camp index not found")
        return items, 0
    try:
        pages = json.JSONDecoder().raw_decode(txt, i + len('"pages":'))[0]
    except ValueError:
        return items, 0
    skipped = []
    for pg in pages:
        if "open" not in (pg.get("badge") or "").lower():
            continue  # only camps with open registration
        url = NORDIC_BASE + pg["route"]
        try:
            text = text_of(fetch(url))
        except (urllib.error.URLError, OSError):
            continue
        time.sleep(0.5)
        fields = _nordic_fields(text)
        dates = [(k, v) for k, v in fields if k.lower().startswith("date")]
        if not dates:
            skipped.append(pg.get("title"))  # Swedish-only page: aimed at Swedish club players
            continue
        title = clean(pg.get("title"))
        ts = pg.get("sortTimestamp")
        ts_date = dt.datetime.fromtimestamp(ts / 1000, dt.timezone.utc).date() if ts else None
        title_year = re.search(r"\b(20\d\d)\b", title + " " + (pg.get("description") or ""))
        get = lambda pre: next((v for k, v in fields if k.lower().startswith(pre)), "")
        loc, who = get("location"), get("who")
        # "Cost" / "Total cost" / "Cost for Youth": {"": "...", "youth": "...", "seniors": "..."}
        costs = {}
        for k, v in fields:
            cm = re.match(r"^(?:Total )?Cost\b\s*(?:for\s*)?(.*)$", k, re.I)
            if cm:
                costs[cm.group(1).strip().lower()] = v
        residential = bool(re.search(r"(stay(?:ing)? at|Accommodation at)[^\n]*(hotel|hostel)", text, re.I))
        # location "Söderhamn (Kungsgatan 30A, 82630 Söderhamn, Sweden)" / "Altea (Spain)"
        m = re.match(r"^(.*?)\s*\((.*)\)\s*$", loc)
        outer, inner = (m.group(1), m.group(2)) if m else (loc, "")
        city = outer.split(",")[-1].strip()
        country = NORDIC_COUNTRY.get(pg.get("filterValue"), "")
        venue, address = "", ""
        if inner and inner.strip() not in NORDIC_COUNTRY.values():
            parts = [x.strip() for x in inner.split(",")]
            if parts and not re.search(r"\d", parts[0]) and len(parts) > 1:
                venue, parts = parts[0], parts[1:]
            address = ", ".join(parts)
            if city and city.lower() not in address.lower():
                address += ", " + outer
        # intro paragraph for the summary
        # intro: first real paragraph after the tab labels ("Information Coach Outline Cost …")
        intro, seen_tabs = "", False
        for l in text.split("\n"):
            if l.startswith("Information"):
                seen_tabs = True
                continue
            if seen_tabs and len(l) > 80:
                intro = l
                break
        ages = ""
        am = re.search(r"up to age (\d+)", who, re.I) or re.search(r"participants up to age (\d+)", who, re.I)
        if am:
            ages = "Up to " + am.group(1)
        am = re.search(r"minimum age (?:is |to participate is )?(\d+)", who, re.I)
        if am:
            ages = am.group(1) + "+"
        cat = {"senior": "Adult & club camp", "women": "Adult & club camp", "junior": "Holiday camp"}.get(
            pg.get("categoryValue")) or categorise(title, intro, "", 2)
        for label, value in dates:
            dm = NORDIC_RANGE.search(value)
            if not dm:
                continue
            m1, d1s, m2, d2s, yr = dm.groups()
            year = yr or (title_year.group(1) if title_year else None)
            mo1, mo2 = month_num(m1[:3]), month_num((m2 or m1)[:3])
            d1 = confirm_date(d1s, mo1, year)
            d2 = confirm_date(d2s, mo2, (int(year) + 1 if year and mo2 < mo1 else year))
            if not d1 or not d2:
                continue
            # cross-check with the site's own start timestamp (main date line only)
            if len(dates) == 1 and ts_date and abs((d1 - ts_date).days) > 1:
                log(f"nordic: date mismatch for {title}: {d1} vs {ts_date}, skipped")
                continue
            suffix = re.sub(r"^Dates?\s*(?:for\s*|:\s*)?", "", label, flags=re.I).strip(" :")
            t = title + (f" ({suffix.lower()})" if suffix else "")
            # price and ages for this part ("Dates for Youth" -> "Cost for Youth")
            is_youth = bool(re.search(r"youth|junior|young", suffix, re.I))
            is_adult = bool(re.search(r"adult|senior", suffix, re.I))
            if suffix and (is_youth or is_adult):
                key = next((c for c in costs if (is_youth and re.search(r"youth|junior", c)) or
                            (is_adult and re.search(r"adult|senior", c))), None)
                price = costs.get(key, "")
                part_ages = ages if is_youth else "Adults"
                part_cat = cat if pg.get("categoryValue") in ("senior", "women", "junior") else \
                    ("Holiday camp" if is_youth else "Adult & club camp")
            else:
                price = "; ".join((c.capitalize() + ": " if c else "") + v for c, v in costs.items())
                part_ages = ages
                part_cat = cat
            items.append(blank(
                id="nordic-" + make_id(url, d1, suffix),
                title=t, start=d1.isoformat(), end=d2.isoformat(),
                venue=venue, area=outer, address=address, city=city, country=country,
                category=part_cat, summary=summarise(intro), url=url, source="nordic",
                ages=part_ages, price=price, organiser="Nordic Table Tennis",
                residential=residential,
            ))
    if skipped:
        log("nordic: skipped Swedish-only pages:", "; ".join(skipped))
    log(f"nordic: {len(items)} items")
    return items, 1


# --- TopSpeed (Germany and Croatia) -----------------------------------------
# A shop: each course location is a product, and its dates are the options of
# the "Termin" choice ("12.02.27-14.02.27").

TS_URL = "https://topspeed-tt.com/Lehrgaenge/"
TS_RANGE = re.compile(r"(\d{2})\.(\d{2})\.(\d{2})\s*-\s*(\d{2})\.(\d{2})\.(\d{2})")
# Checked on each product page. A new location is still listed, without a venue.
TS_PLACES = {
    "dachau": dict(venue="Turnhalle der Montessori Schule", area="Dachau, Bavaria", city="Dachau",
                   address="Geschwister-Scholl-Str. 2, 85221 Dachau, Germany"),
    "putzbrunn": dict(venue="PSV Dreifachturnhalle", area="Putzbrunn, Bavaria", city="Putzbrunn",
                      address="Hohenbrunner Str. 5, 85640 Putzbrunn, Germany"),
    "utting": dict(venue="Turnhalle des TSV Utting", area="Utting am Ammersee, Bavaria",
                   city="Utting am Ammersee", address="Auray Str. 13, 86919 Utting am Ammersee, Germany"),
    "ailingen": dict(venue="Rotach-Halle", area="Ailingen, Lake Constance", city="Ailingen",
                     address="Leonie-Fürst-Str. 6, 88048 Ailingen, Germany"),
    "vrsar": dict(venue="Sporthalle Saline", area="Vrsar, Istria", city="Vrsar", country="Croatia",
                  address="Pentalon 1F, 52450 Vrsar, Croatia"),
    "umag": dict(venue="Grundschule Umag sports hall", area="Umag, Istria", city="Umag", country="Croatia",
                 address="Skolska ulica 14, 52470 Umag, Croatia"),
}


def source_topspeed():
    items, pages = [], 0
    try:
        listing = fetch(TS_URL)
    except (urllib.error.URLError, OSError) as e:
        log("topspeed failed", e)
        return items, 0
    links = sorted(set(re.findall(r'href="(https://topspeed-tt\.com/TT-Lehrgaenge-in-[^"?#]+)"', listing)))
    for url in links:
        try:
            page = fetch(url)
        except (urllib.error.URLError, OSError) as e:
            log("topspeed page failed", url, e)
            continue
        pages += 1
        slug = re.search(r"TT-Lehrgaenge-in-([^/]+)", url).group(1)
        key = slug.split("-")[0].lower()
        place = dict(TS_PLACES.get(key) or {})
        if not place:
            log("topspeed: new location, add its venue to TS_PLACES:", url)
            place["city"] = slug.split("-")[0]
        place.setdefault("country", "Croatia" if "Kroatien" in slug else "Germany")
        # "not-combinable" options can't be booked with the current selection
        labels = re.findall(r'<label class="([^"]*configurator-option-label[^"]*)"[^>]*?title="([^"]*)"', page)
        dates = set()
        for cls, title in labels:
            m = TS_RANGE.fullmatch(title.strip())
            if not m or "not-combinable" in cls:
                continue
            g = m.groups()
            d1, d2 = confirm_date(g[0], g[1], "20" + g[2]), confirm_date(g[3], g[4], "20" + g[5])
            if d1 and d2:
                dates.add((d1, d2))
        if not dates:
            log("topspeed: no bookable dates on", url)
        for d1, d2 in sorted(dates):
            items.append(blank(
                id=f"ts-{key}-{d1.isoformat()}",
                title=f"TopSpeed table tennis course, {place['city']}",
                start=d1.isoformat(), end=d2.isoformat(), category="Adult & club camp",
                summary=("Table tennis course run by the TopSpeed table tennis school, with players "
                         "grouped by playing strength."),
                url=url, source="topspeed", level="All levels", organiser="TopSpeed Table Tennis", **place,
            ))
    log(f"topspeed: {len(items)} items from {pages} pages")
    return items, pages


# --- Zugbrücke Grenzau table tennis school (DE) -----------------------------
# Hotel packages (full board, course included) with a "Termine" list such as
# "Ostern 26.03.-29.03.2027". The regular weekend and week packages print no
# dates, so they give nothing here.

ZUG_URL = "https://www.zugbruecke.de/spa-sport/tischtennis-schule/"
ZUG_RANGE = re.compile(
    r"^(?P<name>[^\d\n]*?)\s*(?P<d1>\d{1,2})\.(?P<m1>\d{1,2})\.(?P<y1>20\d\d)?\s*[-–]\s*"
    r"(?P<d2>\d{1,2})\.(?P<m2>\d{1,2})\.(?P<y2>20\d\d)\s*$", re.M)
ZUG_WORDS = re.compile(  # "vom 25. bis 27. Juni 2027"
    r"vom\s+(\d{1,2})\.\s*bis\s+(\d{1,2})\.\s*(Januar|Februar|März|April|Mai|Juni|Juli|August|"
    r"September|Oktober|November|Dezember)\s+(20\d\d)")
ZUG_MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August",
              "September", "Oktober", "November", "Dezember"]
ZUG_HOLIDAYS = {"Ostern": "Easter", "Christi Himmelfahrt": "Ascension Day", "Pfingsten": "Whitsun",
                "Fronleichnam": "Corpus Christi", "Allerheiligen": "All Saints' Day"}
ZUG_COURSES = {  # page slug: (title, focus, ages, level)
    "xl-lehrgaenge": ("long weekend course", "Long holiday-weekend course", "", "All levels"),
    "spezialtraining-noppenlehrgang": ("pimples course", "Special course on playing with pimpled rubbers", "", ""),
    "spezialtraining-seniorenlehrgang": ("seniors' course", "Special course for senior players", "Seniors", ""),
    "spezialtraining-aufschlag-rueckschlag": (
        "serve and return course", "Special course on serve, return and the opening ball", "", ""),
    "spezialtraining-anfaenger": ("beginners' course", "Special course on the basics for beginners", "", "Beginner"),
}


def source_zugbruecke():
    items, pages = [], 0
    try:
        listing = fetch(ZUG_URL)
    except (urllib.error.URLError, OSError) as e:
        log("zugbruecke failed", e)
        return items, 0
    slugs = sorted(set(re.findall(
        r"https://www\.zugbruecke\.de/angebote/((?:xl-lehrg|spezialtraining|tischtennis)[a-z0-9-]*)/", listing)))
    for slug in slugs:
        url = f"https://www.zugbruecke.de/angebote/{slug}/"
        try:
            page = fetch(url)
        except (urllib.error.URLError, OSError) as e:
            log("zugbruecke page failed", url, e)
            continue
        pages += 1
        txt = text_of(page)
        found = {}
        for m in ZUG_RANGE.finditer(txt):
            d2 = confirm_date(m["d2"], m["m2"], m["y2"])
            d1 = confirm_date(m["d1"], m["m1"], m["y1"] or m["y2"])
            if d1 and d2 and d1 > d2 and not m["y1"]:
                d1 = confirm_date(m["d1"], m["m1"], int(m["y2"]) - 1)  # over New Year
            if d1 and d2:
                found[d1] = (d2, m["name"].strip(" :–-"))
        for m in ZUG_WORDS.finditer(txt):
            month = ZUG_MONTHS.index(m[3]) + 1
            d1, d2 = confirm_date(m[1], month, m[4]), confirm_date(m[2], month, m[4])
            if d1 and d2:
                found.setdefault(d1, (d2, ""))
        if not found:
            continue
        if slug not in ZUG_COURSES:
            log("zugbruecke: new course page, add it to ZUG_COURSES:", url)
        name, focus, ages, level = ZUG_COURSES.get(slug, ("course", "Table tennis course", "", ""))
        pm = re.search(r"\bab\s+(\d+),(\d\d)\s*€", txt)
        for d1, (d2, label) in sorted(found.items()):
            nights = (d2 - d1).days
            holiday = ZUG_HOLIDAYS.get(label, "")
            items.append(blank(
                id=f"zug-{slug}-{d1.isoformat()}",
                title=f"Zugbrücke Grenzau {holiday + ' ' if holiday else ''}{name}",
                start=d1.isoformat(), end=d2.isoformat(), category="Residential camp",
                summary=(f"{focus} at the hotel and table tennis school in Grenzau, home of Bundesliga club "
                         f"TTC Zugbrücke Grenzau. {nights} nights with full board."),
                url=url, source="zugbruecke", ages=ages, level=level, residential=True,
                price=f"From {_euro(pm[1] + '.' + pm[2])} per person" if pm else "",
                venue="Hotel Zugbrücke Grenzau", area="Grenzau, Höhr-Grenzhausen",
                address="Brexbachstraße 11, 56203 Höhr-Grenzhausen, Germany",
                city="Höhr-Grenzhausen", country="Germany", organiser="Tischtennis-Schule Zugbrücke Grenzau",
            ))
    log(f"zugbruecke: {len(items)} items from {pages} pages")
    return items, pages


# name, function, primary. If every primary source loads zero pages the
# network is blocked and the script refuses to write a near-empty feed.
AUTOMATIC = [
    ("cookeanddeaton", source_cooke_deaton, True),
    ("lodziak", source_lodziak, True),
    ("borussia-ttschule", source_borussia_ttschule, True),
    ("borussia-feriencamp", source_borussia_feriencamp, False),
    ("ttamerica", source_ttamerica, False),
    ("mdttc", source_mdttc, False),
    ("paddlepalace", source_paddlepalace, False),
    ("ttcampshungary", source_ttcampshungary, False),
    ("rfetm", source_rfetm, False),
    ("bordtennisdanmark", source_bordtennisdanmark, False),
    ("nordic", source_nordic, False),
    ("butterfly", source_butterfly, False),
    ("topspeed", source_topspeed, False),
    ("zugbruecke", source_zugbruecke, False),
]

# --------------------------------------------------------------------------
# geocoding
# --------------------------------------------------------------------------

UK_POSTCODE = re.compile(r"\b([A-Z]{1,2}\d[A-Z\d]?)\s*(\d[A-Z]{2})\b", re.I)
NOMINATIM_CC = {"Norway": "no", "Malta": "mt", "United Kingdom": "gb", "United States": "us", "Canada": "ca",
                "Australia": "au", "New Zealand": "nz", "Ireland": "ie",
                "Singapore": "sg", "Germany": "de", "Netherlands": "nl",
                "France": "fr", "Spain": "es", "Austria": "at", "Sweden": "se",
                "China": "cn", "Hong Kong": "hk", "Denmark": "dk", "Belgium": "be",
                "Switzerland": "ch", "Hungary": "hu", "Croatia": "hr", "Italy": "it", "Portugal": "pt", "Japan": "jp"}


def load_geocache():
    """ttc_geocache -> {"pc:..."/"q:...": [lat, lng], "rev:...": city}."""
    cache = {}
    for row in directus.get_items("ttc_geocache", fields="key,lat,lng,city"):
        k = row["key"]
        if k.startswith("rev:"):
            if row.get("city"):
                cache[k] = row["city"]
        elif row.get("lat") is not None and row.get("lng") is not None:
            cache[k] = [row["lat"], row["lng"]]
    return cache


def save_geocache(cache, before):
    """Store the entries this run added (misses are never cached, so they're retried next run)."""
    today = TODAY.isoformat()
    rows = []
    for k, v in cache.items():
        if not v or k in before:
            continue
        if k.startswith("rev:"):
            rows.append({"key": k, "city": v, "checked": today})
        else:
            rows.append({"key": k, "lat": v[0], "lng": v[1], "checked": today})
    if rows:
        directus.upsert("ttc_geocache", rows, pk="key")
    return len(rows)


def geocode(items, cache, offline=False):
    # 1. reuse coordinates from another listing at the same venue
    by_venue = {}
    for it in items:
        if it.get("lat") is not None and it.get("venue"):
            by_venue.setdefault(norm_title(it["venue"]), (it["lat"], it["lng"]))
    for it in items:
        if it.get("lat") is None and it.get("venue") and norm_title(it["venue"]) in by_venue:
            it["lat"], it["lng"] = by_venue[norm_title(it["venue"])]

    # 2. UK postcodes via postcodes.io (bulk, then terminated fallback)
    need = {}
    for it in items:
        if it.get("lat") is not None or it.get("online"):
            continue
        m = UK_POSTCODE.search(it.get("address") or "")
        if m and (it.get("country") in ("", "United Kingdom")):
            pc = (m.group(1) + " " + m.group(2)).upper()
            key = "pc:" + pc
            if key in cache:
                it["lat"], it["lng"] = cache[key]
            else:
                need.setdefault(pc, []).append(it)
    if need and not offline:
        pcs = list(need)
        for i in range(0, len(pcs), 100):
            try:
                res = post_json("https://api.postcodes.io/postcodes",
                                {"postcodes": pcs[i:i + 100]})
            except (urllib.error.URLError, OSError, ValueError) as e:
                log("postcodes.io bulk failed", e)
                break
            for row in res.get("result") or []:
                r = row.get("result")
                if r:
                    cache["pc:" + row["query"].upper()] = [r["latitude"], r["longitude"]]
        for pc in pcs:
            if "pc:" + pc not in cache:
                try:
                    r = json.loads(fetch("https://api.postcodes.io/terminated_postcodes/"
                                         + urllib.parse.quote(pc), ua=UA_BOT))
                    res = r.get("result") or {}
                    if res.get("latitude") is not None:
                        cache["pc:" + pc] = [res["latitude"], res["longitude"]]
                except (urllib.error.URLError, OSError, ValueError):
                    pass
            if "pc:" + pc in cache:
                for it in need[pc]:
                    it["lat"], it["lng"] = cache["pc:" + pc]

    # 3. everywhere else: OpenStreetMap Nominatim, restricted to the item's
    #    country. A result is only trusted when it is verifiably the place:
    #    the same house number on the same street, or a named place whose name
    #    is the venue's name. Street or town centroids are never used.
    missed = set()  # asked and not found this run: one venue can hold many camps
    for it in items:
        if it.get("lat") is not None or it.get("online"):
            continue
        cc = NOMINATIM_CC.get(it.get("country", ""))
        if not cc or not (it.get("address") or it.get("venue")):
            continue
        queries = _queries(it)
        # any query variant already verified wins, before asking Nominatim again
        cached = next((cache[f"q:{cc}:{q}"] for q in queries if cache.get(f"q:{cc}:{q}")), None)
        if cached:
            it["lat"], it["lng"] = cached
            continue
        for q in queries:
            key = f"q:{cc}:{q}"
            if offline:
                break
            if (key, it.get("venue", "")) in missed:
                continue
            hit = _nominatim(q, cc, it.get("venue", ""))
            if hit:  # misses aren't cached, so they're retried next run
                cache[key] = hit
                it["lat"], it["lng"] = hit
                break
            missed.add((key, it.get("venue", "")))
        # the same venue is often listed many times (Borussia); reuse a pin found this run
        if it.get("lat") is not None and it.get("venue"):
            for other in items:
                if other.get("lat") is None and other.get("venue") == it["venue"] and other.get("country") == it.get("country"):
                    other["lat"], other["lng"] = it["lat"], it["lng"]

    # 4. city for the place filter: from the verified pin when a source gave none
    for it in items:
        if it.get("city") or it.get("lat") is None:
            continue
        key = f"rev:{it['lat']:.4f},{it['lng']:.4f}"
        if key not in cache and not offline:
            city = _reverse_city(it["lat"], it["lng"])
            if city:
                cache[key] = city
        if cache.get(key):
            it["city"] = cache[key]



def _reverse_city(lat, lng):
    url = ("https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14"
           f"&accept-language=en&lat={lat}&lon={lng}")
    try:
        res = json.loads(fetch(url, ua=UA_BOT))
    except (urllib.error.URLError, OSError, ValueError) as e:
        log("nominatim reverse failed", lat, lng, e)
        return None
    finally:
        time.sleep(1.1)
    a = res.get("address") or {}
    return a.get("town") or a.get("city") or a.get("village") or a.get("municipality") or None


def _queries(it):
    qs = []
    addr = it.get("address") or ""
    if addr:
        a = re.sub(r"\b(unit|suite|ste\.?|apt\.?|level)\s*[\w-]+\s*,?\s*", "", addr, flags=re.I)
        a = re.sub(r"\s+,", ",", a).strip(" ,")
        qs.append(a)
        if a != addr:
            qs.append(addr)
    if it.get("venue"):
        qs.append(", ".join(x for x in [it["venue"], it.get("area", "")] if x))
        qs.append(it["venue"])
    seen, out = set(), []
    for q in qs:
        if q and q not in seen:
            seen.add(q)
            out.append(q)
    return out


def _nominatim(q, cc, venue):
    url = ("https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3"
           f"&countrycodes={cc}&q=" + urllib.parse.quote(q))
    try:
        res = json.loads(fetch(url, ua=UA_BOT))
    except (urllib.error.URLError, OSError, ValueError) as e:
        log("nominatim failed", q, e)
        return None
    finally:
        time.sleep(1.1)  # Nominatim usage policy: max 1 request/second
    # house number first ("923 S Mason Rd") or after the street ("Brøndby Stadion 8, 2605 …")
    num = re.match(r"\s*(\d+[A-Za-z]?)\b", q) or re.match(r"[^\d,]+?\s(\d+[A-Za-z]?)\s*,", q)
    for r in res or []:
        name = (r.get("display_name") or "").lower()
        if num:
            if re.search(rf"(^|, ){re.escape(num.group(1).lower())}(,|$)", name):
                return [float(r["lat"]), float(r["lon"])]
        elif (venue and name.startswith(venue.lower())
              and int(r.get("place_rank", 0)) >= 22):  # a site, not a suburb/town
            return [float(r["lat"]), float(r["lon"])]
    return None


# --------------------------------------------------------------------------
# merge
# --------------------------------------------------------------------------

def merge(curated, scraped, excluded):
    out, keys = [], {}

    def k_all(it):
        ks = [("t", it["start"], norm_title(it["title"]))]
        if it.get("url"):
            ks.append(("u", it["start"], it["url"].split("?")[0].rstrip("/")))
        if it.get("time") and it.get("venue"):
            ks.append(("v", it["start"], it["time"], norm_title(it["venue"])))
        return ks

    for it in curated + scraped:  # curated first, so it wins
        if it["id"] in excluded:
            continue
        ks = k_all(it)
        if any(k in keys for k in ks):
            continue
        for k in ks:
            keys[k] = it["id"]
        out.append(it)
    return out


SMALL_WORDS = {"a", "an", "and", "at", "for", "in", "of", "on", "or", "the", "to", "with"}


def tidy_title(t):
    t = clean(t)
    # drop a trailing date ("27-28th December 2026"), the page shows dates anyway
    t = re.sub(r"\s*[-–,]?\s*\d{1,2}(?:st|nd|rd|th)?(?:\s*[-–]\s*\d{1,2}(?:st|nd|rd|th)?)?"
               r"\s+[A-Za-z]+\s+20\d\d\s*$", "", t)
    t = re.sub(r"\s+-\s+", " – ", t)
    letters = re.sub(r"[^A-Za-z]", "", t)
    if letters and letters.isupper() and len(letters) > 6:
        words = t.lower().split(" ")
        t = " ".join(w if (i and w in SMALL_WORDS) else w[:1].upper() + w[1:]
                     for i, w in enumerate(words))
    return t


def valid(it):
    try:
        s = dt.date.fromisoformat(it["start"])
        e = dt.date.fromisoformat(it.get("end") or it["start"])
    except (KeyError, ValueError, TypeError):
        return False
    if e < s or not it.get("url") or not it.get("title"):
        return False
    return e >= TODAY  # drop anything that has ended


def normalise(it):
    full = blank()
    full.update({k: v for k, v in it.items() if k in FIELDS or k.startswith("_")})
    if not full["end"]:
        full["end"] = full["start"]
    full["title"] = tidy_title(full["title"])
    if full["category"] not in CATEGORIES:
        days = (dt.date.fromisoformat(full["end"]) - dt.date.fromisoformat(full["start"])).days + 1
        full["category"] = categorise(full["title"], full["summary"], "", days)
    for k in ("lat", "lng"):
        if full[k] in ("", None):
            full[k] = None
        else:
            full[k] = round(float(full[k]), 6)
    return {k: full[k] for k in FIELDS}


# --------------------------------------------------------------------------
# main
# --------------------------------------------------------------------------

ORIGINS = {"cookeanddeaton", "lodziak", "borussia", "ttamerica", "mdttc", "paddlepalace", "ttcampshungary",
           "rfetm", "bordtennisdanmark", "nordic", "butterfly", "topspeed", "zugbruecke"}
MAX_ARCHIVE_SHARE = 0.5  # refuse to drop more than half the live camps (other than ones that ended) in one run


def load_curated():
    """Hand-checked camps from ttc_curated_camps (status "published"), in the pipeline's shape."""
    out = []
    for row in directus.get_items("ttc_curated_camps", filter_={"status": {"_eq": "published"}}):
        c = directus.from_directus_camp(row)
        c["source"] = "curated"
        out.append(c)
    return out


def load_excluded():
    return {r["value"] for r in directus.get_items("ttc_exclusions", fields="value")}


def sync_camps(merged, excluded, dry):
    """Write the feed to ttc_camps. Camps not in it any more are archived (or hidden if excluded),
    never deleted, so their pages and sitemap entries stay."""
    today = TODAY.isoformat()
    now = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    existing = {r["id"]: r for r in directus.get_items("ttc_camps", fields="id,status,slug,first_seen,end,owner_fields")}
    rows, new = [], 0
    for c in merged:
        old = existing.get(c["id"])
        row = directus.to_directus_camp(c)
        row.update({
            "status": "published",
            "slug": (old or {}).get("slug") or directus.camp_slug(c["id"], c["title"], c["start"]),
            "origin": c["source"] if c["source"] in ORIGINS else "curated",
            "first_seen": (old or {}).get("first_seen") or today,
            "last_seen": today,
            "archived_at": None,
        })
        # Fields the organiser's verified owner changed on the site win over every source.
        for k in (old or {}).get("owner_fields") or []:
            if k != "status":
                row.pop(k, None)
        new += old is None
        rows.append(row)
    live = {c["id"] for c in merged}
    gone = [r for r in existing.values() if r["status"] == "published" and r["id"] not in live]
    ended = [r for r in gone if r.get("end") and str(r["end"])[:10] < today]
    dropped = [r for r in gone if r not in ended]
    published = sum(1 for r in existing.values() if r["status"] == "published")
    if published and len(dropped) > MAX_ARCHIVE_SHARE * published:
        log(f"ERROR: {len(dropped)} of {published} live camps dropped out of every source; that looks like "
            "broken sources, so nothing was written. Check the [update] lines above.")
        sys.exit(4)
    archive = [{"id": r["id"], "status": "hidden" if r["id"] in excluded else "archived", "archived_at": now}
               for r in gone]
    hide = [{"id": i, "status": "hidden"} for i in excluded
            if i in existing and existing[i]["status"] != "hidden" and i not in {a["id"] for a in archive}]
    log(f"Directus: {new} new, {len(rows) - new} updated, {len(ended)} ended, {len(dropped)} dropped out, "
        f"{len(hide)} hidden" + (" (dry run: nothing written)" if dry else ""))
    if dry:
        return
    new_rows = [r for r in rows if r["id"] not in existing]
    old_rows = [r for r in rows if r["id"] in existing]
    directus.create_items("ttc_camps", new_rows)
    directus.update_items("ttc_camps", old_rows + archive + hide)
    directus.update_singleton("ttc_settings", {"feed_updated": now, "feed_count": len(merged)})


def main():
    dry = "--dry-run" in sys.argv
    curated = load_curated()
    excluded = load_excluded()

    scraped = []
    primary_pages = 0
    for name, fn, primary in AUTOMATIC:
        try:
            got, pages = fn()
        except Exception as e:  # never let one source break the run
            log(f"{name} crashed: {e!r}")
            got, pages = [], 0
        if primary:
            primary_pages += pages
        STATS[name] = len(got)
        scraped.extend(got)
    if primary_pages == 0:
        log("every primary source loaded zero pages (blocked network?) "
            "- refusing to write a near-empty feed")
        sys.exit(2)

    # excluded entries may be camp ids or URLs
    excluded_urls = {x.split("?")[0].rstrip("/") for x in excluded if x.startswith("http")}
    scraped = [x for x in scraped if (x.get("url") or "").split("?")[0].rstrip("/") not in excluded_urls]

    items = [normalise(x) for x in curated] + [normalise(x) for x in scraped]
    items = [x for x in items if valid(x)]
    curated_n = [x for x in items if x["source"] == "curated"]
    scraped_n = [x for x in items if x["source"] != "curated"]
    merged = merge(curated_n, scraped_n, excluded)

    cache = load_geocache()
    before = set(cache)
    geocode(merged, cache)
    merged.sort(key=lambda x: (x["start"], x.get("time") or "99", x["title"].lower()))
    if not dry:
        log(f"geocache: {save_geocache(cache, before)} new entries")

    log(f"feed: {len(merged)} camps ({len(curated_n)} curated, {len(merged) - len(curated_n)} scraped)")
    sync_camps(merged, excluded, dry)


if __name__ == "__main__":
    main()
