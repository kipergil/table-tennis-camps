import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { MIN_INDEX, TYPES, countryHref, groupBy, introText } from "@/lib/landing";
import { clip } from "@/lib/seo";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;
export const dynamicParams = false;

type Props = { params: Promise<{ type: string }> };

export function generateStaticParams() {
  return TYPES.map((t) => ({ type: t.slug }));
}

async function load(key: string) {
  const type = TYPES.find((t) => t.slug === key);
  if (!type) return null;
  return { type, camps: (await getUpcomingCamps()).filter((c) => c.category === type.category) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).type);
  if (!d) return { title: "Not found", robots: { index: false } };
  const description = clip(`${d.type.about} ${introText(d.camps, { skipTypes: true })}`, 155);
  return {
    title: d.camps.length ? `${d.type.h1} (${d.camps.length} upcoming)` : d.type.h1,
    description,
    alternates: { canonical: `/types/${d.type.slug}` },
    robots: d.camps.length >= MIN_INDEX ? undefined : { index: false, follow: true },
    openGraph: { ...OG_BASE, url: `/types/${d.type.slug}`, title: d.type.h1, description, images: [OG_IMAGE] },
  };
}

export default async function TypePage({ params }: Props) {
  const d = await load((await params).type);
  if (!d) notFound();
  const { type, camps } = d;
  const all = await getUpcomingCamps();
  return (
    <LandingPage
      nav="types"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Types", path: "/types" }, { name: type.name, path: `/types/${type.slug}` }]}
      h1={type.h1}
      intro={type.about}
      about={<p className="landing-intro">{introText(camps, { skipTypes: true })}</p>}
      rows={[
        { label: "Countries", items: groupBy(camps, (c) => c.country).map((g) => ({ ...g, href: countryHref(g.name), flag: g.name })) },
        {
          label: "Other types",
          items: TYPES.filter((t) => t.slug !== type.slug).map((t) => ({
            name: t.name, slug: t.slug, href: `/types/${t.slug}`, count: all.filter((c) => c.category === t.category).length,
          })),
        },
      ]}
      camps={camps}
      listName={`Upcoming ${type.name.toLowerCase()}`}
    />
  );
}
