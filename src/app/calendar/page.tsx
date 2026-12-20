import type { Metadata } from "next";
import { Home } from "@/components/home";
import { OG_BASE, OG_IMAGE } from "@/lib/site";

export const revalidate = 900;

export const metadata: Metadata = {
  title: "Calendar of table tennis camps",
  description: "Every upcoming table tennis camp on a month-by-month calendar: holiday camps, adult and club camps, high-performance training and skills clinics worldwide.",
  alternates: { canonical: "/calendar" },
  openGraph: { ...OG_BASE, url: "/calendar", title: "Table tennis camps calendar", images: [OG_IMAGE] },
};

export default function Page() {
  return <Home view="calendar" />;
}
