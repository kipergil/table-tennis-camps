module.exports = async function (data) {
  const leads = Array.isArray(data.leads) ? data.leads : [data.leads];
  const tpls = Array.isArray(data.tpls) ? data.tpls : [data.tpls];
  const days = Object.fromEntries(tpls.filter(Boolean).map((t) => [t.key, t.follow_up_days || 7]));
  const note = ((data.$trigger.body || {}).note || "").trim();
  const now = new Date();
  const updates = [], activity = [];
  for (const l of leads) {
    if (!l || !l.email_body_draft) continue;
    const d = new Date(now.getTime() + (days[l.last_template] || 7) * 86400000);
    updates.push({ id: l.id, data: {
      status: ["contacted", "follow_up"].includes(l.status) ? "follow_up" : (["replied", "interested", "won"].includes(l.status) ? l.status : "contacted"),
      last_contacted_at: now.toISOString(), next_follow_up: d.toISOString().slice(0, 10),
    } });
    activity.push({ lead: l.id, type: "sent", template: l.last_template, subject: l.email_subject_draft, body: l.email_body_draft + (note ? "\n\n[Note] " + note : "") });
  }
  if (!updates.length) throw new Error("None of the selected leads has a draft. Run \"Draft outreach email\" first.");
  return { updates, activity };
};
