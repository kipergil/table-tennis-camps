import type { Metadata } from "next";
import { Home } from "@/components/home";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900; // seconds; matches REVALIDATE in lib/directus.ts

export const metadata: Metadata = {
  title: { absolute: "Table Tennis Camps: every upcoming table tennis camp, in one place" },
  description:
    "Find upcoming table tennis camps worldwide: holiday, adult, high-performance and residential camps and skills clinics for every level. Updated weekly.",
  alternates: { canonical: "/" },
  openGraph: { ...OG_BASE, url: "/", title: "Table Tennis Camps", description: "Every upcoming table tennis camp, in one place. Holiday, adult, high-performance and residential camps and skills clinics worldwide.", images: [OG_IMAGE] },
};

export default function Page() {
  return <Home view="list" />;
}
