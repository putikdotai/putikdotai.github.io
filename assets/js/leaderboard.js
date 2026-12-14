/* putik.ai — global leaderboards for the games (API: api.putik.ai, repository putik-games-api).
   games.js loads this file only on a game page that has a leaderboard section, and forwards
   the 'putik:run' events each game sends when a run starts and ends.

   No accounts: a nickname gets a random #1234 tag, and this browser keeps a private key
   (localStorage "putik.player.v1") so it can submit scores, rename or remove them later.
   Without a nickname nothing is sent except a request to start a run. */
(function () {
  "use strict";
  var section = document.querySelector("[data-leaderboard]");
  if (!section || window.PutikLeaderboard) return;
  var cfg;
  try { cfg = JSON.parse(section.getAttribute("data-leaderboard")); } catch (e) { return; }
  var API = cfg.api;
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { // local testing: ?lbapi=http://127.0.0.1:8787
    var override = new URLSearchParams(location.search).get("lbapi");
    if (override) API = override.replace(/\/+$/, "");
  }
  var KEY = "putik.player.v1";
  var body = section.querySelector("[data-lb-body]");
  var boards = cfg.boards || [];
  var byId = {};
  boards.forEach(function (b) { byId[b.id] = b; });
  var state = { board: boards[0] && boards[0].id, period: "all", data: null, error: null, seq: 0 };
  var runs = {};        // board -> Promise of a run token, from the latest 'start'
  var unsaved = null;   // the latest finished run of a player with no nickname yet
  var remote = null;    // Promise of /v1/config (Turnstile site key)
  var quiet = false;    // the player dismissed the nickname prompt on this visit

  /* Helpers ------------------------------------------------------------------ */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmt(v, board) {
    var b = byId[board] || {};
    var n = Math.round(Number(v) || 0).toLocaleString("en-US");
    return b.format === "currency" ? "$" + n : n;
  }
  function player() {
    try { var p = JSON.parse(localStorage.getItem(KEY)); return p && p.id && p.secret ? p : null; } catch (e) { return null; }
  }
  function savePlayer(p) {
    try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch (e) { /* private mode: lasts this visit */ }
    memo = p;
  }
  var memo = player();
  function me() { return player() || memo; }
  function api(method, path, data, auth) {
    var headers = {};
    if (data) headers["Content-Type"] = "application/json";
    var p = me();
    if (auth && p) headers.Authorization = "Bearer " + p.id + "." + p.secret;
    return fetch(API + path, { method: method, headers: headers, body: data ? JSON.stringify(data) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (r.ok) return j;
          var err = new Error(j.error || "The leaderboard isn’t reachable right now.");
          err.status = r.status; err.code = j.code;
          if (r.status === 401 && auth && j.code === "bad_player") savePlayer(null); // removed elsewhere
          throw err;
        });
      }, function () { throw new Error("The leaderboard isn’t reachable right now."); });
  }
  function config() {
    if (!remote) remote = api("GET", "/v1/config").catch(function (e) { remote = null; throw e; });
    return remote;
  }
  function isDaily(board) { return /^daily/.test(board); }

  /* The panel ------------------------------------------------------------------ */
  var PERIODS = [["all", "All time"], ["week", "This week"], ["today", "Today"]];

  function load() {
    var seq = ++state.seq;
    var period = isDaily(state.board) ? "today" : state.period;
    return api("GET", "/v1/boards/" + cfg.game + "/" + state.board + "?period=" + period + "&limit=10", null, true)
      .then(function (d) { if (seq === state.seq) { state.data = d; state.error = null; render(); } },
            function (e) { if (seq === state.seq) { state.data = null; state.error = e.message; render(); } });
  }

  function rowsFor(d) {
    var p = me(), mine = p ? p.id.slice(0, 6) : null;
    var rows = d.entries.slice(0, 10);
    // The top list is cached for a few seconds, your own rank is not: put your fresh row in place.
    if (d.me && d.me.rank) {
      var you = { rank: d.me.rank, name: d.me.player.name, tag: d.me.player.tag, score: d.me.score, pid: mine };
      rows = rows.filter(function (r) { return r.pid !== mine; });
      if (d.me.rank <= 10) {
        rows.splice(Math.min(d.me.rank - 1, rows.length), 0, you);
        rows = rows.slice(0, 10).map(function (r, i) { return Object.assign({}, r, { rank: i + 1 }); });
      } else {
        rows = rows.slice(0, 10).concat([null, you]);
      }
    }
    return rows.map(function (r) { return r && Object.assign({}, r, { isMe: !!mine && r.pid === mine }); });
  }

  function render() {
    var p = me();
    var html = '<div class="lb-controls">';
    if (boards.length > 1) {
      html += '<div class="lb-tabs" role="group" aria-label="Board">' + boards.map(function (b) {
        return '<button type="button" class="lb-tab" data-lb-board="' + esc(b.id) + '" aria-pressed="' + (b.id === state.board) + '">' + esc(b.label) + "</button>";
      }).join("") + "</div>";
    }
    if (isDaily(state.board)) {
      html += '<p class="lb-period-note">Today’s run, same for everyone. Resets at 00:00 UTC.</p>';
    } else {
      html += '<div class="lb-tabs lb-tabs--period" role="group" aria-label="Period">' + PERIODS.map(function (x) {
        return '<button type="button" class="lb-tab" data-lb-period="' + x[0] + '" aria-pressed="' + (x[0] === state.period) + '">' + x[1] + "</button>";
      }).join("") + "</div>";
    }
    html += "</div>";

    var d = state.data;
    if (state.error) html += '<p class="lb-empty">' + esc(state.error) + ' <button type="button" class="lb-link" data-lb-act="retry">Try again</button></p>';
    else if (!d) html += '<p class="lb-empty">Loading the leaderboard…</p>';
    else {
      var rows = rowsFor(d);
      if (!rows.length) html += '<p class="lb-empty">No scores here yet. Yours could be the first.</p>';
      else {
        html += '<ol class="lb-list">' + rows.map(function (r) {
          if (!r) return '<li class="lb-row lb-gap" aria-hidden="true"><span>⋯</span></li>';
          var medal = r.rank <= 3 ? " lb-row--" + r.rank : "";
          return '<li class="lb-row' + medal + (r.isMe ? " is-me" : "") + '" value="' + r.rank + '"><span class="lb-rank">' + r.rank + '</span><span class="lb-name"><bdi>' + esc(r.name) + '</bdi> <span class="lb-tag">#' + esc(r.tag) + "</span>" + (r.isMe ? ' <span class="lb-you-badge">You</span>' : "") + '</span><span class="lb-score">' + fmt(r.score, state.board) + "</span></li>";
        }).join("") + "</ol>";
        if (d.total > 10) html += '<p class="lb-count">' + d.total.toLocaleString("en-US") + " players on this board</p>";
      }
    }

    html += '<div class="lb-you">';
    if (p) {
      html += '<p>Playing as <b><bdi>' + esc(p.name) + '</bdi> <span class="lb-tag">#' + esc(p.tag) + "</span></b>" +
        (d && d.me && d.me.rank ? ". Your rank here: <b>#" + d.me.rank + "</b>, best " + fmt(d.me.score, state.board) + "." : d && d.me && d.me.held ? "." : d ? ". No score on this board yet." : ".") +
        (d && d.me && d.me.held ? " <span class=\"lb-held\">Your " + fmt(d.me.held, state.board) + " is a new record and is waiting for review. It will appear here once it’s approved.</span>" : "") + "</p>" +
        '<div class="lb-you-actions"><button type="button" class="lb-link" data-lb-act="rename">Change name</button><button type="button" class="lb-link lb-link--quiet" data-lb-act="remove">Remove my scores</button></div>';
    } else {
      html += "<p>" + (unsaved ? "Your last score (" + fmt(unsaved.score, unsaved.board) + ") is only in this browser." : "Your scores stay in this browser until you add a nickname.") + "</p>" +
        '<div class="lb-you-actions"><button type="button" class="btn btn--primary lb-join" data-lb-act="join">' + (unsaved ? "Save it with a nickname" : "Add a nickname") + "</button></div>";
    }
    html += "</div>";
    body.innerHTML = html;
  }

  body.addEventListener("click", function (e) {
    var t = e.target.closest("button");
    if (!t) return;
    if (t.hasAttribute("data-lb-board")) { state.board = t.getAttribute("data-lb-board"); state.data = null; render(); load(); }
    else if (t.hasAttribute("data-lb-period")) { state.period = t.getAttribute("data-lb-period"); state.data = null; render(); load(); }
    else {
      var act = t.getAttribute("data-lb-act");
      if (act === "retry") { state.error = null; render(); load(); }
      if (act === "join") openJoin();
      if (act === "rename") openRename();
      if (act === "remove") openRemove();
    }
  });

  /* Dialogs --------------------------------------------------------------------- */
  var dialog = null;
  function openDialog(html, onSubmit, onReady) {
    if (dialog) dialog.remove();
    dialog = document.createElement("dialog");
    dialog.className = "lb-dialog";
    dialog.setAttribute("aria-labelledby", "lb-dialog-title");
    dialog.innerHTML = '<form class="lb-dialog-form" novalidate>' + html + '<p class="lb-error" role="alert"></p></form>';
    document.body.appendChild(dialog);
    var form = dialog.querySelector("form");
    var errorEl = dialog.querySelector(".lb-error");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var btn = form.querySelector("[type=submit]");
      errorEl.textContent = "";
      btn.disabled = true;
      new Promise(function (resolve) { resolve(onSubmit(form)); }).then(function (ok) { if (ok !== false) close(); }, function (err) {
        errorEl.textContent = err.message;
        if (form._afterError) form._afterError();
      }).then(function () { btn.disabled = false; });
    });
    dialog.addEventListener("click", function (e) {
      if (e.target === dialog || (e.target.closest && e.target.closest("[data-lb-close]"))) close();
    });
    dialog.addEventListener("close", function () { if (dialog && !dialog.open) { var d = dialog; dialog = null; d.remove(); } });
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    if (onReady) onReady(form);
    var first = form.querySelector("input");
    if (first) first.focus();
    function close() { if (dialog) { if (dialog.close) dialog.close(); else { dialog.remove(); dialog = null; } } }
  }

  function nameField(value) {
    return '<label class="lb-label" for="lb-nick">Nickname</label>' +
      '<input class="lb-input" id="lb-nick" name="nick" maxlength="16" autocomplete="nickname" autocapitalize="words" spellcheck="false" required value="' + esc(value || "") + '">' +
      '<p class="lb-hint">2 to 16 letters, numbers or spaces. You get a number tag like #1234, so two people can share a name.</p>';
  }

  function openJoin() {
    var u = unsaved;
    var widget = null, token = null;
    openDialog(
      '<h2 id="lb-dialog-title">Join the leaderboard</h2>' +
      (u ? '<p class="lb-dialog-score">' + esc(cfg.title) + (boards.length > 1 ? " · " + esc((byId[u.board] || {}).label || "") : "") + " · <b>" + fmt(u.score, u.board) + "</b></p>" : "") +
      nameField("") +
      '<div class="lb-turnstile"></div>' +
      '<p class="lb-privacy">Your nickname and score will be public. No email needed.</p>' +
      '<div class="lb-actions"><button type="button" class="btn" data-lb-close>Not now</button><button type="submit" class="btn btn--primary">Save</button></div>',
      function (form) {
        var name = form.nick.value.trim();
        if (name.length < 2) throw new Error("Please use at least 2 characters.");
        return config().then(function (c) {
          if (c.turnstileSiteKey && !token) throw new Error("Please complete the quick check above.");
          return api("POST", "/v1/players", { name: name, turnstile: token || undefined });
        }).then(function (r) {
          savePlayer({ id: r.player.id, secret: r.secret, name: r.player.name, tag: r.player.tag });
          if (unsaved) { var x = unsaved; unsaved = null; return submit(x); }
          render(); load();
        });
      },
      function (form) {
        form._afterError = function () { token = null; if (widget != null && window.turnstile) window.turnstile.reset(widget); };
        config().then(function (c) {
          if (!c.turnstileSiteKey) return;
          return loadTurnstile().then(function (ts) {
            var box = form.querySelector(".lb-turnstile");
            if (!box || !box.isConnected) return;
            widget = ts.render(box, {
              sitekey: c.turnstileSiteKey, theme: document.documentElement.getAttribute("data-theme") || "auto", size: "flexible", action: "join",
              callback: function (t) { token = t; },
              "expired-callback": function () { token = null; },
              "error-callback": function () { token = null; }
            });
          });
        }).catch(function () { /* shown on submit */ });
      }
    );
  }

  var tsPromise = null;
  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!tsPromise) tsPromise = new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = function () { resolve(window.turnstile); };
      s.onerror = function () { tsPromise = null; reject(new Error("The quick check couldn’t load. Please try again.")); };
      document.head.appendChild(s);
    });
    return tsPromise;
  }

  function openRename() {
    var p = me();
    if (!p) return;
    openDialog(
      '<h2 id="lb-dialog-title">Change your nickname</h2>' + nameField(p.name) +
      '<p class="lb-privacy">Your new name shows on every board straight away. Your scores stay.</p>' +
      '<div class="lb-actions"><button type="button" class="btn" data-lb-close>Cancel</button><button type="submit" class="btn btn--primary">Save</button></div>',
      function (form) {
        var name = form.nick.value.trim();
        if (name.length < 2) throw new Error("Please use at least 2 characters.");
        return api("PATCH", "/v1/players/me", { name: name }, true).then(function (r) {
          savePlayer(Object.assign({}, me(), { name: r.player.name, tag: r.player.tag }));
          render(); load();
        });
      }
    );
  }

  function openRemove() {
    if (!me()) return;
    openDialog(
      '<h2 id="lb-dialog-title">Remove your scores?</h2>' +
      "<p>This deletes your nickname and every score you’ve saved, on all putik.ai games. Personal bests kept in this browser stay. It can’t be undone.</p>" +
      '<div class="lb-actions"><button type="button" class="btn" data-lb-close>Cancel</button><button type="submit" class="btn btn--primary lb-danger">Remove my scores</button></div>',
      function () {
        return api("DELETE", "/v1/players/me", null, true).then(function () {
          savePlayer(null);
          toast("Your nickname and scores were removed.");
          render(); load();
        }, function (e) {
          if (e.status === 401) { savePlayer(null); render(); load(); return; }
          throw e;
        });
      }
    );
  }

  /* After a run: a small bar at the bottom of the screen ---------------------- */
  var bar = null, barTimer = 0;
  function toast(html, opts) {
    opts = opts || {};
    if (!bar) {
      bar = document.createElement("div");
      bar.className = "lb-toast";
      bar.setAttribute("role", "status");
      document.body.appendChild(bar);
      bar.addEventListener("click", function (e) {
        var t = e.target.closest("button");
        if (!t) return;
        var act = t.getAttribute("data-lb-act");
        if (act === "join") { hideToast(); openJoin(); }
        if (act === "show") { hideToast(); section.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); }
        if (act === "dismiss") { if (bar.classList.contains("is-prompt")) quiet = true; hideToast(); }
      });
    }
    clearTimeout(barTimer);
    bar.classList.toggle("is-prompt", !!opts.prompt);
    bar.innerHTML = '<p class="lb-toast-text">' + html + '</p><div class="lb-toast-actions">' + (opts.actions || "") +
      '<button type="button" class="lb-toast-x" data-lb-act="dismiss" aria-label="Dismiss"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>';
    bar.hidden = false;
    requestAnimationFrame(function () { if (bar) bar.classList.add("is-on"); });
    if (opts.stay !== true) barTimer = setTimeout(hideToast, opts.ms || 7000);
  }
  function hideToast() {
    clearTimeout(barTimer);
    if (!bar) return;
    bar.classList.remove("is-on");
    barTimer = setTimeout(function () { if (bar) bar.hidden = true; }, 250);
  }
  var SEE = '<button type="button" class="lb-toast-btn" data-lb-act="show">See leaderboard</button>';

  function rankLine(r) {
    var parts = [];
    if (r.ranks.all) parts.push("#" + r.ranks.all.rank + " all time");
    if (r.ranks.week) parts.push("#" + r.ranks.week.rank + " this week");
    if (r.ranks.today) parts.push("#" + r.ranks.today.rank + " today");
    return parts.join(" · ");
  }

  function submit(run) {
    toast("Saving your score…", { stay: true });
    return api("POST", "/v1/runs/submit", { token: run.token, score: run.score, stats: run.stats || undefined }, true).then(function (r) {
      if (r.player) savePlayer(Object.assign({}, me(), { name: r.player.name, tag: r.player.tag }));
      if (r.status === "ok") {
        var line = rankLine(r);
        toast((r.improved ? "<b>New best on the leaderboard.</b> " : "<b>Score saved.</b> Your best stays: ") + esc(line) + ".", { actions: SEE });
      } else {
        // held for review: keep the message up until the player closes it
        toast(r.status === "held" ? "<b>" + fmt(run.score, run.board) + " saved for review.</b> " + esc(r.message || "") : esc(r.message || "Score saved."), { actions: SEE, stay: r.status === "held", ms: 9000 });
      }
      if (state.board !== run.board) { state.board = run.board; state.data = null; }
      load();
    }, function (e) {
      if (e.status === 401) { unsaved = run; render(); prompt(run); return; }
      toast(esc(e.code === "implausible" ? "This score couldn’t be added to the leaderboard." : e.message), { ms: 8000 });
    });
  }

  function prompt(run) {
    if (quiet) { render(); return; }
    toast("<b>" + fmt(run.score, run.board) + "</b> Put it on the leaderboard?", {
      prompt: true, stay: true,
      actions: '<button type="button" class="lb-toast-btn lb-toast-btn--primary" data-lb-act="join">Add nickname</button>'
    });
  }

  /* Runs from the games --------------------------------------------------------- */
  function run(detail) {
    if (!detail || !byId[detail.board]) return;
    if (detail.phase === "start") {
      if (bar && bar.classList.contains("is-prompt")) hideToast();
      runs[detail.board] = api("POST", "/v1/runs", { game: cfg.game, board: detail.board }).then(function (r) { return r.token; }, function () { return null; });
      return;
    }
    if (detail.phase !== "end") return;
    var pending = runs[detail.board];
    delete runs[detail.board];
    var score = Math.round(Number(detail.score) || 0);
    if (!pending || score <= 0) return;
    pending.then(function (token) {
      if (!token) return;
      var r = { board: detail.board, token: token, score: score, stats: detail.stats || null };
      if (me()) { submit(r); return; }
      unsaved = r;
      if (state.board !== r.board) { state.board = r.board; state.data = null; load(); }
      render();
      prompt(r);
    });
  }

  window.PutikLeaderboard = { run: run };
  render();
  load();
  (window.PutikLeaderboardQueue || []).splice(0).forEach(run);
})();
