import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  trailingSlash: false,
  // The old static pages, moved to clean URLs. Permanent, so search engines carry their ranking over.
  async redirects() {
    return [
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/about.html", destination: "/about", permanent: true },
      { source: "/data/events.js", destination: "/data/events.json", permanent: true },
      // The old vercel.app address moved to the own domain. Permanent, path and query kept.
      {
        source: "/:path*",
        has: [{ type: "host", value: "table-tennis-camps.vercel.app" }],
        destination: "https://www.tabletenniscamps.com/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
