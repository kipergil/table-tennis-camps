import type { Metadata } from "next";
import { FacetPage, facetMetadata } from "@/components/hubs";
import { SEASONS } from "@/lib/hubs";

export const revalidate = 900;
export const dynamicParams = false;

type Props = { params: Promise<{ season: string }> };

export function generateStaticParams() {
  return SEASONS.map((s) => ({ season: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return facetMetadata((await params).season, ["season"]);
}

export default async function Page({ params }: Props) {
  return <FacetPage facetKey={(await params).season} kinds={["season"]} />;
}
