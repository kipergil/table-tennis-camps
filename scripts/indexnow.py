"""Tell Bing, Yandex and other IndexNow search engines which pages changed (Google doesn't use IndexNow).

Sends every sitemap URL whose lastmod is within the last N days (default 8, so a weekly run covers the week),
plus the hub pages, whose lists change every week. Standard library only; no key needed beyond the public key
file in public/ (IndexNow keys are public by design).

Usage: python3 scripts/indexnow.py [days] [--dry-run]
"""
import datetime, glob, json, os, re, ssl, sys, urllib.request

SITE = "https://www.tabletenniscamps.com"
HUBS = re.compile(r"^/(countries|types|regions|seasons|adults|kids|organisers|de|price-index)?(/|$)")


def main() -> int:
    days = next((int(a) for a in sys.argv[1:] if a.isdigit()), 8)
    dry = "--dry-run" in sys.argv
    keys = [os.path.basename(p)[:-4] for p in glob.glob(os.path.join(os.path.dirname(__file__), "..", "public", "*.txt"))
            if re.fullmatch(r"[0-9a-f]{32}", os.path.basename(p)[:-4])]
    if not keys:
        print("no IndexNow key file in public/"); return 1
    key = keys[0]
    ctx = ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE"))
    xml = urllib.request.urlopen(urllib.request.Request(f"{SITE}/sitemap.xml", headers={"User-Agent": "ttc-indexnow"}), context=ctx, timeout=60).read().decode()
    since = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days)).isoformat()[:10]
    urls = []
    for block in re.findall(r"<url>(.*?)</url>", xml, re.S):
        loc = re.search(r"<loc>([^<]+)</loc>", block).group(1)
        mod = (re.search(r"<lastmod>([^<]+)</lastmod>", block) or [None, ""])[1][:10]
        if (mod and mod >= since) or HUBS.match(loc.replace(SITE, "")):
            urls.append(loc)
    urls = sorted(set(urls))[:10000]
    print(f"{len(urls)} URLs changed in the last {days} days (or hubs)")
    if dry or not urls:
        return 0
    body = json.dumps({"host": SITE.split("//")[1], "key": key, "keyLocation": f"{SITE}/{key}.txt", "urlList": urls}).encode()
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=body, method="POST",
                                 headers={"Content-Type": "application/json; charset=utf-8"})
    try:
        r = urllib.request.urlopen(req, context=ctx, timeout=60)
        print("IndexNow:", r.status)  # 200 or 202 = accepted
    except urllib.error.HTTPError as e:
        print("IndexNow refused:", e.code, e.read()[:300]); return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
