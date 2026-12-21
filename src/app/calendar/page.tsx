import type { Metadata } from "next";
import { Home } from "@/components/home";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Calendar of table tennis camps",
  description: "Month-by-month calendar of upcoming table tennis camps worldwide: holiday, adult, high-performance and residential camps and skills clinics.",
  alternates: { canonical: "/calendar" },
  openGraph: { ...OG_BASE, url: "/calendar", title: "Table tennis camps calendar", images: [OG_IMAGE] },
};

export default function Page() {
  return <Home view="calendar" />;
}
