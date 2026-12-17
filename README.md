# Vector — landing page

Static site for meetvector.co (Vector).

- `index.html` — landing page
- `tamba.html`, `personology.html`, `routines.html` — case studies
- `ecommerce.html` — landing page for e-commerce brands (`/ecommerce`), logos in `assets/logos/`
- `assets/` — shared CSS, JS and favicon
- `admin.html` — job listings admin (`/admin`)
- `api/lead.js` — serverless endpoint behind the "Request a call" form
- `api/careers.js`, `api/apply.js`, `api/admin.js`, `lib/` — careers pages, applications and admin
- `scripts/` — the Google Apps Scripts for leads and careers, and the case-study embed script

No build step. Deployed on Vercel; every push to `main` redeploys.

## Case-study overlays

The landing page opens each case study as an in-page overlay, using a copy of
its HTML embedded in `index.html`. After editing any case-study file (or
`assets/vector.css`, `assets/vector.js`, `assets/leads.js`), refresh those
copies:

```
python3 scripts/embed-cases.py
```

## Lead capture

Every "Book a call" link on the site goes to the form at `#call`. Submitting it
calls `POST /api/lead`, which validates the fields, drops bot submissions
(honeypot), adds context (CTA clicked, page, referrer, first-touch UTMs,
country/city, timezone) and forwards the lead to a Google Apps Script. The
script appends a row to a Google Sheet and emails a notification.

If delivery fails, the visitor is asked to try again and the full lead is
written to the Vercel function logs (`lead: delivery failed …`) so it can be
recovered.

### One-time setup

1. **Sheet.** Create a Google Sheet (any name). Open **Extensions → Apps Script**,
   replace the default code with `scripts/leads-apps-script.gs`, and set the two
   constants at the top: `SECRET` (any long random string) and `NOTIFY_EMAIL`.
2. **Permissions.** In the Apps Script editor, run the `testSetup` function once
   and approve the permissions. You should get a "setup OK" email and a `Leads`
   tab with headers.
3. **Deploy.** **Deploy → New deployment → Web app.** Execute as **Me**; who has
   access: **Anyone**. Copy the web-app URL (ends in `/exec`). Opening it in a
   browser should show `{"ok":true,"service":"vector-leads"}`.
4. **Vercel.** In the `vector` project, **Settings → Environment Variables**, add
   for Production (and Preview if you test there):
   - `LEADS_WEBHOOK_URL` — the `/exec` URL
   - `LEADS_WEBHOOK_SECRET` — the same value as `SECRET` in the script

   Redeploy once so the function picks them up.
5. **Test.** Submit the live form. A row should appear in the sheet and an
   email should arrive within a few seconds.

### Changing the script later

Edit the code in Apps Script, then **Deploy → Manage deployments → Edit →
Version: New version → Deploy**. The URL stays the same. (Saving the code
without a new deployment does not change the live web app.)

### Where the attribution comes from

`assets/leads.js` runs on every page. On a visitor's first visit it stores the
landing URL, referrer and any `utm_*`, `gclid` or `li_fat_id` parameters
(first touch wins). When they click a "Book a call" link it records which one
(`data-cta` on the link) and the page it was on. Both are sent with the form.

### Sheet columns

Received (UTC) · Name · Email · Website · Domain · Free email? · Email matches
site? · CTA clicked · CTA page · Form page · Landing page · Referrer · utm_* ·
gclid · li_fat_id · Country · Region · City · Timezone · IP · User agent ·
Status (starts as `New`) · Notes (flags repeat submissions)

## Tracking (Google Tag Manager)

Container `GTM-5HTP7QW4` loads on every public page (landing page, `/audit`,
`/ecommerce`, `/explore`, `/privacy`, the case studies and the careers pages via
`lib/careers-page.js`). Not on `/admin` or `/style-prediction-model`. Tags,
triggers and the GA4 setup live in GTM; the site only pushes events to
`dataLayer`:

| Event | When | Parameters |
|---|---|---|
| `generate_lead` | a booking form is accepted by `/api/lead` | `form_id` (`request_call`, `audit_form`, `explore_form`, `ecommerce_form`), `cta_id`, `cta_page` |
| `book_call_click` | a "Book a call" / "Book your audit" link is clicked (`#call`, `#book`), or the booking form opens on `/explore` | `cta_id`, `cta_page` |
| `case_study_view` | a case study opens as an overlay or as its own page | `case_study`, `view_type` (`overlay`, `page`) |
| `job_application` | a careers application is accepted by `/api/apply` | `job_id` |

The case-study overlays don't load GTM themselves: `scripts/embed-cases.py`
strips the snippet from the embedded copies, and `assets/leads.js` sends
overlay events to the landing page's `dataLayer`.

Consent defaults are set in the snippet before GTM loads: analytics and ad
storage are denied in the EEA, UK and Switzerland (there's no consent banner),
and a Global Privacy Control signal denies ad storage everywhere. Add a consent
banner before running ads aimed at Europe.

## Careers

`/careers` has a short intro, an About Vector section and the open roles.
Each role opens in place to show the full post; `/careers/<role>` links straight
to a role with it opened. **Apply now** goes to `/careers/<role>/apply`, a short
form that is the same for every role: full name, date of birth, current city,
email, phone number, LinkedIn (optional), notice period, expected monthly
salary in PKR (optional) and CV. Listings are managed at `/admin`.

Everything lives in one Google Sheet, separate from the leads Sheet: a `Jobs`
tab, plus one applications tab per role (created on the first application, with
the applicant's age worked out from their date of birth). CVs go to a Drive
folder called `Vector job applications`, and each row links to its CV. Drive
files stay private to the Google account that owns the script unless you share
the folder. If a column is added to the form later, existing tabs get it added
at the end of their header row.

Don't edit the `Jobs` tab by hand; use `/admin`. Changing the Status column or
adding notes on an applications tab is fine.

Job pages are cached for about a minute, so published edits can take a minute or
two to appear. CVs are limited to 3 MB because Vercel caps request bodies at
4.5 MB.

### One-time setup

1. **Sheet.** Create a new Google Sheet, for example "Vector careers". Open
   **Extensions → Apps Script**, replace the default code with
   `scripts/careers-apps-script.gs`, and set `SECRET` (any long random string)
   and `NOTIFY_EMAIL` at the top.
2. **Permissions.** Run the `testSetup` function once and approve the
   permissions (Sheets, Drive and email). You should get a "setup OK" email, a
   `Jobs` tab holding the first draft listing, and a `Vector job applications`
   folder in Drive.
3. **Deploy.** **Deploy → New deployment → Web app.** Execute as **Me**; who has
   access: **Anyone**. Copy the URL (ends in `/exec`). Opening it should show
   `{"ok":true,"service":"vector-careers"}`.
4. **Vercel.** In the `vector` project, **Settings → Environment Variables**,
   add for Production and Preview:
   - `CAREERS_WEBHOOK_URL` — the `/exec` URL
   - `CAREERS_WEBHOOK_SECRET` — the same value as `SECRET` in the script
   - `ADMIN_PASSWORD` — the `/admin` password, at least 12 characters (use a long
     random one; changing it signs everyone out)

   Redeploy once so the functions pick them up.
5. **Test.** Sign in at `/admin`, publish the draft, submit a test application,
   then check the row, the CV and the email.

To change the script later, edit it in Apps Script, then **Deploy → Manage
deployments → Edit → Version: New version → Deploy**. The URL stays the same.

## EGO style prediction (`/style-prediction-model`)

Rate a design 0-100, see the reasons, and get expected online units by city. Input is
a product link, images, an optional description, or any mix.

- `style-prediction-model.html`, `assets/style-model.js`, `assets/style-model.css` — the page
- `assets/style-predict.js` — the sales scorer (feature building and LightGBM tree
  evaluation); runs in the browser
- `data/style-model.enc` — the before-launch sales model, history lookups, store sales
  calendar, city shares and score references, built from EGO's Shopify data
- `api/style-rate.js` — reads a product link (Shopify product JSON or page metadata) and
  asks Claude to read the image and review the design. Makes no sales predictions.

**Rating** = average of a sales-history score (where the predicted units rank among
launches in the same line over the last 2 years) and Claude's design review score. If
the review is unavailable the rating is the sales-history score alone.

**Access.** `data/style-model.enc` is encrypted (gzip, then AES-256-GCM with a key derived
from the page password by PBKDF2-SHA256, 600,000 iterations; layout
`VSM1 | salt 16 | iv 12 | ciphertext+tag`), so it is safe in this public repo. The password
decrypts it in the browser; the key stays in `sessionStorage` until the tab closes or
**Sign out**. `api/style-rate.js` accepts a request only if the key it carries
(`X-Style-Key`) decrypts that file, so there is no second password.

**Environment.** `ANTHROPIC_API_KEY` (Vercel → Settings → Environment Variables) turns on
the design review. Optional: `STYLE_AI_MODEL` (default `claude-sonnet-5-5`). Without the
key, links, sales scores and units still work.

Never commit the decrypted model JSON here: the repo is public. To change the password or
refresh the model, re-encrypt the JSON (keep the layout above) and replace the file.
