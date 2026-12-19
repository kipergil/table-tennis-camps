import { permanentRedirect } from "next/navigation";
import type { NextRequest } from "next/server";
import { getCampById } from "@/lib/data";

/** Old links (event.html?id=…, e.g. shared before the move) move permanently to /camps/<slug>. */
export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  const camp = id ? await getCampById(id) : null;
  permanentRedirect(camp ? `/camps/${camp.slug}` : "/");
}
