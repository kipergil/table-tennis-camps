import { NextResponse } from "next/server";

/**
 * The "List your camp" form posts here (a plain HTML form, so it works without JavaScript).
 * A valid submission is stored in Directus (ttc_submissions) as pending; the site's token may
 * create submissions but never read them back. Nothing is published until the owner approves it
 * and the Friday refresh has checked it against the camp's public page.
 */
export const dynamic = "force-dynamic";

const URL_DIRECTUS = process.env.DIRECTUS_URL ?? "https://directus-kips-u25134.vm.elestio.app";
const LIMITS: Record<string, number> = {
  camp_title: 200, organiser: 160, url: 500, start: 10, end: 10, city: 120, country: 80, venue: 200,
  ages: 80, level: 80, price: 200, notes: 2000, contact_name: 120, contact_email: 200,
};
const REQUIRED = ["camp_title", "organiser", "url", "contact_email"];

function back(req: Request, q: string) {
  return NextResponse.redirect(new URL(`/list-your-camp?${q}#form`, req.url), 303);
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return back(req, "error=form");
  }
  // Bots: the hidden "website" field must stay empty, and a person needs a few seconds to fill the form.
  const started = Number(form.get("t"));
  if (String(form.get("website") ?? "") !== "" || !Number.isFinite(started) || Date.now() - started < 4000) {
    return back(req, "sent=1"); // look the same as success, give bots nothing to learn
  }
  const data: Record<string, string | boolean> = {};
  for (const [k, max] of Object.entries(LIMITS)) {
    const v = String(form.get(k) ?? "").trim().slice(0, max);
    if (v) data[k] = v;
  }
  data.residential = form.get("residential") === "on";
  if (REQUIRED.some((k) => !data[k])) return back(req, "error=missing");
  try {
    const u = new URL(String(data.url));
    if (!/^https?:$/.test(u.protocol)) throw new Error("scheme");
  } catch {
    return back(req, "error=url");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.contact_email))) return back(req, "error=email");
  for (const k of ["start", "end"]) if (data[k] && !/^\d{4}-\d{2}-\d{2}$/.test(String(data[k]))) delete data[k];

  const res = await fetch(`${URL_DIRECTUS}/items/ttc_submissions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.DIRECTUS_TOKEN ?? ""}` },
    body: JSON.stringify(data),
    cache: "no-store",
  }).catch(() => null);
  if (!res || !res.ok) {
    console.error("submission failed", res?.status);
    return back(req, "error=save");
  }
  return back(req, "sent=1");
}
