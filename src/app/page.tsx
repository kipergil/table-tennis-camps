import type { Metadata } from "next";
import { Home } from "@/components/home";
import { getUpcomingCamps } from "@/lib/data";
import { yearOf } from "@/lib/hubs";
import { groupBy } from "@/lib/landing";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900; // seconds; matches REVALIDATE in lib/directus.ts

export async function generateMetadata(): Promise<Metadata> {
  const camps = await getUpcomingCamps();
  const year = yearOf(camps);
  const countries = groupBy(camps, (c) => c.country).length;
  const title = `Table Tennis Camps${year ? ` ${year}` : ""}: Training Camps & Holidays Worldwide`;
  const description = `${camps.length} upcoming table tennis camps in ${countries} countries: training camps, holiday camps for kids, adult courses and residential camps, with dates and prices.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: { ...OG_BASE, url: "/", title, description, images: [OG_IMAGE] },
  };
}

export default function Page() {
  return <Home view="list" />;
}
