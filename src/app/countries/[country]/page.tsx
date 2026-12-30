import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChipLinks, LandingPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { MIN_INDEX, countryHref, getKnownNames, groupBy, introText, organiserHref, typeHref, typeOf } from "@/lib/landing";
import { clip, slug } from "@/lib/seo";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;
export const dynamicParams = true;

type Props = { params: Promise<{ country: string }> };

export async function generateStaticParams() {
  return groupBy(await getUpcomingCamps(), (c) => c.country).map((g) => ({ country: g.slug }));
}

async function load(key: string) {
  const name = (await getKnownNames()).countries.get(key);
  if (!name) return null;
  const all = await getUpcomingCamps();
  return { name, camps: all.filter((c) => c.country.trim() === name), all };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).country);
  if (!d) return { title: "Country not found", robots: { index: false } };
  const title = `Table tennis camps in ${d.name}`;
  const description = clip(d.camps.length ? `${introText(d.camps, { where: d.name })}` : `Table tennis camps in ${d.name}. ${introText([])}`, 155);
  return {
    title: d.camps.length ? `${title} (${d.camps.length} upcoming)` : title,
    description,
    alternates: { canonical: countryHref(d.name) },
    robots: d.camps.length >= MIN_INDEX ? undefined : { index: false, follow: true },
    openGraph: { ...OG_BASE, url: countryHref(d.name), title, description, images: [OG_IMAGE] },
  };
}

export default async function Country({ params }: Props) {
  const d = await load((await params).country);
  if (!d) notFound();
  const { name, camps, all } = d;
  const towns = groupBy(camps, (c) => c.city);
  const types = groupBy(camps, (c) => c.category);
  const organisers = groupBy(camps, (c) => c.organiser);
  const others = groupBy(all.filter((c) => c.country !== name), (c) => c.country);
  return (
    <LandingPage
      nav="countries"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Countries", path: "/countries" }, { name, path: countryHref(name) }]}
      h1={`Table tennis camps in ${name}`}
      flag={name}
      intro={introText(camps, { where: name })}
      rows={[
        {
          label: "Towns",
          items: towns.length > 1 ? towns.map((t) => ({ ...t, href: `/?country=${slug(name)}&city=${t.slug}` })) : [],
        },
        { label: "Types", items: types.map((t) => ({ ...t, name: typeOf(t.name)?.name ?? t.name, href: typeHref(t.name) })) },
      ]}
      camps={camps}
      listName={`Upcoming table tennis camps in ${name}`}
      after={
        <>
          {organisers.length ? (
            <section className="landing-more">
              <h2>Organisers in {name}</h2>
              <ChipLinks row={{ label: "Organisers", items: organisers.map((o) => ({ ...o, href: organiserHref(o.name) })) }} />
            </section>
          ) : null}
          {others.length ? (
            <section className="landing-more">
              <h2>Camps in other countries</h2>
              <ChipLinks row={{ label: "Countries", items: others.map((o) => ({ ...o, href: countryHref(o.name), flag: o.name })) }} />
            </section>
          ) : null}
        </>
      }
    />
  );
}
