import type { Metadata } from "next";
import { IndexPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { countryHref, groupBy } from "@/lib/landing";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Table tennis camps by country",
  description: "Browse upcoming table tennis camps by country: holiday, adult, high-performance and residential camps and skills clinics, with dates and prices.",
  alternates: { canonical: "/countries" },
  openGraph: { ...OG_BASE, url: "/countries", title: "Table tennis camps by country", images: [OG_IMAGE] },
};

export default async function Countries() {
  const camps = await getUpcomingCamps();
  const countries = groupBy(camps, (c) => c.country);
  return (
    <IndexPage
      nav="countries"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Countries", path: "/countries" }]}
      h1="Table tennis camps by country"
      intro={`${camps.length} upcoming camps in ${countries.length} countries. Pick a country to see its camps, towns and organisers.`}
      tiles={countries.map((g) => {
        const towns = groupBy(camps.filter((c) => c.country === g.name), (c) => c.city);
        return { href: countryHref(g.name), name: g.name, count: g.count, flag: g.name, note: towns.slice(0, 3).map((t) => t.name).join(", ") };
      })}
    />
  );
}
