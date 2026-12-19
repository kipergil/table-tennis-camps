"""Small Directus REST client for the Table Tennis Camps collections (standard library only).

Every collection lives under the "tt-camps" folder in Directus and is prefixed ttc_.
Configure with:
  DIRECTUS_URL    default https://directus-kips-u25134.vm.elestio.app
  DIRECTUS_TOKEN  the "TT Camps Service" token (read/write on ttc_* only). In the Claude cloud
                  environment the Directus credential is added by the network proxy automatically.
"""
import hashlib
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

URL = (os.environ.get("DIRECTUS_URL") or "https://directus-kips-u25134.vm.elestio.app").rstrip("/")
TOKEN = os.environ.get("DIRECTUS_TOKEN", "")

# The camp fields shared by ttc_camps and ttc_curated_camps (same names as the pipeline uses).
CAMP_FIELDS = ["title", "start", "end", "time", "category", "organiser", "venue", "area", "city", "country",
               "address", "online", "residential", "summary", "url", "ages", "level", "price", "source",
               "lat", "lng"]


class DirectusError(RuntimeError):
    pass


def _request(method, path, body=None, params=None, attempts=3):
    url = f"{URL}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    headers = {"Content-Type": "application/json", "Accept": "application/json", "User-Agent": "table-tennis-camps-job"}
    if TOKEN:
        headers["Authorization"] = f"Bearer {TOKEN}"
    for attempt in range(attempts):
        req = urllib.request.Request(url, data=data, method=method, headers=headers)
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read()
                return json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            detail = e.read().decode("utf-8", "replace")[:500]
            if e.code >= 500 and attempt + 1 < attempts:
                time.sleep(3 * (attempt + 1))
                continue
            raise DirectusError(f"{method} {path}: {e.code} {detail}") from None
        except urllib.error.URLError as e:
            if attempt + 1 < attempts:
                time.sleep(3 * (attempt + 1))
                continue
            raise DirectusError(f"{method} {path}: {e}") from None


def get_items(collection, fields="*", filter_=None, sort=None):
    params = {"limit": "-1", "fields": fields}
    if filter_:
        params["filter"] = json.dumps(filter_)
    if sort:
        params["sort"] = sort
    return (_request("GET", f"/items/{collection}", params=params) or {}).get("data") or []


def get_singleton(collection):
    return (_request("GET", f"/items/{collection}") or {}).get("data") or {}


def update_singleton(collection, data):
    return _request("PATCH", f"/items/{collection}", body=data)


def create_items(collection, items, chunk=100):
    for i in range(0, len(items), chunk):
        _request("POST", f"/items/{collection}", body=items[i:i + chunk])


def update_items(collection, items, chunk=100):
    """Each item carries its own primary key; Directus applies each item's own changes."""
    for i in range(0, len(items), chunk):
        _request("PATCH", f"/items/{collection}", body=items[i:i + chunk])


def delete_items(collection, keys):
    if keys:
        _request("DELETE", f"/items/{collection}", body=list(keys))


def upsert(collection, items, pk="id"):
    """Create the items that don't exist yet and update the rest. Returns (created, updated)."""
    if not items:
        return 0, 0
    existing = {str(r[pk]) for r in get_items(collection, fields=pk)}
    new = [it for it in items if str(it[pk]) not in existing]
    old = [it for it in items if str(it[pk]) in existing]
    create_items(collection, new)
    update_items(collection, old)
    return len(new), len(old)


# ---------- slugs ----------
FOLD = str.maketrans({"ß": "ss", "ø": "o", "Ø": "o", "æ": "ae", "Æ": "ae", "ł": "l", "Ł": "l", "đ": "d",
                      "Đ": "d", "ı": "i", "İ": "i", "&": " and "})


def slugify(text, max_len=60):
    s = unicodedata.normalize("NFKD", (text or "").translate(FOLD))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    if len(s) > max_len:
        s = s[:max_len].rsplit("-", 1)[0]
    return s or "camp"


def camp_slug(camp_id, title, start=""):
    """URL slug for /camps/<slug>: readable title and year plus a short stable hash of the id, so
    two camps with the same title never collide. Set once when a camp is first stored."""
    year = (start or "")[:4]
    base = slugify(title)
    if year and year not in base:
        base = f"{base}-{year}"
    return f"{base}-{hashlib.sha1(camp_id.encode()).hexdigest()[:6]}"


def to_directus_camp(c):
    out = {k: c.get(k) for k in ["id"] + CAMP_FIELDS if k in c}
    for k in ("start", "end"):
        if out.get(k) == "":
            out[k] = None
    for k in ("lat", "lng"):
        if out.get(k) == "":
            out[k] = None
    out["online"] = bool(out.get("online"))
    out["residential"] = bool(out.get("residential"))
    return out


def from_directus_camp(row):
    """Directus row -> the camp dict the pipeline uses (empty strings rather than nulls)."""
    c = {"id": row.get("id")}
    for k in CAMP_FIELDS:
        v = row.get(k)
        if k in ("lat", "lng"):
            c[k] = v if v is not None else None
        elif k in ("online", "residential"):
            c[k] = bool(v)
        else:
            c[k] = "" if v is None else (str(v)[:10] if k in ("start", "end") else v)
    return c


if __name__ == "__main__":  # quick connectivity check
    try:
        print(len(get_items("ttc_camps", fields="id")), "camps in ttc_camps")
    except DirectusError as e:
        print(e, file=sys.stderr)
        sys.exit(1)
