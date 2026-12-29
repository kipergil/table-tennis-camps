import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { ClerkProvider } from "@clerk/nextjs";
import { OG_IMAGE, SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE_NAME}: every upcoming table tennis camp`, template: `%s · ${SITE_NAME}` },
  description:
    "Upcoming table tennis camps around the world: holiday camps, adult and club camps, high-performance training, residential camps and skills clinics for every level. Free, refreshed every Friday.",
  applicationName: SITE_NAME,
  appleWebApp: { title: SITE_NAME },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "16x16 32x32 48x48" },
      { url: "/icon-48.png", sizes: "48x48", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/favicon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "en_GB", images: [OG_IMAGE] },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  alternates: { types: { "application/json": "/data/events.json" } },
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = { themeColor: "#17408b", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
    <html lang="en-GB">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet.markercluster/1.5.3/MarkerCluster.min.css" />
        <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/flag-icons/7.2.3/css/flag-icons.min.css" />
        {/* eslint-disable-next-line @next/next/no-css-tags */}
        <link rel="stylesheet" href="/style.css" />
      </head>
      <body suppressHydrationWarning>
        {children}
        <Script
          src="https://kipergil.github.io/feedback/feedback.js?v=1"
          strategy="afterInteractive"
          data-endpoint="https://directus-kips-u25134.vm.elestio.app"
          data-app="Table Tennis Camps"
        />
        <Script
          src="https://umami-kips-u25134.vm.elestio.app/script.js"
          strategy="afterInteractive"
          data-website-id="52d8a173-784d-4e02-8e1a-646a4b5d1ab1"
          data-domains="www.tabletenniscamps.com,tabletenniscamps.com"
        />
        <Script src="/js/track.js" strategy="afterInteractive" />
      </body>
    </html>
    </ClerkProvider>
  );
}
