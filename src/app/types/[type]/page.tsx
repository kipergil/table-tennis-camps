import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { MIN_INDEX, TYPES, countryHref, groupBy, introText } from "@/lib/landing";
import { countrySubHref, countrySubs, facetBySlug, faqEn, hubTitle, yearOf } from "@/lib/hubs";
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
  const title = hubTitle(facetBySlug(d.type.slug)!.en, "", d.camps);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/types/${d.type.slug}` },
    robots: d.camps.length >= MIN_INDEX ? undefined : { index: false, follow: true },
    openGraph: { ...OG_BASE, url: `/types/${d.type.slug}`, title, description, images: [OG_IMAGE] },
  };
}

export default async function TypePage({ params }: Props) {
  const d = await load((await params).type);
  if (!d) notFound();
  const { type, camps } = d;
  const all = await getUpcomingCamps();
  const facet = facetBySlug(type.slug)!;
  const year = yearOf(camps);
  const subHref = (country: string) => {
    const sub = countrySubs(country, all).find((s) => s.facet.slug === type.slug);
    return sub ? countrySubHref(country, sub.facet) : countryHref(country);
  };
  return (
    <LandingPage
      nav="types"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Types", path: "/types" }, { name: type.name, path: `/types/${type.slug}` }]}
      h1={`${type.h1}${year ? ` ${year}` : ""}`}
      intro={type.about}
      about={<p className="landing-intro">{introText(camps, { skipTypes: true })}</p>}
      rows={[
        { label: "Countries", items: groupBy(camps, (c) => c.country).map((g) => ({ ...g, href: subHref(g.name), flag: g.name })) },
        {
          label: "Other types",
          items: TYPES.filter((t) => t.slug !== type.slug).map((t) => ({
            name: t.name, slug: t.slug, href: `/types/${t.slug}`, count: all.filter((c) => c.category === t.category).length,
          })),
        },
      ]}
      camps={camps}
      listName={`Upcoming ${type.name.toLowerCase()}`}
      faq={faqEn(camps, "", facet.en.toLowerCase())}
    />
  );
}
