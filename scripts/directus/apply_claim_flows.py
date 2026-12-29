#!/usr/bin/env python3
"""Creates the Directus flows that email people about organiser claims and owner edits.

Idempotent: a flow whose name already exists is left alone (delete it in Directus to rebuild it).
Only touches flows named "[TT Camps] ...", which read and write ttc_* collections only.

Usage: DIRECTUS_URL=... DIRECTUS_TOKEN=<admin> ADMIN_EMAIL=you@example.com python3 scripts/directus/apply_claim_flows.py
"""
import json
import os
import sys
import urllib.request

D = os.environ.get("DIRECTUS_URL", "https://directus-kips-u25134.vm.elestio.app").rstrip("/")
TOKEN = os.environ.get("DIRECTUS_TOKEN", "")
ADMIN = os.environ.get("ADMIN_EMAIL", "")
SITE = os.environ.get("SITE_URL", "https://www.tabletenniscamps.com").rstrip("/")
if not TOKEN or not ADMIN:
    sys.exit("Set DIRECTUS_TOKEN (admin) and ADMIN_EMAIL.")


def api(method, path, body=None):
    req = urllib.request.Request(
        D + path, method=method, data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {TOKEN}"},
    )
    with urllib.request.urlopen(req) as res:
        t = res.read()
        return json.loads(t)["data"] if t else None


def make_flow(flow, ops):
    """ops are chained in order through `resolve`; created last to first so each can point at the next."""
    existing = api("GET", "/flows?fields=id,name&limit=-1")
    if any(f["name"] == flow["name"] for f in existing):
        print(f"= {flow['name']} (exists)")
        return
    f = api("POST", "/flows", {"status": "active", "accountability": "all", **flow})
    nxt = None
    for i, op in reversed(list(enumerate(ops))):
        o = api("POST", "/operations", {**op, "flow": f["id"], "position_x": 19 + 18 * i, "position_y": 1, "resolve": nxt})
        nxt = o["id"]
    api("PATCH", f"/flows/{f['id']}", {"operation": nxt})
    print(f"+ {flow['name']}")


def on(scope, collection):
    return {"trigger": "event", "options": {"type": "action", "scope": [scope], "collections": [collection]}}


def read_claim(fields):
    return {"key": "claim", "name": "Read the claim", "type": "item-read", "options": {
        "collection": "ttc_claims", "key": "{{$trigger.keys[0]}}", "permissions": "$full", "query": {"fields": fields}}}


def status_is(*values):
    return {"key": "check", "name": "Status changed to " + " or ".join(values), "type": "condition",
            "options": {"filter": {"$trigger": {"payload": {"status": {"_in": list(values)}}}}}}


def mail(to, subject, body):
    return {"key": "mail", "name": "Send email", "type": "mail", "options": {"to": [to], "subject": subject, "type": "wysiwyg", "body": body}}


FOOT = f'<p style="color:#666">Table Tennis Camps · <a href="{SITE}">{SITE.split("//")[1]}</a></p>'

make_flow(
    {"name": "[TT Camps] Notify admin of a new organiser claim", "icon": "verified_user",
     "description": "Emails the admin when a member asks to manage an organiser page.", **on("items.create", "ttc_claims")},
    [mail(ADMIN, "Organiser claim: {{$trigger.payload.organiser_name}}", f"""
<p>A member asked to manage <strong>{{{{$trigger.payload.organiser_name}}}}</strong> on Table Tennis Camps.</p>
<ul>
<li><strong>Connection:</strong> {{{{$trigger.payload.relationship}}}} {{{{$trigger.payload.contact_role}}}}</li>
<li><strong>Name:</strong> {{{{$trigger.payload.contact_name}}}}</li>
<li><strong>Contact email:</strong> {{{{$trigger.payload.contact_email}}}}</li>
<li><strong>Account email:</strong> {{{{$trigger.payload.member_email}}}}</li>
<li><strong>Phone:</strong> {{{{$trigger.payload.contact_phone}}}}</li>
<li><strong>Website:</strong> {{{{$trigger.payload.website}}}}</li>
</ul>
<p><strong>How to confirm:</strong><br>{{{{$trigger.payload.evidence}}}}</p>
<p><a href="{SITE}/admin/claims">Review claims</a> (sign in with your admin account)</p>{FOOT}""".strip())],
)

make_flow(
    {"name": "[TT Camps] Email member: claim approved", "icon": "mark_email_read",
     "description": "Tells the member their organiser claim was approved.", **on("items.update", "ttc_claims")},
    [status_is("approved"), read_claim(["status", "contact_email", "contact_name", "organiser_name", "id"]),
     mail("{{claim.contact_email}}", "You can now manage {{claim.organiser_name}} on Table Tennis Camps", f"""
<p>Hello {{{{claim.contact_name}}}},</p>
<p>Your claim for <strong>{{{{claim.organiser_name}}}}</strong> on Table Tennis Camps has been approved, and your page now shows a Verified organiser mark.</p>
<p>You can keep it up to date yourself: your description, contact details and booking link, every camp's dates, prices and ages, and new camps. Changes show straight away.</p>
<p><a href="{SITE}/my-listings/{{{{claim.id}}}}">Manage your page and camps</a></p>
<p>Sign in with the same account you used to send the claim.</p>{FOOT}""".strip())],
)

make_flow(
    {"name": "[TT Camps] Email member: claim not approved", "icon": "unsubscribe",
     "description": "Tells the member their organiser claim couldn't be confirmed, with the admin's note.", **on("items.update", "ttc_claims")},
    [status_is("rejected"), read_claim(["status", "contact_email", "contact_name", "organiser_name", "organiser", "admin_note"]),
     mail("{{claim.contact_email}}", "Your claim for {{claim.organiser_name}} on Table Tennis Camps", f"""
<p>Hello {{{{claim.contact_name}}}},</p>
<p>Thanks for your claim for <strong>{{{{claim.organiser_name}}}}</strong>. We couldn't confirm that it's yours this time.</p>
<p>{{{{claim.admin_note}}}}</p>
<p>If that's a mistake, you can <a href="{SITE}/claim/{{{{claim.organiser}}}}">send it again</a> with more detail, for example an email address on the organiser's own website.</p>{FOOT}""".strip())],
)

make_flow(
    {"name": "[TT Camps] Notify admin: claim given up or withdrawn", "icon": "person_remove",
     "description": "Emails the admin when an owner gives up an organiser, or a member withdraws a claim.", **on("items.update", "ttc_claims")},
    [status_is("released", "withdrawn"), read_claim(["status", "contact_email", "member_email", "organiser_name"]),
     mail(ADMIN, "Organiser claim {{claim.status}}: {{claim.organiser_name}}", f"""
<p><strong>{{{{claim.organiser_name}}}}</strong>: the claim is now <strong>{{{{claim.status}}}}</strong> ({{{{claim.member_email}}}}).</p>
<p><em>released</em>: the owner gave the organiser up and can no longer edit it; their changes stay. <em>withdrawn</em>: cancelled before review.</p>
<p>Nothing needs doing. <a href="{SITE}/admin/claims">Claims</a></p>{FOOT}""".strip())],
)

make_flow(
    {"name": "[TT Camps] Notify admin of an owner change", "icon": "history_edu",
     "description": "Emails the admin every change a verified owner saves on the site.", **on("items.create", "ttc_owner_edits")},
    [mail(ADMIN, "Owner change: {{$trigger.payload.organiser_name}} ({{$trigger.payload.target}})", f"""
<p><strong>{{{{$trigger.payload.organiser_name}}}}</strong> saved a change on Table Tennis Camps ({{{{$trigger.payload.target}}}}).</p>
<p>Camp: {{{{$trigger.payload.camp_title}}}}<br>Page: <a href="{{{{$trigger.payload.page_url}}}}">{{{{$trigger.payload.page_url}}}}</a><br>By: {{{{$trigger.payload.member_email}}}}</p>
{{{{$trigger.payload.summary}}}}
<p>To undo it, edit the record in Directus. To stop this owner editing, <a href="{SITE}/admin/claims">remove their access</a>.</p>{FOOT}""".strip())],
)
