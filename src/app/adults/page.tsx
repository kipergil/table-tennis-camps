import type { Metadata } from "next";
import { FacetPage, facetMetadata } from "@/components/hubs";

export const revalidate = 900;

export function generateMetadata(): Promise<Metadata> {
  return facetMetadata("adults", ["audience"]);
}

export default function Page() {
  return <FacetPage facetKey="adults" kinds={["audience"]} />;
}
