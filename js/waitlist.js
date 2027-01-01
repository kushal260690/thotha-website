(function () {
  var config = window.THOTHA_CONFIG || { apiBase: "", noticeVersion: "2027-01-waitlist-draft-1" };
  var form = document.getElementById("waitlist-form");
  if (!form) return;

  var ageYes = document.getElementById("age-yes");
  var ageNo = document.getElementById("age-no");
  var adultFields = document.getElementById("adult-fields");
  var under18 = document.getElementById("under-18-message");
  var statusEl = document.getElementById("form-status");
  var startedAt = Date.now();

  function api(path) {
    return (config.apiBase || "") + path;
  }

  function setStatus(kind, text) {
    statusEl.hidden = false;
    statusEl.className = "msg " + kind;
    statusEl.textContent = text;
  }

  function syncAge() {
    var isAdult = ageYes.checked;
    var isMinor = ageNo.checked;
    adultFields.hidden = !isAdult;
    under18.hidden = !isMinor;
    if (isMinor) {
      form.querySelectorAll("#adult-fields input").forEach(function (input) {
        if (input.type === "checkbox" || input.type === "radio") input.checked = false;
        else if (input.name !== "company") input.value = "";
      });
    }
  }

  ageYes.addEventListener("change", syncAge);
  ageNo.addEventListener("change", syncAge);
  syncAge();

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    statusEl.hidden = true;

    if (ageNo.checked) {
      setStatus("ok", "Thanks. Please ask a parent or guardian to join using their own email address. We haven't added you to the waitlist.");
      return;
    }

    if (!ageYes.checked) {
      setStatus("err", "Please confirm whether you are 18 or older before continuing.");
      return;
    }

    var email = form.email.value.trim();
    var firstName = form.firstName.value.trim();
    var consentWaitlist = form.consentWaitlist.checked;
    var consentMarketing = form.consentMarketing.checked;

    if (!email) {
      setStatus("err", "Please enter an email address.");
      form.email.focus();
      return;
    }

    if (!consentWaitlist) {
      setStatus("err", "Please tick the waitlist consent box to join. Marketing emails are optional.");
      form.consentWaitlist.focus();
      return;
    }

    var payload = {
      email: email,
      firstName: firstName,
      age18: true,
      consentWaitlist: true,
      consentMarketing: consentMarketing,
      noticeVersion: config.noticeVersion,
      company: form.company.value,
      startedAt: startedAt
    };

    fetch(api("/api/waitlist"), {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .then(function (result) {
        if (!result.ok) {
          throw new Error(result.data && result.data.error ? result.data.error : "Could not join the waitlist.");
        }
        var next = "/thanks/";
        if (result.data && result.data.unsubscribePath) {
          next += "?u=" + encodeURIComponent(result.data.unsubscribePath);
        }
        window.location.assign(next);
      })
      .catch(function (err) {
        setStatus("err", err.message || "Could not join the waitlist. Please try again.");
      });
  });
})();
