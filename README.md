# THOTHA website

Static site for [thotha.in](https://thotha.in), plus a small waitlist API.

The live site today is GitHub Pages from `main` (`/`). This v1 keeps that hosting for the pages. GitHub Pages cannot accept form posts or store waitlist entries, so signup, the under-18 block and unsubscribe run on the Node server in `server/waitlist-server.mjs`.

Do not merge or publish until the owner fills the placeholders and approves launch.

## Local run

```bash
npm start
```

Open http://127.0.0.1:4173

```bash
npm test
npm run build
```

`npm run build` regenerates the HTML from `scripts/build.mjs` and `content/`.

## Waitlist storage and export

Entries are stored in `data/waitlist.sqlite` (created at runtime, not committed).

Set `WAITLIST_ADMIN_TOKEN` and export active rows:

```bash
curl -H "Authorization: Bearer $WAITLIST_ADMIN_TOKEN" \
  http://127.0.0.1:4173/api/admin/export.csv -o thotha-waitlist.csv
```

Under-18 attempts are rejected and not stored. Duplicate emails do not create a second row. Unsubscribe deletes the signup row and keeps only a hashed suppression record.

Confirmation emails are written to `data/outbox/` until Zoho SMTP credentials are provided.

## Production notes

- Keep GitHub Pages for the static files unless the owner later chooses a host that can run the API on the same origin.
- Host the waitlist API on Render in Singapore using `render.yaml`. Then set `apiBase` in `js/config.js` to the onrender.com URL or `https://api.thotha.in`. See `HOSTING.md`. Nothing is deployed from this branch until the owner applies the Blueprint.
- Any new DNS record must leave the existing MX, SPF, DKIM and DMARC records untouched.
- Fill every `[PLACEHOLDER]` in `content/site.json` and rebuild before 9 January 2027.

See `COMPLIANCE.md` for the checklist.
