import type { Metadata } from "next";
import { DeHomePage, deHomeMetadata } from "@/components/hubs";

export const revalidate = 900;

export function generateMetadata(): Promise<Metadata> {
  return deHomeMetadata();
}

export default function Page() {
  return <DeHomePage />;
}
