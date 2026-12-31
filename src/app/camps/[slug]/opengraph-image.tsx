import { ImageResponse } from "next/og";
import { getCampBySlug } from "@/lib/data";
import { placeText, rangeShort } from "@/lib/seo";

export const revalidate = 86400;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Table tennis camp details";

/** A share image per camp: its name, dates, place and organiser on the site's blue, with the orange ball. */
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const c = await getCampBySlug((await params).slug);
  const title = c?.title ?? "Table tennis camp";
  const when = c ? rangeShort(c) : "";
  const where = c ? [c.city, c.country].filter(Boolean).join(", ") || placeText(c) : "";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#17408b", color: "#fff", padding: "64px 72px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20, fontSize: 34, fontWeight: 700 }}>
          <div style={{ width: 46, height: 46, borderRadius: 46, background: "radial-gradient(circle at 35% 30%, #ffb36b, #f26b1d 60%, #c4500f)" }} />
          Table Tennis Camps
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: title.length > 60 ? 56 : 68, fontWeight: 800, lineHeight: 1.08, letterSpacing: -1 }}>{title}</div>
          <div style={{ display: "flex", gap: 28, fontSize: 36, color: "#dbe6ff" }}>
            {when ? <span>{when}</span> : null}
            {where ? <span>{where}</span> : null}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, color: "#b9cbf5" }}>
          <span>{c?.organiser ? `By ${c.organiser}` : ""}</span>
          <span>tabletenniscamps.com</span>
        </div>
      </div>
    ),
    size,
  );
}
