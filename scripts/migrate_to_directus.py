#!/usr/bin/env python3
"""One-time (re-runnable) import of the old JSON data files into the Directus ttc_* collections.

Camps: every camp that ever appeared in data/events.json (read from git history) goes into ttc_camps.
The latest feed is "published"; camps that ended or dropped out are "archived" (their pages stay and
remain in the sitemap); ids listed in data/excluded.json are "hidden".
Also imports data/curated.json, data/excluded.json, data/geocache.json and the About page text.

Run from the repo root:  python3 scripts/migrate_to_directus.py [git-ref]   (default: origin/main)
"""
import html
import json
import pathlib
import re
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ttc_directus as d  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parent.parent
REF = next((a for a in sys.argv[1:] if not a.startswith("--")), "origin/main")


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True, check=True).stdout


def show(path, ref=REF):
    try:
        return git("show", f"{ref}:{path}")
    except subprocess.CalledProcessError:
        return None


def load(path, default):
    raw = show(path)
    return json.loads(raw) if raw else default


ORIGINS = {"cookeanddeaton", "lodziak", "borussia", "ttamerica", "mdttc", "paddlepalace", "ttcampshungary",
           "rfetm", "bordtennisdanmark", "nordic", "butterfly"}


def history():
    """[(commit date, feed)] oldest first, from every commit that touched data/events.json."""
    out = []
    for line in filter(None, git("log", REF, "--reverse", "--format=%H %cs", "--", "data/events.json").split("\n")):
        sha, day = line.split()
        raw = show("data/events.json", sha)
        if raw:
            try:
                out.append((day, json.loads(raw)))
            except ValueError:
                pass
    return out


def migrate_camps(excluded):
    snaps = history()
    if not snaps:
        raise SystemExit("no data/events.json history found")
    seen = {}
    for day, feed in snaps:
        for ev in feed.get("events") or []:
            rec = seen.setdefault(ev["id"], {"first": day})
            rec["last"] = day
            rec["camp"] = ev  # the latest version wins
    latest_day, latest = snaps[-1]
    live = {ev["id"] for ev in latest.get("events") or []}
    existing = {r["id"]: r for r in d.get_items("ttc_camps", fields="id,slug,first_seen")}
    rows = []
    for cid, rec in seen.items():
        c = rec["camp"]
        row = d.to_directus_camp(c)
        status = "hidden" if cid in excluded else ("published" if cid in live else "archived")
        row.update({
            "status": status,
            "slug": (existing.get(cid) or {}).get("slug") or d.camp_slug(cid, c["title"], c.get("start", "")),
            "origin": c.get("source") if c.get("source") in ORIGINS else "curated",
            "first_seen": (existing.get(cid) or {}).get("first_seen") or rec["first"],
            "last_seen": rec["last"],
            "archived_at": None if status == "published" else f"{rec['last']}T23:59:00Z",
        })
        rows.append(row)
    created, updated = d.upsert("ttc_camps", rows)
    counts = {s: sum(r["status"] == s for r in rows) for s in ("published", "archived", "hidden")}
    print(f"ttc_camps: {created} created, {updated} updated from {len(snaps)} snapshots; {counts}")
    d.update_singleton("ttc_settings", {"feed_updated": latest.get("updated"), "feed_count": len(live)})


def migrate_curated():
    items = load("data/curated.json", [])
    rows = []
    for it in items:
        row = d.to_directus_camp({**it, "source": "curated"})
        row.update({"status": "published", "note": None})
        rows.append(row)
    print("ttc_curated_camps: %d created, %d updated" % d.upsert("ttc_curated_camps", rows))


def migrate_excluded():
    values = load("data/excluded.json", [])
    rows = [{"value": v} for v in values]
    print("ttc_exclusions: %d created, %d updated" % d.upsert("ttc_exclusions", rows, pk="value"))
    return set(values)


def migrate_geocache():
    cache = load("data/geocache.json", {})
    rows = []
    for k, v in cache.items():
        if not v:
            continue
        if k.startswith("rev:"):
            rows.append({"key": k, "city": v})
        else:
            rows.append({"key": k, "lat": v[0], "lng": v[1]})
    print("ttc_geocache: %d created, %d updated" % d.upsert("ttc_geocache", rows, pk="key"))


def migrate_about():
    raw = show("about.html")
    if not raw:
        return
    m = re.search(r'<div class="wrap prose">(.*?)</div>\s*</main>', raw, re.S)
    body = m.group(1) if m else ""
    body = re.sub(r"\s*<h1>.*?</h1>", "", body, count=1, flags=re.S)                 # the page renders its own title
    body = re.sub(r'\s*<div data-share-slot[^>]*></div>', "", body)                   # the page adds the share box
    body = re.sub(r'\s*<p><a href="\./">← Back to all camps</a></p>', "", body)       # and the back link
    body = re.sub(r'<a class="kofi"[^>]*>.*?</a>', '<a href="https://ko-fi.com/kipergil">Buy me a coffee on Ko-fi</a>', body, flags=re.S)
    body = body.replace('href="./"', 'href="/"')
    desc = re.search(r'<meta name="description" content="([^"]*)"', raw)
    row = {"slug": "about", "status": "published", "title": "About Table Tennis Camps",
           "description": html.unescape(desc.group(1)) if desc else None, "body": body.strip()}
    print("ttc_pages: %d created, %d updated" % d.upsert("ttc_pages", [row], pk="slug"))


def main():
    excluded = migrate_excluded()
    migrate_curated()
    migrate_geocache()
    migrate_about()
    migrate_camps(excluded)


if __name__ == "__main__":
    main()
