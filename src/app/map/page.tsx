import type { Metadata } from "next";
import { Home } from "@/components/home";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Map of table tennis camps",
  description: "Find table tennis camps near you on a world map: holiday, adult, high-performance and residential camps and skills clinics, with venue details.",
  alternates: { canonical: "/map" },
  openGraph: { ...OG_BASE, url: "/map", title: "Table tennis camps on the map", images: [OG_IMAGE] },
};

export default function Page() {
  return <Home view="map" />;
}
