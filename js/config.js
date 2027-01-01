/* Production GitHub Pages cannot run the waitlist API.
   Leave apiBase empty for a local same-origin run.
   After the Render service exists, set apiBase to exactly one origin, with no trailing slash:
     1. The onrender.com URL shown in the Render Dashboard, for example
        "https://YOUR-SERVICE.onrender.com"
     2. Or the custom domain, after DNS is verified:
        "https://api.thotha.in"
   Do not invent the onrender.com hostname. Copy it from Render. */
window.THOTHA_CONFIG = {
  apiBase: "",
  noticeVersion: "2027-01-waitlist-draft-1"
};
