"""SEO crawl: every sitemap URL with status, title, description, H1, canonical, robots, JSON-LD types and size.

Usage: python3 scripts/seo_crawl.py out.json [base-url]
"""
import re,json,html,ssl,urllib.request,concurrent.futures as cf,collections,sys
import os
ctx=ssl.create_default_context(cafile=os.environ.get("SSL_CERT_FILE"))
B=(sys.argv[2] if len(sys.argv)>2 else "https://www.tabletenniscamps.com").rstrip("/")
def get(u):
  r=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"seo-audit"}),context=ctx,timeout=40); return r.status,r.read().decode("utf-8","replace")
_,sm=get(B+"/sitemap.xml"); urls=re.findall(r"<loc>([^<]+)",sm)
def one(u):
  try: st,h=get(u)
  except Exception as e: return {"url":u,"err":str(e)}
  g=lambda p:(lambda m:html.unescape(m.group(1)) if m else "")(re.search(p,h,re.S))
  lds=[]
  for b in re.findall(r'<script type="application/ld\+json">(.*?)</script>',h,re.S):
    try:
      d=json.loads(b); lds+= d if isinstance(d,list) else [d]
    except: pass
  ev=[d for d in lds if d.get("@type")=="Event"]
  body=re.sub(r"<script.*?</script>|<style.*?</style>","",h,flags=re.S)
  return {"url":u.replace(B,""),"status":st,"bytes":len(h),"words":len(re.sub("<[^>]+>"," ",body).split()),
   "title":g(r"<title>(.*?)</title>"),"desc":g(r'<meta name="description" content="([^"]*)"'),
   "h1":[re.sub("<[^>]+>","",x) for x in re.findall(r"<h1[^>]*>(.*?)</h1>",h,re.S)],
   "canonical":g(r'<link rel="canonical" href="([^"]*)"'),"robots":g(r'<meta name="robots" content="([^"]*)"'),
   "ld":sorted({d.get("@type") for d in lds if isinstance(d,dict)}),
   "event":ev[0] if ev else None,"links":len(re.findall(r'<a [^>]*href="/',h))}
with cf.ThreadPoolExecutor(12) as ex: rows=list(ex.map(one,urls))
json.dump(rows,open(sys.argv[1],"w"),indent=1)
print(len(rows),"pages")
