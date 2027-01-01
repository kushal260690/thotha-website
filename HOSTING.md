# Waitlist API hosting

GitHub Pages stays on `thotha.in` for the static pages. The owner chose Render in Singapore for the waitlist API: a paid `0.5c-512mb` web service, or Render's current equivalent, plus a 1 GB persistent disk, running the existing Node/SQLite server. The owner has approved creating the Render service from this branch. This agent does not deploy it.

Public nameservers for `thotha.in` are GoDaddy (`ns27.domaincontrol.com`, `ns28.domaincontrol.com`). Zoho runs mail. Any new record must leave the existing A, `www` CNAME, MX, SPF, DKIM and DMARC records untouched. Do not move nameservers.

## Owner setup

1. In the Render Dashboard, choose **New > Blueprint**.
2. Connect `kushal260690/thotha-website` and select the branch that contains `render.yaml`.
3. Confirm the Blueprint creates `thotha-waitlist-api` in **Singapore**, plan **0.5c-512mb**, with a **1 GB** disk mounted at `/var/data`.
4. `WAITLIST_ALLOWED_ORIGINS` is already set to `https://thotha.in,https://www.thotha.in`.
5. Render generates `WAITLIST_ADMIN_TOKEN` and `WAITLIST_IP_SALT`. Do not type or paste those values. After the service exists, open the service **Environment** page and copy `WAITLIST_ADMIN_TOKEN` only when you export the waitlist.
6. SMTP fields stay unset until Zoho mail is ready. Leave `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` empty if Render prompts for them. The server starts without SMTP, and confirmation emails are written to the outbox on the persistent disk.
7. Apply the Blueprint. Wait until the service is live.
8. Copy the service URL from the Render Dashboard. It looks like `https://<service-name>.onrender.com`. Do not guess this hostname.
9. Verify:
   - `GET https://<service-name>.onrender.com/api/health` returns `{"ok":true}`
   - a signup from `https://thotha.in` succeeds after `js/config.js` `apiBase` is set
   - an under-18 attempt is rejected and not stored
   - unsubscribe deletes the entry
10. Set `apiBase` in `js/config.js` to either:
    - `https://<service-name>.onrender.com`, or
    - `https://api.thotha.in` after the custom domain works
11. Rebuild or commit the config change so GitHub Pages serves the new `apiBase`. GitHub Pages itself is unchanged.
12. For visitors without JavaScript, set `waitlistFormAction` in `content/site.json` to the same API origin plus `/api/waitlist`, then rebuild. Leave it as `/api/waitlist` for a local same-origin run.

## DNS at GoDaddy

Do this only after the Render service exists and you have copied its `onrender.com` hostname.

1. In the Render Dashboard, open the service **Settings > Custom Domains**.
2. Add `api.thotha.in`.
3. At GoDaddy DNS, add only this new record:
   - Type: `CNAME`
   - Host: `api`
   - Value: the service's `onrender.com` hostname shown in the Render Dashboard
4. Return to Render and click **Verify** next to `api.thotha.in`. Render issues the TLS certificate after verification.
5. If Render shows any extra verification record, add exactly that record. Do not invent a value.
6. Do not change these existing records:
   - A `@` for GitHub Pages
   - CNAME `www` → `kushal260690.github.io`
   - MX records for Zoho Mail
   - SPF TXT
   - Zoho verification TXT
   - DKIM `zmail._domainkey`
   - DMARC `_dmarc`

## Disk, SQLite and backups

The SQLite file must live only on the persistent disk. `render.yaml` sets `WAITLIST_DATA_DIR=/var/data`, and the server refuses to start on Render without that variable.

Render's persistent-disk docs say:

- Disks and automatic snapshots are encrypted at rest.
- Render creates a disk snapshot once every 24 hours.
- Snapshots stay in the same region as the service, here Singapore.
- Snapshots are available for seven days.
- A restore replaces the whole disk. Partial restore is not supported.
- For a custom database on a disk, Render says not to rely on disk restore alone, and to take database-native backups.

Owner step, because seven daily snapshots in Singapore may not be enough:

1. On a schedule you choose, copy `/var/data/waitlist.sqlite` off Render, for example with Render Shell plus SCP.
2. Encrypt the copy before it leaves your control, for example with `age` or `gpg`.
3. Store the encrypted backup somewhere other than this Render disk.
4. Test a restore before launch.

Do not put the SQLite file in the Git repository.

## Admin export

Export is `GET /api/admin/export.csv` with `Authorization: Bearer <WAITLIST_ADMIN_TOKEN>`.

- The token is compared in constant time.
- Failed and successful export attempts are rate-limited.
- There is no endpoint that lists signups in the browser or as JSON.
- The CSV contains only email, optional first name, adult confirmation, consent flags, notice version and consent time.

## Logging and CERT-In

CERT-In directions expect covered entities to keep ICT logs, including web and access logs, in India for 180 days. The API will run in Singapore, so Render's own log retention is not an India store.

A possible owner path, not set up here:

1. Choose a log provider that can store logs in an India region.
2. In the Render Dashboard, open **Integrations > Observability > Log Streams**.
3. Add that provider's TLS syslog or HTTPS endpoint and token.
4. Confirm the provider's India region and retention of at least 180 days.

This is an owner decision. Provider cost is unknown unless you verify the current price. Do not turn on a log stream until that choice is made.

## Earlier comparison

The earlier host comparison remains background only. The chosen host is Render in Singapore.
