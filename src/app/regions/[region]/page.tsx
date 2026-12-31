import type { Metadata } from "next";
import { RegionPage, regionMetadata } from "@/components/hubs";
import { REGIONS } from "@/lib/hubs";

export const revalidate = 900;
export const dynamicParams = false;

type Props = { params: Promise<{ region: string }> };

export function generateStaticParams() {
  return REGIONS.map((r) => ({ region: r.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return regionMetadata((await params).region);
}

export default async function Page({ params }: Props) {
  return <RegionPage regionKey={(await params).region} />;
}
