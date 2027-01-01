import { getGuides, getUpcomingCamps } from "@/lib/data";
import { REGIONS, regionHref, yearOf } from "@/lib/hubs";
import { MIN_INDEX, TYPES, countryHref, groupBy, organiserHref } from "@/lib/landing";
import { SITE_URL } from "@/lib/site";

export const revalidate = 900;

/** llms.txt (https://llmstxt.org): a plain summary of the site and its main pages for AI assistants, built from the data. */
export async function GET() {
  const [camps, guides] = await Promise.all([getUpcomingCamps(), getGuides()]);
  const year = yearOf(camps);
  const countries = groupBy(camps, (c) => c.country).filter((g) => g.count >= MIN_INDEX);
  const organisers = groupBy(camps, (c) => c.organiser).filter((g) => g.count >= MIN_INDEX);
  const regions = REGIONS.filter((r) => camps.filter((c) => r.countries.includes(c.country)).length >= MIN_INDEX);
  const u = (p: string) => `${SITE_URL}${p}`;
  const lines = [
    "# Table Tennis Camps",
    "",
    `> A free worldwide directory of upcoming table tennis camps, training camps, holiday camps and courses for kids, juniors and adults: ${camps.length} camps in ${groupBy(camps, (c) => c.country).length} countries right now. Every listing comes from the organiser's own public page and links to it for booking. Updated every week.`,
    "",
    "Each camp page gives the dates, place, organiser, ages, level, price as the organiser states it, whether there is an overnight stay, and a link to book. Prices and details can change: the organiser's page is the source of truth.",
    "",
    "## Main pages",
    `- [All upcoming camps](${u("/")}): list, calendar and map with filters for dates, country, type, age and level`,
    `- [Camp prices ${year}](${u("/price-index")}): median, lowest and highest price per training day by country and type`,
    `- [Camps for adults](${u("/adults")})`,
    `- [Camps for kids and juniors](${u("/kids")})`,
    `- [Camps by season](${u("/seasons")}): summer, Easter, autumn and Christmas`,
    `- [German pages](${u("/de")}): Tischtennis-Camps in Deutschland, Österreich und der Schweiz`,
    "",
    "## Regions",
    ...regions.map((r) => `- [${r.name}](${u(regionHref(r))})`),
    "",
    "## Countries",
    ...countries.map((g) => `- [Table tennis camps in ${g.name}](${u(countryHref(g.name))}): ${g.count} camps`),
    "",
    "## Camp types",
    ...TYPES.map((t) => `- [${t.name}](${u(`/types/${t.slug}`)}): ${t.about}`),
    "",
    "## Organisers",
    ...organisers.map((g) => `- [${g.name}](${u(organiserHref(g.name))}): ${g.count} camps`),
    ...(guides.length ? ["", "## Guides", ...guides.map((g) => `- [${g.title}](${u(`/guides/${g.slug}`)})${g.description ? `: ${g.description}` : ""}`)] : []),
    "",
    "## Optional",
    `- [About the site](${u("/about")})`,
    `- [List a camp for free](${u("/list-your-camp")})`,
    `- [Sitemap](${u("/sitemap.xml")})`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
