/* Shared helpers for the list pages (app.js), the camp pages (camp.js) and About. */
(function () {
  "use strict";

  var DATA = window.EVENTS_DATA || { events: [], categories: [] };
  var CATS = DATA.categories && DATA.categories.length ? DATA.categories :
    ["Holiday camp", "Adult & club camp", "High-performance camp", "Residential camp", "Skills clinic"];
  var UTM_SOURCE = "tabletenniscamps";
  var WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"];

  // ---------- dates (all local, date-only) ----------
  function parseD(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function daysBetween(a, b) { return Math.round((b - a) / 86400000); }
  var TODAY = new Date(); TODAY = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());

  // Add the derived fields both pages use (_s, _e, _days, _cat, _hay).
  function prepare(events) {
    events.forEach(function (e, i) {
      e._i = i;
      e._s = parseD(e.start);
      e._e = parseD(e.end || e.start);
      e._days = daysBetween(e._s, e._e) + 1;
      e._cat = Math.max(0, CATS.indexOf(e.category));
      e.city = e.city || "";
      e._hay = [e.title, e.summary, e.venue, e.area, e.address, e.country, e.city, e.organiser, e.category, e.ages, e.level]
        .join(" ").toLowerCase();
    });
    return events;
  }

  // ---------- links ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // Outbound organiser links carry our UTM tags; existing query strings and UTM values are kept.
  function tagged(url) {
    if (!url) return url;
    try {
      var u = new URL(url);
      if (!u.searchParams.has("utm_source")) u.searchParams.set("utm_source", UTM_SOURCE);
      if (!u.searchParams.has("utm_medium")) u.searchParams.set("utm_medium", "referral");
      return u.toString();
    } catch (err) { return url; }
  }
  function mapsURL(e) {
    if (e.lat != null && e.lng != null) {
      return "https://www.google.com/maps/search/?api=1&query=" + e.lat + "," + e.lng;
    }
    var q = [e.venue, e.address || e.area, e.country].filter(Boolean).join(", ");
    return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q);
  }
  function gcalURL(e) {
    var s = e.start.replace(/-/g, ""), end = iso(addDays(e._e, 1)).replace(/-/g, "");
    var details = (e.summary ? e.summary + "\n\n" : "") +
      (e.time ? "Starts " + e.time + " (local time).\n" : "") +
      "Check the details and book: " + e.url;
    var loc = [e.venue, e.address || e.area, e.country].filter(Boolean).join(", ");
    return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + encodeURIComponent(e.title) +
      "&dates=" + s + "/" + end +
      "&details=" + encodeURIComponent(details) +
      (loc ? "&location=" + encodeURIComponent(loc) : "");
  }
  function detailsURL(e) { return "/camps/" + encodeURIComponent(e.slug); }
  function hostOf(url) {
    try { return new URL(url).hostname.replace(/^www\./, ""); } catch (err) { return ""; }
  }
  // "Venue, Area, Country" without repeats such as "Amber Road, Singapore, Singapore"
  function placeText(e) {
    var seen = {}, place = [];
    [e.venue, e.area, e.country].forEach(function (x) {
      (x || "").split(",").forEach(function (part) {
        var k = part.trim().toLowerCase();
        if (k && !seen[k]) { seen[k] = true; place.push(part.trim()); }
      });
    });
    return place.join(", ");
  }

  // ---------- icons ----------
  var ICON = {
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    cup: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c0 1 1 1 1 2M12 3.5c0 1 1 1 1 2"/></svg>',
    org: '<svg class="org-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    globe: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
    pinSmall: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 21s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    chev: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
  };

  // ---------- flags (flag-icons SVGs, decorative: the country is always written out) ----------
  var COUNTRY_CODES = {
    "Argentina": "ar", "Australia": "au", "Austria": "at", "Belgium": "be", "Brazil": "br",
    "Bulgaria": "bg", "Canada": "ca", "Chile": "cl", "China": "cn", "Croatia": "hr", "Cyprus": "cy",
    "Czech Republic": "cz", "Czechia": "cz", "Denmark": "dk", "England": "gb-eng", "Estonia": "ee",
    "Finland": "fi", "France": "fr", "Germany": "de", "Greece": "gr", "Hong Kong": "hk",
    "Hungary": "hu", "Iceland": "is", "India": "in", "Ireland": "ie", "Israel": "il", "Italy": "it",
    "Japan": "jp", "Latvia": "lv", "Lithuania": "lt", "Luxembourg": "lu", "Malaysia": "my",
    "Malta": "mt", "Mexico": "mx", "Netherlands": "nl", "New Zealand": "nz", "Norway": "no",
    "Philippines": "ph", "Poland": "pl", "Portugal": "pt", "Qatar": "qa", "Romania": "ro",
    "Scotland": "gb-sct", "Serbia": "rs", "Singapore": "sg", "Slovakia": "sk", "Slovenia": "si",
    "South Africa": "za", "South Korea": "kr", "Spain": "es", "Sweden": "se", "Switzerland": "ch",
    "Taiwan": "tw", "Thailand": "th", "Turkey": "tr", "Ukraine": "ua", "United Arab Emirates": "ae",
    "United Kingdom": "gb", "United States": "us", "Wales": "gb-wls"
  };
  function flag(country) {
    var c = COUNTRY_CODES[country];
    return c ? '<span class="fi fi-' + c + ' flag" aria-hidden="true"></span>' : "";
  }

  // ---------- Ko-fi support box ----------
  var KOFI_URL = "https://ko-fi.com/kipergil";
  var SUPPORT_KEY = "ttc-support-hidden-until";
  function supportHidden() {
    try { return Number(localStorage.getItem(SUPPORT_KEY) || 0) > Date.now(); } catch (err) { return false; }
  }
  function hideSupport() {
    try { localStorage.setItem(SUPPORT_KEY, String(Date.now() + 30 * 86400000)); } catch (err) {}
    document.querySelectorAll(".support-box").forEach(function (x) { x.remove(); });
  }
  function supportBoxHTML(heading) {
    if (supportHidden()) return "";
    return '<aside class="support-box" aria-labelledby="support-h">' +
      '<span class="support-ball" aria-hidden="true"></span>' +
      '<div class="support-body">' +
        '<h3 id="support-h">' + (heading || "Found your next camp here?") + '</h3>' +
        '<p>I build Table Tennis Camps and other free tools in my spare time: no ads, no paywall, no sign-up. ' +
        'If this saved you hours of searching, a coffee keeps the camps coming every week.</p>' +
        '<div class="support-actions">' +
          '<a class="support-cta" href="' + KOFI_URL + '" target="_blank" rel="noopener">' + ICON.cup +
            '<span>Support me on Ko-fi</span></a>' +
          '<button type="button" class="support-hide" data-support-hide="1">Hide for now</button>' +
        '</div>' +
      '</div>' +
    '</aside>';
  }

  // ---------- "send to a friend" box ----------
  // An editable intro message plus plain share links (no trackers, no API keys).
  var SITE_URL = location.origin + "/";
  var shareCount = 0;
  ICON.send = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>';
  function siteMessage() {
    return "Hi! I found Table Tennis Camps, a free site that lists upcoming table tennis camps around the world, " +
      "for every age and level, updated every Friday. Thought you might find it useful: " + SITE_URL;
  }
  function shareBoxHTML(o) {
    o = o || {};
    var n = ++shareCount;
    var url = o.url || SITE_URL;
    var msg = o.message || siteMessage();
    var ch = [["whatsapp", "WhatsApp"], ["email", "Email"], ["telegram", "Telegram"], ["facebook", "Facebook"], ["x", "X"]];
    return '<aside class="share-box" aria-labelledby="share-h-' + n + '" data-url="' + esc(url) + '" data-subject="' + esc(o.subject || "Table tennis camps") + '">' +
      '<div class="share-head">' + ICON.send + '<h3 id="share-h-' + n + '">' + esc(o.heading || "Know someone who'd like this?") + '</h3></div>' +
      '<p class="share-intro">' + esc(o.intro || "Send it to a friend with a short note. You can edit the message first.") + '</p>' +
      '<label class="visually-hidden" for="share-msg-' + n + '">Message to send</label>' +
      '<textarea id="share-msg-' + n + '" class="share-msg" rows="3">' + esc(msg) + '</textarea>' +
      '<div class="share-channels" role="group" aria-label="Send with">' +
        ch.map(function (c) { return '<button type="button" class="share-ch" data-share="' + c[0] + '">' + c[1] + '</button>'; }).join("") +
        '<button type="button" class="share-ch share-copy" data-share="copy">Copy message</button>' +
        '<button type="button" class="share-ch share-native" data-share="native" hidden>More…</button>' +
      '</div>' +
      '<p class="share-status" role="status"></p>' +
    '</aside>';
  }
  function showNativeShare(root) {
    if (!navigator.share) return;
    (root || document).querySelectorAll(".share-native").forEach(function (b) { b.hidden = false; });
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-share]");
    if (!b) return;
    var box = b.closest(".share-box");
    var msg = box.querySelector(".share-msg").value.trim();
    var url = box.dataset.url || SITE_URL;
    var short = msg.replace(url, "").replace(/\s+$/, "").replace(/[:\s]+$/, "") || msg;  // the note without the link
    var status = box.querySelector(".share-status");
    var open = function (u) { window.open(u, "_blank", "noopener"); };
    var e = encodeURIComponent;
    switch (b.dataset.share) {
      case "whatsapp": open("https://wa.me/?text=" + e(msg)); break;
      case "telegram": open("https://t.me/share/url?url=" + e(url) + "&text=" + e(short)); break;
      case "facebook": open("https://www.facebook.com/sharer/sharer.php?u=" + e(url)); break;
      case "x": open("https://twitter.com/intent/tweet?text=" + e(short) + "&url=" + e(url)); break;
      case "email": location.href = "mailto:?subject=" + e(box.dataset.subject) + "&body=" + e(msg); break;
      case "native": navigator.share({ title: box.dataset.subject, text: short, url: url }).catch(function () {}); break;
      case "copy":
        if (navigator.clipboard) {
          navigator.clipboard.writeText(msg).then(function () { status.textContent = "Message copied. Paste it anywhere."; },
            function () { status.textContent = "Select the message above and copy it."; });
        } else { status.textContent = "Select the message above and copy it."; }
        break;
    }
  });

  // "Hide for now" on any Ko-fi box (pages without their own handler)
  document.addEventListener("click", function (ev) {
    if (ev.target.closest("[data-support-hide]")) hideSupport();
  });

  document.querySelectorAll("[data-share-slot]").forEach(function (el) {
    el.innerHTML = shareBoxHTML({ heading: el.dataset.heading || undefined });
    showNativeShare(el);
  });

  // ---------- who / level groups (from the organiser's own wording; null when not given) ----------
  function whoOf(e) {
    var a = (e.ages || "").toLowerCase();
    if (!a) return null;
    if (/all ages/.test(a)) return { kids: 1, juniors: 1, adults: 1 };
    var s = {}, m, lo = null, hi = null;
    if (/kid|child/.test(a)) s.kids = 1;
    if (/junior|youth/.test(a)) s.juniors = 1;
    if (/adult/.test(a)) s.adults = 1;
    if ((m = a.match(/(\d+)\s*(?:to|-|–)\s*(\d+)/))) { lo = +m[1]; hi = +m[2]; }
    else if ((m = a.match(/(\d+)\s*(?:\+|and up|and over|or older)/))) { lo = +m[1]; hi = 99; }
    else if ((m = a.match(/under\s*(\d+)/))) { lo = 0; hi = +m[1] - 1; }
    else if ((m = a.match(/up to\s*(\d+)/))) { lo = 0; hi = +m[1]; }
    if (lo != null) {
      if (lo <= 12) s.kids = 1;
      if (lo <= 17 && hi >= 13) s.juniors = 1;
      if (hi > 18) s.adults = 1;
    }
    return s;
  }
  function levelOf(e) {
    var l = (e.level || "").toLowerCase();
    if (!l) return null;
    if (/all levels/.test(l)) return { beginner: 1, intermediate: 1, advanced: 1 };
    var s = {};
    if (/beginner|novice/.test(l)) s.beginner = 1;
    if (/intermediate/.test(l)) s.intermediate = 1;
    if (/advanced(?! beginner)|competitive|tournament|performance|elite/.test(l)) s.advanced = 1;
    if (s.beginner && s.advanced) s.intermediate = 1;
    return s;
  }

  function slug(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[øØ]/g, "o").replace(/[æÆ]/g, "ae").replace(/[łŁ]/g, "l").replace(/[đĐ]/g, "d").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

  // ---------- saved camps: a shortlist kept in this browser only ----------
  var SAVED_KEY = "ttc-saved";
  function savedIds() {
    try { var v = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (err) { return []; }
  }
  function isSaved(id) { return savedIds().indexOf(id) >= 0; }
  function setSaved(id, on) {
    var ids = savedIds().filter(function (x) { return x !== id; });
    if (on) ids.push(id);
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(ids)); } catch (err) { return false; }
    return true;
  }
  ICON.heart = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20z"/></svg>';
  function syncSaved(root) {
    var ids = savedIds();
    (root || document).querySelectorAll("[data-save]").forEach(function (b) {
      var on = ids.indexOf(b.dataset.save) >= 0;
      b.setAttribute("aria-pressed", String(on));
      var t = b.querySelector(".save-text");
      if (t) t.textContent = on ? "Saved" : "Save";
      if (b.title) b.title = on ? "Saved" : "Save";
    });
  }
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-save]");
    if (!b) return;
    var on = b.getAttribute("aria-pressed") !== "true";
    if (!setSaved(b.dataset.save, on)) return;
    syncSaved();
    document.dispatchEvent(new CustomEvent("ttc:saved"));
  });
  syncSaved();

  // ---------- camp card (same markup as the server's CampCard) ----------
  var SHORT_WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  function cardWhen(e) {
    var s = e._s, en = e._e, y = TODAY.getFullYear();
    var f = function (d, yr) { return SHORT_WD[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + (yr ? " " + d.getFullYear() : ""); };
    if (e._days === 1) return f(s, s.getFullYear() !== y);
    var yr = en.getFullYear() !== y || s.getFullYear() !== en.getFullYear();
    return f(s, yr && s.getFullYear() !== en.getFullYear()) + " to " + f(en, yr) + ", " + e._days + " days";
  }
  function cardWhenShort(e) {
    var s = e._s, en = e._e, n = e._days, m = function (d) { return MONTHS[d.getMonth()].slice(0, 3); };
    var r = n === 1 ? s.getDate() + " " + m(s)
      : s.getMonth() === en.getMonth() && s.getFullYear() === en.getFullYear() ? s.getDate() + "–" + en.getDate() + " " + m(en)
      : s.getDate() + " " + m(s) + " – " + en.getDate() + " " + m(en);
    return r + ", " + n + (n === 1 ? " day" : " days");
  }
  function cardHTML(e) {
    var place = [e.city, e.country].filter(Boolean).join(", ") || placeText(e);
    var facts = [];
    if (place) facts.push('<li class="f-place">' + flag(e.country) + '<span>' + esc(place) + '</span></li>');
    facts.push('<li class="f-when"><span class="visually-hidden">' + esc(cardWhen(e)) + '</span><span aria-hidden="true">' + esc(cardWhenShort(e)) + '</span></li>');
    if (e.from) facts.push('<li class="f-price">' + esc(e.from) + "</li>");
    var url = detailsURL(e), saved = isSaved(e.id);
    return '<article class="card cat-' + e._cat + '">' +
      '<div class="card-date" aria-hidden="true"><span class="cd-wd">' + SHORT_WD[e._s.getDay()] + '</span><span class="cd-day">' + e._s.getDate() +
        '</span><span class="cd-mon">' + MONTHS[e._s.getMonth()].slice(0, 3) + '</span></div>' +
      '<div class="card-body">' +
        '<div class="card-meta">' +
          (e.organiser ? '<p class="row-org"><a class="org-btn" href="/organisers/' + slug(e.organiser) + '" title="All camps by ' + esc(e.organiser) + '">' + ICON.org +
            '<span class="visually-hidden">Organiser: </span><span>' + esc(e.organiser) + '</span></a></p>' : "") +
          '<span class="card-cat"><span class="visually-hidden">Type: </span>' + esc(e.category) + '</span>' +
        '</div>' +
        '<h3 class="card-title"><a href="' + esc(url) + '">' + esc(e.title) + '</a></h3>' +
        '<ul class="card-facts">' + facts.join("") + '</ul>' +
      '</div>' +
      '<div class="card-side">' +
        '<button type="button" class="save-btn" data-save="' + esc(e.id) + '" aria-pressed="' + saved + '" aria-label="Save ' + esc(e.title) + '" title="' + (saved ? "Saved" : "Save") + '">' +
          ICON.heart + '<span class="save-text visually-hidden">' + (saved ? "Saved" : "Save") + '</span></button>' +
        '<a class="btn primary" href="' + esc(url) + '" aria-label="Details: ' + esc(e.title) + '">Details' + ICON.arrow + '</a>' +
      '</div>' +
    '</article>';
  }

  window.TTC = {
    DATA: DATA, CATS: CATS, WEEKDAYS: WEEKDAYS, MONTHS: MONTHS, TODAY: TODAY,
    parseD: parseD, iso: iso, addDays: addDays, daysBetween: daysBetween, prepare: prepare,
    esc: esc, tagged: tagged, mapsURL: mapsURL, gcalURL: gcalURL, detailsURL: detailsURL,
    hostOf: hostOf, placeText: placeText, ICON: ICON, flag: flag,
    supportBoxHTML: supportBoxHTML, hideSupport: hideSupport, supportHidden: supportHidden,
    shareBoxHTML: shareBoxHTML, showNativeShare: showNativeShare, SITE_URL: SITE_URL,
    whoOf: whoOf, levelOf: levelOf, slug: slug, savedIds: savedIds, syncSaved: syncSaved, cardHTML: cardHTML, cardWhen: cardWhen
  };
})();
