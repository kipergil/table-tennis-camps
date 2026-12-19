import { getFeed } from "@/lib/data";

export const revalidate = 900; // seconds

/** The upcoming-camps feed in its original shape, for other sites and tools that read it. */
export async function GET() {
  return Response.json(await getFeed(), { headers: { "Access-Control-Allow-Origin": "*" } });
}
