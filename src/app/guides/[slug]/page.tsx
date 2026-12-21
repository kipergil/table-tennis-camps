import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/components/guide";
import { getGuides, getPage } from "@/lib/data";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;
export const dynamicParams = true; // a guide published in Directus appears without a deploy

export async function generateStaticParams() {
  return (await getGuides()).map((g) => ({ slug: g.slug }));
}

type Props = { params: Promise<{ slug: string }> };

async function getGuide(slug: string) {
  const page = await getPage(slug);
  return page && page.kind === "guide" ? page : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const g = await getGuide((await params).slug);
  if (!g) return { title: "Guide not found", robots: { index: false } };
  const path = `/guides/${g.slug}`;
  return {
    title: g.title,
    description: g.description ?? undefined,
    alternates: { canonical: path },
    openGraph: { ...OG_BASE, type: "article", url: path, title: g.title, description: g.description ?? undefined, images: [OG_IMAGE] },
  };
}

export default async function Guide({ params }: Props) {
  const g = await getGuide((await params).slug);
  if (!g) notFound();
  return <GuideView g={g} />;
}
