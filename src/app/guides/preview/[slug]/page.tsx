import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GuideView } from "@/components/guide";
import { getGuideForPreview } from "@/lib/data";

/**
 * The owner's preview of a guide, draft or not: /guides/preview/<slug>?key=<GUIDE_PREVIEW_KEY>.
 * Without the right key it is a plain 404. Never indexed, never cached.
 */
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Guide preview", robots: { index: false, follow: false } };

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ key?: string }> };

export default async function GuidePreview({ params, searchParams }: Props) {
  const secret = process.env.GUIDE_PREVIEW_KEY;
  const { key } = await searchParams;
  if (!secret || secret.length < 16 || key !== secret) notFound();
  const g = await getGuideForPreview((await params).slug);
  if (!g) notFound();
  return <GuideView g={g} preview />;
}
