import type { Metadata } from "next";
import { Breadcrumbs, JsonLd, SiteFooter, SiteNav } from "@/components/chrome";
import { Flag } from "@/components/camp-list";
import { type Camp, getUpcomingCamps } from "@/lib/data";
import { yearOf } from "@/lib/hubs";
import { TYPES, countryHref, groupBy } from "@/lib/landing";
import { days, money, parsePrice, priceLabel } from "@/lib/seo";
import { OG_BASE, OG_IMAGE, SITE_NAME, SITE_URL, abs } from "@/lib/site";

export const revalidate = 900;

/** Lowest listed price per training day: "a day" prices as they are, others divided by the camp's days. */
function perDay(c: Camp) {
  const p = parsePrice(c.price, c.country);
  if (!p) return null;
  const daily = / a day$/.test(priceLabel(c));
  return { currency: p.currency, value: daily ? p.price : p.price / days(c) };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

interface Row { name: string; href?: string; flag?: string; currency: string; n: number; total: number; median: number; min: number; max: number }

function rowsBy(camps: Camp[], key: (c: Camp) => string, minN = 3): Row[] {
  const out: Row[] = [];
  for (const g of groupBy(camps, key)) {
    const list = camps.filter((c) => key(c) === g.name).map(perDay).filter((x): x is { currency: string; value: number } => !!x);
    const counts = new Map<string, number>();
    for (const x of list) counts.set(x.currency, (counts.get(x.currency) ?? 0) + 1);
    const cur = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    const vals = list.filter((x) => x.currency === cur).map((x) => x.value);
    if (!cur || vals.length < minN) continue;
    out.push({ name: g.name, currency: cur, n: vals.length, total: g.count, median: median(vals), min: Math.min(...vals), max: Math.max(...vals) });
  }
  return out;
}

const m = (v: number, currency: string) => money({ price: Math.round(v), currency });

export async function generateMetadata(): Promise<Metadata> {
  const y = yearOf(await getUpcomingCamps());
  const title = `Table Tennis Camp Prices ${y}: Cost per Day by Country`;
  const description = "What table tennis camps cost per training day, by country and camp type: the median, lowest and highest listed prices, from every upcoming camp. Updated weekly.";
  return { title: { absolute: title }, description, alternates: { canonical: "/price-index" }, openGraph: { ...OG_BASE, url: "/price-index", title, description, images: [OG_IMAGE] } };
}

export default async function PriceIndex() {
  const camps = await getUpcomingCamps();
  const year = yearOf(camps);
  const byCountry = rowsBy(camps, (c) => c.country).map((r) => ({ ...r, href: countryHref(r.name), flag: r.name }));
  const eur = camps.filter((c) => parsePrice(c.price, c.country)?.currency === "EUR");
  const byType = rowsBy(eur, (c) => c.category).map((r) => ({ ...r, name: TYPES.find((t) => t.category === r.name)?.name ?? r.name, href: `/types/${TYPES.find((t) => t.category === r.name)?.slug ?? ""}` }));
  const stay = rowsBy(eur, (c) => (c.residential ? "With an overnight stay" : "Day camps"));
  const priced = camps.filter((c) => perDay(c)).length;
  const table = (rows: Row[], first: string) => (
    <div className="table-wrap">
      <table className="price-table">
        <thead><tr><th scope="col">{first}</th><th scope="col">Median per day</th><th scope="col">Lowest</th><th scope="col">Highest</th><th scope="col">Camps with a price</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}>
              <th scope="row">{r.href ? <a href={r.href}>{r.flag ? <Flag country={r.flag} /> : null}{r.name}</a> : r.name}</th>
              <td>{m(r.median, r.currency)}</td><td>{m(r.min, r.currency)}</td><td>{m(r.max, r.currency)}</td><td>{r.n === r.total ? r.n : `${r.n} of ${r.total}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
  return (
    <>
      <JsonLd data={{
        "@context": "https://schema.org", "@type": "Dataset", name: `Table tennis camp prices ${year}`,
        description: "Median, lowest and highest listed price per training day of upcoming table tennis camps, by country and camp type.",
        url: abs("/price-index"), isAccessibleForFree: true, license: "https://creativecommons.org/licenses/by/4.0/",
        creator: { "@type": "Organization", name: SITE_NAME, url: SITE_URL }, dateModified: new Date().toISOString().slice(0, 10),
        variableMeasured: ["price per training day"], spatialCoverage: byCountry.map((r) => r.name),
      }} />
      <a className="skip-link" href="#content">Skip to the prices</a>
      <header className="site-header"><SiteNav active={null} /></header>
      <main id="content" tabIndex={-1}>
        <div className="wrap prose-page">
          <Breadcrumbs items={[{ name: "Camps", path: "/" }, { name: "Camp prices", path: "/price-index" }]} />
          <header className="landing-head">
            <h1 className="landing-title">What table tennis camps cost in {year}</h1>
            <p className="landing-intro">
              The price of a training day at the {priced} upcoming camps that list a price, out of {camps.length}. It updates every week as camps are added and finish.
              Feel free to quote these figures with a link to this page.
            </p>
          </header>
          <h2>By country</h2>
          {table(byCountry, "Country")}
          <h2>By type of camp (camps priced in euros)</h2>
          {table(byType, "Type")}
          <h2>Day camps and camps with an overnight stay (in euros)</h2>
          {table(stay, "Camp")}
          <h2>How these figures are worked out</h2>
          <ul>
            <li>Each camp counts once, with the <strong>lowest price</strong> its organiser lists (often the member rate or the shortest option).</li>
            <li>Prices given per day are used as they are; other prices are divided by the number of days the camp runs.</li>
            <li>Each country uses the currency most of its camps are priced in; camps in other currencies are left out of that row. Nothing is converted.</li>
            <li>Rows need at least three priced camps. What a price includes (meals, a bed, equipment) varies: check each camp&apos;s page.</li>
          </ul>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
