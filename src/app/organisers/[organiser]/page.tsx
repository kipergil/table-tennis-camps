import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { MIN_INDEX, countryHref, getKnownNames, groupBy, introText, organiserHref, typeHref, typeOf } from "@/lib/landing";
import { clip, hostOf, withUtm } from "@/lib/seo";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;
export const dynamicParams = true;

type Props = { params: Promise<{ organiser: string }> };

export async function generateStaticParams() {
  return groupBy(await getUpcomingCamps(), (c) => c.organiser).map((g) => ({ organiser: g.slug }));
}

async function load(key: string) {
  const name = (await getKnownNames()).organisers.get(key);
  if (!name) return null;
  return { name, camps: (await getUpcomingCamps()).filter((c) => c.organiser === name) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).organiser);
  if (!d) return { title: "Organiser not found", robots: { index: false } };
  const title = `${d.name}: table tennis camps`;
  const description = clip(`Every upcoming table tennis camp by ${d.name}. ${introText(d.camps)}`, 155);
  return {
    title: d.camps.length ? `${title} (${d.camps.length} upcoming)` : title,
    description,
    alternates: { canonical: organiserHref(d.name) },
    robots: d.camps.length >= MIN_INDEX ? undefined : { index: false, follow: true },
    openGraph: { ...OG_BASE, url: organiserHref(d.name), title, description, images: [OG_IMAGE] },
  };
}

export default async function Organiser({ params }: Props) {
  const d = await load((await params).organiser);
  if (!d) notFound();
  const { name, camps } = d;
  const sites = groupBy(camps, (c) => (c.url ? new URL(c.url).origin : ""));
  const site = sites[0]?.name ?? "";
  return (
    <LandingPage
      crumbs={[{ name: "Camps", path: "/" }, { name: "Organisers", path: "/organisers" }, { name, path: organiserHref(name) }]}
      h1={`Table tennis camps by ${name}`}
      intro={introText(camps)}
      about={site ? (
        <p className="landing-site">
          Book on the organiser&apos;s own site: <a href={withUtm(site)} target="_blank" rel="noopener">{hostOf(site)}</a>
        </p>
      ) : null}
      rows={[
        { label: "Countries", items: groupBy(camps, (c) => c.country).map((g) => ({ ...g, href: countryHref(g.name), flag: g.name })) },
        { label: "Types", items: groupBy(camps, (c) => c.category).map((t) => ({ ...t, name: typeOf(t.name)?.name ?? t.name, href: typeHref(t.name) })) },
      ]}
      camps={camps}
      listName={`Upcoming table tennis camps by ${name}`}
    />
  );
}
