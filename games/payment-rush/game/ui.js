/* Payment Rush — presentation layer.
   Builds the DOM once, renders engine state every frame, turns engine events into
   feedback (floating amounts, sparks, banners, sound). Mount anywhere with:
     PaymentRush.mount(document.querySelector('#payment-rush'))                       */
(function (root) {
  'use strict';
  const CFG = root.PaymentRushConfig;
  const E = root.PaymentRushEngine;
  const { Sfx, buzz } = root.PaymentRushAudio;

  const fmt = n => '$' + Math.round(Math.max(0, n)).toLocaleString('en-US');
  const KEYS = { q: 0, w: 1, e: 2, a: 3, s: 4, d: 5, z: 6, x: 7, c: 8, 7: 0, 8: 1, 9: 2, 4: 3, 5: 4, 6: 5, 1: 6, 2: 7, 3: 8 };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- storage (graceful when localStorage is unavailable) ---------- */
  const Store = (() => {
    const KEY = 'paymentRush.v1';
    let mem = { best: 0, last: null, plays: 0 };
    return {
      load() { try { const v = JSON.parse(root.localStorage.getItem(KEY)); if (v && typeof v === 'object') mem = Object.assign(mem, v); } catch (e) { /* private mode */ } return mem; },
      save(d) { mem = Object.assign({}, mem, d); try { root.localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* keep in memory */ } return mem; }
    };
  })();

  /* ---------- icons (custom SVG, currentColor) ---------- */
  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    logo: `<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="2" width="22" height="24" rx="5" fill="#131a2c" stroke="#38f2b0" stroke-width="1.6"/><rect x="7" y="6" width="14" height="7" rx="2" fill="#38f2b0"/><circle cx="9.5" cy="18" r="1.6" fill="#ffc84a"/><circle cx="14" cy="18" r="1.6" fill="#eef1f8"/><circle cx="18.5" cy="18" r="1.6" fill="#ff6b5b"/><rect x="8" y="21.5" width="12" height="1.6" rx=".8" fill="#8f97ad"/></svg>`,
    pay: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9.2"/><path d="M7.6 12.4l3 3 5.8-6.4" stroke-width="2.4"/></svg>`,
    fraud: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3.2L22 20.5H2z" stroke-width="2.1"/><path d="M12 9.5v5" stroke-width="2.4"/><circle cx="12" cy="17.4" r=".6" fill="currentColor" stroke-width="1.6"/></svg>`,
    declined: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9"/><path d="M5.8 18.2L18.2 5.8"/></svg>`,
    vip: `<svg viewBox="0 0 24 24" ${S}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor" fill-opacity=".25"/><path d="M5 19h14"/></svg>`,
    double: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9.2"/><path d="M7.5 9.2c.4-1.4 3.6-1.6 3.6.4 0 1.6-3.6 3.2-3.6 5.2h3.8M13.4 9.6l3.6 4.8M17 9.6l-3.6 4.8"/></svg>`,
    slow: `<svg viewBox="0 0 24 24" ${S}><path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" ${S}><path d="M12 2.8l8 3v6c0 4.8-3.4 8-8 9.4C7.4 19.8 4 16.6 4 11.8v-6z" fill="currentColor" fill-opacity=".2"/><path d="M8.5 12l2.4 2.4L15.6 9.6"/></svg>`,
    time: `<svg viewBox="0 0 24 24" ${S}><circle cx="11" cy="13" r="8"/><path d="M11 9v4l2.5 2M9 2.5h4M19.5 3.5v5M17 6h5"/></svg>`,
    soundOff: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`,
    soundOn: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.6 6.4a7.6 7.6 0 0 1 0 11.2"/></svg>`,
    expand: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`,
    collapse: `<svg viewBox="0 0 24 24" ${S}><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>`,
    pause: `<svg viewBox="0 0 24 24" ${S}><path d="M9 5v14M15 5v14" stroke-width="2.6"/></svg>`,
    share: `<svg viewBox="0 0 24 24" ${S}><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`,
    card: `<svg viewBox="0 0 24 24" ${S}><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 15l5-4.5 4 3.5 3-2.5 6 5"/><circle cx="16" cy="9" r="1.4"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" ${S}><path d="M10 6L4 12l6 6M4 12h16"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" ${S}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.8M16 6h3.5c0 3-1.5 4.5-3.7 4.8M12 13v4M8.5 20h7M10 17h4"/></svg>`,
    medal: `<svg viewBox="0 0 24 24" ${S}><path d="M8 2.8l2.6 5.6M16 2.8l-2.6 5.6"/><circle cx="12" cy="14.5" r="6" fill="currentColor" fill-opacity=".22"/><path d="M12 11.6l.9 1.9 2 .2-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.2z" fill="currentColor" stroke-width="1"/></svg>`
  };

  function tileInner(t) {
    let ico, tag, amt;
    if (t.type === 'pay') { ico = ICON.pay; tag = 'Payment'; amt = fmt(t.value); }
    else if (t.type === 'vip') { ico = ICON.vip; tag = 'VIP'; amt = fmt(t.value); }
    else if (t.type === 'fraud') { ico = ICON.fraud; tag = 'Fraud'; amt = fmt(t.value); }
    else if (t.type === 'declined') { ico = ICON.declined; tag = 'Declined'; amt = fmt(t.value); }
    else { ico = ICON[t.kind]; tag = 'Power-up'; amt = esc(CFG.power.short[t.kind]); }
    return `<div class="pr-tile-top"><span class="pr-ico">${ico}</span><span class="pr-tag">${tag}</span></div>` +
           `<div class="pr-amt">${amt}</div><div class="pr-life"><i></i></div>`;
  }
  const mini = (type, value, kind) => `<div class="pr-mini" aria-hidden="true"><div class="pr-tile t-${type}${kind ? ' k-' + kind : ''}">${tileInner({ type, value, kind })}</div></div>`;

  const POWER_TEXT = {
    double: ['2× MONEY', 'Every payment counts double for 5 s'],
    slow:   ['SLOW-MO', 'Payments stay on screen longer for 5 s'],
    shield: ['FRAUD SHIELD', 'Your next mistake is forgiven'],
    time:   ['+3 SECONDS', 'Extra time on the clock']
  };

  const TEMPLATE = () => `
  <div class="pr-shell">
    <header class="pr-top">
      <div class="pr-brand">${ICON.logo}<span>PAYMENT RUSH</span></div>
      <div class="pr-controls">
        <button type="button" class="pr-icon-btn" data-act="pause" aria-label="Pause" hidden>${ICON.pause}</button>
        <button type="button" class="pr-icon-btn" data-act="sound" aria-pressed="false" aria-label="Turn sound on">${ICON.soundOff}</button>
        <button type="button" class="pr-icon-btn" data-act="expand" aria-pressed="false" aria-label="Expand game">${ICON.expand}</button>
      </div>
    </header>

    <section class="pr-panel" data-screen="welcome">
      <div class="pr-hero">
        <div>
          <h1 class="pr-title">PAYMENT<span>RUSH</span></h1>
          <p class="pr-tagline">Make every tap count.</p>
        </div>
        <div class="pr-preview" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <p class="pr-intro">You have 45 seconds. Collect payments, dodge fraud and see how much money you can process.</p>
      <ul class="pr-howto">
        <li>${mini('pay', 120)}<span>Tap <b>green</b></span></li>
        <li>${mini('fraud', 4999)}<span>Avoid <b>red</b></span></li>
        <li>${mini('vip', 750)}<span>Catch <b>gold</b></span></li>
      </ul>
      <button type="button" class="pr-btn pr-btn-primary" data-act="play" style="width:100%">Play now</button>
      <div class="pr-best">
        <span class="pr-best-text"></span>
        <span class="pr-keys">Keyboard: <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> / <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> / <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd></span>
      </div>
    </section>

    <section data-screen="game" hidden>
      <div class="pr-hud">
        <div><span class="pr-label">Money processed</span><span class="pr-gmv-num">$0</span></div>
        <div class="pr-time"><span class="pr-label">Seconds</span><span class="pr-time-num">45</span></div>
      </div>
      <div class="pr-timebar" style="margin-top:8px"><i></i></div>
      <div class="pr-combo-row" style="margin-top:12px">
        <div class="pr-mult">×1</div>
        <div class="pr-combo-info">
          <div class="pr-combo-line"><span><b class="pr-combo-n">0</b> in a row</span><span class="pr-combo-next"></span></div>
          <div class="pr-combo-bar"><i></i></div>
        </div>
      </div>
      <div class="pr-powers" style="margin:10px 0 14px"></div>
      <div class="pr-stage">
        <div class="pr-board-wrap">
          <div class="pr-bigcount" aria-hidden="true"></div>
          <div class="pr-board" aria-label="Transactions">
            ${Array.from({ length: 9 }, (_, i) => `<div class="pr-slot" data-cell="${i}"></div>`).join('')}
          </div>
          <div class="pr-milestone" aria-hidden="true"></div>
          <div class="pr-banner" role="status"><b></b><span></span></div>
          <div class="pr-cover pr-countin-cover" hidden><div class="pr-countin">3</div></div>
          <div class="pr-cover pr-pause-cover" hidden>
            <div>
              <h2>Paused</h2>
              <p>The clock has stopped. Take a breath.</p>
              <div class="pr-stack">
                <button type="button" class="pr-btn pr-btn-primary" data-act="resume">Resume</button>
                <button type="button" class="pr-btn" data-act="restart">Restart</button>
                <button type="button" class="pr-btn" data-act="quit">Back to start</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="pr-panel pr-over" data-screen="over" hidden></section>

    <p class="pr-foot">An experiment in fun, payments and technology. Built for putik.ai.</p>
  </div>
  <div class="pr-modal" hidden>
    <div class="pr-modal-card" role="dialog" aria-modal="true" aria-label="Score card">
      <img alt="Your Payment Rush score card">
      <p>Right-click or long-press the image to save it.</p>
      <div class="pr-actions-row" style="grid-template-columns:1fr 1fr">
        <button type="button" class="pr-btn" data-act="download">${ICON.card}Download</button>
        <button type="button" class="pr-btn pr-btn-primary" style="min-height:48px;font-size:16px" data-act="close-card">Close</button>
      </div>
    </div>
  </div>`;

  function mount(rootEl) {
    rootEl.classList.add('pr-root');
    rootEl.innerHTML = TEMPLATE();
    const $ = s => rootEl.querySelector(s);
    const els = {
      screens: rootEl.querySelectorAll('[data-screen]'),
      pauseBtn: $('[data-act="pause"]'), soundBtn: $('[data-act="sound"]'), expandBtn: $('[data-act="expand"]'),
      bestText: $('.pr-best-text'),
      gmv: $('.pr-gmv-num'), time: $('.pr-time'), timeNum: $('.pr-time-num'), timebar: $('.pr-timebar i'),
      mult: $('.pr-mult'), comboN: $('.pr-combo-n'), comboNext: $('.pr-combo-next'), comboBar: $('.pr-combo-bar i'), comboInfo: $('.pr-combo-info'),
      powers: $('.pr-powers'), wrap: $('.pr-board-wrap'), board: $('.pr-board'), slots: [...rootEl.querySelectorAll('.pr-slot')],
      milestone: $('.pr-milestone'), banner: $('.pr-banner'), bigcount: $('.pr-bigcount'),
      countCover: $('.pr-countin-cover'), countNum: $('.pr-countin'), pauseCover: $('.pr-pause-cover'),
      over: $('[data-screen="over"]'), modal: $('.pr-modal'), modalImg: $('.pr-modal img')
    };

    let store = Store.load();
    let game = null, screen = 'welcome', running = false, paused = false;
    let raf = 0, lastTs = 0, timers = [];
    let rendered = new Array(9).fill(null);
    let dispGmv = 0, shownGmv = -1, shownSec = -1, shownMult = 1, shownCombo = -1, powerKey = '';
    let bannerQueue = [], bannerUntil = 0, result = null, cardUrl = '';
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

    const reduceMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!(reduceMq && reduceMq.matches);
    const applyReduce = () => rootEl.classList.toggle('pr-reduce', reduced());
    applyReduce();
    if (reduceMq && reduceMq.addEventListener) reduceMq.addEventListener('change', applyReduce);

    function show(name) {
      screen = name;
      els.screens.forEach(s => { s.hidden = s.dataset.screen !== name; });
      els.pauseBtn.hidden = name !== 'game';
      if (name !== 'game') { rootEl.removeAttribute('data-tier'); rootEl.removeAttribute('data-phase'); rootEl.removeAttribute('data-double'); rootEl.removeAttribute('data-slow'); }
    }

    function renderWelcome() {
      els.bestText.innerHTML = store.best
        ? `${ICON.trophy.replace('<svg', '<svg width="18" height="18" style="vertical-align:-3px;margin-right:6px"')}Personal best <b>${fmt(store.best)}</b>`
        : 'No personal best yet. Set the bar.';
    }

    /* ---------- round lifecycle ---------- */
    function resetBoard() {
      rendered.forEach(r => r && r.el.remove());
      rendered = new Array(9).fill(null);
      els.slots.forEach(s => { s.querySelectorAll('.pr-float,.pr-spark').forEach(n => n.remove()); s.classList.remove('dodged'); });
      els.milestone.className = 'pr-milestone';
      els.banner.className = 'pr-banner';
      els.bigcount.className = 'pr-bigcount';
      bannerQueue = []; bannerUntil = 0;
      dispGmv = 0; shownGmv = -1; shownSec = -1; shownMult = 1; shownCombo = -1; powerKey = '';
      els.powers.innerHTML = '';
    }

    function stopLoop() { cancelAnimationFrame(raf); raf = 0; running = false; }

    function startRound() {
      stopLoop(); clearTimers(); closeCard();
      paused = false; rootEl.classList.remove('is-paused');
      els.pauseCover.hidden = true;
      game = E.createGame(CFG);
      resetBoard();
      show('game');
      render(16);
      // 3-2-1 count-in, then go
      els.countCover.hidden = false;
      const seq = ['3', '2', '1', 'GO'];
      seq.forEach((n, i) => later(() => {
        els.countNum.textContent = n;
        els.countNum.classList.remove('tick'); void els.countNum.offsetWidth; els.countNum.classList.add('tick');
        Sfx.count(n === 'GO');
      }, i * 480));
      later(() => {
        els.countCover.hidden = true;
        running = true; lastTs = 0;
        raf = requestAnimationFrame(frame);
      }, seq.length * 480);
    }

    function frame(ts) {
      raf = requestAnimationFrame(frame);
      const dt = lastTs ? ts - lastTs : 16;
      lastTs = ts;
      if (!paused) game.update(dt);
      process(game.drain());
      render(dt);
      if (game.state.over && running) finish();
    }

    function setPaused(p) {
      if (!running || game.state.over) return;
      paused = p;
      rootEl.classList.toggle('is-paused', p);
      els.pauseCover.hidden = !p;
      lastTs = 0;
      if (p) { const b = els.pauseCover.querySelector('[data-act="resume"]'); b && b.focus({ preventScroll: true }); }
    }

    function finish() {
      running = false;
      const r = game.results();
      const plays = store.plays || 0;
      const prevBest = store.best || 0;
      const last = store.last || null;
      const isBest = r.gmv > prevBest && r.gmv > 0;
      const msg = E.messageFor(CFG, r, { isBest, plays, last });
      store = Store.save({ best: Math.max(prevBest, r.gmv), last: { gmv: r.gmv, accuracy: r.accuracy, maxCombo: r.maxCombo }, plays: plays + 1 });
      result = Object.assign({}, r, { msg, isBest, prevBest, last, plays, seconds: Math.round(game.state.t / 1000) });
      later(() => {
        stopLoop();
        renderOver(result);
        show('over');
        if (isBest && plays > 0) Sfx.best(); else Sfx.end();
        if (isBest && plays > 0) buzz([20, 40, 20, 40, 60]);
      }, 750);
    }

    /* ---------- per-frame render ---------- */
    function render(dt) {
      const s = game.state;
      // money counter eases toward the real value
      dispGmv += (s.gmv - dispGmv) * Math.min(1, dt / 110);
      if (Math.abs(s.gmv - dispGmv) < 1) dispGmv = s.gmv;
      const g = Math.round(dispGmv);
      if (g !== shownGmv) { els.gmv.textContent = fmt(g); shownGmv = g; }

      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== shownSec) { els.timeNum.textContent = sec; els.time.classList.toggle('low', sec <= 10 && running); shownSec = sec; }
      els.timebar.style.transform = `scaleX(${Math.min(1, s.timeLeft / CFG.duration)})`;

      const tier = E.tierFor(CFG, s.combo);
      rootEl.dataset.tier = tier;
      rootEl.dataset.phase = s.phase ? s.phase.name : 'warmup';
      rootEl.dataset.double = s.power.double > 0 ? '1' : '0';
      rootEl.dataset.slow = s.power.slow > 0 ? '1' : '0';

      if (s.mult !== shownMult) {
        els.mult.textContent = '×' + s.mult;
        if (s.mult > shownMult) { els.mult.classList.remove('up'); void els.mult.offsetWidth; els.mult.classList.add('up'); }
        shownMult = s.mult;
      }
      if (s.combo !== shownCombo) {
        els.comboN.textContent = s.combo;
        const cur = CFG.comboTiers[tier], nxt = E.nextTier(CFG, s.combo);
        els.comboNext.textContent = nxt ? `×${nxt.mult} at ${nxt.at}` : 'Max multiplier';
        els.comboBar.style.width = nxt ? `${((s.combo - cur.at) / (nxt.at - cur.at)) * 100}%` : '100%';
        shownCombo = s.combo;
      }

      renderPowers(s);

      for (let i = 0; i < 9; i++) {
        const t = s.tiles[i];
        let r = rendered[i];
        if (!t) { if (r) { r.el.remove(); rendered[i] = null; } continue; }
        if (!r || r.id !== t.id) {
          if (r) r.el.remove();
          const el = document.createElement('div');
          el.innerHTML = tileInner(t);
          els.slots[i].appendChild(el);
          r = rendered[i] = { id: t.id, el, life: el.querySelector('.pr-life i'), sig: '' };
        }
        const sig = t.state + (t.how || '');
        if (sig !== r.sig) {
          r.el.className = `pr-tile t-${t.type}${t.kind ? ' k-' + t.kind : ''}${t.state === 'live' ? '' : ' out ' + t.how}`;
          r.sig = sig;
        }
        if (t.state === 'live') {
          const p = Math.max(0, 1 - t.age / t.life);
          r.life.style.transform = `scaleX(${p})`;
          r.el.classList.toggle('urgent', p < 0.3);
        }
      }
    }

    function renderPowers(s) {
      const active = [];
      if (s.power.double > 0) active.push('double');
      if (s.power.slow > 0) active.push('slow');
      if (s.power.shield) active.push('shield');
      const key = active.join(',');
      if (key !== powerKey) {
        powerKey = key;
        els.powers.innerHTML = active.length
          ? active.map(k => `<span class="pr-chip k-${k}" data-k="${k}">${ICON[k]}${esc(CFG.power.labels[k])}${k === 'shield' ? ' ready' : ''}<i class="left"></i></span>`).join('')
          : `<span class="pr-power-hint">${s.t < CFG.power.firstAt ? 'Purple tiles are power-ups' : ''}</span>`;
      }
      for (const k of ['double', 'slow']) {
        if (s.power[k] > 0) {
          const bar = els.powers.querySelector(`[data-k="${k}"] .left`);
          if (bar) bar.style.transform = `scaleX(${s.power[k] / CFG.power.durations[k]})`;
        }
      }
    }

    /* ---------- feedback ---------- */
    function floater(cell, text, cls) {
      const el = document.createElement('span');
      el.className = 'pr-float' + (cls ? ' ' + cls : '');
      el.textContent = text;
      els.slots[cell].appendChild(el);
      setTimeout(() => el.remove(), 1000);
    }
    function sparks(cell, gold, n) {
      if (reduced()) return;
      const slot = els.slots[cell], size = slot.clientWidth;
      for (let k = 0; k < n; k++) {
        const el = document.createElement('span');
        const a = (Math.PI * 2 * k) / n + Math.random() * 0.6;
        const d = size * (0.45 + Math.random() * 0.4);
        el.className = 'pr-spark' + (gold ? ' gold' : '') + (k % 3 === 0 ? ' sq' : '');
        el.style.setProperty('--dx', `${Math.cos(a) * d}px`);
        el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
        slot.appendChild(el);
        setTimeout(() => el.remove(), 650);
      }
    }
    function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
    function shake() { if (!reduced()) restart(els.wrap, 'shake'); }
    function milestone(text, sub, gold) {
      els.milestone.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : '');
      els.milestone.classList.toggle('gold', !!gold);
      restart(els.milestone, 'go');
    }
    function banner(kind, title, sub) {
      const now = performance.now();
      if (now < bannerUntil) { if (bannerQueue.length < 2) bannerQueue.push([kind, title, sub]); return; }
      els.banner.querySelector('b').textContent = title;
      els.banner.querySelector('span').textContent = sub;
      els.banner.className = 'pr-banner k-' + kind;
      void els.banner.offsetWidth;
      els.banner.classList.add('go');
      bannerUntil = now + 2500;
      later(() => { const next = bannerQueue.shift(); if (next && running) banner(...next); }, 2550);
    }
    function comboBroke(lost) { if (lost >= 3) restart(els.comboInfo, 'broke'); }
    function bumpMoney(bad) {
      if (bad) { els.gmv.classList.add('hurt'); later(() => els.gmv.classList.remove('hurt'), 450); }
      else restart(els.gmv, 'bump');
    }

    function process(events) {
      for (const e of events) {
        switch (e.type) {
          case 'pay':
            floater(e.cell, '+' + fmt(e.amount), e.vip ? 'vip' : (e.mult >= 3 || e.double ? 'big' : ''));
            sparks(e.cell, e.vip || e.double, Math.min(18, 5 + e.tier * 2 + (e.vip ? 6 : 0)));
            if (e.vip) { Sfx.vip(); buzz(18); } else Sfx.pay(e.combo);
            bumpMoney(false);
            break;
          case 'milestone':
            milestone(e.text, e.tierUp ? `×${e.mult} multiplier` : '', e.mult >= 4);
            if (e.tierUp) Sfx.milestone(E.tierFor(CFG, e.combo));
            break;
          case 'fraud':
            floater(e.cell, e.penalty ? '−' + fmt(e.penalty) : 'Fraud!', 'bad');
            shake(); comboBroke(e.lost); bumpMoney(true);
            Sfx.fraud(); buzz([30, 40, 30]);
            break;
          case 'declined':
            floater(e.cell, 'Declined', 'meh'); comboBroke(e.lost);
            Sfx.declined(); buzz(20);
            break;
          case 'miss':
            if (e.lost >= 3) { floater(e.cell, 'Missed', 'meh'); comboBroke(e.lost); Sfx.miss(); }
            break;
          case 'shield':
            floater(e.cell, 'Shield saved you', 'power'); Sfx.shield();
            break;
          case 'power': {
            const [t, sub] = POWER_TEXT[e.kind];
            floater(e.cell, CFG.power.short[e.kind], 'power');
            sparks(e.cell, true, 10);
            banner('power', t, sub); Sfx.power(); buzz(15);
            break; }
          case 'dodge':
            restart(els.slots[e.cell], 'dodged');
            break;
          case 'eventStart': {
            const k = CFG.events.kinds[e.kind];
            banner(e.kind, k.label, k.sub); Sfx.event(); buzz([20, 30, 20]);
            break; }
          case 'phase':
            if (e.name === 'rush') banner('phase', 'RUSH HOUR', 'Faster and bigger payments');
            else if (e.name === 'frenzy') banner('phase', 'PAYMENT FRENZY', 'Final 10 seconds. Everything counts');
            break;
          case 'tick':
            els.bigcount.textContent = e.sec; restart(els.bigcount, 'go'); Sfx.tick(e.sec);
            break;
        }
      }
    }

    /* ---------- game over ---------- */
    function renderOver(R) {
      const best = Math.max(R.prevBest, R.gmv);
      const diff = R.last ? R.gmv - R.last.gmv : null;
      els.over.innerHTML = `
        <p class="pr-over-top">Time's up. You processed</p>
        <div class="pr-final">$0</div>
        <p class="pr-over-top" style="margin-top:6px">in ${R.seconds} seconds</p>
        ${R.isBest && R.plays > 0 ? '<div class="pr-best-badge">NEW PERSONAL BEST</div>' : ''}
        <div><span class="pr-rank">${ICON.medal}<span>${esc(R.rank)}</span></span></div>
        <p class="pr-msg">${esc(R.msg)}</p>
        <div class="pr-stats">
          <div class="pr-stat"><b>${R.payments}</b><span>Payments processed</span></div>
          <div class="pr-stat"><b>${R.fraud}</b><span>Fraud tapped</span></div>
          <div class="pr-stat"><b>${R.maxCombo}</b><span>Highest combo</span></div>
          <div class="pr-stat"><b>${Math.round(R.accuracy * 100)}%</b><span>Accuracy</span></div>
        </div>
        <div class="pr-compare">
          <span>Personal best <b>${fmt(best)}</b></span>
          ${diff !== null ? `<span>vs last game <b class="${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : '−'}${fmt(Math.abs(diff))}</b></span>` : ''}
        </div>
        <div class="pr-actions">
          <button type="button" class="pr-btn pr-btn-primary" data-act="again">Play again</button>
          <div class="pr-actions-row">
            <button type="button" class="pr-btn" data-act="share">${ICON.share}Share</button>
            <button type="button" class="pr-btn" data-act="card">${ICON.card}Score card</button>
            <button type="button" class="pr-btn" data-act="quit">${ICON.menu}Menu</button>
          </div>
          <p class="pr-status" aria-live="polite"></p>
        </div>`;
      const fin = els.over.querySelector('.pr-final');
      const rank = els.over.querySelector('.pr-rank');
      const dur = reduced() ? 0 : 1300;
      const t0 = performance.now();
      (function count(now) {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        fin.textContent = fmt(R.gmv * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(count);
        else rank.classList.add('go');
      })(t0);
      if (R.isBest && R.plays > 0 && !reduced()) later(confetti, 1300);
      const again = els.over.querySelector('[data-act="again"]');
      again && again.focus({ preventScroll: true });
    }

    function confetti() {
      const colors = ['#38f2b0', '#ffc84a', '#a98bff', '#ff6b5b', '#eef1f8'];
      for (let i = 0; i < 36; i++) {
        const el = document.createElement('span');
        el.className = 'pr-confetti';
        el.style.background = colors[i % colors.length];
        el.style.setProperty('--dx', `${(Math.random() - 0.5) * 520}px`);
        el.style.setProperty('--dy', `${120 + Math.random() * 260}px`);
        el.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`);
        el.style.animationDelay = `${Math.random() * 0.2}s`;
        els.over.appendChild(el);
        setTimeout(() => el.remove(), 1800);
      }
    }

    function shareText(R) {
      return `I processed ${fmt(R.gmv)} in ${R.seconds} seconds and became a ${R.rank}. Think you can beat me? Play Payment Rush at putik.ai.`;
    }
    function status(text) { const el = els.over.querySelector('.pr-status'); if (el) el.textContent = text; }
    async function copyText(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back */ }
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (e) { return false; }
    }
    async function share() {
      const text = shareText(result);
      if (navigator.share) {
        try { await navigator.share({ title: 'Payment Rush', text }); status('Shared. Good luck to them.'); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      status((await copyText(text)) ? 'Result copied. Paste it anywhere.' : text);
    }

    /* ---------- score card image ---------- */
    async function drawCard(R) {
      try { await Promise.all([document.fonts.load('800 120px Sora'), document.fonts.load('600 30px Inter')]); } catch (e) { /* system fonts */ }
      const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      const x = c.getContext('2d');
      const D = 'Sora, system-ui, sans-serif', T = 'Inter, system-ui, sans-serif';
      x.fillStyle = '#090c15'; x.fillRect(0, 0, 1200, 630);
      const glow = x.createRadialGradient(600, -60, 40, 600, -60, 700);
      glow.addColorStop(0, 'rgba(56,120,255,0.28)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 1200, 630);
      x.fillStyle = 'rgba(255,255,255,0.05)';
      for (let gx = 11; gx < 1200; gx += 22) for (let gy = 11; gy < 630; gy += 22) x.fillRect(gx, gy, 1.5, 1.5);
      // logo
      x.font = `800 46px ${D}`; x.fillStyle = '#eef1f8'; x.textBaseline = 'alphabetic';
      x.fillText('PAYMENT', 70, 104);
      const w = x.measureText('PAYMENT ').width;
      x.lineWidth = 2; x.strokeStyle = '#38f2b0'; x.strokeText('RUSH', 70 + w, 104);
      x.font = `600 26px ${T}`; x.fillStyle = '#38f2b0'; x.fillText('Make every tap count.', 70, 146);
      // score
      x.font = `600 30px ${T}`; x.fillStyle = '#8f97ad'; x.fillText('I processed', 70, 236);
      x.font = `800 132px ${D}`; x.fillStyle = '#38f2b0'; x.shadowColor = 'rgba(56,242,176,0.45)'; x.shadowBlur = 40;
      x.fillText(fmt(R.gmv), 62, 362); x.shadowBlur = 0;
      x.font = `600 30px ${T}`; x.fillStyle = '#8f97ad'; x.fillText(`in ${R.seconds} seconds`, 70, 412);
      // rank pill
      x.font = `700 32px ${D}`;
      const rw = x.measureText(R.rank).width + 56;
      x.fillStyle = '#3a2a08'; x.strokeStyle = '#ffc84a'; x.lineWidth = 2.5;
      x.beginPath(); x.roundRect(70, 446, rw, 62, 31); x.fill(); x.stroke();
      x.fillStyle = '#ffc84a'; x.fillText(R.rank, 98, 488);
      // stats
      x.font = `600 24px ${T}`; x.fillStyle = '#8f97ad';
      x.fillText(`${R.payments} payments  ·  best combo ${R.maxCombo}  ·  ${Math.round(R.accuracy * 100)}% accuracy`, 70, 566);
      // mini board
      const cols = ['#38f2b0', '#131a2c', '#ffc84a', '#131a2c', '#38f2b0', '#ff6b5b', '#a98bff', '#38f2b0', '#131a2c'];
      cols.forEach((col, i) => {
        const bx = 830 + (i % 3) * 104, by = 200 + Math.floor(i / 3) * 104;
        x.fillStyle = col === '#131a2c' ? 'rgba(255,255,255,0.04)' : col;
        x.globalAlpha = col === '#131a2c' ? 1 : 0.9;
        x.beginPath(); x.roundRect(bx, by, 92, 92, 16); x.fill();
      });
      x.globalAlpha = 1;
      x.font = `700 28px ${D}`; x.fillStyle = '#eef1f8'; x.textAlign = 'right';
      x.fillText('Play at putik.ai', 1130, 566);
      return c.toDataURL('image/png');
    }
    async function openCard() {
      status('Drawing your score card…');
      try { cardUrl = await drawCard(result); } catch (e) { status('Could not draw the score card in this browser.'); return; }
      status('');
      els.modalImg.src = cardUrl;
      els.modal.hidden = false;
      const c = els.modal.querySelector('[data-act="close-card"]'); c && c.focus({ preventScroll: true });
    }
    function closeCard() { els.modal.hidden = true; }
    async function download() {
      const note = els.modal.querySelector('p');
      const name = 'payment-rush-score.png';
      // Inside a Claude artifact viewer, saving goes through its downloads capability.
      const host = root.claude && typeof root.claude.use === 'function' ? await root.claude.use('downloads').catch(() => null) : null;
      if (host) {
        const bin = atob(cardUrl.split(',')[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        try { await host.save({ filename: name, data: bytes }); note.textContent = 'Saved.'; }
        catch (e) { if (!e || e.code !== 'declined') note.textContent = 'Saving is not available here. Right-click or long-press the image instead.'; }
        return;
      }
      // On your own site, a normal download link works.
      try { const a = document.createElement('a'); a.href = cardUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
      catch (e) { note.textContent = 'Right-click or long-press the image to save it.'; }
    }

    /* ---------- controls ---------- */
    function toggleSound() {
      Sfx.setEnabled(!Sfx.enabled);
      els.soundBtn.setAttribute('aria-pressed', String(Sfx.enabled));
      els.soundBtn.setAttribute('aria-label', Sfx.enabled ? 'Turn sound off' : 'Turn sound on');
      els.soundBtn.innerHTML = Sfx.enabled ? ICON.soundOn : ICON.soundOff;
    }
    let prevOverflow = '';
    function toggleExpand(force) {
      const on = typeof force === 'boolean' ? force : !rootEl.classList.contains('is-expanded');
      rootEl.classList.toggle('is-expanded', on);
      els.expandBtn.setAttribute('aria-pressed', String(on));
      els.expandBtn.setAttribute('aria-label', on ? 'Exit expanded mode' : 'Expand game');
      els.expandBtn.innerHTML = on ? ICON.collapse : ICON.expand;
      if (on) { prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; }
      else document.documentElement.style.overflow = prevOverflow;
    }
    function quit() { stopLoop(); clearTimers(); paused = false; rootEl.classList.remove('is-paused'); closeCard(); renderWelcome(); show('welcome'); }

    rootEl.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || !rootEl.contains(b)) return;
      const act = b.dataset.act;
      if (act === 'play' || act === 'again' || act === 'restart') startRound();
      else if (act === 'pause') setPaused(!paused);
      else if (act === 'resume') setPaused(false);
      else if (act === 'quit') quit();
      else if (act === 'sound') toggleSound();
      else if (act === 'expand') toggleExpand();
      else if (act === 'share') share();
      else if (act === 'card') openCard();
      else if (act === 'close-card') closeCard();
      else if (act === 'download') download();
    });

    // Tap on pointerdown for instant response; no scroll, zoom or long-press menu on the board.
    els.slots.forEach((slot, i) => {
      slot.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (!running || paused) return;
        if (game.tap(i)) { process(game.drain()); render(0); }
      });
    });
    els.board.addEventListener('contextmenu', e => e.preventDefault());
    els.wrap.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

    function onKey(e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (!els.modal.hidden && e.key === 'Escape') { closeCard(); return; }
      if (screen === 'game' && running) {
        const k = e.key.toLowerCase();
        if (k === 'escape' || k === 'p') { e.preventDefault(); setPaused(!paused); return; }
        if (!paused && k in KEYS && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          if (game.tap(KEYS[k])) { process(game.drain()); render(0); }
        }
      } else if (e.key === 'Escape' && rootEl.classList.contains('is-expanded')) {
        toggleExpand(false);
      }
    }
    document.addEventListener('keydown', onKey);
    // Never keep playing in a background tab
    document.addEventListener('visibilitychange', () => { if (document.hidden && running) setPaused(true); });
    root.addEventListener('blur', () => { if (running) setPaused(true); });

    renderWelcome();
    show('welcome');
    return { start: startRound, quit, get state() { return game && game.state; } };
  }

  root.PaymentRush = { mount };
  // Auto-mount: <div data-payment-rush></div>
  function auto() { document.querySelectorAll('[data-payment-rush]').forEach(el => { if (!el.__pr) el.__pr = mount(el); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})(window);
