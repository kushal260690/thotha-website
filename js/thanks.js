(function () {
  var params = new URLSearchParams(window.location.search);
  var path = params.get("u");
  var link = document.getElementById("thanks-unsubscribe");
  if (link && path && path.charAt(0) === "/") {
    link.href = path;
    link.hidden = false;
  }
})();
