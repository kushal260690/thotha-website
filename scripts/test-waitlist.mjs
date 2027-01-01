import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const dataDir = mkdtempSync(join(tmpdir(), "thotha-waitlist-"));
const port = 4188;
const child = spawn(process.execPath, ["server/waitlist-server.mjs"], {
  env: {
    ...process.env,
    PORT: String(port),
    HOST: "127.0.0.1",
    WAITLIST_DATA_DIR: dataDir,
    WAITLIST_ADMIN_TOKEN: "test-admin-token"
  },
  stdio: ["ignore", "pipe", "pipe"]
});

function waitForReady() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("server did not start")), 8000);
    child.stdout.on("data", (buf) => {
      if (String(buf).includes("THOTHA waitlist server")) {
        clearTimeout(timer);
        resolve();
      }
    });
    child.stderr.on("data", (buf) => process.stderr.write(buf));
    child.on("exit", (code) => reject(new Error("server exited " + code)));
  });
}

async function post(path, body) {
  const res = await fetch(`http://127.0.0.1:${port}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body)
  });
  return { status: res.status, data: await res.json() };
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

try {
  await waitForReady();

  const under = await post("/api/waitlist", {
    email: "child@example.com",
    firstName: "Kid",
    age18: false,
    consentWaitlist: true,
    startedAt: Date.now() - 5000
  });
  assert(under.status === 400, "under-18 should be rejected");

  const db = new DatabaseSync(join(dataDir, "waitlist.sqlite"));
  const savedMinor = db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("child@example.com");
  assert(savedMinor.n === 0, "under-18 email must not be stored");

  const missingConsent = await post("/api/waitlist", {
    email: "adult@example.com",
    age18: true,
    consentWaitlist: false,
    startedAt: Date.now() - 5000
  });
  assert(missingConsent.status === 400, "waitlist consent is required");

  const first = await post("/api/waitlist", {
    email: "Adult@Example.com",
    firstName: "Asha",
    age18: true,
    consentWaitlist: true,
    consentMarketing: false,
    startedAt: Date.now() - 5000
  });
  assert(first.status === 200 && first.data.unsubscribePath, "adult signup should succeed");

  const dup = await post("/api/waitlist", {
    email: "adult@example.com",
    firstName: "Asha",
    age18: true,
    consentWaitlist: true,
    startedAt: Date.now() - 5000
  });
  assert(dup.status === 200 && dup.data.duplicate === true, "duplicate should not create a second row");
  const count = db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("adult@example.com");
  assert(count.n === 1, "duplicate email must stay unique");

  const token = new URL("http://local" + first.data.unsubscribePath).searchParams.get("token");
  const unsub = await post("/api/unsubscribe", { token });
  assert(unsub.status === 200, "unsubscribe should succeed");
  const after = db.prepare("SELECT id FROM signups WHERE email = ?").get("adult@example.com");
  assert(!after, "unsubscribe should delete the signup row");
  const suppression = db.prepare("SELECT email_hash FROM suppressions").get();
  assert(suppression && suppression.email_hash, "unsubscribe should keep only a hashed suppression record");
  const leftover = db.prepare("SELECT email, first_name FROM signups").all();
  assert(leftover.length === 0, "no personal data should remain in signups after unsubscribe");

  const denied = await fetch(`http://127.0.0.1:${port}/api/admin/export.csv`);
  assert(denied.status === 401, "export should reject a missing token");

  const exportRes = await fetch(`http://127.0.0.1:${port}/api/admin/export.csv`, {
    headers: { Authorization: "Bearer test-admin-token" }
  });
  assert(exportRes.status === 200, "export should work with admin token");
  const csv = await exportRes.text();
  assert(!csv.includes("adult@example.com"), "unsubscribed email should not appear in the export");

  const preflight = await fetch(`http://127.0.0.1:${port}/api/waitlist`, {
    method: "OPTIONS",
    headers: {
      Origin: "https://thotha.in",
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type"
    }
  });
  assert(preflight.status === 204, "CORS preflight from thotha.in should succeed");
  assert(preflight.headers.get("access-control-allow-origin") === "https://thotha.in", "CORS should echo the allowed origin");

  const blocked = await fetch(`http://127.0.0.1:${port}/api/waitlist`, {
    method: "OPTIONS",
    headers: { Origin: "https://evil.example" }
  });
  assert(blocked.status === 403, "CORS preflight from an unknown origin should fail");

  console.log("waitlist tests passed");
} finally {
  child.kill("SIGTERM");
  rmSync(dataDir, { recursive: true, force: true });
}
