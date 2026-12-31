import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChipLinks, LandingPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { MIN_INDEX, countryHref, getKnownNames, groupBy, introText, organiserHref, typeHref, typeOf } from "@/lib/landing";
import { germanTwin } from "@/components/hubs";
import { countrySubHref, countrySubs, faqEn, hubTitle, regionHref, regionOf, theName, yearOf } from "@/lib/hubs";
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
  const title = hubTitle("Table tennis camps", theName(d.name), d.camps);
  const description = clip(d.camps.length ? `${introText(d.camps, { where: theName(d.name) })}` : `Table tennis camps in ${theName(d.name)}. ${introText([])}`, 155);
  const path = countryHref(d.name);
  const de = d.camps.length >= MIN_INDEX ? await germanTwin(path) : null;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path, ...(de ? { languages: { en: path, de, "x-default": path } } : {}) },
    robots: d.camps.length >= MIN_INDEX ? undefined : { index: false, follow: true },
    openGraph: { ...OG_BASE, url: countryHref(d.name), title, description, images: [OG_IMAGE] },
  };
}

export default async function Country({ params }: Props) {
  const d = await load((await params).country);
  if (!d) notFound();
  const { name, camps, all } = d;
  const subs = countrySubs(name, all);
  const cityPage = new Map(subs.filter((s) => s.facet.kind === "city").map((s) => [s.facet.short, countrySubHref(name, s.facet)]));
  const region = regionOf(name);
  const de = camps.length >= MIN_INDEX ? await germanTwin(countryHref(name)) : null;
  const year = yearOf(camps);
  const towns = groupBy(camps, (c) => c.city);
  const types = groupBy(camps, (c) => c.category);
  const organisers = groupBy(camps, (c) => c.organiser);
  const others = groupBy(all.filter((c) => c.country !== name), (c) => c.country);
  return (
    <LandingPage
      nav="countries"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Countries", path: "/countries" }, { name, path: countryHref(name) }]}
      h1={`Table tennis camps in ${theName(name)}${year ? ` ${year}` : ""}`}
      flag={name}
      intro={introText(camps, { where: theName(name) })}
      rows={[
        {
          label: "Towns",
          items: towns.length > 1 ? towns.map((t) => ({ ...t, href: cityPage.get(t.name) ?? `/?country=${slug(name)}&city=${t.slug}` })) : [],
        },
        { label: "Types", items: types.map((t) => {
          const sub = subs.find((s) => s.facet.kind === "type" && s.facet.short === (typeOf(t.name)?.name ?? ""));
          return { ...t, name: typeOf(t.name)?.name ?? t.name, href: sub ? countrySubHref(name, sub.facet) : typeHref(t.name) };
        }) },
        { label: "Narrow down", items: subs.filter((s) => s.facet.kind === "audience" || s.facet.kind === "season").map((s) => ({ name: s.facet.short, slug: s.facet.slug, href: countrySubHref(name, s.facet), count: s.camps.length })) },
      ]}
      faq={faqEn(camps, theName(name))}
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
          {region || de ? (
            <p className="lang-switch">
              {region ? <a href={regionHref(region)}>All table tennis camps in {region.name}</a> : null}
              {region && de ? " · " : null}
              {de ? <a href={de} hrefLang="de" lang="de">Diese Seite auf Deutsch</a> : null}
            </p>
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
