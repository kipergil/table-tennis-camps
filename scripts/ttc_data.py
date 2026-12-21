"""Export and import the hand-edited Table Tennis Camps data as JSON files, so the refresh task can
edit a file and push it back to Directus.

  python3 scripts/ttc_data.py export curated   > /tmp/ttc/curated.json
  python3 scripts/ttc_data.py import curated   /tmp/ttc/curated.json [--dry-run]
  python3 scripts/ttc_data.py export excluded  > /tmp/ttc/excluded.json
  python3 scripts/ttc_data.py import excluded  /tmp/ttc/excluded.json [--dry-run]
  python3 scripts/ttc_data.py export submissions                 # camps the owner approved
  python3 scripts/ttc_data.py mark <id> added|rejected "note"    # after checking one

Datasets:
  curated    ttc_curated_camps   list of camps (same fields as before); missing from the file -> "draft"
  excluded   ttc_exclusions      list of camp ids or URLs; missing from the file -> deleted
  submissions ttc_submissions    camps sent through the "List your camp" form. Only the owner
                                 moves them from pending to approved; this script only reads
                                 approved ones and marks them added or rejected.

Camps themselves (ttc_camps) are written only by scripts/update_events.py and are never deleted.
Needs DIRECTUS_TOKEN (the "TT Camps Service" token) outside the Claude cloud environment.
"""
import datetime as dt
import json
import sys

import ttc_directus as d

DRY = "--dry-run" in sys.argv


def say(msg):
    print(msg, file=sys.stderr)


def export_curated():
    out = []
    for row in d.get_items("ttc_curated_camps", filter_={"status": {"_eq": "published"}}, sort="start"):
        c = d.from_directus_camp(row)
        c.pop("source", None)
        c = {k: v for k, v in c.items() if v not in ("", None, False) or k in ("lat", "lng")}
        if row.get("checked"):
            c["checked"] = str(row["checked"])[:10]
        if row.get("note"):
            c["note"] = row["note"]
        out.append(c)
    return out


def import_curated(items):
    today = dt.date.today().isoformat()
    rows = []
    for it in items:
        if not it.get("id") or not it.get("title") or not it.get("start") or not it.get("url"):
            raise SystemExit(f"curated camp is missing id, title, start or url: {json.dumps(it)[:200]}")
        row = d.to_directus_camp({**it, "source": "curated"})
        row.update({"status": "published", "checked": it.get("checked") or today, "note": it.get("note") or None})
        rows.append(row)
    keep = {r["id"] for r in rows}
    stale = [r["id"] for r in d.get_items("ttc_curated_camps", fields="id,status")
             if r["id"] not in keep and r["status"] == "published"]
    say(f"curated: {len(rows)} in file, {len(stale)} to set to draft" + (" (dry run)" if DRY else ""))
    if DRY:
        return
    created, updated = d.upsert("ttc_curated_camps", rows)
    d.update_items("ttc_curated_camps", [{"id": i, "status": "draft"} for i in stale])
    say(f"curated: {created} created, {updated} updated")


def export_excluded():
    return [r["value"] for r in d.get_items("ttc_exclusions", fields="value", sort="value")]


def import_excluded(values):
    values = sorted({str(v).strip() for v in values if str(v).strip()})
    have = set(export_excluded())
    add = [{"value": v} for v in values if v not in have]
    remove = [v for v in have if v not in set(values)]
    say(f"excluded: {len(add)} to add, {len(remove)} to remove" + (" (dry run)" if DRY else ""))
    if DRY:
        return
    d.create_items("ttc_exclusions", add)
    d.delete_items("ttc_exclusions", remove)


SUBMISSION_FIELDS = ("id,date_created,camp_title,organiser,url,start,end,city,country,venue,"
                     "ages,level,price,residential,notes,review_note")


def export_submissions():
    # contact_name and contact_email are left out on purpose: they are never needed to list a camp.
    pending = d.get_items("ttc_submissions", filter_={"status": {"_eq": "pending"}}, fields="id")
    rows = d.get_items("ttc_submissions", filter_={"status": {"_eq": "approved"}},
                       fields=SUBMISSION_FIELDS, sort="date_created")
    say(f"submissions: {len(rows)} approved to handle, {len(pending)} still pending for the owner")
    return rows


def mark_submission(sid, status, note):
    if status not in ("added", "rejected"):
        raise SystemExit("status must be added or rejected")
    say(f"submission {sid}: {status}" + (" (dry run)" if DRY else ""))
    if not DRY:
        d.update_items("ttc_submissions", [{"id": int(sid), "status": status, "review_note": note or None}])


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    if len(args) >= 3 and args[0] == "mark":
        return mark_submission(args[1], args[2], args[3] if len(args) > 3 else "")
    if len(args) < 2 or args[0] not in ("export", "import") or args[1] not in ("curated", "excluded", "submissions"):
        raise SystemExit(__doc__)
    action, dataset = args[0], args[1]
    if dataset == "submissions" and action != "export":
        raise SystemExit("submissions can only be exported; use mark to update one")
    if action == "export":
        data = (export_curated() if dataset == "curated" else
                export_submissions() if dataset == "submissions" else export_excluded())
        json.dump(data, sys.stdout, indent=1, ensure_ascii=False)
        sys.stdout.write("\n")
        return
    if len(args) < 3:
        raise SystemExit("import needs a file path")
    with open(args[2], encoding="utf-8") as f:
        data = json.load(f)
    (import_curated if dataset == "curated" else import_excluded)(data)


if __name__ == "__main__":
    main()
