(function () {
  var config = window.THOTHA_CONFIG || { apiBase: "", noticeVersion: "2027-01-waitlist-draft-1" };
  var form = document.getElementById("waitlist-form");
  if (!form) return;

  var ageConfirm = document.getElementById("age-confirm");
  var adultFields = document.getElementById("adult-fields");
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
    var confirmed = ageConfirm.checked;
    adultFields.hidden = !confirmed;
    if (!confirmed) {
      form.querySelectorAll("#adult-fields input").forEach(function (input) {
        if (input.type === "checkbox" || input.type === "radio") input.checked = false;
        else if (input.name !== "company") input.value = "";
      });
    }
  }

  ageConfirm.addEventListener("change", syncAge);
  syncAge();
  if (config.apiBase) form.action = api("/api/waitlist");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    statusEl.hidden = true;

    if (!ageConfirm.checked) {
      setStatus("err", "Please confirm that you are 18 or older before continuing.");
      ageConfirm.focus();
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
      age: "yes",
      consentWaitlist: "yes",
      consentMarketing: consentMarketing ? "yes" : "no",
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
