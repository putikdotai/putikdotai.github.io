/* putik.ai blog — progressive enhancement only. Every article, category and link works
   without JavaScript; this adds in-page filtering, search, reading progress, the table of
   contents highlight, copy buttons and native sharing. */
(function () {
  "use strict";
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- Landing: category filters + search ---------- */
  var blog = $("[data-blog]");
  var grid = $("[data-grid]");
  if (blog && grid) {
    var cards = $$(".post-card", blog);
    var featured = $(".blog-featured");
    var emptyBox = $("[data-empty]");
    var results = $("[data-results]");
    var input = $("[data-search]");
    var chips = $$(".filter-chip[data-filter]");
    var state = { cat: "all", q: "" };
    var index = null, loading = null;

    function loadIndex() {
      if (index || loading) return loading;
      loading = fetch(blog.getAttribute("data-search-url") || "/blog/search.json").then(function (r) { return r.json(); })
        .then(function (data) { index = {}; data.forEach(function (d) { index[d.url] = d.text; }); apply(); })
        .catch(function () { index = {}; });
      return loading;
    }
    function words(q) { return q.toLowerCase().split(/\s+/).filter(Boolean); }
    function matches(card, ws) {
      if (!ws.length) return true;
      var hay = card.getAttribute("data-search") + " " + ((index && index[$(".post-card-link", card).getAttribute("href")]) || "");
      return ws.every(function (w) { return hay.indexOf(w) !== -1; });
    }
    function balance() {
      var vis = $$(".post-card", grid).filter(function (c) { return !c.hidden; }), n = vis.length;
      $$(".post-card", grid).forEach(function (c) { c.classList.remove("l3-full", "l3-half", "l2-full"); });
      if (!n) return;
      if (n % 3 === 1) vis[n - 1].classList.add("l3-full");
      if (n % 3 === 2) { vis[n - 1].classList.add("l3-half"); vis[n - 2].classList.add("l3-half"); }
      if (n % 2 === 1) vis[n - 1].classList.add("l2-full");
    }
    function apply() {
      var ws = words(state.q), shown = 0;
      cards.forEach(function (c) {
        var ok = (state.cat === "all" || c.getAttribute("data-category") === state.cat) && matches(c, ws);
        c.hidden = !ok;
        if (ok) shown++;
      });
      // the featured card stays on top; when filtering it moves into the results
      var filtering = state.cat !== "all" || ws.length;
      if (featured) featured.hidden = !!filtering;
      var feat = featured && $(".post-card", featured);
      if (feat) {
        if (filtering && feat.parentNode !== grid) { grid.insertBefore(feat, grid.firstChild); feat.classList.remove("post-card--featured"); }
        if (!filtering && feat.parentNode === grid) { featured.appendChild(feat); feat.classList.add("post-card--featured"); }
      }
      balance();
      emptyBox.innerHTML = "";
      emptyBox.hidden = shown > 0;
      if (!shown) {
        var tpl = $('template[data-empty-for="' + (ws.length ? "search" : state.cat) + '"]');
        if (tpl) emptyBox.appendChild(tpl.content.cloneNode(true));
      }
      if (results) results.textContent = filtering ? shown + (shown === 1 ? " article" : " articles") : "";
      chips.forEach(function (ch) { ch.setAttribute("aria-pressed", ch.getAttribute("data-filter") === state.cat ? "true" : "false"); ch.removeAttribute("aria-current"); });
      var url = new URL(location.href);
      url.searchParams.delete("q"); url.searchParams.delete("category");
      if (state.q) url.searchParams.set("q", state.q);
      if (state.cat !== "all") url.searchParams.set("category", state.cat);
      try { history.replaceState(null, "", url.pathname + url.search + url.hash); } catch (e) {}
    }
    // only the landing page filters in place; category pages keep their real links
    if (!blog.hasAttribute("data-category-page")) {
      chips.forEach(function (ch) {
        ch.addEventListener("click", function (e) {
          e.preventDefault();
          state.cat = ch.getAttribute("data-filter");
          apply();
        });
      });
      blog.addEventListener("click", function (e) {
        var t = e.target.closest("[data-filter='all'], [data-clear-search]");
        if (!t) return;
        e.preventDefault();
        state.cat = "all"; state.q = ""; if (input) input.value = "";
        apply();
      });
      var params = new URLSearchParams(location.search);
      if (params.get("category")) state.cat = params.get("category");
      if (params.get("q")) { state.q = params.get("q"); if (input) input.value = state.q; loadIndex(); }
      if (state.cat !== "all" || state.q) apply();
    }
    if (input) {
      var form = input.form, timer;
      input.addEventListener("focus", loadIndex, { once: true });
      input.addEventListener("input", function () {
        clearTimeout(timer);
        timer = setTimeout(function () { state.q = input.value.trim(); apply(); }, 120);
      });
      if (form) form.addEventListener("submit", function (e) {
        if (!blog.hasAttribute("data-category-page")) { e.preventDefault(); state.q = input.value.trim(); apply(); }
      });
    }
  }

  /* ---------- Article: progress, table of contents, copy, share ---------- */
  var post = $("[data-post]");
  if (post) {
    var bar = $(".read-progress");
    var body = $(".post-body", post);
    var ticking = false;
    function progress() {
      ticking = false;
      var r = body.getBoundingClientRect();
      var total = r.height - window.innerHeight * 0.6;
      var p = Math.min(1, Math.max(0, (-r.top + window.innerHeight * 0.2) / (total > 0 ? total : 1)));
      bar.style.setProperty("--p", p.toFixed(4));
    }
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(progress); } }, { passive: true });
    window.addEventListener("resize", progress);
    progress();

    var tocLinks = $$(".toc a");
    var heads = tocLinks.map(function (a) { return document.getElementById(a.getAttribute("href").slice(1)); });
    function tocSync() {
      var line = window.innerHeight * 0.3, idx = -1;
      heads.forEach(function (h, i) { if (h && h.getBoundingClientRect().top < line) idx = i; });
      tocLinks.forEach(function (a, i) { if (i === idx) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    }
    if (tocLinks.length) {
      window.addEventListener("scroll", function () { requestAnimationFrame(tocSync); }, { passive: true });
      tocSync();
    }

    function copy(text, btn, label) {
      var done = function () {
        btn.classList.add("is-done");
        var span = $("span", btn) || btn, old = span.textContent;
        span.textContent = label;
        setTimeout(function () { span.textContent = old; btn.classList.remove("is-done"); }, 1800);
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () {});
      else {
        var ta = document.createElement("textarea");
        ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
        document.body.appendChild(ta); ta.select();
        try { document.execCommand("copy"); done(); } catch (e) {}
        ta.remove();
      }
    }
    $$("[data-copy-link]").forEach(function (b) {
      b.addEventListener("click", function () { copy(b.getAttribute("data-copy-link"), b, "Link copied"); });
    });
    $$(".code-block").forEach(function (block) {
      var btn = $(".code-copy", block);
      if (!btn) return;
      btn.hidden = false;
      btn.addEventListener("click", function () { copy($("code", block).textContent, btn, "Copied"); });
    });
    var native = $("[data-native-share]");
    if (native && navigator.share) {
      native.hidden = false;
      native.addEventListener("click", function () {
        navigator.share({ title: native.getAttribute("data-title"), url: native.getAttribute("data-url") }).catch(function () {});
      });
    }
  }
})();
