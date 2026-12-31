import type { Metadata } from "next";
import { CountrySubPage, countrySubMetadata } from "@/components/hubs";
import { getUpcomingCamps } from "@/lib/data";
import { countrySubs } from "@/lib/hubs";
import { groupBy } from "@/lib/landing";

export const revalidate = 900;
export const dynamicParams = true;

type Props = { params: Promise<{ country: string; sub: string }> };

export async function generateStaticParams() {
  const all = await getUpcomingCamps();
  return groupBy(all, (c) => c.country).flatMap((g) => countrySubs(g.name, all).map((s) => ({ country: g.slug, sub: s.facet.slug })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  return countrySubMetadata(p.country, p.sub);
}

export default async function Page({ params }: Props) {
  const p = await params;
  return <CountrySubPage countryKey={p.country} subKey={p.sub} />;
}
