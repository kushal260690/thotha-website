/* Production GitHub Pages cannot run the waitlist API.
   Leave apiBase empty when the Node server serves both the site and the API.
   After the API is hosted, set apiBase to that origin, for example
   "https://waitlist.example-host.invalid" — do not invent a host. */
window.THOTHA_CONFIG = {
  apiBase: "",
  noticeVersion: "2027-01-waitlist-draft-1"
};
