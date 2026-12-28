# Sponsorship outreach in Directus

Collections in the `tt-camps` folder, created by `scripts/directus/apply-schema.ts`:

| Collection | Holds |
| --- | --- |
| `ttc_leads` | One row per organiser to contact (or enquiry from `/advertise`): contact details with the page they came from, status, priority, the current draft and a mailto link |
| `ttc_email_templates` | Email templates (subject + plain-text body) with `{placeholders}` |
| `ttc_lead_activity` | History per lead: drafted, sent, reply, call, note. Shown on the lead as "Activity" |

Statuses: `new` → `researching` (no email yet) / `ready` → `drafted` → `contacted` → `follow_up` / `replied` → `interested` → `won` or `lost`. `do_not_contact` is never drafted again.

## Flows

| Flow | Trigger | Does |
| --- | --- | --- |
| **[TT Camps] Draft outreach email** | Manual, on selected leads | Asks for a template, an optional personal note and your name. Fills the template for each lead (code: `draft-email.js`), saves subject, body and a `mailto:` link on the lead, sets `drafted` and logs it. Sends nothing |
| **[TT Camps] Mark outreach sent** | Manual, on selected leads | After you've sent the draft from your own inbox: sets `contacted` (or `follow_up` if already contacted), `last_contacted_at`, `next_follow_up` (template's `follow_up_days`) and logs the email (code: `mark-sent.js`) |
| **[TT Camps] (helper) Update one lead** | Called by the two flows | Updates one lead from `{id, data}` (Directus can't update several items with different values in one step) |
| **[TT Camps] Notify admin of a sponsorship enquiry** | `ttc_leads` created with `source = enquiry_form` | Emails the owner |

Emails are sent by hand from your own address on purpose: the instance's Elestio SMTP only allows transactional mail from `@vm.elestio.app`.

## Placeholders

`{greeting}` (by language, with the contact's first name if known), `{contact_name}`, `{organiser}`, `{camps_listed}`, `{camp_example}`, `{camp_example_url}`, `{organiser_page_url}`, `{country}`, `{advertise_url}`, `{personal_note}`, `{sender_name}`. A line whose placeholder is empty is dropped.

After adding a template, add its key to the "Template" dropdown in the Draft flow's trigger options.

## Contacts

Only details an organiser publishes on its own site (or in its own camp brochure) are stored, with `source_url`. Nothing is guessed.
