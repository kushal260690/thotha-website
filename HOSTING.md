# Waitlist API hosting

GitHub Pages stays on `thotha.in` for the static pages. The signup, unsubscribe and export API needs a separate host with persistent storage. Nothing in this note has been deployed.

Public nameservers for `thotha.in` are GoDaddy (`ns27.domaincontrol.com`, `ns28.domaincontrol.com`). Zoho runs mail. Any new record must leave the existing A, `www` CNAME, MX, SPF, DKIM and DMARC records untouched. Do not move nameservers.

Recommended host: **Supabase Pro, project region South Asia (Mumbai) `ap-south-1`, with an Edge Function for the waitlist API.**

## Comparison

### 1. Grok Build published app

- Persistent server and storage: official Apps docs say Grok Build hosts the app and provisions a Postgres database when the app needs one. Whether a published app keeps a long-running Node process and a local SQLite file is not documented. Treat Postgres as the documented store.
- URL: you pick the app URL at publish time and can change it later. Official Grok news says published apps get an address on `grok.me`.
- Custom domain: official Grok news says you can point a domain you own at the app. The live custom-domain tool on this run reported that this repository has no live app yet, and a custom domain can be added only after publish. The exact DNS records are therefore unknown until an app is published. Do not invent them.
- Monthly cost at about 10,000 signups: unknown. No published Apps price list was found.
- Data location: unknown. No India region is documented.
- Reliability: hosting is offered "as is" and "as available". Private and team apps sit behind Grok Build sign-in, so a public waitlist would need public visibility.
- Setup: publish from a Cloud Agent, choose a URL, add secrets. This run cannot publish apps.
- Export: unknown until the provisioned database and dashboard export path are confirmed.
- DNS: unknown until publish. After publish, add only the records the custom-domain tool returns for `api.thotha.in`.

### 2. Supabase Edge Function + Postgres in Mumbai (recommended)

- Monthly cost at about 10,000 signups: Pro is $25/month. A custom domain is a $10/month add-on, so `api.thotha.in` is $35/month. Edge Function invocations included on Pro: 2 million. 10,000 signups sit inside that quota. Free is $0 but pauses after 1 week of inactivity, so it is not suitable for a live waitlist.
- Data location: choose specific region South Asia (Mumbai) `ap-south-1`. The general APAC option deploys to Singapore, so Mumbai must be selected explicitly. Edge Functions run globally; the project database stays in the chosen region.
- Reliability: Pro projects are not paused for inactivity. Free projects pause after 1 week.
- Setup: create a Pro project in Mumbai, add the waitlist table, deploy one Edge Function, set secrets. The current Node/SQLite server does not run on Supabase as-is; the API would be ported to an Edge Function that writes to Postgres.
- Export: Supabase Table Editor can download CSV, or run SQL in the dashboard. The existing `/api/admin/export.csv` shape can be kept on the function.
- DNS, after the project exists:
  - CNAME host `api` → `<project-ref>.supabase.co`
  - TXT host `_acme-challenge.api` → the value Supabase returns during domain verification
  - Do not invent `<project-ref>` or the TXT value.

### 3. Render web service + persistent disk

- Monthly cost at about 10,000 signups: paid web service `0.5c-512mb` is $7/month. Persistent disk is $0.25/GB-month. A 1 GB disk makes about $7.25/month. The Free web service is $0, spins down after 15 idle minutes, and cannot attach a persistent disk, so SQLite would be lost.
- Data location: Render regions are Oregon, Ohio, Virginia, Frankfurt and Singapore. There is no India region. Singapore is the closest listed region.
- Reliability: paid services stay up. Free services sleep and lose local files on restart.
- Setup: connect the GitHub repo, start `npm start`, mount a disk, set `WAITLIST_DATA_DIR` to the disk path. The current Node server can run here after binding to `0.0.0.0`.
- Export: the existing admin CSV endpoint, or copy the SQLite file off the disk.
- DNS: CNAME host `api` → the service's `onrender.com` subdomain shown in the Render dashboard. Do not invent that subdomain.

## Why Supabase Mumbai

India storage is the DPDP preference, and Mumbai is a verified Supabase region. The custom domain can be added with a CNAME at GoDaddy, so Zoho mail records and the GitHub Pages records stay as they are. At 10,000 signups the Pro quotas cover the API. Render is cheaper and can run the current server, but it cannot store the waitlist in India. Grok Build can host an app and a Postgres database, but cost, India storage and the custom-domain DNS values are unverified, and this run cannot publish.

## Records that must stay untouched

- A `@` → GitHub Pages addresses already in use
- CNAME `www` → `kushal260690.github.io`
- MX, SPF, Zoho verification TXT, `zmail._domainkey`, and `_dmarc`
