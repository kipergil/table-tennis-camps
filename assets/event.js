/* Table Tennis Camps: the details page for one camp (event.html?id=...). */
(function () {
  "use strict";

  var C = window.TTC;
  var esc = C.esc, ICON = C.ICON, WEEKDAYS = C.WEEKDAYS, MONTHS = C.MONTHS;
  var EVENTS = C.prepare(C.DATA.events || []);
  var box = document.getElementById("camp");
  var id = new URLSearchParams(location.search).get("id") || "";
  var e = EVENTS.filter(function (x) { return x.id === id; })[0];

  // "← All camps" returns to the list with the visitor's filters when they came from it
  var back = document.getElementById("back");
  try {
    var ref = document.referrer ? new URL(document.referrer) : null;
    if (ref && ref.origin === location.origin && !/event\.html$/.test(ref.pathname)) back.href = ref.pathname + ref.search;
  } catch (err) {}

  if (!e || e._e < C.TODAY) {
    document.title = "Camp not found · Table Tennis Camps";
    box.innerHTML = '<div class="empty"><p>This camp is no longer listed. It may have ended, been cancelled or moved to a new page.</p>' +
      '<p><a class="btn primary" href="./">See all upcoming camps</a></p></div>';
    return;
  }

  document.title = e.title + " · Table Tennis Camps";
  var meta = document.querySelector('meta[name="description"]');
  if (meta) meta.setAttribute("content", (e.summary || e.title).slice(0, 160));

  function longDate(d) { return WEEKDAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear(); }
  var when = e._days === 1 ? longDate(e._s) : longDate(e._s) + " to " + longDate(e._e);
  var place = C.placeText(e);
  var hasPin = e.lat != null && e.lng != null;
  var host = C.hostOf(e.url);

  var facts = [];
  function fact(label, value) { if (value) facts.push("<dt>" + label + "</dt><dd>" + value + "</dd>"); }
  fact("Dates", esc(when));
  fact("Duration", e._days === 1 ? "1 day" : e._days + " days");
  fact("Starts", e.time ? esc(e.time) + " (local time)" : "");
  fact("Ages", esc(e.ages));
  fact("Level", esc(e.level));
  fact("Price", esc(e.price));
  fact("Stay", e.residential ? "Overnight stay included or available" : "");
  fact("Format", e.online ? "Online" : "");
  fact("Type", esc(e.category));
  fact("Organiser", esc(e.organiser));
  // venue + address without repeating the venue name when the address already starts with it
  var venueTxt = e.address && e.venue && e.address.toLowerCase().indexOf(e.venue.toLowerCase()) === 0 ? e.address :
    [e.venue, e.address].filter(Boolean).join(", ");
  fact("Venue", esc(venueTxt) || esc(place));

  var more = EVENTS.filter(function (x) {
    return x.organiser && x.organiser === e.organiser && x.id !== e.id && x._e >= C.TODAY;
  }).sort(function (a, b) { return a._s - b._s; });

  var h = '<article class="detail cat-' + e._cat + '">' +
    '<header class="detail-head">' +
      '<div class="detail-badges">' +
        (e.organiser ? '<a class="org-btn" href="./?q=' + encodeURIComponent(e.organiser) + '" title="Show all camps by ' + esc(e.organiser) + '">' +
          ICON.org + '<span class="visually-hidden">Organiser: </span><span>' + esc(e.organiser) + '</span></a>' : "") +
        '<span class="tag">' + esc(e.category) + '</span>' +
      '</div>' +
      '<h1 class="detail-title">' + esc(e.title) + '</h1>' +
      (place ? '<p class="detail-place">' + C.flag(e.country) + '<span>' + esc(place) + '</span></p>' : "") +
      '<p class="detail-when">' + esc(when) + (e._days > 1 ? ", " + e._days + " days" : "") +
        (e.time ? ", from " + esc(e.time) : "") + '</p>' +
    '</header>' +

    '<div class="detail-cta">' +
      '<a class="cta-original" href="' + esc(C.tagged(e.url)) + '" target="_blank" rel="noopener">' +
        '<span class="cta-main">Open the organiser\'s page' + ICON.out + '</span>' +
        (host ? '<span class="cta-host">' + esc(host) + '</span>' : "") +
      '</a>' +
      '<p class="cta-note">Book and check the latest dates, prices and places there.</p>' +
    '</div>' +

    '<div class="detail-actions">' +
      '<a class="btn" href="' + esc(C.gcalURL(e)) + '" target="_blank" rel="noopener">' + ICON.cal + '<span>Add to calendar</span></a>' +
      ((place || hasPin) ? '<a class="btn" href="' + esc(C.mapsURL(e)) + '" target="_blank" rel="noopener">' + ICON.pin + '<span>Directions</span></a>' : "") +
      '<button type="button" class="btn" id="share">' + ICON.share + '<span>Share</span></button>' +
      '<span class="share-status" id="share-status" role="status"></span>' +
    '</div>' +

    '<div class="detail-grid">' +
      '<section class="detail-section" aria-labelledby="about-h"><h2 id="about-h">About this camp</h2>' +
        (e.summary ? '<p class="detail-summary">' + esc(e.summary) + '</p>' :
          '<p class="detail-summary muted">The organiser hasn\'t published a description we could include. See their page for the full programme.</p>') +
      '</section>' +
      '<section class="detail-section" aria-labelledby="facts-h"><h2 id="facts-h">Key facts</h2><dl class="detail-facts">' + facts.join("") + '</dl></section>' +
    '</div>' +

    '<section class="detail-section" aria-labelledby="where-h"><h2 id="where-h">Where</h2>' +
      (hasPin ? '<div id="detail-map" role="region" aria-label="Map of the venue"></div>' :
        '<p class="muted">The exact venue isn\'t confirmed on a public page, so there\'s no map pin. Check the organiser\'s page for the address.</p>') +
    '</section>' +

    C.shareBoxHTML({
      heading: "Send this camp to a friend",
      intro: "Know someone who'd love this camp? Send it with a short note. You can edit the message first.",
      url: location.href,
      subject: e.title,
      message: "Hi! I found this table tennis camp and thought of you: " + e.title + ", " +
        (e._days === 1 ? longDate(e._s) : longDate(e._s) + " to " + longDate(e._e)) +
        (place ? ", " + place : "") + ". All the details are here: " + location.href
    }) +

    (more.length ? '<section class="detail-section" aria-labelledby="more-h"><h2 id="more-h">More camps by ' + esc(e.organiser) + '</h2><ul class="more-list">' +
      more.slice(0, 4).map(function (x) {
        return '<li class="cat-' + x._cat + '"><a href="' + esc(C.detailsURL(x)) + '">' + esc(x.title) + '</a><span>' +
          esc(x._days === 1 ? longDate(x._s) : longDate(x._s) + " to " + longDate(x._e)) + '</span></li>';
      }).join("") +
      (more.length > 4 ? '<li class="more-all"><a href="./?q=' + encodeURIComponent(e.organiser) + '">See all ' + (more.length + 1) + ' camps by ' + esc(e.organiser) + '</a></li>' : "") +
      '</ul></section>' : "") +

    C.supportBoxHTML("Found this camp useful?") +
  '</article>';
  box.innerHTML = h;
  C.showNativeShare(box);

  // share: the system sheet on phones, otherwise copy the link
  document.getElementById("share").addEventListener("click", function () {
    var status = document.getElementById("share-status");
    if (navigator.share) {
      navigator.share({ title: e.title, url: location.href }).catch(function () {});
      return;
    }
    if (navigator.clipboard) {
      navigator.clipboard.writeText(location.href).then(function () { status.textContent = "Link copied"; },
        function () { status.textContent = "Copy the address bar to share"; });
    } else {
      status.textContent = "Copy the address bar to share";
    }
  });
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-support-hide]");
    if (t) { C.hideSupport(); document.getElementById("content").focus({ preventScroll: true }); }
  });

  // small map with one pin in the category colour
  function initMap() {
    if (!hasPin || !window.L) return;
    var map = L.map("detail-map", { scrollWheelZoom: false }).setView([e.lat, e.lng], 14);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    L.marker([e.lat, e.lng], {
      title: e.venue || place,
      icon: L.divIcon({ className: "", iconSize: [26, 26], iconAnchor: [13, 26], html: '<div class="pin cat-' + e._cat + '"><span></span></div>' })
    }).addTo(map);
  }
  if (window.L) initMap(); else window.addEventListener("load", initMap, { once: true });
})();
