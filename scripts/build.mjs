import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(new URL("..", import.meta.url)));
const site = JSON.parse(readFileSync(join(ROOT, "content/site.json"), "utf8"));
const p = site.placeholders;
const origin = site.canonicalOrigin;

const ZOHO_SHARE_SENTENCE =
  "Confirmation and update emails are sent using Zoho Corporation's email service; Zoho processes your email address for this purpose.";

function shareWithText() {
  const zoho = site.smtpEnabled
    ? ` ${ZOHO_SHARE_SENTENCE}`
    : ` <!-- Zoho SMTP is not enabled. Show this sentence only after SMTP is turned on: ${ZOHO_SHARE_SENTENCE} -->`;
  return `Our waitlist is hosted by Render Services, Inc. on servers in Singapore, so your information is stored and processed outside India.${zoho} Our website pages are served by GitHub Pages, which does not receive your signup details. These providers act on our instructions and may not use your information for their own purposes. We do not sell your information.`;
}

function ph(value) {
  return `<span class="placeholder">${value}</span>`;
}

const DELIVERY =
  "Estimated delivery: mid-2027. This is an estimate, not a guaranteed date. It depends on completing production and obtaining all required approvals. We'll email waitlist members if it changes.";

function priceLine() {
  if (!p.price) {
    return "<strong>Price:</strong> To be announced before sales open.";
  }
  const gst = p.priceGstInclusive
    ? `₹${p.price}, inclusive of GST`
    : `₹${p.price} plus applicable GST`;
  return `<strong>Expected price:</strong> ${gst}. This is a provisional estimate, not a fixed price, and may change before sales open. ${p.shippingStatement} We will show you the final price and all charges before asking you to buy.`;
}

const NAV = [
  ["/", "Home"],
  ["/faq/", "FAQ"],
  ["/press/", "Press"],
  ["/privacy/", "Privacy"],
  ["/terms/", "Waitlist terms"]
];

function layout({ title, description, path, current, body, extraScripts = [], noindex = false }) {
  const canonical = origin + path;
  const nav = NAV.map(([href, label]) => {
    const currentAttr = href === current ? ' aria-current="page"' : "";
    return `<a href="${href}"${currentAttr}>${label}</a>`;
  }).join("");
  const scripts = ['<script src="/js/config.js" defer></script>']
    .concat(extraScripts.map((src) => `<script src="${src}" defer></script>`))
    .join("\n  ");

  return `<!doctype html>
<html lang="en-IN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${canonical}">
  ${noindex ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow">'}
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="THOTHA">
  <meta property="og:locale" content="en_IN">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${origin}/assets/og.png">
  <meta property="og:image:alt" content="THOTHA free founding-member waitlist. Abstract placeholder art. Product images are not published.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <meta name="twitter:image" content="${origin}/assets/og.png">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/css/tokens.css">
  <link rel="stylesheet" href="/css/site.css">
</head>
<body>
  <a class="skip" href="#content">Skip to content</a>
  <header class="site-header">
    <div class="wrap header-inner">
      <a class="brand" href="/">THOTHA</a>
      <nav class="nav" aria-label="Primary">
        ${nav}
        <a href="/#waitlist">Join the free waitlist</a>
      </nav>
    </div>
  </header>
  <main id="content">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <h2>About this waitlist</h2>
        <p>This page is for registering interest only. Joining the waitlist is free, with no deposit or payment, and is not an order, pre-order or reservation. THOTHA is in development. Product photos, footage and photoreal renders are not published. Any price is provisional and may change. Estimated delivery: mid-2027. This is an estimate, not a guaranteed date. THOTHA has not yet received WPC radio approval, BIS CRS registration, the BIS ISI mark required for toys, or CPCB e-waste EPR registration. We will offer it for sale and ship it only after obtaining all required approvals. Open conversation is planned to use cloud processing. Nothing on this page limits your rights under Indian law.</p>
        <p>${ph(p.legalName)} | ${ph(p.principalAddress)} | <a href="https://thotha.in">thotha.in</a> | ${ph(p.customerCareEmail)} | <a href="/privacy/">Privacy notice</a> | <a href="/privacy/#grievance">Grievance contact</a></p>
      </div>
      <div>
        <h2>Questions and complaints</h2>
        <p><strong>Grievance Officer:</strong> ${ph(p.grievanceName)}<br>
        <strong>Designation:</strong> ${ph(p.grievanceDesignation)}<br>
        <strong>Email:</strong> ${ph(p.grievanceEmail)}<br>
        <strong>Phone:</strong> ${ph(p.grievancePhone)}<br>
        <strong>Customer care:</strong> ${ph(p.customerCareEmail)} | ${ph(p.customerCarePhone)}<br>
        <strong>Postal address:</strong> ${ph(p.legalName)}, ${ph(p.principalAddress)}</p>
        <p>To make a complaint, email us. We will acknowledge your complaint within 48 hours with a reference number and a copy of the complaint as recorded, and resolve it within one month of receiving it.</p>
        <p>This does not affect your right to contact the National Consumer Helpline or a consumer commission.</p>
      </div>
    </div>
  </footer>
  ${scripts}
</body>
</html>
`;
}

function write(path, html) {
  const full = join(ROOT, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, html);
}

const privacyNotice = `
        <div class="notice" id="waitlist-privacy-notice">
          <h3>Your waitlist privacy notice</h3>
          <p><strong>Who we are:</strong> ${ph(p.legalName)}, ${ph(p.principalAddress)}, collects and retains your waitlist information.</p>
          <p><strong>What we collect:</strong> Your email address, your first name if you choose to give it, your confirmation that you are 18 or older, and a record of your consent (date, time and notice version). Our website and hosting services also process basic technical information, such as IP address and access logs, to run and secure the site.</p>
          <p><strong>Why we collect it:</strong> To add you to the free THOTHA waitlist and email you about THOTHA's development, price, approvals, delivery estimates and availability. We will send other marketing only if you separately opt in.</p>
          <p><strong>Who we share it with:</strong> ${shareWithText()}</p>
          <p><strong>How long we keep it:</strong> Until you withdraw, or until ${ph(p.retention)}, whichever comes first, unless we must keep some information by law.</p>
          <p><strong>Your choices:</strong> You can withdraw consent at any time using the <a href="/unsubscribe/">unsubscribe page</a>, the unsubscribe link in any of our emails, or by emailing ${ph(p.grievanceEmail)}. We will then delete your waitlist entry. We keep only a hashed record of the email address so the unsubscribe can be honoured. Through the <a href="/privacy/">privacy notice</a> or the same email, you can also ask to access, correct or delete your information, nominate someone to exercise your rights in case of death or incapacity, or make a complaint. Privacy and grievance contact: ${ph(p.grievanceName)}, ${ph(p.grievanceEmail)}.</p>
          <p><strong>Complaints:</strong> Please contact our grievance contact first. If you are not satisfied with our response, you can complain to the Data Protection Board of India through ${ph(p.dpbComplaintLink)}.</p>
          <p><strong>More information and languages:</strong> Read our <a href="/privacy/">full privacy notice</a>. This notice and the consent options are available in English. Hindi and other Eighth Schedule languages can be added later; until then, email ${ph(p.grievanceEmail)} to request another listed language.</p>
          <p>Please don't enter your child's name, email address or other details.</p>
        </div>`;

const waitlistForm = `
      <section class="section" id="waitlist">
        <div class="wrap split">
          <div>
            <h2>Join the free waitlist</h2>
            <p>Joining is free. There is no deposit, no payment and no obligation to buy. Joining registers interest and brings email updates. It does not reserve or guarantee a unit.</p>
            <p>THOTHA is in development. THOTHA is not yet available to buy.</p>
            <p><strong>Approvals pending:</strong> THOTHA has not yet received WPC radio approval, BIS CRS registration, the BIS ISI mark required for toys, or CPCB e-waste EPR registration. We will offer THOTHA for sale and ship it only after obtaining all approvals and registrations required in India.</p>
            <p><strong>Founding-member waitlist:</strong> It's free to join, with no deposit and no obligation to buy. We'll email you about THOTHA's progress and let you know when it becomes available. We plan to make 1,000 units in the first batch. Joining the waitlist does not reserve a unit or guarantee a price, discount or delivery date.</p>
          </div>
          <form class="form-card" id="waitlist-form" action="/api/waitlist" method="post" novalidate>
            <fieldset class="field">
              <legend>Are you 18 or older?</legend>
              <label class="choice"><input type="radio" name="age" id="age-yes" value="yes"> Yes, I am 18 or older</label>
              <label class="choice"><input type="radio" name="age" id="age-no" value="no"> No, I am under 18</label>
              <p class="hint">Only adults can join this waitlist. If you are under 18, please don't enter any personal details. Ask a parent or guardian to sign up using their own details.</p>
            </fieldset>
            <div id="under-18-message" class="msg ok" hidden>Thanks. Please ask a parent or guardian to join using their own email address. We haven't added you to the waitlist.</div>
            <div id="adult-fields" hidden>
              <div class="hp" aria-hidden="true">
                <label>Company <input type="text" name="company" tabindex="-1" autocomplete="off"></label>
              </div>
              <div class="field">
                <label for="email">Email</label>
                <input id="email" name="email" type="email" autocomplete="email" required inputmode="email">
              </div>
              <div class="field">
                <label for="firstName">First name <span class="hint">(optional)</span></label>
                <input id="firstName" name="firstName" type="text" autocomplete="given-name" maxlength="80">
              </div>
              ${privacyNotice}
              <label class="choice">
                <input type="checkbox" name="consentWaitlist" id="consentWaitlist" value="yes">
                <span>I confirm that I am 18 or older. I agree to ${ph(p.legalName)} using my email address and optional first name to add me to the THOTHA waitlist and send me email updates about THOTHA, as described in the waitlist privacy notice above. I can withdraw my consent at any time.</span>
              </label>
              <label class="choice">
                <input type="checkbox" name="consentMarketing" id="consentMarketing" value="yes">
                <span>Optional: Send me emails about Sentio Labs' other products and announcements. I can unsubscribe at any time, and joining the waitlist does not depend on this.</span>
              </label>
              <p class="fine">THOTHA is in development. Joining the waitlist is free and is not an order or a reservation.</p>
              <button type="submit">Join the free waitlist</button>
            </div>
            <p id="form-status" class="msg" hidden role="status" aria-live="polite"></p>
            <noscript>
              <style>#adult-fields { display: block !important; }</style>
              <p class="note">JavaScript is off. After confirming you are 18 or older, fill in the fields below. If you are under 18, do not enter any personal details.</p>
            </noscript>
          </form>
        </div>
      </section>`;

write(
  "index.html",
  layout({
    title: "THOTHA — free founding-member waitlist",
    description: "THOTHA is a screenless robotic scarlet macaw that Sentio Labs is developing for families. Join the free waitlist. Not available to buy. No payment or reservation.",
    path: "/",
    current: "/",
    extraScripts: ["/js/waitlist.js"],
    body: `
    <section class="hero">
      <div class="wrap hero-grid">
        <div>
          <p class="eyebrow">Free founding-member waitlist</p>
          <h1>Meet THOTHA, a screenless robotic scarlet macaw.</h1>
          <p class="lede">THOTHA is a screenless robotic AI voice companion that Sentio Labs is developing for families. Join our free founding-member waitlist for updates. THOTHA is not yet available to buy.</p>
          <p class="status">THOTHA is in development. The final design and features may differ from anything shown here.</p>
          <div class="actions">
            <a class="btn" href="#waitlist">Join the free waitlist</a>
            <a class="btn btn-secondary" href="/faq/">Read the FAQ</a>
          </div>
        </div>
        <!-- Asset slot waits on IP clearance. Do not add PCB, electronics, internal mechanisms, photoreal renders, photos, product footage, or the final macaw exterior. Allowed later: logo, simple stylized silhouette, abstract concept art. -->
        <figure class="asset">
          <p class="asset-label">Abstract concept art</p>
          <div class="asset-slot" role="img" aria-label="Decorative abstract placeholder. No product image is published.">
            <span class="asset-orb asset-orb-scarlet" aria-hidden="true"></span>
            <span class="asset-orb asset-orb-gold" aria-hidden="true"></span>
            <span class="asset-orb asset-orb-blue" aria-hidden="true"></span>
            <strong>Image slot</strong>
            <p>Decorative placeholder only. Product photos, footage and photoreal renders are not published.</p>
          </div>
          <figcaption>Abstract concept art. This is not a product photograph, render or prototype.</figcaption>
        </figure>
      </div>
    </section>
    <section class="section">
      <div class="wrap facts">
        <article class="fact">
          <h2>Price and delivery</h2>
          <p>${priceLine()}</p>
          <p>${DELIVERY}</p>
        </article>
        <article class="fact">
          <h2>What we can say today</h2>
          <p>THOTHA is planned as a screenless AI voice companion that connects over Wi-Fi and Bluetooth and works with a companion app. It is being designed for families, including children.</p>
          <p>Open conversation is planned to use cloud processing, so data from those conversations will be sent to cloud services. We will publish details of what data THOTHA collects, where it is processed and how families can control it before sales begin. AI responses may sometimes be inaccurate.</p>
        </article>
      </div>
    </section>
    ${waitlistForm}`
  })
);

write(
  "faq/index.html",
  layout({
    title: "FAQ — THOTHA waitlist",
    description: "Answers about the free THOTHA waitlist, development status, provisional price, estimated delivery and approvals.",
    path: "/faq/",
    current: "/faq/",
    body: `
    <section class="section">
      <div class="wrap prose faq">
        <h1>Frequently asked questions</h1>
        <p>THOTHA is in development. These answers describe the free waitlist and what is known today.</p>
        <details open>
          <summary>What is THOTHA?</summary>
          <p>THOTHA is a screenless robotic scarlet macaw. It is planned as a screenless AI voice companion that Sentio Labs is developing for families, including multi-generational Indian homes. It is being designed for families, including children.</p>
        </details>
        <details>
          <summary>Is THOTHA available to buy?</summary>
          <p>No. THOTHA is not yet available to buy. This site is a free registration of interest, not a shop.</p>
        </details>
        <details>
          <summary>Is joining the waitlist a purchase or reservation?</summary>
          <p>No. Joining is free. There is no deposit, no payment and no obligation to buy. Joining registers interest and brings email updates. It does not reserve or guarantee a unit.</p>
        </details>
        <details>
          <summary>How much will it cost?</summary>
          <p>${priceLine()}</p>
        </details>
        <details>
          <summary>When will it be delivered?</summary>
          <p>${DELIVERY}</p>
        </details>
        <details>
          <summary>Has THOTHA received Indian product approvals?</summary>
          <p><strong>Approvals pending:</strong> THOTHA has not yet received WPC radio approval, BIS CRS registration, the BIS ISI mark required for toys, or CPCB e-waste EPR registration. We will offer THOTHA for sale and ship it only after obtaining all approvals and registrations required in India.</p>
        </details>
        <details>
          <summary>Does it have a screen?</summary>
          <p>THOTHA is planned as a screenless AI voice companion.</p>
        </details>
        <details>
          <summary>How will it connect?</summary>
          <p>THOTHA is planned to connect over Wi-Fi and Bluetooth and work with a companion app.</p>
        </details>
        <details>
          <summary>Where is conversation processed?</summary>
          <p>Open conversation is planned to use cloud processing, so data from those conversations will be sent to cloud services. Joining the waitlist collects no voice data. We will publish details of what data THOTHA collects, where it is processed and how families can control it before sales begin. AI responses may sometimes be inaccurate.</p>
        </details>
        <details>
          <summary>Is the first batch limited?</summary>
          <p>We plan to make 1,000 units in the first batch. That is a production plan, not a limit on waitlist signups. Joining the waitlist does not reserve a unit.</p>
        </details>
        <details>
          <summary>Who can join the waitlist?</summary>
          <p>Signups are for adults aged 18 or over. If you are under 18, a parent or lawful guardian should sign up using the adult's own details.</p>
        </details>
        <details>
          <summary>How do I leave the waitlist?</summary>
          <p>Use the <a href="/unsubscribe/">unsubscribe page</a>, the link in any waitlist email, or email ${ph(p.grievanceEmail)}.</p>
        </details>
      </div>
    </section>`
  })
);

write(
  "privacy/index.html",
  layout({
    title: "Privacy notice (DRAFT) — THOTHA waitlist",
    description: "Draft privacy notice for the free THOTHA waitlist. Explains what we collect, why, and how to withdraw.",
    path: "/privacy/",
    current: "/privacy/",
    body: `
    <section class="section">
      <div class="wrap prose">
        <p class="draft-banner"><strong>DRAFT.</strong> This privacy notice still needs final text, the legal entity details, grievance officer contacts, vendor list, storage location and retention period. The owner fills these in before launch. Do not treat this draft as the published notice.</p>
        <h1>Waitlist privacy notice</h1>
        <p>This notice covers the free THOTHA waitlist on thotha.in. Joining the waitlist collects no voice data and does not cover future use of THOTHA, a companion app, or a child's voice data.</p>
        <h2>Who we are</h2>
        <p>${ph(p.legalName)}, ${ph(p.principalAddress)}, collects and retains waitlist information.</p>
        <h2>What we collect</h2>
        <ul>
          <li>Email address (required)</li>
          <li>First name, if you choose to give it</li>
          <li>Confirmation that you are 18 or older</li>
          <li>A record of consent: date, time, notice version, and whether you opted in to other marketing</li>
          <li>Basic technical information such as IP address and access logs, used to run and secure the site</li>
        </ul>
        <p>We do not ask for a phone number, postal address, city, children's names or children's ages.</p>
        <h2>Why we collect it</h2>
        <p>To add you to the free THOTHA waitlist and email you about THOTHA's development, price, approvals, delivery estimates and availability. We send other marketing only if you separately opt in.</p>
        <h2>Who we share it with</h2>
        <p>${shareWithText()}</p>
        <h2>Processors</h2>
        <ul>
          <li><strong>Render Services, Inc.</strong> — Singapore. Hosts the waitlist API and stores signup data.</li>
          <li><strong>Zoho Corporation</strong> — ${ph(p.zohoLocation)}. Sends confirmation and update emails when SMTP is enabled. The domain MX records point to mx.zoho.com, which suggests Zoho's US data centre rather than zoho.in. Compliance must confirm the location before launch.</li>
          <li><strong>GitHub Pages</strong> — serves the website pages and does not receive signup details.</li>
        </ul>
        <h2>How long we keep it</h2>
        <p>Until you withdraw, or until ${ph(p.retention)}, whichever comes first, unless we must keep some information by law. A suggested period is 90 days after the founding batch is delivered; that period is not confirmed.</p>
        <h2>Your choices and rights</h2>
        <p>You can withdraw consent at any time using the <a href="/unsubscribe/">unsubscribe page</a>, the unsubscribe link in any of our emails, or by emailing ${ph(p.grievanceEmail)}. We will then delete your waitlist entry. We keep only a hashed record of the email address so the unsubscribe can be honoured. You can also ask to access, correct or delete your information, nominate someone to exercise your rights in case of death or incapacity, or make a complaint.</p>
        <h2>Cookies and analytics</h2>
        <p>This site does not use advertising pixels or retargeting. No analytics scripts load on these pages. If privacy-respecting analytics are added later, they will be disclosed here and will load only after consent.</p>
        <h2>Children</h2>
        <p>The waitlist is for adults. We do not knowingly keep a waitlist entry from someone under 18. Please don't enter a child's name, email address or other details. If we learn that a minor signed up, we will delete that entry and its copies at email providers.</p>
        <h2>Product privacy</h2>
        <p>Open conversation with THOTHA is planned to use cloud processing, so data from those conversations will be sent to cloud services. That product processing is separate from this waitlist notice. We will publish details of what data THOTHA collects, where it is processed and how families can control it before sales begin.</p>
        <h2 id="grievance">Questions and complaints</h2>
        <p><strong>Grievance Officer:</strong> ${ph(p.grievanceName)}<br>
        <strong>Designation:</strong> ${ph(p.grievanceDesignation)}<br>
        <strong>Email:</strong> ${ph(p.grievanceEmail)}<br>
        <strong>Phone:</strong> ${ph(p.grievancePhone)}</p>
        <p>Please contact our grievance contact first. If you are not satisfied with our response, you can complain to the Data Protection Board of India through ${ph(p.dpbComplaintLink)}.</p>
        <p>This notice and the consent options are available in English. Hindi can be added later.</p>
      </div>
    </section>`
  })
);

write(
  "terms/index.html",
  layout({
    title: "Waitlist terms (DRAFT) — THOTHA",
    description: "Draft terms for the free THOTHA founding-member waitlist. Joining is not an order, pre-order or reservation.",
    path: "/terms/",
    current: "/terms/",
    body: `
    <section class="section">
      <div class="wrap prose">
        <p class="draft-banner"><strong>DRAFT.</strong> These waitlist terms still need final legal text and the confirmed legal entity details. They are not sale, pre-order or refund terms, because this waitlist takes no payment.</p>
        <h1>Waitlist terms</h1>
        <p>These terms cover the free THOTHA founding-member waitlist operated by ${ph(p.legalName)}, ${ph(p.principalAddress)}.</p>
        <h2>What joining means</h2>
        <p>Joining is free. There is no deposit, no payment and no obligation to buy. Joining registers interest and brings email updates. It does not reserve or guarantee a unit, a price, a discount or a delivery date.</p>
        <h2>Who can join</h2>
        <p>The waitlist is for adults aged 18 or over. If you are under 18, a parent or lawful guardian should sign up using the adult's own details.</p>
        <h2>Product status</h2>
        <p>THOTHA is in development and is not yet available to buy. Product photos, footage and photoreal renders are not published. ${priceLine()} ${DELIVERY}</p>
        <h2>Approvals</h2>
        <p>THOTHA has not yet received WPC radio approval, BIS CRS registration, the BIS ISI mark required for toys, or CPCB e-waste EPR registration. We will offer THOTHA for sale and ship it only after obtaining all approvals and registrations required in India.</p>
        <h2>Founding batch</h2>
        <p>We plan to make 1,000 units in the first batch. That is a production plan, not a limit on waitlist signups. Founding-list members will receive updates and be told when THOTHA becomes available. No other founding perks are published.</p>
        <h2>Leaving the waitlist</h2>
        <p>You can withdraw at any time using the <a href="/unsubscribe/">unsubscribe page</a> or by emailing ${ph(p.grievanceEmail)}. Unsubscribing deletes your waitlist entry. We keep only a hashed record of the email address so the unsubscribe can be honoured. We do not keep your name or email address in readable form after you leave.</p>
        <h2>Your rights</h2>
        <p>Nothing on this page limits your rights under Indian law.</p>
      </div>
    </section>`
  })
);

write(
  "press/index.html",
  layout({
    title: "Press kit — THOTHA",
    description: "Press boilerplate and placeholder assets for THOTHA, a screenless robotic scarlet macaw in development by Sentio Labs.",
    path: "/press/",
    current: "/press/",
    body: `
    <section class="section">
      <div class="wrap split">
        <div class="prose">
          <h1>Press kit</h1>
          <p>THOTHA is in development and is not yet available to buy. Do not publish PCB images, electronics, internal mechanisms, photoreal renders, photos, product footage, or the final macaw exterior. Do not describe THOTHA as certified, in stock, or available to order.</p>
          <h2>Boilerplate</h2>
          <p>THOTHA is a screenless robotic scarlet macaw by Sentio Labs, designed for multi-generational Indian homes. It is planned as a screenless AI voice companion. Sentio Labs is opening a free founding-member waitlist. The planned first production run is 1,000 units. THOTHA is not yet available to buy.</p>
          <h2>Founder</h2>
          <p>Kushal Chakravarthi, Founder, Sentio Labs. Founder biography: [FOUNDER BIO — owner to supply].</p>
          <h2>Facts that may be used</h2>
          <ul>
            <li>Free waitlist; no deposit, payment or reservation</li>
            <li>${priceLine()}</li>
            <li>${DELIVERY}</li>
            <li>Approvals pending: WPC radio approval, BIS CRS registration, the BIS ISI mark required for toys, and CPCB e-waste EPR registration</li>
            <li>Open conversation is planned to use cloud processing</li>
          </ul>
          <h2>Press contact</h2>
          <p>${ph(p.pressEmail)}</p>
          <p>Please do not use ISI, BIS or WPC logos, and do not describe concept art as finished-product photography.</p>
        </div>
        <div>
          <!-- Asset slot waits on IP clearance. Do not add PCB, electronics, internal mechanisms, photoreal renders, photos, product footage, or the final macaw exterior. Allowed later: logo, simple stylized silhouette, abstract concept art. -->
          <figure class="asset">
            <p class="asset-label">Abstract concept art</p>
            <div class="asset-slot" role="img" aria-label="Decorative abstract placeholder. No product image is published.">
              <span class="asset-orb asset-orb-scarlet" aria-hidden="true"></span>
              <span class="asset-orb asset-orb-gold" aria-hidden="true"></span>
              <span class="asset-orb asset-orb-blue" aria-hidden="true"></span>
              <strong>Image slot</strong>
              <p>Decorative placeholder only. Product photos, footage and photoreal renders are not published.</p>
            </div>
            <figcaption>Abstract concept art. This is not a product photograph, render or prototype.</figcaption>
          </figure>
          <p class="hint">Logo files are not final. Wordmark placeholder: THOTHA.</p>
        </div>
      </div>
    </section>`
  })
);

write(
  "thanks/index.html",
  layout({
    title: "You're on the free THOTHA waitlist",
    description: "Confirmation that you joined the free THOTHA waitlist. This is not an order or a reservation.",
    path: "/thanks/",
    current: "/",
    extraScripts: ["/js/thanks.js"],
    noindex: true,
    body: `
    <section class="section">
      <div class="wrap prose">
        <h1>You're on the free THOTHA waitlist.</h1>
        <p>This is not an order or a reservation. Joining is free, with no deposit, no payment and no obligation to buy.</p>
        <p>THOTHA is in development and is not yet available to buy. We will email you about progress and let you know when it becomes available.</p>
        <p>You can unsubscribe or withdraw your consent using the link in your confirmation email, or the unsubscribe page.</p>
        <p><a id="thanks-unsubscribe" class="btn" href="/unsubscribe/" hidden>Unsubscribe from this waitlist</a></p>
        <p><a href="/">Back to the home page</a></p>
      </div>
    </section>`
  })
);

write(
  "unsubscribe/index.html",
  layout({
    title: "Unsubscribe — THOTHA waitlist",
    description: "Withdraw consent and leave the free THOTHA waitlist.",
    path: "/unsubscribe/",
    current: "/",
    extraScripts: ["/js/unsubscribe.js"],
    noindex: true,
    body: `
    <section class="section">
      <div class="wrap prose">
        <h1>Leave the waitlist</h1>
        <p>Unsubscribing is free and does not require you to give a reason. Use the link from your confirmation email, or paste the unsubscribe code below.</p>
        <form class="form-card" id="unsubscribe-form" action="/api/unsubscribe" method="post">
          <div class="field">
            <label for="token">Unsubscribe code</label>
            <input id="token" name="token" type="text" autocomplete="off" spellcheck="false">
          </div>
          <button type="submit">Unsubscribe</button>
        </form>
        <p id="unsubscribe-status" class="msg" hidden role="status" aria-live="polite"></p>
        <p>Unsubscribing deletes your waitlist entry. We keep only a hashed record of the email address. You can also email ${ph(p.grievanceEmail)} to withdraw consent or ask us to delete your information.</p>
      </div>
    </section>`
  })
);

write(
  "404.html",
  layout({
    title: "Page not found — THOTHA",
    description: "That page is not on the THOTHA site.",
    path: "/404.html",
    current: "/",
    noindex: true,
    body: `
    <section class="section">
      <div class="wrap prose">
        <h1>Page not found</h1>
        <p>That address is not on this site. THOTHA is in development.</p>
        <p><a href="/">Go to the home page</a></p>
      </div>
    </section>`
  })
);

writeFileSync(
  join(ROOT, "robots.txt"),
  `User-agent: *
Allow: /
Disallow: /thanks/
Disallow: /unsubscribe/
Sitemap: https://thotha.in/sitemap.xml
`
);

writeFileSync(
  join(ROOT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://thotha.in/</loc></url>
  <url><loc>https://thotha.in/faq/</loc></url>
  <url><loc>https://thotha.in/privacy/</loc></url>
  <url><loc>https://thotha.in/terms/</loc></url>
  <url><loc>https://thotha.in/press/</loc></url>
</urlset>
`
);

writeFileSync(
  join(ROOT, "assets/favicon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="THOTHA"><rect width="64" height="64" rx="14" fill="#9e1b16"/><rect x="8" y="8" width="48" height="6" rx="3" fill="#e0b423"/><text x="32" y="42" text-anchor="middle" font-family="Georgia, serif" font-size="26" fill="#fffaf4">T</text></svg>
`
);

console.log("Built THOTHA static pages");
