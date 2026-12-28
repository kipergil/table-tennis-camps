/* Counts useful actions in our own Umami: booking clicks, calendar, directions, saving, sharing, filters
   and the two forms. Anonymous and cookie-free: what was done, never who did it or what they typed.
   One listener covers the cards the server renders and the ones app.js draws later. */
(function () {
  "use strict";
  function send(name, data) {
    var url = location.pathname, n = 0;
    (function go() {
      if (window.umami) {
        try {
          window.umami.track(function (d) {
            var p = Object.assign({}, d, { url: url, referrer: "", name: name });
            if (data) p.data = data;
            return p;
          });
        } catch (err) { /* analytics blocked */ }
      } else if (++n < 20) setTimeout(go, 500);
    })();
  }

  function link(a) {
    if (a.matches(".cta-original")) return send("book_click", { from: "details" });
    if (a.matches(".book-bar-cta")) return send("book_click", { from: "bar" });
    var u;
    try { u = new URL(a.href); } catch (err) { return; }
    if (u.origin === location.origin) return;
    if (u.hostname === "calendar.google.com") send("calendar_add");
    else if (/(^|\.)google\.[a-z.]+$/.test(u.hostname) && u.pathname.indexOf("/maps") === 0) send("directions_click");
    else if (u.hostname === "ko-fi.com") send("kofi_click");
  }

  document.addEventListener("click", function (ev) {
    var t = ev.target.closest && ev.target.closest("a, button");
    if (!t) return;
    var d = t.dataset;
    if (d.save) { if (t.getAttribute("aria-pressed") !== "true") send("camp_save"); return; }
    if (d.share) return send("share", { method: d.share });
    if (t.id === "share") return send("share", { method: "button" });
    if (d.f) return send("filter", { by: d.f });
    if (d.view) return send("view_change", { view: d.view });
    if (t.tagName === "A") link(t);
  }, true);
  document.addEventListener("submit", function (ev) {
    if (ev.target.matches(".finder")) send("search", { from: "finder" });
  }, true);
  document.addEventListener("change", function (ev) {
    // Once, when the visitor leaves the box. The event leaves the words out.
    if (ev.target.id === "q" && ev.target.value.trim()) send("search", { from: "box" });
  }, true);

  // Both forms come back to their own page with ?sent=1 when they went through; a refresh is not another one.
  var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  if (new URLSearchParams(location.search).get("sent") === "1" && !(nav && nav.type === "reload")) {
    if (location.pathname === "/list-your-camp") send("camp_submitted");
    if (location.pathname === "/advertise") send("enquiry_sent");
  }
})();
