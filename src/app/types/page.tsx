import type { Metadata } from "next";
import { IndexPage } from "@/components/landing";
import { getUpcomingCamps } from "@/lib/data";
import { TYPES } from "@/lib/landing";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Types of table tennis camp",
  description: "Holiday camps, adult and club camps, high-performance camps, residential camps and skills clinics: what each type is and every upcoming camp of that type.",
  alternates: { canonical: "/types" },
  openGraph: { ...OG_BASE, url: "/types", title: "Types of table tennis camp", images: [OG_IMAGE] },
};

export default async function Types() {
  const camps = await getUpcomingCamps();
  return (
    <IndexPage
      nav="types"
      crumbs={[{ name: "Camps", path: "/" }, { name: "Types", path: "/types" }]}
      h1="Types of table tennis camp"
      intro="Every camp is filed under one of five types. Pick one to see what it means and every upcoming camp of that type."
      tiles={TYPES.map((t) => ({ href: `/types/${t.slug}`, name: t.name, count: camps.filter((c) => c.category === t.category).length, note: t.about }))}
    />
  );
}
