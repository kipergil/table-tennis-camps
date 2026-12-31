import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { type ChipRow, LandingPage } from "@/components/landing";
import { type Camp, getGuides, getUpcomingCamps } from "@/lib/data";
import {
  AUDIENCES, FACETS, type Facet, REGIONS, SEASONS, cityFacet, countrySubHref, countrySubs, deSlug, facetByDeSlug, facetBySlug,
  facetHref, faqDe, faqEn, getKnownCities, hubTitle, minIndex, regionHref, regionOf, theName, titleCase, yearOf,
} from "@/lib/hubs";
import { MIN_INDEX, countryHref, getKnownNames, groupBy, introText, typeOf } from "@/lib/landing";
import { clip, slug } from "@/lib/seo";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

// ---------- shared ----------
/** Broad pages (regions, seasons, audiences, German topics) list the next camps only; country, town, type and organiser pages list all. */
const BROAD_LIMIT = 60;
const meta = (o: { title: string; description: string; path: string; index: boolean; languages?: Record<string, string>; locale?: string }): Metadata => ({
  title: { absolute: o.title },
  description: clip(o.description, 155),
  alternates: { canonical: o.path, ...(o.languages ? { languages: o.languages } : {}) },
  robots: o.index ? undefined : { index: false, follow: true },
  openGraph: { ...OG_BASE, ...(o.locale ? { locale: o.locale } : {}), url: o.path, title: o.title, description: clip(o.description, 200), images: [OG_IMAGE] },
});

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Chips to the global pages for audiences and seasons, with counts, leaving out empty ones. */
function facetRow(label: string, facets: Facet[], camps: Camp[], href: (f: Facet) => string, skip?: string): ChipRow {
  return {
    label,
    items: facets.filter((f) => f.slug !== skip).map((f) => ({ name: f.short, slug: f.slug, href: href(f), count: camps.filter(f.test).length }))
      .filter((x) => x.count > 0),
  };
}

function typeRow(camps: Camp[], href: (slug: string) => string, label = "Types"): ChipRow {
  return { label, items: groupBy(camps, (c) => c.category).map((t) => ({ ...t, name: typeOf(t.name)?.name ?? t.name, href: href(typeOf(t.name)?.slug ?? "") })) };
}

function countryRow(camps: Camp[], label = "Countries"): ChipRow {
  return { label, items: groupBy(camps, (c) => c.country).map((g) => ({ ...g, href: countryHref(g.name), flag: g.name })) };
}

// ---------- regions: /regions/[region] ----------
export async function regionData(key: string) {
  const region = REGIONS.find((r) => r.slug === key);
  if (!region) return null;
  return { region, camps: (await getUpcomingCamps()).filter((c) => region.countries.includes(c.country)) };
}

export async function regionMetadata(key: string): Promise<Metadata> {
  const d = await regionData(key);
  if (!d) return { title: "Not found", robots: { index: false } };
  return meta({
    title: hubTitle("Table tennis camps", d.region.name, d.camps),
    description: `Upcoming table tennis camps in ${d.region.name}: ${introText(d.camps, { where: d.region.name })}`,
    path: regionHref(d.region), index: d.camps.length >= MIN_INDEX,
  });
}

export async function RegionPage({ regionKey }: { regionKey: string }) {
  const d = await regionData(regionKey);
  if (!d) notFound();
  const { region, camps } = d;
  const all = await getUpcomingCamps();
  const year = yearOf(camps);
  return (
    <LandingPage
      nav="countries"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Countries", path: "/countries" }, { name: region.name, path: regionHref(region) }]}
      h1={`Table tennis camps in ${region.name}${year ? ` ${year}` : ""}`}
      intro={introText(camps, { where: region.name })}
      rows={[
        countryRow(camps),
        typeRow(camps, (s) => `/types/${s}`),
        facetRow("Seasons", SEASONS, camps, facetHref),
        { label: "Other regions", items: REGIONS.filter((r) => r.slug !== region.slug).map((r) => ({ name: r.name, slug: r.slug, href: regionHref(r), count: all.filter((c) => r.countries.includes(c.country)).length })).filter((x) => x.count > 0) },
      ]}
      camps={camps}
      listName={`Upcoming table tennis camps in ${region.name}`}
      limit={BROAD_LIMIT}
      faq={faqEn(camps, region.name)}
    />
  );
}

// ---------- global audience and season pages: /adults, /kids, /seasons/[season] ----------
export async function facetData(key: string, kinds: Facet["kind"][]) {
  const facet = facetBySlug(key);
  if (!facet || !kinds.includes(facet.kind)) return null;
  return { facet, camps: (await getUpcomingCamps()).filter(facet.test) };
}

export async function facetMetadata(key: string, kinds: Facet["kind"][]): Promise<Metadata> {
  const d = await facetData(key, kinds);
  if (!d) return { title: "Not found", robots: { index: false } };
  return meta({
    title: hubTitle(d.facet.en, "", d.camps),
    description: `${d.facet.about} ${introText(d.camps)}`,
    path: facetHref(d.facet), index: d.camps.length >= MIN_INDEX,
  });
}

export async function FacetPage({ facetKey, kinds }: { facetKey: string; kinds: Facet["kind"][] }) {
  const d = await facetData(facetKey, kinds);
  if (!d) notFound();
  const { facet, camps } = d;
  const year = yearOf(camps);
  const all = await getUpcomingCamps();
  const subs = new Map(groupBy(camps, (c) => c.country).map((g) => [g.name, countrySubs(g.name, all).some((s) => s.facet.slug === facet.slug)]));
  const sibling = facet.kind === "season" ? SEASONS : AUDIENCES;
  const crumbs = facet.kind === "season"
    ? [{ name: "Camps", path: "/" }, { name: "Seasons", path: "/seasons" }, { name: facet.short, path: facetHref(facet) }]
    : [{ name: "Camps", path: "/" }, { name: facet.short, path: facetHref(facet) }];
  return (
    <LandingPage
      nav="types"
      crumbs={crumbs}
      h1={`${facet.en}${year ? ` ${year}` : ""}`}
      intro={facet.about}
      about={<p className="landing-intro">{introText(camps)}</p>}
      rows={[
        {
          label: "Countries",
          items: groupBy(camps, (c) => c.country).map((g) => ({ ...g, flag: g.name, href: subs.get(g.name) ? countrySubHref(g.name, facet) : countryHref(g.name) })),
        },
        typeRow(camps, (s) => `/types/${s}`),
        facetRow(facet.kind === "season" ? "Other seasons" : "Also see", sibling, all, facetHref, facet.slug),
      ]}
      camps={camps}
      listName={`Upcoming ${lower(facet.en)}`}
      limit={BROAD_LIMIT}
      faq={faqEn(camps, "", lower(facet.en))}
    />
  );
}

// ---------- country sub-pages: /countries/[country]/[sub] ----------
export async function countrySubData(countryKey: string, subKey: string) {
  const country = (await getKnownNames()).countries.get(countryKey);
  if (!country) return null;
  let facet = facetBySlug(subKey);
  if (!facet) {
    const city = (await getKnownCities()).get(country)?.get(subKey);
    if (!city) return null;
    facet = cityFacet(city);
  }
  const all = await getUpcomingCamps();
  const inCountry = all.filter((c) => c.country === country);
  return { country, facet, camps: inCountry.filter(facet.test), inCountry, all };
}

const cityName = (f: Facet, camps: Camp[]) => camps[0]?.city.trim() || f.slug;
/** "Adult table tennis camps in Germany" / "Table tennis camps in Düsseldorf". */
function subPhrase(country: string, f: Facet, camps: Camp[]) {
  return f.kind === "city" ? { phrase: "Table tennis camps", where: cityName(f, camps) } : { phrase: f.en, where: theName(country) };
}

export async function countrySubMetadata(countryKey: string, subKey: string): Promise<Metadata> {
  const d = await countrySubData(countryKey, subKey);
  if (!d) return { title: "Not found", robots: { index: false } };
  const { phrase, where } = subPhrase(d.country, d.facet, d.camps);
  const city = d.facet.kind === "city" ? cityName(d.facet, d.camps) : "";
  const de = DACH[d.country] && city ? `/de/${deSlug(city)}` : "";
  const index = d.camps.length >= minIndex(d.facet) && (d.facet.kind === "city" || d.camps.length < d.inCountry.length);
  const path = `${countryHref(d.country)}/${subKey}`;
  return meta({
    title: hubTitle(phrase, where, d.camps),
    description: `${d.facet.about ? `${d.facet.about} ` : ""}${introText(d.camps, { where: city ? `${city}, ${d.country}` : theName(d.country) })}`,
    path, index,
    languages: de && index ? { "en": path, "de": de, "x-default": path } : undefined,
  });
}

export async function CountrySubPage({ countryKey, subKey }: { countryKey: string; subKey: string }) {
  const d = await countrySubData(countryKey, subKey);
  if (!d) notFound();
  const { country, facet, camps, inCountry, all } = d;
  const { phrase, where } = subPhrase(country, facet, camps);
  const year = yearOf(camps);
  const subs = countrySubs(country, all).filter((s) => s.facet.slug !== facet.slug);
  const label = facet.kind === "city" ? cityName(facet, camps) : facet.short;
  return (
    <LandingPage
      nav="countries"
      crumbs={[
        { name: "Camps", path: "/" }, { name: "Countries", path: "/countries" }, { name: country, path: countryHref(country) },
        { name: label, path: `${countryHref(country)}/${subKey}` },
      ]}
      h1={`${phrase} in ${where}${year ? ` ${year}` : ""}`}
      flag={country}
      intro={`${facet.about ? `${facet.about} ` : ""}${introText(camps, { where: facet.kind === "city" ? undefined : theName(country), skipTypes: facet.kind === "type" })}`}
      rows={[
        { label: `More in ${country}`, items: subs.filter((s) => s.facet.kind !== "city").map((s) => ({ name: s.facet.short, slug: s.facet.slug, href: countrySubHref(country, s.facet), count: s.camps.length })) },
        { label: "Towns", items: subs.filter((s) => s.facet.kind === "city").map((s) => ({ name: cityName(s.facet, s.camps), slug: s.facet.slug, href: countrySubHref(country, s.facet), count: s.camps.length })) },
        { label: "All of the country", items: [{ name: `All camps in ${theName(country)}`, slug: slug(country), href: countryHref(country), count: inCountry.length, flag: country }] },
      ]}
      camps={camps}
      listName={`Upcoming ${lower(phrase)} in ${where}`}
      faq={faqEn(camps, where, lower(phrase))}
    />
  );
}

// ---------- German pages: /de and /de/[sub] ----------
/** German-speaking countries and their German names and URL parts. */
export const DACH: Record<string, { name: string; slug: string; in: string }> = {
  Germany: { name: "Deutschland", slug: "deutschland", in: "in Deutschland" },
  Austria: { name: "Österreich", slug: "oesterreich", in: "in Österreich" },
  Switzerland: { name: "Schweiz", slug: "schweiz", in: "in der Schweiz" },
};
const isDach = (c: Camp) => c.country in DACH;

type DeTopic = { slug: string; short: string; h1: string; phrase: string; about: string; camps: Camp[]; en?: string; flag?: string; minIdx: number };

/** Every German page that can exist right now, from the camps in Germany, Austria and Switzerland. */
export async function deTopics(): Promise<DeTopic[]> {
  const all = await getUpcomingCamps();
  const dach = all.filter(isDach);
  const out: DeTopic[] = [];
  for (const [en, d] of Object.entries(DACH)) {
    const camps = dach.filter((c) => c.country === en);
    if (camps.length) out.push({ slug: d.slug, short: d.name, h1: `Tischtennis-Camps ${d.in}`, phrase: "Tischtennis-Camps", about: "", camps, en: countryHref(en), flag: en, minIdx: MIN_INDEX });
  }
  out.push({
    slug: "trainingslager", short: "Trainingslager", h1: "Tischtennis-Trainingslager", phrase: "Tischtennis-Trainingslager",
    about: "Mehrtägiges Training für Vereins-, Leistungs- und erwachsene Spieler in Deutschland, Österreich und der Schweiz: vom Wochenend-Lehrgang bis zur Trainingswoche (ohne reine Feriencamps).",
    camps: dach.filter((c) => c.end > c.start && c.category !== "Holiday camp"), minIdx: MIN_INDEX,
  });
  for (const f of FACETS) {
    out.push({ slug: f.deSlug, short: DE_SHORT[f.slug] ?? f.de, h1: f.de, phrase: f.de, about: DE_ABOUT[f.slug] ?? "", camps: dach.filter(f.test), minIdx: MIN_INDEX });
  }
  for (const g of groupBy(dach, (c) => c.city)) {
    if (g.count < 2) continue;
    const camps = dach.filter((c) => c.city.trim() === g.name);
    out.push({ slug: deSlug(g.name), short: g.name, h1: `Tischtennis-Camps in ${g.name}`, phrase: "Tischtennis-Camps", about: "", camps, en: `${countryHref(camps[0]!.country)}/${slug(g.name)}`, flag: camps[0]!.country, minIdx: 2 });
  }
  return out;
}

const DE_SHORT: Record<string, string> = {
  "holiday-camps": "Feriencamps", "adult-and-club-camps": "Erwachsene & Verein", "high-performance-camps": "Leistungscamps",
  "residential-camps": "Mit Übernachtung", "skills-clinics": "Lehrgänge", adults: "Für Erwachsene", kids: "Für Kinder und Jugendliche",
  summer: "Sommerferien", easter: "Osterferien", autumn: "Herbstferien", christmas: "Weihnachtsferien",
};

const DE_ABOUT: Record<string, string> = {
  "holiday-camps": "Tages- und Übernachtungscamps in den Schulferien, vor allem für Kinder und Jugendliche: Oster-, Sommer-, Herbst- und Weihnachtsferien.",
  "adult-and-club-camps": "Lehrgänge, Trainingstage und -wochenenden für Erwachsene und Vereinsspieler, vom Einsteiger bis zum Ligaspieler.",
  "high-performance-camps": "Intensives Training für leistungsorientierte Jugendliche und Erwachsene: Kader-, Leistungs- und Vorbereitungscamps.",
  "residential-camps": "Camps mit Übernachtung: Trainingswochen, Sommerschulen und Camps mit Unterkunft.",
  "skills-clinics": "Ein- oder mehrtägige Kurse zu einem Thema, etwa Aufschlag, Rückschlag, Rückhand-Topspin oder Beinarbeit.",
  adults: "Camps, die Erwachsenen offenstehen: Erwachsenen- und Vereinslehrgänge, Seniorencamps und Camps für Jugendliche und Erwachsene gemeinsam.",
  kids: "Camps für Kinder und Jugendliche, nach den Altersangaben der Veranstalter, dazu Feriencamps ohne Altersangabe.",
  summer: "Camps, die in den Sommermonaten Juni bis August beginnen.",
  easter: "Camps, die rund um Ostern beginnen (etwa zwei Wochen vor oder nach Ostersonntag).",
  autumn: "Camps, die im September, Oktober oder November beginnen, also rund um die Herbstferien.",
  christmas: "Camps, die zwischen dem 15. Dezember und dem 6. Januar beginnen.",
};

const deIntro = (camps: Camp[], where = "") => {
  if (!camps.length) return "Gerade sind hier keine kommenden Camps eingetragen. Neue Camps kommen jede Woche hinzu, und die Seiten vergangener Camps bleiben online.";
  const towns = groupBy(camps, (c) => c.city).length;
  const stay = camps.filter((c) => c.residential).length;
  const first = [...camps].sort((a, b) => a.start.localeCompare(b.start))[0]!;
  return `${camps.length} kommende ${camps.length === 1 ? "Camp" : "Camps"}${where ? ` ${where}` : ""}${towns > 1 ? ` an ${towns} Orten` : ""}.`
    + `${stay ? ` ${stay} davon mit Übernachtung.` : ""} Das nächste beginnt am ${new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first.start}T12:00:00Z`))}.`
    + " Alle Angaben stammen von den Seiten der Veranstalter und verlinken dorthin zur Anmeldung.";
};

const deTitle = (h1: string, camps: Camp[]) => {
  const y = yearOf(camps);
  const t = `${h1}${y ? ` ${y}` : ""}`;
  return camps.length > 1 && `${t} (${camps.length} Camps)`.length <= 62 ? `${t} (${camps.length} Camps)` : t;
};

export async function deHomeData() {
  const all = await getUpcomingCamps();
  return { camps: all.filter(isDach), topics: await deTopics() };
}

export async function deHomeMetadata(): Promise<Metadata> {
  const { camps } = await deHomeData();
  return meta({
    title: deTitle("Tischtennis-Camps", camps),
    description: `Alle kommenden Tischtennis-Camps, Trainingslager und Feriencamps in Deutschland, Österreich und der Schweiz. ${deIntro(camps)}`,
    path: "/de", index: camps.length >= MIN_INDEX, locale: "de_DE",
  });
}

function deRows(topics: DeTopic[], current?: string): ChipRow[] {
  const item = (t: DeTopic) => ({ name: t.short, slug: t.slug, href: `/de/${t.slug}`, count: t.camps.length, current: t.slug === current, ...(t.flag && t.slug in { deutschland: 1, oesterreich: 1, schweiz: 1 } ? { flag: t.flag } : {}) });
  const ok = (t: DeTopic) => t.camps.length >= t.minIdx;
  const countrySlugs = new Set(Object.values(DACH).map((d) => d.slug));
  const facetSlugs = new Set(["trainingslager", ...FACETS.map((f) => f.deSlug)]);
  return [
    { label: "Länder", items: topics.filter((t) => countrySlugs.has(t.slug) && ok(t)).map(item) },
    { label: "Themen", items: topics.filter((t) => facetSlugs.has(t.slug) && ok(t)).map(item) },
    { label: "Orte", items: topics.filter((t) => !countrySlugs.has(t.slug) && !facetSlugs.has(t.slug) && ok(t)).map(item) },
  ];
}

export async function DeHomePage() {
  const { camps, topics } = await deHomeData();
  const guides = (await getGuides()).filter((g) => g.lang === "de");
  const year = yearOf(camps);
  return (
    <LandingPage
      lang="de"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Deutsch", path: "/de" }]}
      h1={`Tischtennis-Camps${year ? ` ${year}` : ""} in Deutschland, Österreich und der Schweiz`}
      intro={`Trainingslager, Feriencamps und Lehrgänge für Kinder, Jugendliche und Erwachsene, an einem Ort. ${deIntro(camps)}`}
      rows={deRows(topics)}
      camps={camps}
      listName="Kommende Tischtennis-Camps in Deutschland, Österreich und der Schweiz"
      limit={BROAD_LIMIT}
      faq={faqDe(camps, "in Deutschland, Österreich und der Schweiz")}
      faqHeading="Häufige Fragen"
      after={
        <>
          {guides.length ? (
            <section className="landing-more">
              <h2>Ratgeber</h2>
              <ul>{guides.map((g) => <li key={g.slug}><a href={`/guides/${g.slug}`}>{g.title}</a></li>)}</ul>
            </section>
          ) : null}
          <EnglishLink href="/" text="All table tennis camps worldwide, in English" />
        </>
      }
    />
  );
}

export async function deTopicData(key: string) {
  const topics = await deTopics();
  return { topic: topics.find((t) => t.slug === key), topics };
}

export async function deTopicMetadata(key: string): Promise<Metadata> {
  const { topic } = await deTopicData(key);
  if (!topic) return { title: "Nicht gefunden", robots: { index: false } };
  const index = topic.camps.length >= topic.minIdx;
  return meta({
    title: deTitle(topic.h1, topic.camps),
    description: `${topic.h1}: ${topic.about ? `${topic.about} ` : ""}${deIntro(topic.camps)}`,
    path: `/de/${topic.slug}`, index, locale: "de_DE",
    languages: topic.en && index ? { "de": `/de/${topic.slug}`, "en": topic.en, "x-default": topic.en } : undefined,
  });
}

export async function DeTopicPage({ topicKey }: { topicKey: string }) {
  const { topic, topics } = await deTopicData(topicKey);
  if (!topic) notFound();
  const year = yearOf(topic.camps);
  const facet = facetByDeSlug(topic.slug);
  const where = topic.slug in { deutschland: 1, oesterreich: 1, schweiz: 1 } ? "" : "in Deutschland, Österreich und der Schweiz";
  return (
    <LandingPage
      lang="de"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Deutsch", path: "/de" }, { name: topic.short, path: `/de/${topic.slug}` }]}
      h1={`${topic.h1}${year ? ` ${year}` : ""}`}
      flag={topic.flag && !facet ? topic.flag : undefined}
      intro={`${topic.about ? `${topic.about} ` : ""}${deIntro(topic.camps, facet || topic.slug === "trainingslager" ? where : "")}`}
      rows={deRows(topics, topic.slug)}
      camps={topic.camps}
      listName={`Kommende ${topic.phrase}`}
      limit={topic.flag && !facet ? undefined : BROAD_LIMIT}
      faq={faqDe(topic.camps, topic.flag && !facet ? "" : where, topic.phrase)}
      faqHeading="Häufige Fragen"
      after={topic.en ? <EnglishLink href={topic.en} text="This page in English" /> : <EnglishLink href="/" text="All table tennis camps worldwide, in English" />}
    />
  );
}

function EnglishLink({ href, text }: { href: string; text: string }) {
  return <p className="lang-switch" lang="en"><a href={href} hrefLang="en">{text}</a></p>;
}

/** hreflang for English pages that have a German twin (countries and cities in Germany, Austria and Switzerland). */
export async function germanTwin(enPath: string): Promise<string | null> {
  const t = (await deTopics()).find((x) => x.en === enPath && x.camps.length >= x.minIdx);
  return t ? `/de/${t.slug}` : null;
}

