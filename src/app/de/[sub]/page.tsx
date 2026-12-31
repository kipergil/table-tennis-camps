import type { Metadata } from "next";
import { DeTopicPage, deTopicMetadata, deTopics } from "@/components/hubs";

export const revalidate = 900;
export const dynamicParams = true;

type Props = { params: Promise<{ sub: string }> };

export async function generateStaticParams() {
  return (await deTopics()).map((t) => ({ sub: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return deTopicMetadata((await params).sub);
}

export default async function Page({ params }: Props) {
  return <DeTopicPage topicKey={(await params).sub} />;
}
