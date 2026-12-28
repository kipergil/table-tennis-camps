module.exports = async function (data) {
  const SITE = "https://www.tabletenniscamps.com";
  const body = data.$trigger.body || {};
  const tpl = Array.isArray(data.tpl) ? data.tpl[0] : data.tpl;
  if (!tpl) throw new Error("Template not found: " + body.template);
  const leads = Array.isArray(data.leads) ? data.leads : [data.leads];
  const sender = (body.sender_name || "").trim();
  const note = (body.personal_note || "").trim();
  const greet = (lang, name, org) => {
    if (lang === "de") return name ? `Hallo ${name},` : "Guten Tag,";
    if (lang === "es") return name ? `Hola ${name}:` : `Hola, equipo de ${org}:`;
    return name ? `Hi ${name},` : `Hello ${org} team,`;
  };
  const fill = (text, v) => text.split("\n")
    .filter((line) => !(line.match(/\{(\w+)\}/g) || []).some((m) => { const k = m.slice(1, -1); return k in v && (v[k] === "" || v[k] == null); }))
    .map((line) => line.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)))
    .join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const updates = [], activity = [], skipped = [];
  for (const l of leads) {
    if (!l || l.status === "do_not_contact") { if (l) skipped.push(l.organiser); continue; }
    const first = (l.contact_name || "").trim().split(/\s+/)[0] || "";
    const v = {
      greeting: greet(tpl.language, first, l.organiser), contact_name: first, organiser: l.organiser,
      camps_listed: l.camps_listed || "", camp_example: l.camp_example || "", camp_example_url: l.camp_example_url || "",
      organiser_page_url: l.organiser_slug ? `${SITE}/organisers/${l.organiser_slug}` : "", country: l.country || "",
      advertise_url: `${SITE}/advertise`, personal_note: note, sender_name: sender,
    };
    const subject = fill(tpl.subject, v), text = fill(tpl.body, v);
    const mailto = l.email ? `mailto:${l.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` : "";
    updates.push({ id: l.id, data: { email_subject_draft: subject, email_body_draft: text, mailto_link: mailto, last_template: tpl.key,
      status: ["new", "researching", "ready"].includes(l.status) ? "drafted" : l.status } });
    activity.push({ lead: l.id, type: "drafted", template: tpl.key, subject, body: text });
  }
  if (!updates.length) throw new Error("Nothing to draft (do_not_contact: " + skipped.join(", ") + ")");
  return { updates, activity, skipped };
};
