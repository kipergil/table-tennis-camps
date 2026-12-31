import type { Metadata } from "next";
import { IndexPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { AUDIENCES, SEASONS, facetHref, yearOf } from "@/lib/hubs";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;

export async function generateMetadata(): Promise<Metadata> {
  const y = yearOf(await getUpcomingCamps());
  const title = `Summer, Easter & Christmas Table Tennis Camps ${y}`;
  const description = "Upcoming table tennis camps in the school holidays: summer, Easter, autumn half-term and Christmas camps worldwide, for kids, juniors and adults.";
  return { title: { absolute: title }, description, alternates: { canonical: "/seasons" }, openGraph: { ...OG_BASE, url: "/seasons", title, description, images: [OG_IMAGE] } };
}

export default async function Seasons() {
  const camps = await getUpcomingCamps();
  const tile = (f: (typeof SEASONS)[number]) => {
    const n = camps.filter(f.test).length;
    return { href: facetHref(f), name: f.en, count: n, note: f.about };
  };
  return (
    <IndexPage
      nav="types"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Seasons", path: "/seasons" }]}
      h1="Table tennis camps by season"
      intro="Most camps run in the school holidays. Pick a season to see every upcoming camp that starts then, or see camps for adults and for kids."
      tiles={[...SEASONS, ...AUDIENCES].map(tile).filter((t) => t.count > 0)}
    />
  );
}
