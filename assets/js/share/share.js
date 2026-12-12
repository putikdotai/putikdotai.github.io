/* putik.ai — "Share your result" sheet for every game (loaded by games.js on first use).
   A game asks for it with a 'putik:share' event: detail { game, results, extras }, where results
   is the game's own results() and extras carries what the card needs besides (personal best,
   mode name...). PutikStory (story.js) draws the 1080 × 1920 Story image from them.

   Instagram: a website cannot open Instagram's Story editor or attach a link to a Story; only
   native apps can. So the Instagram button hands the PNG to the phone's share sheet (Web Share
   API, checked with navigator.canShare first) and copies the game link in the same tap, ready
   for a Link sticker. Where files can't be shared, the player gets Save image, Copy game link
   and three short steps. Nothing is uploaded: the image is made and kept in the browser.

   Messages only claim what actually happened: "copied" after the clipboard write succeeds,
   never "posted" (putik.ai can't see what happens inside Instagram). */
(function () {
  "use strict";
  if (window.PutikShare) return;

  var BASE = "https://putik.ai/games/";
  var touch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  function track(event, game, channel) { if (window.PutikTrack) window.PutikTrack(event, game, channel); }
  function link(game, source) {
    return BASE + game + "/?utm_source=" + source + "&utm_medium=social&utm_campaign=game_share&utm_content=" + game;
  }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function copyText(text) {
    var fallback = function () {
      try {
        var ta = document.createElement("textarea");
        ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;opacity:0";
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand("copy"); ta.remove(); return ok;
      } catch (e) { return false; }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { return true; }, fallback);
    return Promise.resolve(fallback());
  }

  var ICON = {
    ig: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v3h16v-3"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/><path d="M9 9.5c.3 2 2.5 4.2 4.5 4.5l1.2-1.1 1.8.9"/></svg>',
    li: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V16M8 7.5v.01M11.5 16v-3.2a2.2 2.2 0 0 1 4.4 0V16M11.5 10.5V16"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M5 13v7h14v-7"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>'
  };

  var CSS = [
    ".psh{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-end;justify-content:center;font-family:var(--font-ui,Inter,system-ui,sans-serif);color:var(--ink,#141922)}",
    ".psh-dim{position:absolute;inset:0;background:rgba(8,10,16,.55);animation:psh-fade .2s ease}",
    ".psh-box{position:relative;width:100%;max-width:560px;max-height:92vh;max-height:92dvh;overflow:auto;background:var(--surface,#fff);border-radius:24px 24px 0 0;padding:10px 20px calc(20px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.25);animation:psh-up .26s cubic-bezier(.2,.8,.2,1)}",
    ".psh-grab{width:40px;height:5px;border-radius:3px;background:var(--line,#d5dae3);margin:0 auto 10px}",
    ".psh-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}",
    ".psh-head h2{margin:0;font:700 1.2rem/1.2 var(--font-display,Inter,system-ui,sans-serif);letter-spacing:-.01em}",
    ".psh-x{flex:none;width:40px;height:40px;border-radius:50%;border:0;background:var(--sunk,#eef0f4);color:inherit;display:grid;place-items:center;cursor:pointer}",
    ".psh-pv{display:flex;gap:14px;align-items:center;margin-bottom:14px}",
    ".psh-pv .psh-img{flex:none;width:92px;aspect-ratio:9/16;border-radius:10px;background:var(--sunk,#eef0f4);overflow:hidden;box-shadow:0 8px 18px -8px rgba(0,0,0,.45)}",
    ".psh-pv img{display:block;width:100%;height:100%;object-fit:cover;-webkit-touch-callout:default}",
    ".psh-pv p{margin:0;font-size:.9rem;line-height:1.4;color:var(--ink-2,#4a5262)}",
    ".psh-pv b{display:block;font-size:1rem;color:var(--ink,#141922);margin-bottom:2px}",
    ".psh-ig{width:100%;min-height:54px;border:0;border-radius:16px;cursor:pointer;color:#fff;font-weight:700;font-size:1rem;line-height:1.2;font-family:inherit;display:flex;align-items:center;justify-content:center;gap:10px;background:linear-gradient(100deg,#f58529,#dd2a7b 45%,#8134af 78%,#515bd4)}",
    ".psh-ig[disabled]{opacity:.6;cursor:progress}",
    ".psh-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:10px}",
    ".psh-grid>*{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:74px;padding:6px;border-radius:14px;border:1px solid var(--line,#d5dae3);background:var(--paper,#f7f8fa);color:inherit;text-decoration:none;font-weight:600;font-size:.8125rem;line-height:1.2;font-family:inherit;text-align:center;cursor:pointer}",
    ".psh-grid>*:hover{border-color:var(--line-strong,#b4bcc9)}",
    ".psh-grid svg{width:22px;height:22px}",
    ".psh-say{min-height:1.4em;margin:12px 2px 0;font-size:.875rem;font-weight:600;color:var(--ink-2,#4a5262)}",
    ".psh-say.ok{color:#1b7a45}.psh-say.err{color:#b3261e}",
    ".psh-note{margin:8px 2px 0;font-size:.8125rem;color:var(--ink-3,#5c6576);line-height:1.45}",
    ".psh-steps{list-style:none;margin:4px 0 0;padding:0;display:grid;gap:12px;counter-reset:psh}",
    ".psh-steps li{display:grid;grid-template-columns:28px 1fr;gap:10px;font-size:.95rem;line-height:1.45}",
    ".psh-steps li::before{counter-increment:psh;content:counter(psh);width:26px;height:26px;border-radius:50%;background:var(--ink,#141922);color:var(--surface,#fff);display:grid;place-items:center;font-weight:700;font-size:.8rem}",
    ".psh-btn{display:inline-flex;align-items:center;gap:8px;min-height:42px;margin-top:6px;padding:0 16px;border-radius:999px;border:1px solid var(--line,#d5dae3);background:var(--surface,#fff);color:inherit;font-weight:600;font-size:.875rem;line-height:1;font-family:inherit;text-decoration:none;cursor:pointer}",
    ".psh-btn svg{width:18px;height:18px}",
    ".psh-url{width:100%;margin-top:6px;padding:10px;border-radius:10px;border:1px solid var(--line,#d5dae3);background:var(--paper,#f7f8fa);color:inherit;font:13px/1.3 ui-monospace,monospace}",
    ".psh-back{margin-top:14px}",
    ".psh :focus-visible{outline:3px solid var(--focus,#2a4ba0);outline-offset:2px}",
    "@media (min-width:640px){.psh{align-items:center;padding:20px}.psh-box{border-radius:22px;padding:20px 24px 22px}.psh-grab{display:none}.psh-pv .psh-img{width:112px}}",
    "@keyframes psh-up{from{transform:translateY(40px);opacity:0}}@keyframes psh-fade{from{opacity:0}}",
    "@media (prefers-reduced-motion:reduce){.psh-box,.psh-dim{animation:none}}"
  ].join("\n");

  var covers = {};
  function cover(game) {
    if (!covers[game]) covers[game] = new Promise(function (res) {
      var img = new Image();
      img.onload = function () { (img.decode ? img.decode() : Promise.resolve()).then(function () { res(img); }, function () { res(img); }); };
      img.onerror = function () { res(null); };
      img.src = "/games/" + game + "/cover.webp";
    });
    return covers[game];
  }
  function makeImage(game, d) {
    return cover(game).then(function (img) {
      var cv = document.createElement("canvas");
      return window.PutikStory.render(cv, game, d, img).then(function () { return window.PutikStory.toBlob(cv); });
    });
  }

  var open = null; // the sheet on screen

  function show(req) {
    if (!window.PutikStory || !window.PutikStory.GAMES[req.game]) return false;
    if (open) open.close();
    if (!document.getElementById("psh-css")) {
      var st = document.createElement("style"); st.id = "psh-css"; st.textContent = CSS; document.head.appendChild(st);
    }
    var game = req.game;
    var d = window.PutikStory.card(game, req.results || {}, req.extras || {});
    var file = null, url = "", canFiles = false;
    var returnTo = document.activeElement;
    var prevOverflow = document.documentElement.style.overflow;

    var el = document.createElement("div");
    el.className = "psh";
    el.innerHTML = '<div class="psh-dim" data-x="close"></div><div class="psh-box" role="dialog" aria-modal="true" aria-labelledby="psh-t"></div>';
    var box = el.querySelector(".psh-box");
    document.body.appendChild(el);
    document.documentElement.style.overflow = "hidden";

    function head(title) {
      return '<div class="psh-grab" aria-hidden="true"></div><div class="psh-head"><h2 id="psh-t">' + esc(title) + '</h2><button type="button" class="psh-x" data-x="close" aria-label="Close">' + ICON.close + "</button></div>";
    }
    function preview() {
      return '<div class="psh-pv"><div class="psh-img">' + (url ? '<img src="' + url + '" alt="Your Story image: ' + esc(d.name + ", " + d.score) + '">' : "") + "</div><p><b>" + esc(d.name + " · " + d.score) + "</b>" +
        esc(d.rank || "") + (d.isBest ? " · new personal best" : "") + "<br>Story image, 1080 × 1920</p></div>";
    }
    function say(text, kind) {
      var s = box.querySelector(".psh-say");
      if (!s) return;
      s.textContent = text; s.className = "psh-say" + (kind ? " " + kind : "");
    }
    function waText() { return d.name + ": I scored " + d.score + ". " + d.challenge + " " + link(game, "whatsapp"); }

    function main() {
      box.innerHTML = head("Share your result") + preview() +
        '<button type="button" class="psh-ig" data-x="ig"' + (file ? "" : " disabled") + ">" + ICON.ig + (file ? "Share to Instagram Story" : "Preparing your image…") + "</button>" +
        '<div class="psh-grid">' +
          '<button type="button" data-x="save"' + (file ? "" : " disabled") + ">" + ICON.save + "Save image</button>" +
          '<button type="button" data-x="copy">' + ICON.link + "Copy game link</button>" +
          '<a data-x="wa" href="https://wa.me/?text=' + encodeURIComponent(waText()) + '" target="_blank" rel="noopener">' + ICON.wa + "WhatsApp</a>" +
          '<a data-x="li" href="https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link(game, "linkedin")) + '" target="_blank" rel="noopener">' + ICON.li + "LinkedIn</a>" +
          (navigator.share ? '<button type="button" data-x="more">' + ICON.more + "More options</button>" : "") +
        "</div>" +
        '<p class="psh-say" role="status" aria-live="polite"></p>';
    }

    // After the phone's share sheet: how to add the link, since no website can attach it.
    function stickerSteps(copied) {
      box.innerHTML = head("Add the game link") + preview() +
        '<ol class="psh-steps">' +
          "<li><span>In Instagram, choose <b>Your story</b>.</span></li>" +
          "<li><span>Tap the <b>sticker</b> icon and choose <b>Link</b>.</span></li>" +
          "<li><span>" + (copied ? "Paste the game link. It's already copied." : "Paste the game link:" +
            '<input class="psh-url" readonly value="' + esc(link(game, "instagram")) + '" aria-label="Game link">') +
            '<br><button type="button" class="psh-btn" data-x="copy-ig">' + ICON.link + (copied ? "Copy it again" : "Copy game link") + "</button></span></li>" +
        "</ol>" +
        '<p class="psh-say" role="status" aria-live="polite"></p>' +
        '<button type="button" class="psh-btn psh-back" data-x="main">Back to sharing options</button>';
      if (copied) say("Game link copied.", "ok");
    }

    // When the browser can't hand images to other apps (most desktops, some in-app browsers).
    function manualSteps() {
      track("share_fallback", game, "instagram");
      var desk = !touch;
      box.innerHTML = head("Post it to your Story") + preview() +
        '<p class="psh-note" style="margin:0 0 12px">' + (desk ? "Stories are posted from the Instagram app on your phone." : "This browser can't send images straight to Instagram, so it takes three steps.") + "</p>" +
        '<ol class="psh-steps">' +
          "<li><span><b>Save the image</b>" + (desk ? ", then send it to your phone (AirDrop, Nearby Share or email)." : " to your photos.") +
            '<br><button type="button" class="psh-btn" data-x="save">' + ICON.save + "Save image</button></span></li>" +
          "<li><span><b>Copy the game link</b> for the Link sticker." +
            '<br><button type="button" class="psh-btn" data-x="copy-ig">' + ICON.link + "Copy game link</button></span></li>" +
          "<li><span><b>In Instagram" + (desk ? " on your phone" : "") + "</b>, start a Story, pick the image, tap the sticker icon, choose <b>Link</b> and paste." +
            (desk ? "" : '<br><a class="psh-btn" data-x="open-ig" href="https://www.instagram.com/create/story" target="_blank" rel="noopener">' + ICON.ig.replace('width="22" height="22"', 'width="18" height="18"') + "Open Instagram</a>") + "</span></li>" +
        "</ol>" +
        '<p class="psh-say" role="status" aria-live="polite"></p>' +
        '<button type="button" class="psh-btn psh-back" data-x="main">Back to sharing options</button>';
    }

    function save() {
      if (!file) return;
      try {
        var a = document.createElement("a");
        a.href = url; a.download = file.name; a.rel = "noopener";
        document.body.appendChild(a); a.click(); a.remove();
        track("image_download", game, "save_image");
        say(ios ? "Download started. To put it in Photos, press and hold the preview and choose Save to Photos." : "Download started: " + file.name, "");
      } catch (e) {
        say("Saving didn't start here. Press and hold (or right-click) the preview to save it.", "err");
      }
    }
    function copy(source) {
      copyText(link(game, source)).then(function (ok) {
        if (ok) { track("link_copied", game, source); say("Game link copied.", "ok"); }
        else say("Copying didn't work here. Press and hold the link to copy it: " + link(game, source), "err");
      });
    }
    function instagram() {
      if (!file) return;
      track("share_instagram", game, "instagram");
      if (!canFiles) { manualSteps(); return; }
      // Same tap: start the clipboard write first (it needs the page focused), then open the share sheet.
      var copied = copyText(link(game, "instagram")).then(function (ok) { if (ok) track("link_copied", game, "instagram"); return ok; });
      track("native_share_started", game, "instagram");
      var shared;
      try { shared = navigator.share({ files: [file] }); } catch (e) { shared = Promise.reject(e); }
      shared.then(function () {
        track("native_share_completed", game, "instagram");
        return copied.then(stickerSteps);
      }, function (e) {
        if (e && e.name === "AbortError") { track("native_share_cancelled", game, "instagram"); say("Sharing cancelled.", ""); return; }
        manualSteps(); // blocked or failed: the manual way always works
      });
    }
    function more() {
      var data = { title: d.name, text: "I scored " + d.score + " in " + d.name + ". " + d.challenge, url: link(game, "native_share") };
      track("share_more", game, "native_share");
      navigator.share(data).then(function () { track("native_share_completed", game, "native_share"); }, function (e) {
        if (e && e.name === "AbortError") return;
        copy("copy_link");
      });
    }

    function onClick(e) {
      var t = e.target.closest("[data-x]");
      if (!t || !el.contains(t)) return;
      var x = t.getAttribute("data-x");
      if (x === "close") close();
      else if (x === "ig") instagram();
      else if (x === "save") save();
      else if (x === "copy") copy("copy_link");
      else if (x === "copy-ig") copy("instagram");
      else if (x === "more") more();
      else if (x === "main") main();
      else if (x === "wa") track("share_whatsapp", game, "whatsapp");
      else if (x === "li") track("share_linkedin", game, "linkedin");
      else if (x === "open-ig") track("instagram_opened", game, "instagram");
    }
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); close(); return; }
      if (e.key !== "Tab") return;
      var f = box.querySelectorAll("button:not([disabled]),a[href],input");
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    function close() {
      if (!el.isConnected) return;
      el.remove();
      document.removeEventListener("keydown", onKey, true);
      document.documentElement.style.overflow = prevOverflow;
      if (url) setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      open = null;
      try { if (returnTo && returnTo.focus) returnTo.focus({ preventScroll: true }); } catch (e) { /* gone */ }
    }

    el.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey, true);
    main();
    box.querySelector(".psh-x").focus();
    track("share_opened", game, "none");

    // Make the PNG now, so the Instagram tap can open the share sheet straight away.
    makeImage(game, d).then(function (blob) {
      if (!el.isConnected) return;
      file = new File([blob], "putik-" + game + "-" + d.raw + ".png", { type: "image/png" });
      url = URL.createObjectURL(blob);
      try { canFiles = !!(navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { canFiles = false; }
      track("image_generated", game, "none");
      var ig = box.querySelector(".psh-ig");
      if (ig) { // still on the first screen: fill in the preview and enable the buttons
        box.querySelector(".psh-img").innerHTML = '<img src="' + url + '" alt="Your Story image: ' + esc(d.name + ", " + d.score) + '">';
        ig.disabled = false; ig.innerHTML = ICON.ig + "Share to Instagram Story";
        var sv = box.querySelector('[data-x="save"]'); if (sv) sv.disabled = false;
      }
    }, function () {
      if (!el.isConnected) return;
      var ig = box.querySelector(".psh-ig");
      if (ig) ig.textContent = "Image unavailable";
      say("The Story image couldn't be made in this browser. You can still copy the game link.", "err");
    });

    open = { close: close };
    return true;
  }

  window.PutikShare = { open: show, link: link };
})();
