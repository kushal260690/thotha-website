(function () {
  var config = window.THOTHA_CONFIG || { apiBase: "" };
  var form = document.getElementById("unsubscribe-form");
  var statusEl = document.getElementById("unsubscribe-status");
  if (!form) return;

  function api(path) {
    return (config.apiBase || "") + path;
  }

  function setStatus(kind, text) {
    statusEl.hidden = false;
    statusEl.className = "msg " + kind;
    statusEl.textContent = text;
  }

  var params = new URLSearchParams(window.location.search);
  var token = params.get("token") || "";
  if (params.get("done") === "1") {
    setStatus("ok", "You have been removed from the THOTHA waitlist. We will stop using your information for waitlist updates, subject to any legal retention.");
    form.hidden = true;
    return;
  }
  if (token) form.token.value = token;

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var value = form.token.value.trim();
    if (!value) {
      setStatus("err", "Enter the unsubscribe code from your confirmation email, or use the link in that email.");
      return;
    }

    fetch(api("/api/unsubscribe"), {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ token: value })
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { ok: res.ok, data: data };
        });
      })
      .then(function (result) {
        if (!result.ok) {
          throw new Error(result.data && result.data.error ? result.data.error : "Could not unsubscribe.");
        }
        setStatus("ok", "You have been removed from the THOTHA waitlist. We will stop using your information for waitlist updates, subject to any legal retention.");
        form.hidden = true;
      })
      .catch(function (err) {
        setStatus("err", err.message || "Could not unsubscribe. Please try again.");
      });
  });

  if (token) form.requestSubmit();
})();
