import { NextResponse } from "next/server";
import { FORMAT_IDS } from "@/lib/advertise";

/**
 * The enquiry form on /advertise posts here (a plain HTML form, so it works without JavaScript).
 * It becomes a lead in Directus (ttc_leads). The site's token may only create leads, and
 * Directus presets them as source "enquiry_form", status "new", priority 1; it can't read them back.
 * A Directus flow emails the owner about each one.
 */
export const dynamic = "force-dynamic";

const URL_DIRECTUS = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const LIMITS: Record<string, number> = {
  organiser: 160, contact_name: 120, contact_role: 80, email: 200, phone: 40, website: 300, country: 80, message: 3000,
};
const REQUIRED = ["organiser", "contact_name", "email"];

function back(req: Request, q: string) {
  return NextResponse.redirect(new URL(`/advertise?${q}#enquire`, req.url), 303);
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return back(req, "error=form");
  }
  // Bots: the hidden "company_url" field must stay empty, and a person needs a few seconds to fill the form.
  const started = Number(form.get("t"));
  if (String(form.get("company_url") ?? "") !== "" || !Number.isFinite(started) || Date.now() - started < 4000) {
    return back(req, "sent=1");
  }
  const data: Record<string, string | string[]> = {};
  for (const [k, max] of Object.entries(LIMITS)) {
    const v = String(form.get(k) ?? "").trim().slice(0, max);
    if (v) data[k] = v;
  }
  if (REQUIRED.some((k) => !data[k])) return back(req, "error=missing");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))) return back(req, "error=email");
  if (data.website) {
    try {
      const u = new URL(/^https?:\/\//i.test(String(data.website)) ? String(data.website) : `https://${data.website}`);
      data.website = u.toString();
    } catch {
      delete data.website;
    }
  }
  const interest = form.getAll("interest").map(String).filter((v) => FORMAT_IDS.includes(v));
  if (interest.length) data.interest = [...new Set(interest)];

  const res = await fetch(`${URL_DIRECTUS}/items/ttc_leads`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.DIRECTUS_TOKEN ?? ""}` },
    body: JSON.stringify(data),
    cache: "no-store",
  }).catch(() => null);
  if (!res || !res.ok) {
    console.error("enquiry failed", res?.status);
    return back(req, "error=save");
  }
  return back(req, "sent=1");
}
