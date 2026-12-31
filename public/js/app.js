/* Table Tennis Camps: plain JS, no build step. */
(function () {
  "use strict";

  var C = window.TTC;
  var DATA = C.DATA;
  var CATS = C.CATS;
  var CAT_PLURAL = {
    "Holiday camp": "holiday camps",
    "Adult & club camp": "adult & club camps",
    "High-performance camp": "high-performance camps",
    "Residential camp": "residential camps",
    "Skills clinic": "skills clinics"
  };
  var WEEKDAYS = C.WEEKDAYS, MONTHS = C.MONTHS, TODAY = C.TODAY;
  var parseD = C.parseD, iso = C.iso, addDays = C.addDays, daysBetween = C.daysBetween;
  var esc = C.esc, gcalURL = C.gcalURL, flag = C.flag, ICON = C.ICON, slug = C.slug;
  function startOfWeek(d) { var x = new Date(d); var wd = (x.getDay() + 6) % 7; return addDays(x, -wd); }

  // ended items never show, even if the data is a day old
  var EVENTS = C.prepare(DATA.events || []).filter(function (e) { return e._e >= TODAY; });
  EVENTS.forEach(function (e) { e._who = C.whoOf(e); e._lvl = C.levelOf(e); });

  var DATE_FILTERS = [
    { key: "all", label: "All upcoming" },
    { key: "week", label: "This week" },
    { key: "nextweek", label: "Next week" },
    { key: "month", label: "This month" },
    { key: "nextmonth", label: "Next month" },
    { key: "later", label: "Later" }
  ];
  var WHO = [["kids", "Kids (up to 12)"], ["juniors", "Juniors (13 to 17)"], ["adults", "Adults"]];
  var LEVELS = [["beginner", "Beginner"], ["intermediate", "Intermediate"], ["advanced", "Advanced and competitive"]];
  var WHO_PHRASE = { kids: "for kids", juniors: "for juniors", adults: "for adults" };
  var LEVEL_PHRASE = { beginner: "for beginners", intermediate: "for intermediate players", advanced: "for advanced players" };

  function range(key) {
    var sow = startOfWeek(TODAY);
    var eom = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0);
    var som2 = new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 1);
    var eom2 = new Date(TODAY.getFullYear(), TODAY.getMonth() + 2, 0);
    switch (key) {
      case "week": return [TODAY, addDays(sow, 6)];
      case "nextweek": return [addDays(sow, 7), addDays(sow, 13)];
      case "month": return [TODAY, eom];
      case "nextmonth": return [som2, eom2];
      case "later": return [addDays(eom2, 1), null];
      default: return [TODAY, null];
    }
  }
  // Multi-day items count on every day they run; one-off items on their start day.
  function inRange(e, r) {
    return e._e >= r[0] && (r[1] === null || e._s <= r[1]);
  }
  function inDay(e, d) { return e._s <= d && e._e >= d; }

  // ---------- state + URL ----------
  var state = { when: "all", cat: "", country: "", city: "", who: "", level: "", stay: "", saved: "", sort: "soon", view: "list", q: "", m: "" };
  var params = new URLSearchParams(location.search);
  if (DATE_FILTERS.some(function (f) { return f.key === params.get("when"); })) state.when = params.get("when");
  var catParam = params.get("cat");
  if (catParam) {
    var ci = CATS.map(slug).indexOf(catParam);
    if (ci >= 0) state.cat = CATS[ci];
  }
  if (params.get("country")) {
    EVENTS.some(function (e) { if (e.country && slug(e.country) === params.get("country")) { state.country = e.country; return true; } });
  }
  if (state.country && params.get("city")) {
    EVENTS.some(function (e) {
      if (e.country === state.country && e.city && slug(e.city) === params.get("city")) { state.city = e.city; return true; }
    });
  }
  if (WHO.some(function (w) { return w[0] === params.get("who"); })) state.who = params.get("who");
  if (LEVELS.some(function (w) { return w[0] === params.get("level"); })) state.level = params.get("level");
  if (params.get("stay") === "1") state.stay = "1";
  if (params.get("saved") === "1") state.saved = "1";
  if (/^(new|short|long)$/.test(params.get("sort") || "")) state.sort = params.get("sort");
  // the page decides the view (/, /calendar, /map); old ?view= links still work
  var VIEW_PATH = { list: "/", calendar: "/calendar", map: "/map" };
  var pageView = document.getElementById("results").dataset.view;
  if (VIEW_PATH[pageView]) state.view = pageView;
  if (VIEW_PATH[params.get("view")]) state.view = params.get("view");
  state.q = params.get("q") || "";
  if (/^\d{4}-\d{2}$/.test(params.get("m") || "")) state.m = params.get("m");

  function writeURL() {
    var p = new URLSearchParams();
    if (state.when !== "all") p.set("when", state.when);
    if (state.cat) p.set("cat", slug(state.cat));
    if (state.country) p.set("country", slug(state.country));
    if (state.city) p.set("city", slug(state.city));
    if (state.who) p.set("who", state.who);
    if (state.level) p.set("level", state.level);
    if (state.stay) p.set("stay", "1");
    if (state.saved) p.set("saved", "1");
    if (state.q) p.set("q", state.q);
    if (state.view === "list" && state.sort !== "soon") p.set("sort", state.sort);
    if (state.view === "calendar" && state.m) p.set("m", state.m);
    var qs = p.toString();
    history.replaceState(null, "", VIEW_PATH[state.view] + (qs ? "?" + qs : "") + location.hash);
  }

  // ---------- helpers ----------
  function rangeText(a, b) {
    // "Friday 20 to Sunday 22 November", "Monday 30 November to Sunday 6 December"
    var sameYear = a.getFullYear() === b.getFullYear();
    var showYear = !sameYear || a.getFullYear() !== TODAY.getFullYear();
    if (+a === +b) return WEEKDAYS[a.getDay()] + " " + a.getDate() + " " + MONTHS[a.getMonth()] + (showYear ? " " + a.getFullYear() : "");
    var left = WEEKDAYS[a.getDay()] + " " + a.getDate();
    if (a.getMonth() !== b.getMonth() || !sameYear) left += " " + MONTHS[a.getMonth()];
    if (!sameYear) left += " " + a.getFullYear();
    return left + " to " + WEEKDAYS[b.getDay()] + " " + b.getDate() + " " + MONTHS[b.getMonth()] + (showYear ? " " + b.getFullYear() : "");
  }
  function spanText(e) { return C.cardWhen(e); }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function placeName(country) {
    return /^(United Kingdom|United States|Netherlands|Philippines|Czech Republic)$/.test(country) ? "the " + country : country;
  }

  // ---------- filtering ----------
  function matchQ(e) {
    if (!state.q) return true;
    return state.q.toLowerCase().split(/\s+/).filter(Boolean).every(function (w) { return e._hay.indexOf(w) >= 0; });
  }
  // every filter, with any of them overridden (for the live counts next to each option)
  function filtered(o) {
    var s = {};
    Object.keys(state).forEach(function (k) { s[k] = o && o[k] != null ? o[k] : state[k]; });
    var r = range(s.when);
    var saved = s.saved ? C.savedIds() : null;
    return EVENTS.filter(function (e) {
      return inRange(e, r) && (!s.cat || e.category === s.cat) &&
        (!s.country || e.country === s.country) && (!s.city || e.city === s.city) &&
        (!s.who || (e._who && e._who[s.who])) && (!s.level || (e._lvl && e._lvl[s.level])) &&
        (!s.stay || e.residential) && (!saved || saved.indexOf(e.id) >= 0) && matchQ(e);
    });
  }
  // {name, n} sorted by count, then name
  function tally(list, key) {
    var c = {};
    list.forEach(function (e) { if (e[key]) c[e[key]] = (c[e[key]] || 0) + 1; });
    return Object.keys(c).map(function (k) { return { name: k, n: c[k] }; })
      .sort(function (a, b) { return b.n - a.n || a.name.localeCompare(b.name); });
  }
  function activeCount() {
    return (state.when !== "all") + !!state.cat + !!state.country + !!state.city + !!state.who + !!state.level + !!state.stay + !!state.saved;
  }

  // ---------- header ----------
  function renderHeader() {
    var up = DATA.updated ? new Date(DATA.updated) : null;
    var el = document.getElementById("updated");
    if (el && up && !isNaN(up)) {
      el.textContent = "Updated " + WEEKDAYS[up.getDay()] + " " + up.getDate() + " " + MONTHS[up.getMonth()] +
        " at " + String(up.getHours()).padStart(2, "0") + ":" + String(up.getMinutes()).padStart(2, "0");
    }
  }

  // ---------- filter panel (desktop: left column; phones: bottom sheet) ----------
  // One option: a toggle button with a live count. Pressing the selected one clears it.
  function opt(f, v, label, n, extra) {
    var on = state[f] === v;
    return '<button type="button" class="fp-opt' + (extra && extra.cls ? " " + extra.cls : "") + '" data-f="' + f + '" data-v="' + esc(v) + '" aria-pressed="' + on + '"' +
      (!n && !on ? " disabled" : "") + '>' + (extra && extra.pre ? extra.pre : "") +
      '<span class="fp-label">' + esc(label) + '</span><span class="count">' + n + '</span></button>';
  }
  function group(title, body, open) {
    return '<fieldset class="fp-group"' + (open ? ' data-open="1"' : "") + '><legend>' + title + '</legend><div class="fp-opts">' + body + '</div></fieldset>';
  }
  function panelHTML() {
    var h = "";
    var nOn = activeCount();
    if (nOn) h += '<button type="button" class="fp-clear" data-reset="1">' + ICON.x + 'Clear ' + plural(nOn, "filter", "filters") + '</button>';
    var saved = C.savedIds().length;
    if (saved || state.saved) {
      h += group("Your shortlist", opt("saved", "1", "Saved camps", filtered({ saved: "1" }).length, { cls: "fp-saved", pre: ICON.heart }));
    }
    h += group("When", DATE_FILTERS.filter(function (f) { return f.key !== "all"; }).map(function (f) {
      return opt("when", f.key, f.label, filtered({ when: f.key }).length);
    }).join(""));
    h += group("Type of camp", CATS.map(function (c, i) {
      return opt("cat", c, c, filtered({ cat: c }).length, { cls: "cat cat-" + i, pre: '<span class="dot" aria-hidden="true"></span>' });
    }).join(""));
    var countries = tally(filtered({ country: "", city: "" }), "country");
    if (state.country && !countries.some(function (c) { return c.name === state.country; })) countries.push({ name: state.country, n: 0 });
    h += group("Country", countries.map(function (c) {
      return opt("country", c.name, c.name, c.n, { pre: flag(c.name) || ICON.globe });
    }).join(""));
    if (state.country) {
      var cities = tally(filtered({ city: "" }), "city");
      if (state.city && !cities.some(function (c) { return c.name === state.city; })) cities.push({ name: state.city, n: 0 });
      if (cities.length > 1 || state.city) {
        h += group("Town in " + esc(placeName(state.country)), cities.map(function (c) {
          return opt("city", c.name, c.name, c.n, { pre: ICON.pinSmall });
        }).join(""));
      }
    }
    h += group("Who it's for", WHO.map(function (w) { return opt("who", w[0], w[1], filtered({ who: w[0] }).length); }).join(""));
    h += group("Level", LEVELS.map(function (w) { return opt("level", w[0], w[1], filtered({ level: w[0] }).length); }).join(""));
    h += group("Stay", opt("stay", "1", "Overnight stay possible", filtered({ stay: "1" }).length));
    h += '<p class="fp-note">Age and level follow each organiser’s own description. Camps that don’t give one are left out when you pick an age or level.</p>';
    return h;
  }
  // phones: a few one-tap filters next to the Filters button
  function quickHTML() {
    var n = activeCount();
    var h = '<button type="button" class="quick-open" data-sheet-open="1" aria-haspopup="dialog">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>' +
      '<span>Filters</span>' + (n ? '<span class="quick-n">' + n + '<span class="visually-hidden"> on</span></span>' : "") + '</button>';
    var q = [["when", "month", "This month"], ["when", "nextmonth", "Next month"], ["who", "kids", "Kids"], ["who", "juniors", "Juniors"],
      ["who", "adults", "Adults"], ["level", "beginner", "Beginner"], ["stay", "1", "Overnight stay"]];
    if (C.savedIds().length || state.saved) q.unshift(["saved", "1", "Saved"]);
    if (state.country) q.unshift(["country", state.country, state.country]);
    if (state.cat) q.unshift(["cat", state.cat, state.cat]);
    q.forEach(function (x) {
      var on = state[x[0]] === x[1];
      h += '<button type="button" class="chip" data-f="' + x[0] + '" data-v="' + esc(x[1]) + '" aria-pressed="' + on + '">' +
        '<span>' + esc(x[2]) + '</span>' + (on ? '<span class="x" aria-hidden="true">✕</span><span class="visually-hidden">(selected, press to clear)</span>' : "") + '</button>';
    });
    return h;
  }
  function renderFilters() {
    var html = panelHTML();
    document.querySelectorAll(".panel-body").forEach(function (b) { b.innerHTML = html; });
    document.getElementById("quick").innerHTML = quickHTML();
    var fab = document.getElementById("fab-filters");
    if (fab) fab.lastChild.textContent = activeCount() ? "Filters · " + activeCount() + " on" : "Filters";
    var show = document.getElementById("sheet-show");
    if (show) { var n = filtered().length; show.textContent = n ? "Show " + plural(n, "camp", "camps") : "No camps match"; }
  }

  // ---------- heading ----------
  function renderHeading(list) {
    var noun = state.cat ? CAT_PLURAL[state.cat] || state.cat.toLowerCase() + "s" : "camps";
    var where = state.city ? " in " + state.city + (state.city !== state.country ? ", " + state.country : "")
      : state.country ? " in " + placeName(state.country) : "";
    noun += where;
    if (state.who) noun += " " + WHO_PHRASE[state.who];
    if (state.level) noun += (state.who ? " (" + LEVEL_PHRASE[state.level].replace(/^for /, "") + ")" : " " + LEVEL_PHRASE[state.level]);
    if (state.stay) noun += " with an overnight stay";
    var Noun = noun.charAt(0).toUpperCase() + noun.slice(1);
    var t;
    switch (state.when) {
      case "week": t = Noun + " this week"; break;
      case "nextweek": t = Noun + " next week"; break;
      case "month": t = Noun + " this month"; break;
      case "nextmonth": t = Noun + " during " + MONTHS[(TODAY.getMonth() + 1) % 12]; break;
      case "later": t = Noun + " from " + range("later")[0].getDate() + " " + MONTHS[range("later")[0].getMonth()]; break;
      default: t = "All upcoming " + noun;
    }
    if (state.saved) t = "Your saved " + (t.indexOf("All upcoming ") === 0 ? t.slice(13) : t.charAt(0).toLowerCase() + t.slice(1));
    if (state.q) t += " matching “" + state.q + "”";
    document.getElementById("heading").textContent = t;

    var sub = "";
    var one = state.cat === "Skills clinic" ? "clinic" : "camp", many = state.cat === "Skills clinic" ? "clinics" : "camps";
    if (list.length) {
      var r = range(state.when);
      var a = r[0], b = r[1];
      if (!b) {
        b = list.reduce(function (m, e) { return e._e > m ? e._e : m; }, list[0]._e);
        var minS = list.reduce(function (m, e) { return e._s < m ? e._s : m; }, list[0]._s);
        if (minS > a) a = minS;
      }
      sub = plural(list.length, one, many) + " from " + rangeText(a, b);
    } else {
      sub = state.saved && !C.savedIds().length ? "You haven’t saved any camps yet. Press Save on a camp to add it to your shortlist." :
        "No " + many + " match these filters.";
    }
    document.getElementById("subheading").textContent = sub;
  }

  // ---------- list ----------
  // share the site, or the filtered list the visitor is looking at
  function listShareBox() {
    if (!activeCount() && !state.q) return C.shareBoxHTML();
    var head = document.getElementById("heading").textContent;
    var what = head.charAt(0).toLowerCase() + head.slice(1);
    return C.shareBoxHTML({
      url: location.href,
      subject: head + " · Table Tennis Camps",
      message: "Hi! I found this list of " + what + " on Table Tennis Camps, a free site updated every Friday. " +
        "Thought you might like it: " + location.href
    });
  }

  function renderSupportSlot() {
    var slot = document.getElementById("support-slot");
    if (slot) slot.innerHTML = state.view === "list" ? "" : listShareBox() + C.supportBoxHTML();
  }

  function monthHead(label, n, id) {
    return '<h3 class="month-head"' + (id ? ' id="' + id + '"' : "") + '>' + label + '<span class="month-count">' + n + '</span></h3>';
  }
  // the list shows PAGE camps at first, then PAGE more per "Show more"; a new filter starts again from PAGE
  var PAGE = 24, shown = PAGE, shownKey = "", budget = Infinity;
  function cards(list) {
    var part = list.slice(0, Math.max(0, budget));
    budget -= part.length;
    return '<div class="cards">' + part.map(C.cardHTML).join("") + '</div>';
  }
  function section(attrs, head, list) { return budget > 0 ? '<section class="month"' + attrs + '>' + head + cards(list) + '</section>' : ""; }
  function moreHTML(total) {
    if (total <= shown) return "";
    var left = total - shown, next = Math.min(PAGE, left);
    return '<div class="list-more-btn"><p class="list-more-count" aria-live="polite">Showing ' + shown + ' of ' + total + ' camps</p>' +
      '<button type="button" class="btn primary" data-more="1">Show ' + next + ' more ' + (next === 1 ? "camp" : "camps") + '</button></div>';
  }

  // newest listings first, under the day they were added; camps added together run soonest first
  function recentHTML(list) {
    var groups = {};
    list.forEach(function (e) { var k = e.added || ""; (groups[k] = groups[k] || []).push(e); });
    return Object.keys(groups).sort().reverse().map(function (k, i) {
      var label = k ? "Added " + rangeText(parseD(k), parseD(k)) : "Added earlier";
      groups[k].sort(function (a, b) { return a._s - b._s; });
      return section(' aria-label="' + label + '"', monthHead(label, groups[k].length), groups[k]) +
        (i === 0 && budget > 0 ? C.supportBoxHTML() : "");
    }).join("") + moreHTML(list.length);
  }
  function renderList(list) {
    var box = document.getElementById("view-list");
    var key = JSON.stringify([state.when, state.cat, state.country, state.city, state.who, state.level, state.stay, state.saved, state.sort, state.q, state.m]);
    if (key !== shownKey) { shownKey = key; shown = PAGE; }
    budget = shown;
    if (!list.length) { box.innerHTML = emptyHTML(); return; }
    var h = "";
    if (state.sort === "new") { box.innerHTML = recentHTML(list); return; }
    if (state.sort !== "soon") {
      var sorted = list.slice().sort(function (a, b) {
        return (state.sort === "short" ? a._days - b._days : b._days - a._days) || a._s - b._s;
      });
      h = section(' aria-label="' + (state.sort === "short" ? "Shortest first" : "Longest first") + '"', "", sorted.slice(0, 12)) +
        C.supportBoxHTML() + (sorted.length > 12 ? section(' aria-label="More camps"', "", sorted.slice(12)) : "");
      box.innerHTML = h + moreHTML(sorted.length);
      return;
    }
    var running = [], groups = {}, order = [];
    list.forEach(function (e) {
      if (e._days >= 2 && e._s < TODAY) { running.push(e); return; }
      var k = iso(e._s).slice(0, 7);
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(e);
    });
    order.sort();
    var boxAt = Math.min(2, order.length);       // Ko-fi: after the 2nd month, or at the end of a short list
    var shareAt = order.length > 4 ? 4 : -1;      // send to a friend: further down, never next to the Ko-fi box
    order.forEach(function (k, i) {
      var d = parseD(k + "-01");
      var label = MONTHS[d.getMonth()] + " " + d.getFullYear();
      groups[k].sort(function (a, b) { return a._s - b._s; });
      if (budget <= 0) return;
      h += section(' aria-label="' + label + '"', monthHead(label, groups[k].length), groups[k]);
      if (i + 1 === boxAt) h += C.supportBoxHTML();
      if (i + 1 === shareAt) h += listShareBox();
    });
    if (!order.length) h += C.supportBoxHTML();
    if (running.length && budget > 0) {
      h += '<section class="month long-strip" aria-labelledby="long-h">' + monthHead("Already running", running.length, "long-h") +
        '<p class="month-note">Longer camps that have started and still take bookings for the remaining days or the next intake.</p>' +
        cards(running) + '</section>';
    }
    box.innerHTML = h + moreHTML(list.length);
  }

  function emptyHTML() {
    if (state.saved && !C.savedIds().length) {
      return '<div class="empty"><p>Your shortlist is empty. Press <b>Save</b> on any camp to keep it here. It stays in this browser only.</p>' +
        '<button type="button" class="btn" data-reset="1">Show all upcoming camps</button></div>';
    }
    return '<div class="empty"><p>Nothing matches right now. Try a wider date range, another age or level, or another type of camp.</p>' +
      '<button type="button" class="btn" data-reset="1">Show all upcoming camps</button></div>';
  }

  // ---------- calendar ----------
  var calSelected = null;
  function calMonth(list) {
    if (state.m) { var p = state.m.split("-"); return new Date(+p[0], +p[1] - 1, 1); }
    var r = range(state.when);
    var first = r[0];
    if (state.when === "all" || state.when === "later") {
      if (list.length) first = list.reduce(function (m, e) { var s = e._s < TODAY ? TODAY : e._s; return s < m ? s : m; }, list[0]._s < TODAY ? TODAY : list[0]._s);
    }
    return new Date(first.getFullYear(), first.getMonth(), 1);
  }
  function renderCalendar(list) {
    var box = document.getElementById("view-calendar");
    var m0 = calMonth(list);
    var r = range(state.when);
    var gridStart = startOfWeek(m0);
    var last = new Date(m0.getFullYear(), m0.getMonth() + 1, 0);
    var gridEnd = addDays(startOfWeek(last), 6);
    var phone = window.matchMedia("(max-width: 720px)").matches;
    var h = '<div class="cal-nav"><button type="button" class="btn" data-cal="-1" aria-label="Previous month">‹ <span class="long">Previous</span></button>' +
      '<h3 aria-live="polite">' + MONTHS[m0.getMonth()] + " " + m0.getFullYear() + '</h3>' +
      '<button type="button" class="btn" data-cal="1" aria-label="Next month"><span class="long">Next</span> ›</button></div>';
    h += '<div class="cal-grid" role="grid" aria-label="' + MONTHS[m0.getMonth()] + ' ' + m0.getFullYear() + '">';
    ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(function (w) { h += '<div class="cal-wd" role="columnheader">' + w + '</div>'; });
    for (var d = new Date(gridStart); d <= gridEnd; d = addDays(d, 1)) {
      var evs = list.filter(function (e) { return inDay(e, d); });
      var cls = "cal-day";
      if (d.getMonth() !== m0.getMonth()) cls += " other";
      if (+d === +TODAY) cls += " today";
      if (state.when !== "all") {
        var inR = d >= r[0] && (r[1] === null || d <= r[1]);
        cls += inR ? " in-range" : " dim";
      }
      if (calSelected && iso(d) === calSelected) cls += " selected";
      var label = WEEKDAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + ", " + plural(evs.length, "camp", "camps");
      h += '<button type="button" class="' + cls + '" data-day="' + iso(d) + '" aria-label="' + label + '">' +
        '<span class="cal-n" aria-hidden="true">' + d.getDate() + '</span>';
      var show = evs.slice(0, 3);
      show.forEach(function (e) { h += '<span class="cal-ev cat-' + e._cat + '" aria-hidden="true">' + esc(e.title) + '</span>'; });
      if (evs.length > 3) h += '<span class="cal-more" aria-hidden="true">+' + (evs.length - 3) + ' more</span>';
      if (evs.length) {
        h += '<span class="cal-dots" aria-hidden="true">' + evs.slice(0, 6).map(function (e) { return '<i class="cat-' + e._cat + '"></i>'; }).join("") + '</span>';
      }
      h += '</button>';
    }
    h += '</div><div class="cal-list" id="cal-list"></div>';
    box.innerHTML = h;
    void phone;
    if (calSelected) renderCalDay(list, parseD(calSelected));
  }
  function renderCalDay(list, d) {
    var evs = list.filter(function (e) { return inDay(e, d); });
    var el = document.getElementById("cal-list");
    if (!el) return;
    el.innerHTML = '<h3>' + rangeText(d, d) + ': ' + plural(evs.length, "camp", "camps") + '</h3>' +
      (evs.length ? '<div class="cards">' + evs.map(C.cardHTML).join("") + '</div>' :
        '<p class="results-sub">No camps on this day with the current filters.</p>');
  }

  // ---------- map ----------
  var map = null, cluster = null, markerByEvent = {};
  function venueKey(e) { return e.lat.toFixed(5) + "," + e.lng.toFixed(5); }
  function initMap() {
    if (map || !window.L) return !!map;
    map = L.map("map", { scrollWheelZoom: false, worldCopyJump: true }).setView([30, 0], 2);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
    }).addTo(map);
    return true;
  }
  function renderMap(list, focusIdx) {
    if (!initMap()) {
      document.getElementById("map-note").textContent = "The map could not load. Check your connection and try again.";
      return;
    }
    setTimeout(function () { map.invalidateSize(); }, 50);
    if (cluster) map.removeLayer(cluster);
    markerByEvent = {};
    cluster = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 45,
      iconCreateFunction: function (c) {
        var n = c.getAllChildMarkers().reduce(function (s, m) { return s + (m.options.count || 1); }, 0);
        return L.divIcon({ html: '<div class="cluster" aria-label="' + n + ' camps">' + n + '</div>', className: "", iconSize: [40, 40] });
      }
    });
    var venues = {}, order = [], noPin = 0;
    list.forEach(function (e) {
      if (e.lat == null || e.lng == null) { noPin++; return; }
      var k = venueKey(e);
      if (!venues[k]) { venues[k] = []; order.push(k); }
      venues[k].push(e);
    });
    var bounds = [];
    order.forEach(function (k) {
      var evs = venues[k];
      var tally = {};
      evs.forEach(function (e) { tally[e._cat] = (tally[e._cat] || 0) + 1; });
      var top = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a] || a - b; })[0];
      var icon = L.divIcon({
        className: "", iconSize: [26, 26], iconAnchor: [13, 26], popupAnchor: [0, -24],
        html: '<div class="pin cat-' + top + '"><span>' + (evs.length > 1 ? evs.length : "") + '</span></div>'
      });
      var mk = L.marker([evs[0].lat, evs[0].lng], { icon: icon, count: evs.length, title: (evs[0].venue || evs[0].area || "Venue") + ", " + plural(evs.length, "camp", "camps"), keyboard: true });
      var name = evs[0].venue || evs[0].area || "";
      var pop = '<p class="pop-venue">' + flag(evs[0].country) + esc(name) + '</p>' + evs.map(function (e) {
        return '<div class="pop-item cat-' + e._cat + '">' + (e.organiser ? '<p class="pop-org">' + esc(e.organiser) + '</p>' : "") +
          '<span class="tag">' + esc(e.category) + '</span>' +
          '<h4>' + esc(e.title) + '</h4><p>' + esc(spanText(e)) + (e.time ? ", from " + esc(e.time) : "") + '</p>' +
          '<div class="pop-actions"><a class="btn primary" href="' + esc(C.detailsURL(e)) + '">Details</a>' +
          '<a class="btn" href="' + esc(gcalURL(e)) + '" target="_blank" rel="noopener">Add to calendar</a></div></div>';
      }).join("");
      mk.bindPopup(pop, { maxWidth: 300, maxHeight: 320 });
      cluster.addLayer(mk);
      evs.forEach(function (e) { markerByEvent[e._i] = mk; });
      bounds.push([evs[0].lat, evs[0].lng]);
    });
    map.addLayer(cluster);
    var note = document.getElementById("map-note");
    note.textContent = noPin ? plural(noPin, "camp in this selection has", "camps in this selection have") +
      " no verified venue location, so " + (noPin === 1 ? "it isn't" : "they aren't") + " on the map. You'll find " + (noPin === 1 ? "it" : "them") + " in the List view." : "";
    if (focusIdx != null && markerByEvent[focusIdx]) {
      var m = markerByEvent[focusIdx];
      cluster.zoomToShowLayer(m, function () { m.openPopup(); });
    } else if (bounds.length) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 12 });
    }
  }

  // ---------- render ----------
  // The server renders the heading, tagline, title and breadcrumb for the page's own view; keep them in step
  // when the view switch changes the view without a reload.
  var COPY = null;
  try { COPY = JSON.parse(document.querySelector(".hero[data-copy]").getAttribute("data-copy")); } catch (e) { COPY = null; }
  function syncCopy() {
    var c = COPY && COPY[state.view];
    if (!c) return;
    var h1 = document.querySelector(".hero-title");
    if (h1) { h1.textContent = c.h1[0]; var em = document.createElement("em"); em.textContent = c.h1[1]; h1.appendChild(em); }
    var tag = document.querySelector(".hero .tagline");
    if (tag) tag.textContent = c.tagline;
    document.title = c.title;
    var crumbs = document.querySelector("#results .crumbs");
    if (crumbs) {
      crumbs.hidden = state.view === "list";
      var last = crumbs.querySelector("[aria-current]");
      if (last) last.textContent = c.name;
    }
    var soon = document.querySelector(".soon");
    if (soon) soon.hidden = state.view !== "list";
    var sort = document.querySelector(".sort");
    if (sort) sort.hidden = state.view !== "list";
  }

  var pendingFocus = null;
  function render() {
    var list = filtered();
    renderHeader();
    renderFilters();
    renderHeading(list);
    document.querySelectorAll(".seg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.view === state.view)); });
    // top menu: Camps / Calendar / Map follow the current view
    document.querySelectorAll(".menu [data-nav]").forEach(function (a) {
      if (!/^(list|calendar|map)$/.test(a.dataset.nav)) return;
      if (a.dataset.nav === state.view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    ["list", "calendar", "map"].forEach(function (v) { document.getElementById("view-" + v).hidden = v !== state.view; });
    syncCopy();
    if (state.view === "list") renderList(list);
    if (state.view === "calendar") renderCalendar(list);
    if (state.view === "map") {
      if (window.L) renderMap(list, pendingFocus);
      else window.addEventListener("load", function () { renderMap(filtered(), pendingFocus); }, { once: true });
      pendingFocus = null;
    }
    // keep a selected chip visible inside the scrolling quick-filter row
    var row = document.getElementById("quick"), on = row.querySelector('[aria-pressed="true"]');
    if (on) {
      var l = on.offsetLeft - row.offsetLeft, r = l + on.offsetWidth;
      if (l < row.scrollLeft || r > row.scrollLeft + row.clientWidth) row.scrollLeft = Math.max(0, l - 16);
    }
    renderSupportSlot();
    C.showNativeShare();
    C.syncSaved();
    document.getElementById("q-clear").hidden = !state.q;
    document.getElementById("sort").value = state.sort;
    writeURL();
  }

  // ---------- events ----------
  var qInput = document.getElementById("q");
  qInput.value = state.q;
  var qTimer;
  qInput.addEventListener("input", function () {
    clearTimeout(qTimer);
    qTimer = setTimeout(function () { state.q = qInput.value.trim(); render(); }, 160);
  });
  qInput.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && qInput.value) { ev.preventDefault(); qInput.value = ""; state.q = ""; render(); }
  });
  document.getElementById("q-clear").addEventListener("click", function () {
    qInput.value = ""; state.q = ""; render(); qInput.focus();
  });

  // the bottom sheet (phones): a native modal dialog, so focus stays inside and Esc closes it
  var sheet = document.getElementById("filter-sheet");
  var sheetOpener = null;
  function openSheet(from) {
    sheetOpener = from;
    if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", "");
    document.documentElement.classList.add("sheet-open");
    var first = sheet.querySelector(".fp-opt, .fp-clear");
    if (first) first.focus();
  }
  function closeSheet() {
    if (sheet.close) sheet.close(); else sheet.removeAttribute("open");
  }
  sheet.addEventListener("close", function () {
    document.documentElement.classList.remove("sheet-open");
    var b = document.querySelector("#quick .quick-open");
    if (b) b.focus(); else if (sheetOpener) sheetOpener.focus();
    document.getElementById("results").scrollIntoView({ block: "start" });
  });
  // a tap on the dimmed backdrop closes the sheet
  sheet.addEventListener("click", function (ev) { if (ev.target === sheet) closeSheet(); });

  function resetFilters() {
    state.when = "all"; state.cat = ""; state.country = ""; state.city = ""; state.who = ""; state.level = "";
    state.stay = ""; state.saved = ""; state.q = ""; state.m = ""; qInput.value = "";
  }

  document.getElementById("view-list").addEventListener("click", function (ev) {
    if (!ev.target.closest("[data-more]")) return;
    var from = shown;
    shown += PAGE;
    renderList(filtered());
    var next = document.querySelectorAll("#view-list .card")[from];
    var link = next && next.querySelector(".card-title a");
    if (link) link.focus({ preventScroll: false });
  });
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("button, a");
    if (!t) return;
    if (t.dataset.view) { state.view = t.dataset.view; render(); return; }
    if (t.dataset.nav && /^(list|calendar|map)$/.test(t.dataset.nav) && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey) {
      ev.preventDefault();  // already on the list page: switch view in place
      state.view = t.dataset.nav;
      render();
      document.getElementById("results").scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (t.dataset.sheetOpen) { openSheet(t); return; }
    if (t.dataset.sheetClose) { closeSheet(); return; }
    if (t.dataset.f) {
      var f = t.dataset.f, v = t.dataset.v;
      state[f] = state[f] === v ? (f === "when" ? "all" : "") : v;
      if (f === "country") state.city = "";
      if (f === "when") { state.m = ""; calSelected = null; }
      // put focus back on the same option, in the same place (panel, sheet or quick row)
      var where = t.closest(".panel-body, #quick");
      var inSheet = !!t.closest(".sheet");
      render();
      var sel = '[data-f="' + f + '"][data-v="' + v.replace(/"/g, '\\"') + '"]';
      var back = where && where.id === "quick" ? document.querySelector("#quick " + sel)
        : document.querySelector((inSheet ? ".sheet " : ".filter-panel ") + sel);
      if (back) back.focus();
      return;
    }
    if (t.dataset.supportHide) {
      C.hideSupport();
      var hd = document.getElementById("heading");
      if (hd) hd.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.reset) {
      resetFilters();
      render();
      var fb = t.closest(".sheet") ? sheet.querySelector(".fp-opt") : document.getElementById("heading");
      if (fb) fb.focus({ preventScroll: true });
      return;
    }
    if (t.dataset.pin) {
      pendingFocus = +t.dataset.pin;
      state.view = "map";
      render();
      document.getElementById("results").scrollIntoView({ block: "start" });
      return;
    }
    if (t.dataset.cal) {
      var m0 = calMonth(filtered());
      var nm = new Date(m0.getFullYear(), m0.getMonth() + +t.dataset.cal, 1);
      state.m = nm.getFullYear() + "-" + String(nm.getMonth() + 1).padStart(2, "0");
      calSelected = null;
      render();
      var nb = document.querySelector('[data-cal="' + t.dataset.cal + '"]');
      if (nb) nb.focus();
      return;
    }
    if (t.dataset.day) {
      calSelected = t.dataset.day;
      document.querySelectorAll(".cal-day.selected").forEach(function (x) { x.classList.remove("selected"); });
      t.classList.add("selected");
      renderCalDay(filtered(), parseD(t.dataset.day));
      var cl = document.getElementById("cal-list");
      if (cl && window.matchMedia("(max-width: 720px)").matches) cl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
  document.getElementById("sort").addEventListener("change", function (ev) { state.sort = ev.target.value; render(); });

  // the hero finder: same filters, applied in place
  var finder = document.querySelector(".finder");
  if (finder) {
    var fs = finder.elements;
    fs.country.value = state.country ? slug(state.country) : "";
    fs.when.value = state.when === "all" ? "" : state.when;
    fs.who.value = state.who;
    finder.addEventListener("submit", function (ev) {
      ev.preventDefault();
      state.country = ""; state.city = "";
      EVENTS.some(function (e) { if (e.country && slug(e.country) === fs.country.value) { state.country = e.country; return true; } });
      state.when = fs.when.value || "all"; state.m = "";
      state.who = fs.who.value;
      state.view = "list";
      render();
      document.getElementById("results").scrollIntoView({ behavior: "smooth", block: "start" });
      document.getElementById("heading").focus({ preventScroll: true });
    });
  }

  // saving or removing a camp changes the shortlist counts (and the list, when it is showing saved camps)
  document.addEventListener("ttc:saved", function () {
    if (state.saved && state.view === "list") render(); else renderFilters();
  });

  // the floating Filters button shows only while the quick-filter row is out of sight
  var fabBtn = document.getElementById("fab-filters");
  if (fabBtn && "IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { fabBtn.hidden = en[0].isIntersecting; }).observe(document.getElementById("quick"));
  }

  var lastPhone = window.matchMedia("(max-width: 720px)").matches;
  window.addEventListener("resize", function () {
    var p = window.matchMedia("(max-width: 720px)").matches;
    if (p !== lastPhone) { lastPhone = p; if (state.view === "calendar") render(); }
    if (!window.matchMedia("(max-width: 900px)").matches && sheet.open) closeSheet();
  });

  render();
})();
