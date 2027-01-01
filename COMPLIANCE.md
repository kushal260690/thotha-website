# Compliance checklist — THOTHA waitlist v1

Binding source: Compliance Lead guidance, 2 January 2027. Brief copy is used only where it does not conflict.

| Guidance item | Where it is handled |
|---|---|
| Free registration of interest; no deposit, payment or obligation to buy | Home hero, waitlist section, FAQ, terms, footer, confirmation page |
| Do not say buy, pre-order, book, reserve or secure | Those phrases are not used as offers. Footer states the page is not an order, pre-order or reservation |
| Joining does not reserve or guarantee a unit | Waitlist section, FAQ, terms, founding-member paragraph |
| THOTHA is in development, near the top and beside the signup button | Home hero status line; waitlist column; fine print under the button |
| Legal name and address of the operator | Placeholders in footer, privacy notice, terms. Owner fills by 5 Jan |
| Not in stock / not available now | Hero: “THOTHA is not yet available to buy.” |
| Price only if approved; otherwise “to be announced” | `content/site.json` `price: null` renders “Price: To be announced before sales open.” |
| If a price is later approved, show GST treatment in the same line | `priceLine()` in `scripts/build.mjs` |
| No MRP, locked-in, guaranteed, “just/only ₹X”, fake discounts | Not used |
| Estimated delivery: mid-2027. This is an estimate, not a guaranteed date. | Home facts, FAQ, terms, press, footer, OG card. No July or other month is published |
| Label every product asset on or beside the asset | No product photos, footage or photoreal renders are published. Decorative slots are labelled “Abstract concept art”. Unused future caption: “Concept render (AI-generated). Not the final product.” |
| No unlabelled footage | No product video is published. IP rule: no product footage even with a prototype label |
| State demos are edited/AI-generated where applicable | No demo video is published |
| Approvals pending; no ISI/BIS/WPC logos or “certified” claims | Exact approvals line, including the BIS ISI mark required for toys, on the home form area, FAQ, terms, press and footer. No approval marks |
| Whole-family positioning, written for parents as the buyers | Public copy says “a robotic AI companion for the whole family”. No age grade. No child-directed calls to action, and no kid-safety, learning or educational claims |
| Waitlist addressed to adults; no “kids, sign up” | Age gate and FAQ. Signup stays 18+ |
| No scare copy, stereotypes, or “good parents are already on the list” | Not used |
| Smart home features are planned, never stated as a present capability | Public copy says planned or being designed. No specific smart home features or brand compatibility claims |
| Open conversation planned to use cloud processing | Home facts, FAQ, privacy, footer |
| No “100% private”, on-device-only, never records, offline, no camera, hardware mute | Those claims are not made. Camera and compute stay unstated |
| AI answers may be inaccurate | Home facts and FAQ |
| Waitlist privacy separate from product privacy | Privacy page states joining collects no voice data |
| First batch planned at 1,000 units, not “only 1,000 spots” | Waitlist section, FAQ, terms |
| No countdown, hurry, fake counts or invented perks | Not used. Default founding-member paragraph only |
| Neutral button: “Join the free waitlist” | Form submit button |
| No confirm-shaming, pre-ticked boxes, bundled consent | Age checkbox starts unticked; both consent boxes start unticked; marketing is optional |
| Short privacy notice beside the button | `#waitlist-privacy-notice` on the home form |
| Separate required waitlist consent and optional marketing consent | Two unticked checkboxes |
| Adults 18+; under-18 asked not to enter details | Age question appears before email and name |
| Do not save under-18 entries | Client hides fields; server rejects any post without `age=yes` and `consentWaitlist=yes`, including noscript, and stores nothing. Covered by `npm test` |
| Collect only email (required) and first name (optional) | Form fields |
| Grievance officer name and contact | Placeholders on home footer and privacy page. Owner fills by 5 Jan |
| No ad pixels or retargeting | None included |
| Analytics only if privacy-respecting and consent-gated | No analytics scripts. Privacy page says so |
| Log time, notice version and checkbox choices | `signups` table: `consented_at`, `notice_version`, `consent_waitlist`, `consent_marketing` |
| Unsubscribe / withdrawal as easy as signup | `/unsubscribe/`, confirmation page, confirmation email outbox |
| Privacy notice and terms marked DRAFT where final text is still needed | `/privacy/` and `/terms/` banners |
| Bird identity is a cockatoo | Copy uses “robotic cockatoo” where it names the bird |
| IP rule until filings: no PCB, electronics, internals, final product exterior, photoreal renders, photos, product footage, or unconfirmed design features | Home and press slots are decorative only, with a code comment that they wait on IP clearance. Logo is a wordmark, not a product drawing |
| `lang="en-IN"`, canonical thotha.in, titles, descriptions, OG/Twitter, sitemap, robots | Layout in `scripts/build.mjs`, `sitemap.xml`, `robots.txt` |
| Copy structured for later Hindi | `content/en-IN.json`, `content/site.json`, rebuild from `scripts/build.mjs` |

## Owner must fill before launch

- `[LEGAL NAME OF SENTIO LABS]`
- `[PRINCIPAL ADDRESS]`
- Grievance officer name, designation, email, phone
- Customer care email and phone
- Press contact
- Price decision (leave blank to keep “to be announced”)
- Confirm the Render Singapore and Zoho processor wording, including Zoho location `United States (to be confirmed)`
- Service providers, storage location, retention
- Data Protection Board complaint link
- Complaints escalation on the privacy notice starts “From 13 May 2027, if you are not satisfied…”
- Zoho SMTP credentials if confirmation email should leave the outbox
- `WAITLIST_ADMIN_TOKEN`
- API host, then `js/config.js` `apiBase`
