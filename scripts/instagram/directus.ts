// Small Directus REST client for the Instagram scripts (no SDK, no dependencies).
//   DIRECTUS_URL    default https://directus-kips-u25134.vm.elestio.app
//   DIRECTUS_TOKEN  the "TT Camps Service" token (only the ttc_* collections). In the Claude cloud
//                   environment the network proxy adds the credential, so any value works there.

const BASE = (process.env.DIRECTUS_URL || "https://directus-kips-u25134.vm.elestio.app").replace(/\/$/, "");

async function request(method: string, path: string, { params, body }: { params?: Record<string, string>; body?: unknown } = {}) {
  const token = process.env.DIRECTUS_TOKEN;
  if (!token) throw new Error("DIRECTUS_TOKEN must be set.");
  const qs = params ? "?" + new URLSearchParams(params) : "";
  const res = await fetch(BASE + path + qs, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Directus ${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

async function getItems<T>(collection: string, { fields = "*", filter, sort }: { fields?: string; filter?: object; sort?: string } = {}): Promise<T[]> {
  const params: Record<string, string> = { limit: "-1", fields };
  if (filter) params.filter = JSON.stringify(filter);
  if (sort) params.sort = sort;
  return (await request("GET", `/items/${collection}`, { params }))?.data || [];
}

export interface CampRow {
  id: string; slug: string; title: string; start: string; end: string; time: string; category: string;
  organiser: string; venue: string; area: string; city: string; country: string; online: boolean;
  residential: boolean; summary: string; url: string; ages: string; level: string; price: string;
}

/** Live camps that haven't ended. */
export async function upcomingCamps(today: string): Promise<CampRow[]> {
  const rows = await getItems<CampRow>("ttc_camps", {
    fields: "id,slug,title,start,end,time,category,organiser,venue,area,city,country,online,residential,summary,url,ages,level,price",
    filter: { _and: [{ status: { _eq: "published" } }, { end: { _gte: today } }] },
    sort: "start,title",
  });
  return rows.map((r) => {
    const out = { ...r } as Record<string, unknown>;
    for (const [k, v] of Object.entries(out)) if (v === null) out[k] = "";
    return { ...(out as unknown as CampRow), online: !!r.online, residential: !!r.residential, end: r.end || r.start };
  });
}

export interface PostRow {
  camp_id: string; posted_at: string; series: string; organiser: string; design: string; slides: number;
  media_id: string; permalink: string; location: string | null;
}

export async function postedLog(): Promise<PostRow[]> {
  return getItems<PostRow>("ttc_instagram_posts", { sort: "posted_at" });
}

export async function recordPosts(rows: PostRow[]) {
  if (!rows.length) return;
  const have = new Map((await getItems<{ id: number; camp_id: string }>("ttc_instagram_posts", { fields: "id,camp_id" })).map((r) => [r.camp_id, r.id]));
  const create = rows.filter((r) => !have.has(r.camp_id));
  const update = rows.filter((r) => have.has(r.camp_id)).map((r) => ({ ...r, id: have.get(r.camp_id) }));
  if (create.length) await request("POST", "/items/ttc_instagram_posts", { body: create });
  if (update.length) await request("PATCH", "/items/ttc_instagram_posts", { body: update });
}
