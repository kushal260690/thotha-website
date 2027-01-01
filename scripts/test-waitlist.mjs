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

async function postForm(fields, ip) {
  const res = await fetch(`http://127.0.0.1:${port}/api/waitlist`, {
    method: "POST",
    redirect: "manual",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "text/html",
      "X-Forwarded-For": ip
    },
    body: new URLSearchParams(fields)
  });
  return {
    status: res.status,
    contentType: res.headers.get("content-type") || "",
    location: res.headers.get("location") || "",
    text: await res.text()
  };
}

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

try {
  await waitForReady();

  const home = await fetch(`http://127.0.0.1:${port}/`);
  const homeHtml = await home.text();
  assert(homeHtml.includes("<noscript>"), "home page should include a noscript path");
  assert(homeHtml.includes("#adult-fields { display: block !important; }"), "noscript should show the waitlist fields");
  assert(homeHtml.includes('name="age"') && homeHtml.includes('value="yes"'), "age checkbox should submit age=yes");
  assert(homeHtml.includes('name="consentWaitlist"'), "waitlist consent checkbox should be present");

  const under = await post("/api/waitlist", {
    email: "child@example.com",
    firstName: "Kid",
    consentWaitlist: "yes",
    startedAt: Date.now() - 5000
  });
  assert(under.status === 400, "submission without age=yes should be rejected");
  assert(under.data.saved === false, "rejected under-18 submission should report saved: false");

  const db = new DatabaseSync(join(dataDir, "waitlist.sqlite"));
  const savedMinor = db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("child@example.com");
  assert(savedMinor.n === 0, "under-18 email must not be stored");

  const missingConsent = await post("/api/waitlist", {
    email: "adult@example.com",
    age: "yes",
    startedAt: Date.now() - 5000
  });
  assert(missingConsent.status === 400, "waitlist consent is required");
  assert(missingConsent.data.saved === false, "missing consent should report saved: false");
  const savedNoConsent = db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("adult@example.com");
  assert(savedNoConsent.n === 0, "missing consent must not store the email");

  const noscriptNoAge = await postForm({
    email: "noscript.noage@example.com",
    firstName: "NoAge",
    consentWaitlist: "yes"
  }, "203.0.113.10");
  assert(noscriptNoAge.status === 400, "noscript post without age=yes should be rejected");
  assert(noscriptNoAge.contentType.includes("text/html"), "noscript rejection should return an HTML error page");
  assert(noscriptNoAge.text.includes("We haven't added you to the waitlist"), "noscript error page should be clear");
  assert(noscriptNoAge.text.includes("Nothing was saved."), "noscript error page should say nothing was saved");
  assert(db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("noscript.noage@example.com").n === 0, "noscript post without age=yes must save nothing");

  const noscriptNoConsent = await postForm({
    email: "noscript.noconsent@example.com",
    firstName: "NoConsent",
    age: "yes"
  }, "203.0.113.11");
  assert(noscriptNoConsent.status === 400, "noscript post without consentWaitlist=yes should be rejected");
  assert(noscriptNoConsent.contentType.includes("text/html"), "noscript consent rejection should return an HTML error page");
  assert(noscriptNoConsent.text.includes("Waitlist consent is required"), "noscript consent error should be clear");
  assert(db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("noscript.noconsent@example.com").n === 0, "noscript post without consentWaitlist=yes must save nothing");

  const noscriptNeither = await postForm({
    email: "noscript.neither@example.com",
    firstName: "Neither"
  }, "203.0.113.12");
  assert(noscriptNeither.status === 400, "noscript post without age=yes and consentWaitlist=yes should be rejected");
  assert(noscriptNeither.contentType.includes("text/html"), "noscript incomplete post should return an HTML error page");
  assert(db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("noscript.neither@example.com").n === 0, "incomplete noscript post must save nothing");

  const first = await post("/api/waitlist", {
    email: "Adult@Example.com",
    firstName: "Asha",
    age: "yes",
    consentWaitlist: "yes",
    consentMarketing: "no",
    startedAt: Date.now() - 5000
  });
  assert(first.status === 200 && first.data.unsubscribePath, "adult signup should succeed");

  const noscriptOk = await postForm({
    email: "noscript.ok@example.com",
    firstName: "Nia",
    age: "yes",
    consentWaitlist: "yes"
  }, "203.0.113.13");
  assert(noscriptOk.status === 303, "complete noscript post should redirect");
  assert(noscriptOk.location.includes("/thanks/"), "complete noscript post should go to the confirmation page");
  assert(db.prepare("SELECT COUNT(*) AS n FROM signups WHERE email = ?").get("noscript.ok@example.com").n === 1, "complete noscript post should save one row");

  const dup = await post("/api/waitlist", {
    email: "adult@example.com",
    firstName: "Asha",
    age: "yes",
    consentWaitlist: "yes",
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

  const denied = await fetch(`http://127.0.0.1:${port}/api/admin/export.csv`);
  assert(denied.status === 401, "export should reject a missing token");

  const exportRes = await fetch(`http://127.0.0.1:${port}/api/admin/export.csv`, {
    headers: { Authorization: "Bearer test-admin-token" }
  });
  assert(exportRes.status === 200, "export should work with admin token");
  const csv = await exportRes.text();
  assert(!csv.includes("adult@example.com"), "unsubscribed email should not appear in the export");
  assert(csv.includes("noscript.ok@example.com"), "complete noscript signup should appear in the export");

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
