import { createServer } from "node:http";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, existsSync, writeFileSync, statSync, readdirSync, unlinkSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const DATA_DIR = process.env.WAITLIST_DATA_DIR || join(ROOT, "data");
const DB_PATH = join(DATA_DIR, "waitlist.sqlite");
const OUTBOX_DIR = join(DATA_DIR, "outbox");

if (process.env.RENDER && !process.env.WAITLIST_DATA_DIR) {
  console.error("WAITLIST_DATA_DIR must point at the persistent disk on Render.");
  process.exit(1);
}
const PORT = Number(process.env.PORT || 4173);
// Bind all interfaces so a PaaS host can reach the process. Local runs still
// work at http://127.0.0.1:PORT. Override with HOST=127.0.0.1 if needed.
const HOST = process.env.HOST || "0.0.0.0";
const ADMIN_TOKEN = process.env.WAITLIST_ADMIN_TOKEN || "";
const NOTICE_VERSION = "2027-01-waitlist-draft-1";
const ALLOWED_ORIGINS = new Set(
  (process.env.WAITLIST_ALLOWED_ORIGINS ||
    "https://thotha.in,https://www.thotha.in,http://127.0.0.1:4173,http://localhost:4173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

mkdirSync(DATA_DIR, { recursive: true });
mkdirSync(OUTBOX_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS signups (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    first_name TEXT,
    age_18 INTEGER NOT NULL,
    consent_waitlist INTEGER NOT NULL,
    consent_marketing INTEGER NOT NULL,
    notice_version TEXT NOT NULL,
    consented_at TEXT NOT NULL,
    unsubscribe_token_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS suppressions (
    email_hash TEXT PRIMARY KEY,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS rate_limits (
    ip_hash TEXT NOT NULL,
    window_start INTEGER NOT NULL,
    count INTEGER NOT NULL,
    PRIMARY KEY (ip_hash, window_start)
  );
`);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2"
};

function hash(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function send(res, status, body, headers = {}) {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": headers["Content-Type"] || (typeof body === "string" ? "text/plain; charset=utf-8" : "application/json; charset=utf-8"),
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    ...headers
  });
  res.end(payload);
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    return {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
      "Access-Control-Max-Age": "600",
      Vary: "Origin"
    };
  }
  return {};
}

function originAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  return ALLOWED_ORIGINS.has(origin);
}

function readBody(req, limit = 8000) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolveBody(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseBody(req, raw) {
  const type = String(req.headers["content-type"] || "");
  if (type.includes("application/json")) {
    return raw ? JSON.parse(raw) : {};
  }
  const params = new URLSearchParams(raw);
  return Object.fromEntries(params.entries());
}

function rateLimit(ipHash, limit = 8) {
  const windowStart = Math.floor(Date.now() / 600000);
  const row = db.prepare("SELECT count FROM rate_limits WHERE ip_hash = ? AND window_start = ?").get(ipHash, windowStart);
  if (!row) {
    db.prepare("INSERT INTO rate_limits (ip_hash, window_start, count) VALUES (?, ?, 1)").run(ipHash, windowStart);
    return true;
  }
  if (row.count >= limit) return false;
  db.prepare("UPDATE rate_limits SET count = count + 1 WHERE ip_hash = ? AND window_start = ?").run(ipHash, windowStart);
  return true;
}

function requestIpHash(req) {
  return hash(clientIp(req) + (process.env.WAITLIST_IP_SALT || "thotha-waitlist"));
}

function envValue(name) {
  return String(process.env[name] || "").trim();
}

function smtpEnabled() {
  return Boolean(envValue("SMTP_HOST") && envValue("SMTP_USER") && envValue("SMTP_PASS"));
}

function deleteOutboxFor(email) {
  if (!existsSync(OUTBOX_DIR)) return;
  const needle = `To: ${email}\n`;
  for (const name of readdirSync(OUTBOX_DIR)) {
    const file = join(OUTBOX_DIR, name);
    try {
      if (readFileSync(file, "utf8").startsWith(needle)) unlinkSync(file);
    } catch {
      // Ignore unreadable outbox files.
    }
  }
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

function wantsHtml(req) {
  return String(req.headers.accept || "").includes("text/html") &&
    !String(req.headers["content-type"] || "").includes("application/json");
}

function publicSiteUrl(path) {
  const origin = String(process.env.PUBLIC_SITE_ORIGIN || "").replace(/\/$/, "");
  return origin ? origin + path : path;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sendWaitlistError(req, res, status, message) {
  if (wantsHtml(req)) {
    const html = `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Waitlist not joined — THOTHA</title>
</head>
<body>
  <h1>We haven't added you to the waitlist</h1>
  <p>${escapeHtml(message)}</p>
  <p>Nothing was saved.</p>
  <p><a href="${escapeHtml(publicSiteUrl("/#waitlist"))}">Return to the waitlist form</a></p>
</body>
</html>`;
    send(res, status, html, { ...corsHeaders(req), "Content-Type": "text/html; charset=utf-8" });
    return;
  }
  send(res, status, { error: message, saved: false }, corsHeaders(req));
}

function writeOutbox(entry) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = join(OUTBOX_DIR, `${stamp}-${hash(entry.to).slice(0, 10)}.txt`);
  writeFileSync(
    file,
    `To: ${entry.to}\nSubject: ${entry.subject}\n\n${entry.text}\n`,
    { mode: 0o600 }
  );
}

async function sendConfirmation(email, firstName, token) {
  const origin = process.env.PUBLIC_SITE_ORIGIN || "https://thotha.in";
  const unsubscribeUrl = `${origin}/unsubscribe/?token=${encodeURIComponent(token)}`;
  const greeting = firstName ? `Hello ${firstName},` : "Hello,";
  const text = `${greeting}

You're on the free THOTHA waitlist. This is not an order or a reservation.

Joining is free. There is no deposit, no payment and no obligation to buy. THOTHA is in development and is not yet available to buy.

You can unsubscribe or withdraw your consent at any time:
${unsubscribeUrl}

If you did not join this waitlist, use the link above or ignore this email.
`;

  writeOutbox({
    to: email,
    subject: "You're on the free THOTHA waitlist",
    text
  });

  if (smtpEnabled()) {
    // SMTP stays off until the owner provides Zoho credentials.
    // Local runs keep a copy on the data disk outbox.
  }
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

async function handleWaitlist(req, res) {
  if (!originAllowed(req)) {
    sendWaitlistError(req, res, 403, "Origin not allowed.");
    return;
  }
  const ipHash = requestIpHash(req);
  if (!rateLimit(ipHash)) {
    sendWaitlistError(req, res, 429, "Please wait a few minutes before trying again.");
    return;
  }

  let data;
  try {
    data = parseBody(req, await readBody(req));
  } catch {
    sendWaitlistError(req, res, 400, "Could not read the form.");
    return;
  }

  if (data.company) {
    send(res, 200, { ok: true }, corsHeaders(req));
    return;
  }

  const startedAt = Number(data.startedAt || 0);
  if (startedAt && Date.now() - startedAt < 1200) {
    sendWaitlistError(req, res, 400, "Please try submitting again.");
    return;
  }

  // Noscript form posts send the checkbox values age=yes and consentWaitlist=yes.
  // Any other value, including a missing field, is rejected and nothing is saved.
  if (data.age !== "yes") {
    sendWaitlistError(req, res, 400, "Only people aged 18 or over can join this waitlist. Confirm that you are 18 or older. We haven't added you to the waitlist.");
    return;
  }

  const email = String(data.email || "").trim().toLowerCase();
  const firstName = String(data.firstName || data.first_name || "").trim().slice(0, 80);
  const consentMarketing = data.consentMarketing === "yes" || data.consentMarketing === true || data.consentMarketing === "true" || data.consentMarketing === "on";

  if (data.consentWaitlist !== "yes") {
    sendWaitlistError(req, res, 400, "Waitlist consent is required. Tick the waitlist consent box to join. We haven't added you to the waitlist.");
    return;
  }
  if (!validEmail(email)) {
    sendWaitlistError(req, res, 400, "Please enter a valid email address.");
    return;
  }

  const existing = db.prepare("SELECT id FROM signups WHERE email = ?").get(email);
  const token = randomBytes(24).toString("hex");
  const tokenHash = hash(token);
  const now = new Date().toISOString();

  if (existing) {
    if (wantsHtml(req)) {
      res.writeHead(303, { Location: publicSiteUrl("/thanks/") });
      res.end();
      return;
    }
    send(res, 200, {
      ok: true,
      duplicate: true,
      message: "This email is already on the free waitlist."
    }, corsHeaders(req));
    return;
  }

  db.prepare("DELETE FROM suppressions WHERE email_hash = ?").run(hash(email));
  db.prepare(`
    INSERT INTO signups (
      email, first_name, age_18, consent_waitlist, consent_marketing,
      notice_version, consented_at, unsubscribe_token_hash
    ) VALUES (?, ?, 1, 1, ?, ?, ?, ?)
  `).run(email, firstName || null, consentMarketing ? 1 : 0, NOTICE_VERSION, now, tokenHash);

  await sendConfirmation(email, firstName, token);

  if (wantsHtml(req)) {
    res.writeHead(303, { Location: publicSiteUrl(`/thanks/?u=${encodeURIComponent(`/unsubscribe/?token=${token}`)}`) });
    res.end();
    return;
  }

  send(res, 200, {
    ok: true,
    duplicate: false,
    unsubscribePath: `/unsubscribe/?token=${token}`
  }, corsHeaders(req));
}

async function handleUnsubscribe(req, res) {
  if (!originAllowed(req)) {
    send(res, 403, { error: "Origin not allowed." });
    return;
  }
  if (!rateLimit(requestIpHash(req))) {
    send(res, 429, { error: "Please wait a few minutes before trying again." }, corsHeaders(req));
    return;
  }

  let token = "";
  if (req.method === "GET") {
    const url = new URL(req.url, "http://localhost");
    token = url.searchParams.get("token") || "";
  } else {
    try {
      const data = parseBody(req, await readBody(req));
      token = String(data.token || "").trim();
    } catch {
      send(res, 400, { error: "Could not read the unsubscribe request." }, corsHeaders(req));
      return;
    }
  }

  if (!token) {
    send(res, 400, { error: "Missing unsubscribe code." }, corsHeaders(req));
    return;
  }

  const row = db.prepare("SELECT id, email FROM signups WHERE unsubscribe_token_hash = ?").get(hash(token));
  if (!row) {
    send(res, 404, { error: "This unsubscribe link is invalid or has already been used." }, corsHeaders(req));
    return;
  }

  db.prepare("DELETE FROM signups WHERE id = ?").run(row.id);
  db.prepare("INSERT OR REPLACE INTO suppressions (email_hash, created_at) VALUES (?, ?)").run(hash(row.email), new Date().toISOString());
  deleteOutboxFor(row.email);

  if (wantsHtml(req)) {
    res.writeHead(303, { Location: publicSiteUrl("/unsubscribe/?done=1") });
    res.end();
    return;
  }

  send(res, 200, { ok: true }, corsHeaders(req));
}

function csvEscape(value) {
  const text = value == null ? "" : String(value);
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function handleExport(req, res) {
  if (!rateLimit(`export:${requestIpHash(req)}`, 10)) {
    send(res, 429, { error: "Please wait a few minutes before trying again." }, corsHeaders(req));
    return;
  }

  const header = String(req.headers.authorization || "");
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!ADMIN_TOKEN || !safeEqual(token, ADMIN_TOKEN)) {
    send(res, 401, { error: "Unauthorized" }, corsHeaders(req));
    return;
  }

  const rows = db.prepare(`
    SELECT email, first_name, age_18, consent_waitlist, consent_marketing,
           notice_version, consented_at
    FROM signups
    ORDER BY consented_at ASC
  `).all();

  const headerRow = [
    "email",
    "first_name",
    "age_18",
    "consent_waitlist",
    "consent_marketing",
    "notice_version",
    "consented_at"
  ];
  const csv = [headerRow.join(",")]
    .concat(rows.map((row) => headerRow.map((key) => csvEscape(row[key])).join(",")))
    .join("\n");

  send(res, 200, csv + "\n", {
    ...corsHeaders(req),
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": "attachment; filename=thotha-waitlist.csv"
  });
}

function safeFile(urlPath) {
  let decoded = decodeURIComponent(urlPath.split("?")[0]);
  if (decoded.endsWith("/")) decoded += "index.html";
  if (decoded === "/") decoded = "/index.html";
  const resolved = resolve(join(ROOT, normalize(decoded)));
  if (!resolved.startsWith(ROOT + sep) && resolved !== ROOT) return null;
  if (resolved.includes(`${sep}data${sep}`) || resolved.includes(`${sep}server${sep}`) || resolved.includes(`${sep}.git${sep}`)) {
    return null;
  }
  return resolved;
}

function serveStatic(req, res) {
  const filePath = safeFile(req.url || "/");
  if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
    const fallback = join(ROOT, "404.html");
    if (existsSync(fallback)) {
      send(res, 404, readFileSync(fallback), { "Content-Type": "text/html; charset=utf-8" });
      return;
    }
    send(res, 404, "Not found");
    return;
  }
  const type = MIME[extname(filePath)] || "application/octet-stream";
  send(res, 200, readFileSync(filePath), { "Content-Type": type });
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");

  if (req.method === "OPTIONS" && url.pathname.startsWith("/api/")) {
    if (!originAllowed(req)) {
      send(res, 403, { error: "Origin not allowed." });
      return;
    }
    send(res, 204, "", corsHeaders(req));
    return;
  }

  try {
    if (url.pathname === "/api/waitlist" && req.method === "POST") {
      await handleWaitlist(req, res);
      return;
    }
    if (url.pathname === "/api/unsubscribe" && (req.method === "POST" || req.method === "GET")) {
      await handleUnsubscribe(req, res);
      return;
    }
    if (url.pathname === "/api/admin/export.csv" && req.method === "GET") {
      handleExport(req, res);
      return;
    }
    if (url.pathname === "/api/health") {
      send(res, 200, { ok: true }, corsHeaders(req));
      return;
    }
    if (req.method === "GET" || req.method === "HEAD") {
      serveStatic(req, res);
      return;
    }
    send(res, 405, { error: "Method not allowed" });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: "Something went wrong." }, corsHeaders(req));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`THOTHA waitlist server on http://${HOST}:${PORT}`);
});
