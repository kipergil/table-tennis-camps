/* Table Tennis Camps: the interactive bits of a server-rendered camp page (/camps/<slug>):
   the venue map, the Share button, the phone's share sheet and the Ko-fi box's "Hide for now". */
(function () {
  "use strict";

  var C = window.TTC;
  var page = document.querySelector(".detail");
  if (!C || !page) return;

  // Ko-fi box: respect "Hide for now" (30 days, per browser)
  if (C.supportHidden()) document.querySelectorAll(".support-box").forEach(function (x) { x.remove(); });
  document.addEventListener("click", function (ev) {
    if (ev.target.closest("[data-support-hide]")) {
      C.hideSupport();
      document.getElementById("content").focus({ preventScroll: true });
    }
  });

  // "More…" in the send-to-a-friend box when the phone has a share sheet
  C.showNativeShare(page);

  // Share: the system sheet on phones, otherwise copy the link
  var share = document.getElementById("share");
  if (share) {
    share.addEventListener("click", function () {
      var status = document.getElementById("share-status");
      var title = document.querySelector(".detail-title").textContent;
      if (navigator.share) {
        navigator.share({ title: title, url: location.href }).catch(function () {});
        return;
      }
      if (navigator.clipboard) {
        navigator.clipboard.writeText(location.href).then(function () { status.textContent = "Link copied"; },
          function () { status.textContent = "Copy the address bar to share"; });
      } else {
        status.textContent = "Copy the address bar to share";
      }
    });
  }

  // small map with one pin in the category colour
  var el = document.getElementById("detail-map");
  function initMap() {
    if (!el || !window.L) return;
    var lat = Number(el.dataset.lat), lng = Number(el.dataset.lng);
    var map = L.map(el, { scrollWheelZoom: false }).setView([lat, lng], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    L.marker([lat, lng], {
      title: el.dataset.title || "",
      icon: L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 26], html: '<div class="pin cat-' + (el.dataset.cat || 0) + '"><span></span></div>' })
    }).addTo(map);
  }
  initMap();
})();
