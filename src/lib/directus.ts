import "server-only";
import { createDirectus, rest, staticToken } from "@directus/sdk";

/** Seconds a rendered page (and its Directus reads) stays cached before Vercel rebuilds it. */
export const REVALIDATE = 900;

const url = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const token = process.env.DIRECTUS_TOKEN;
if (!token) {
  throw new Error('Missing DIRECTUS_TOKEN: the read-only "TT Camps Site" token (see README).');
}

/**
 * Server-only Directus client. It reads with the "TT Camps Site" token, which can only read
 * ttc_camps, ttc_pages and ttc_settings. Every request is cached by Next for REVALIDATE seconds,
 * so the site stays fast and Directus sees only a few reads an hour.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const directus = createDirectus<any>(url)
  .with(
    rest({
      onRequest: (options) => ({ ...options, next: { revalidate: REVALIDATE, tags: ["ttc"] } }) as RequestInit,
    }),
  )
  .with(staticToken(token));
