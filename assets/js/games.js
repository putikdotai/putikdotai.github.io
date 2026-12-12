/* putik.ai — Games section.
   1. Personal bests on game cards (read from each game's own localStorage key).
   2. "New" badge for games published in the last 30 days.
   3. Lazy mounting of a game on its page, from the entry described in games/games.json:
        type "script": load the game's styles and scripts, then call its mount function.
                       With isolate "shadow" the game renders inside a shadow root, so
                       site styles and game styles never touch each other.
        type "iframe": embed a self-contained game page (any size, any technology).
   4. Page-level "Share game".
   5. Global leaderboard (assets/js/leaderboard.js), on pages built with one.
   6. "Share your result" sheet with an Instagram Story image (assets/js/share/), and
      privacy-safe share and referral counts (daily totals at api.putik.ai, nothing per visitor). */
(function () {
  "use strict";

  /* 1. Personal bests --------------------------------------------------- */
  function readPath(key, path) {
    try {
      var value = JSON.parse(localStorage.getItem(key));
      return String(path || "").split(".").filter(Boolean).reduce(function (o, k) { return o == null ? o : o[k]; }, value);
    } catch (e) { return null; }
  }
  function formatScore(v, format) {
    if (typeof v !== "number" || !isFinite(v) || v <= 0) return null;
    if (format === "currency") return "$" + Math.round(v).toLocaleString("en-US");
    if (format === "seconds") return v.toFixed(1) + "s";
    if (format === "percent") return Math.round(v * 100) + "%";
    return Math.round(v).toLocaleString("en-US");
  }
  document.querySelectorAll("[data-best-key]").forEach(function (el) {
    var text = formatScore(readPath(el.getAttribute("data-best-key"), el.getAttribute("data-best-path")), el.getAttribute("data-best-format"));
    if (!text) return;
    var label = document.createElement("span");
    label.textContent = el.getAttribute("data-best-label") || "Your best";
    var b = document.createElement("b");
    b.textContent = text;
    el.replaceChildren(label, b);
    el.hidden = false;
  });

  /* 2. New badge ----------------------------------------------------------- */
  var now = Date.now();
  document.querySelectorAll(".game-card[data-published]").forEach(function (card) {
    var p = card.getAttribute("data-published").split("-").map(Number);
    var t = new Date(p[0], (p[1] || 1) - 1, p[2] || 1).getTime();
    var badge = card.querySelector(".game-card-new");
    if (badge && now >= t && now - t < 30 * 864e5) badge.hidden = false;
  });

  /* 3. Game mounting --------------------------------------------------------- */
  var scripts = {};
  function loadScript(src) {
    if (!scripts[src]) {
      scripts[src] = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = src; s.async = false;
        s.onload = resolve;
        s.onerror = function () { reject(new Error("Could not load " + src)); };
        document.head.appendChild(s);
      });
    }
    return scripts[src];
  }
  function loadStyle(href, parent) {
    return new Promise(function (resolve) {
      var l = document.createElement("link");
      l.rel = "stylesheet"; l.href = href;
      l.onload = resolve; l.onerror = resolve;
      parent.appendChild(l);
    });
  }
  function resolvePath(path) {
    var parts = String(path).split("."), owner = window, fn = window;
    for (var i = 0; i < parts.length; i++) { owner = fn; fn = fn ? fn[parts[i]] : undefined; }
    return typeof fn === "function" ? { fn: fn, owner: owner } : null;
  }

  function mount(stage) {
    var status = stage.querySelector("[data-game-status]");
    var title = stage.getAttribute("data-game-title") || "This game";
    function fail(msg) {
      if (!status) return;
      status.textContent = msg || title + " could not load. Please refresh the page to try again.";
      status.classList.add("is-error");
    }
    var entry;
    try { entry = JSON.parse(stage.getAttribute("data-entry")); } catch (e) { fail(); return; }

    if (entry.type === "iframe") {
      var frame = document.createElement("iframe");
      frame.className = "game-frame";
      frame.src = entry.src;
      frame.title = title;
      frame.allow = "autoplay; fullscreen";
      if (entry.aspectRatio) frame.style.aspectRatio = entry.aspectRatio;
      frame.style.height = entry.height || (entry.aspectRatio ? "auto" : "80vh");
      frame.addEventListener("load", function () { if (status) status.remove(); stage.style.minHeight = ""; });
      stage.appendChild(frame);
      return;
    }

    if (entry.fonts && !document.querySelector('link[data-game-fonts="' + entry.fonts + '"]')) {
      var f = document.createElement("link");
      f.rel = "stylesheet"; f.href = entry.fonts; f.setAttribute("data-game-fonts", entry.fonts);
      document.head.appendChild(f);
    }
    var host = document.createElement("div");
    host.className = "game-host";
    stage.appendChild(host);
    var root = entry.isolate === "shadow" && host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
    var container = document.createElement("div");
    // Tells a game that scores go to the site's global leaderboard (so it can hide its own local one).
    if (document.querySelector("[data-leaderboard]")) container.setAttribute("data-global-leaderboard", "");
    // Tells a game where "All games" on its results screen should lead.
    container.setAttribute("data-games-url", "/games/");
    // Tells a game that its Share button can open the site's share sheet (a 'putik:share' event).
    container.setAttribute("data-share-sheet", "");

    Promise.all((entry.styles || []).map(function (href) { return loadStyle(href, entry.isolate === "shadow" ? root : document.head); }))
      .then(function () { return (entry.scripts || []).reduce(function (p, src) { return p.then(function () { return loadScript(src); }); }, Promise.resolve()); })
      .then(function () {
        var target = resolvePath(entry.mount);
        if (!target) throw new Error("Mount function " + entry.mount + " not found");
        root.appendChild(container);
        target.fn.call(target.owner, container);
        if (entry.scrollIntoViewOn) alignOnStart(stage, host, entry.scrollIntoViewOn);
        if (status) status.remove();
        stage.style.minHeight = "";
      })
      .catch(function () { host.remove(); fail(); });
  }

  // When the player starts (or restarts) a game, bring the whole game into view just
  // under the sticky header, so nothing is below the fold on a phone. The selector comes
  // from the registry, so the site never needs to know a game's internals.
  function alignOnStart(stage, host, selector) {
    host.addEventListener("click", function (e) {
      var path = e.composedPath ? e.composedPath() : [e.target];
      var hit = path.some(function (n) { return n && n.matches && n.matches(selector); });
      if (!hit) return;
      requestAnimationFrame(function () {
        var header = document.querySelector(".site-header");
        var offset = header ? header.getBoundingClientRect().height : 0;
        var top = stage.getBoundingClientRect().top;
        if (Math.abs(top - offset) < 24) return;
        var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: window.scrollY + top - offset, behavior: reduce ? "auto" : "smooth" });
      });
    });
  }

  // Load a game only when its stage is about to be seen.
  document.querySelectorAll("[data-game-mount]").forEach(function (stage) {
    if (!("IntersectionObserver" in window)) { mount(stage); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { io.disconnect(); mount(stage); } });
    }, { rootMargin: "400px 0px" });
    io.observe(stage);
  });

  /* 5. Global leaderboard ------------------------------------------------------
     Only on a page whose build added a leaderboard section (games.json > leaderboards).
     Games announce runs with a 'putik:run' event (detail: phase 'start' | 'end', board,
     score, stats); leaderboard.js turns them into API calls. Games work the same without it. */
  var leaderboard = document.querySelector("[data-leaderboard]");
  if (leaderboard) {
    var queued = window.PutikLeaderboardQueue = [];
    document.addEventListener("putik:run", function (e) {
      if (window.PutikLeaderboard) window.PutikLeaderboard.run(e.detail); else queued.push(e.detail);
    });
    loadScript("/assets/js/leaderboard.js").catch(function () { leaderboard.hidden = true; });
  }

  /* 6. Result sharing and share counts ----------------------------------------
     Games send 'putik:share' (detail: game, results, extras) from their Share button; the sheet
     and the Story renderer load on first use. Counts are fire-and-forget daily totals per event,
     game and channel: no player id, cookie or image is sent. */
  var EVENTS_API = "https://api.putik.ai/v1/events";
  var counting = location.hostname === "putik.ai" || location.hostname === "www.putik.ai";
  window.PutikTrack = function (event, game, channel) {
    if (!counting || !event || !game) return;
    try {
      fetch(EVENTS_API, { method: "POST", mode: "cors", credentials: "omit", keepalive: true, headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ event: event, game: game, channel: channel || "none" }) }).catch(function () {});
    } catch (e) { /* counting is optional */ }
  };
  var sheetReady = null;
  document.addEventListener("putik:share", function (e) {
    var d = e.detail || {};
    if (!sheetReady) sheetReady = loadScript("/assets/js/share/story.js").then(function () { return loadScript("/assets/js/share/share.js"); });
    sheetReady.then(function () { window.PutikShare.open(d); }, function () {
      sheetReady = null;
      if (typeof d.fallback === "function") d.fallback(); // the game's own text share
    });
  });

  // A visit from a shared link (utm_campaign=game_share) is remembered for this tab only, so the
  // visitor's first game start and finish can be counted. The tracking tags are then removed from
  // the address bar, so a bookmark or a re-share starts clean.
  var stage0 = document.querySelector("[data-game-mount]");
  var slug = stage0 && (location.pathname.match(/^\/games\/([a-z0-9-]+)\/?$/) || [])[1];
  if (slug) {
    var q = new URLSearchParams(location.search), REF = "putik.ref." + slug, ref = null;
    try { ref = JSON.parse(sessionStorage.getItem(REF)); } catch (e) { ref = null; }
    if (q.get("utm_campaign") === "game_share") {
      var src = q.get("utm_source") || "other";
      var channel = /^(instagram|whatsapp|linkedin|copy_link|native_share)$/.test(src) ? src : "other";
      if (!ref) { ref = { channel: channel, started: false, ended: false }; window.PutikTrack("referral_visit", slug, channel); }
      ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach(function (k) { q.delete(k); });
      try { history.replaceState(history.state, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); } catch (e) { /* keep the address */ }
    }
    var saveRef = function () { try { sessionStorage.setItem(REF, JSON.stringify(ref)); } catch (e) { /* private mode */ } };
    if (ref) {
      saveRef();
      document.addEventListener("putik:run", function (e) {
        var phase = e.detail && e.detail.phase;
        if (phase === "start" && !ref.started) { ref.started = true; saveRef(); window.PutikTrack("referral_start", slug, ref.channel); }
        if (phase === "end" && !ref.ended) { ref.ended = true; saveRef(); window.PutikTrack("referral_end", slug, ref.channel); }
      });
    }
  }

  /* 4. Share game -------------------------------------------------------------- */
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
    return Promise.resolve(fallback());
    function fallback() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand("copy"); ta.remove(); return ok;
      } catch (e) { return false; }
    }
  }
  document.querySelectorAll("[data-share-game]").forEach(function (btn) {
    var status = btn.parentNode.querySelector(".game-share-status");
    var canonical = document.querySelector('link[rel="canonical"]');
    var url = canonical ? canonical.href : location.href.split("#")[0];
    function say(t) { if (status) status.textContent = t; }
    btn.addEventListener("click", function () {
      var data = { title: btn.getAttribute("data-share-title"), text: btn.getAttribute("data-share-text"), url: url };
      if (navigator.share) {
        navigator.share(data).then(function () { say(""); }, function (e) {
          if (e && e.name === "AbortError") return;
          copy(url).then(function (ok) { say(ok ? "Link copied. Send it to someone with fast thumbs." : url); });
        });
        return;
      }
      copy(url).then(function (ok) { say(ok ? "Link copied. Send it to someone with fast thumbs." : url); });
    });
  });
})();
