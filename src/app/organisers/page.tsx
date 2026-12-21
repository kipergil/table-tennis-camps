import type { Metadata } from "next";
import { IndexPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { groupBy, organiserHref } from "@/lib/landing";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Table tennis camp organisers",
  description: "Clubs, coaches and academies running table tennis camps, with every upcoming camp each of them offers.",
  alternates: { canonical: "/organisers" },
  openGraph: { ...OG_BASE, url: "/organisers", title: "Table tennis camp organisers", images: [OG_IMAGE] },
};

export default async function Organisers() {
  const camps = await getUpcomingCamps();
  const orgs = groupBy(camps, (c) => c.organiser);
  return (
    <IndexPage
      crumbs={[{ name: "Camps", path: "/" }, { name: "Organisers", path: "/organisers" }]}
      h1="Table tennis camp organisers"
      intro={`${orgs.length} clubs, coaches and academies with upcoming camps. Pick one to see all of their dates.`}
      tiles={orgs.map((o) => {
        const c = camps.find((x) => x.organiser === o.name)!;
        return { href: organiserHref(o.name), name: o.name, count: o.count, flag: c.country, note: [c.city, c.country].filter(Boolean).join(", ") };
      })}
    />
  );
}
