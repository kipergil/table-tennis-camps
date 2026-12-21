export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://table-tennis-camps.vercel.app").replace(/\/$/, "");
export const SITE_NAME = "Table Tennis Camps";
export const SITE_TAGLINE = "Every upcoming table tennis camp, in one place. Refreshed every Friday.";
export const KOFI_URL = "https://ko-fi.com/kipergil";
/** Shared Open Graph fields. A page's own openGraph replaces the layout's, so every page spreads this in. */
export const OG_BASE = { type: "website" as const, siteName: "Table Tennis Camps", locale: "en_GB" };
export const OG_IMAGE = { url: "/og-image.png", width: 1200, height: 630, alt: "Table Tennis Camps: every upcoming table tennis camp, in one place" };
export const UTM = { utm_source: "tabletenniscamps", utm_medium: "referral" };

export const abs = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

/** JSON for an inline <script>: no "</script>" or "<!--" can end it early. */
export const safeJson = (value: unknown) =>
  JSON.stringify(value).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
