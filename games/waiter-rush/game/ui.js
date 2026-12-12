/* Waiter Rush — interface. Draws the restaurant on a canvas, runs the HUD, input, screens and
   storage. Mount anywhere with:
     WaiterRush.mount(document.querySelector('#waiter-rush'))
   or add data-waiter-rush to an element and it mounts itself. */
(function (root) {
  'use strict';

  const CFG = root.WaiterRushConfig, E = root.WaiterRushEngine, A = root.WaiterRushArt;
  const { Sfx, buzz } = root.WaiterRushAudio;
  const LW = CFG.W || 400, LH = CFG.H || 640;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + Math.round(Math.max(0, n)).toLocaleString('en-US');
  const num = n => Math.round(Math.max(0, n)).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clock = sec => Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
  const pickR = arr => arr[Math.floor(Math.random() * arr.length)];
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- storage: its own versioned key; works without localStorage too ---------- */
  const Store = (() => {
    const KEY = CFG.storageKey;
    const blank = () => ({ schema: 1, best: { score: 0, tips: 0, seconds: 0, diners: 0, streak: 0 }, plays: 0,
      totals: { tips: 0, diners: 0, tables: 0, qr: 0 }, last: null, sound: false });
    let mem = blank();
    return {
      load() {
        try {
          const v = JSON.parse(root.localStorage.getItem(KEY));
          if (v && typeof v === 'object' && v.schema === 1) {
            mem = Object.assign(blank(), v);
            mem.best = Object.assign(blank().best, v.best || {});
            mem.totals = Object.assign(blank().totals, v.totals || {});
          }
        } catch (e) { /* private mode */ }
        return mem;
      },
      save() { try { root.localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* keep in memory */ } return mem; },
      get data() { return mem; }
    };
  })();

  /* ---------- small SVG icons (currentColor) ---------- */
  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    logo: `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="9" fill="#32173f"/><path d="M8 20h16" stroke="#f2c46b" stroke-width="2.4" stroke-linecap="round"/><path d="M10 19a6 6 0 0 1 12 0z" fill="#f6ecd9"/><circle cx="16" cy="11.5" r="1.6" fill="#f6ecd9"/><path d="M10 24h12" stroke="#7d00d4" stroke-width="2" stroke-linecap="round"/></svg>`,
    pause: `<svg viewBox="0 0 24 24" ${S}><path d="M9 5v14M15 5v14" stroke-width="2.6"/></svg>`,
    soundOff: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`,
    soundOn: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.6 6.4a7.6 7.6 0 0 1 0 11.2"/></svg>`,
    expand: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`,
    collapse: `<svg viewBox="0 0 24 24" ${S}><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>`,
    coin: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#f2c46b" stroke="#a86f37" stroke-width="1.6"/><path d="M12 7v10M14.6 9.2c-.6-.8-1.6-1.2-2.6-1.2-1.6 0-2.6.8-2.6 2 0 2.8 5.4 1.4 5.4 4.1 0 1.2-1.1 2-2.8 2-1.1 0-2.1-.4-2.8-1.3" fill="none" stroke="#7a4b20" stroke-width="1.6" stroke-linecap="round"/></svg>`,
    people: `<svg viewBox="0 0 24 24" ${S}><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.6 13.8c2.4-.3 4.4 1.2 4.9 4.2"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12.5" r="8"/><path d="M12 8.5v4l2.5 2"/></svg>`,
    heart: `<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.8 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.2 0 5.4 3.1 4.2 6.6C19.5 15.9 12 20.5 12 20.5z" fill="currentColor"/></svg>`,
    star: `<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z" fill="currentColor"/></svg>`,
    share: `<svg viewBox="0 0 24 24" ${S}><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" ${S}><path d="M10 6L4 12l6 6M4 12h16"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" ${S}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.8M16 6h3.5c0 3-1.5 4.5-3.7 4.8M12 13v4M8.5 20h7M10 17h4"/></svg>`,
    flame: `<svg viewBox="0 0 24 24"><path d="M12 22c4 0 7-2.8 7-6.8 0-3.4-2.2-5.4-3.6-7.6-.4 1.8-1.4 3-2.6 3.4.4-3.4-1-6.6-3.8-8.6.2 3-1.6 5.2-3.4 7.4C4.4 11.4 5 13 5 15.2 5 19.2 8 22 12 22z" fill="currentColor"/></svg>`,
    speedy: `<svg viewBox="0 0 24 24" ${S}><circle cx="14" cy="5" r="2"/><path d="M9 21l3-6 3 2v4M7.5 11.5l3-3 4 1.5 2 3 3 .5M12 15l-1.6-3.6M3 9h3M2 13h3"/></svg>`,
    express: `<svg viewBox="0 0 24 24" ${S}><path d="M4 11h13a0 0 0 0 1 0 0v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 12h2.5M8 8c0-1.5 1.2-1.5 1.2-3M12 8c0-1.5 1.2-1.5 1.2-3"/><path d="M19 4l-2 3h2.4l-2 3" stroke-width="1.6"/></svg>`,
    calm: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="8.5"/><path d="M8.5 10.5h.01M15.5 10.5h.01M8.6 14.2c1.8 1.8 5 1.8 6.8 0" stroke-width="2.2"/></svg>`
  };
  const POWER = {
    speedy: ['SPEEDY WAITER', 'Faster feet and quicker hands', 'Speedy'],
    express: ['KITCHEN EXPRESS', 'The chefs are cooking at double speed', 'Express'],
    calm: ['PATIENCE BOOST', 'Everyone is suddenly very relaxed', 'Calm']
  };
  const PHASE_SUB = ['Two tables, nice and calm', 'More tables are open', 'Bigger groups and split bills', 'VIPs and birthdays are arriving', 'Every table, all at once'];
  const LABELS = {};
  for (const k in CFG.types) LABELS[k] = CFG.types[k].label.toUpperCase();
  const DISH_NAMES = { burger: 'Burger', pizza: 'Pizza', pasta: 'Pasta', salad: 'Salad', steak: 'Steak', fries: 'Fries', coffee: 'Coffee', juice: 'Juice', lemonade: 'Lemonade', cake: 'Cake', icecream: 'Ice cream' };
  const SERVE_LINES = ['Perfect delivery!', 'Right on time!', 'Hot and fresh!', 'Bon appétit!'];
  const TIP_LINES = { 5: ['Happy diners!', 'Five stars!', 'Wonderful service!'], 4: ['Lovely service!', 'Nicely done!'], 3: ['Not bad.', 'They were fine.'], 2: ['A little slow…', 'They expected more.'], 1: ['They tipped in sighs.'] };

  const TEMPLATE = () => `
  <div class="wr-shell">
    <header class="wr-top">
      <div class="wr-brand">${ICON.logo}<span>WAITER RUSH</span></div>
      <div class="wr-controls">
        <button type="button" class="wr-icon-btn" data-act="pause" aria-label="Pause" hidden>${ICON.pause}</button>
        <button type="button" class="wr-icon-btn" data-act="sound" aria-pressed="false" aria-label="Turn sound on">${ICON.soundOff}</button>
        <button type="button" class="wr-icon-btn" data-act="expand" aria-pressed="false" aria-label="Expand game">${ICON.expand}</button>
      </div>
    </header>
    <div class="wr-stage" aria-label="Waiter Rush restaurant floor">
      <canvas class="wr-canvas" aria-hidden="true"></canvas>
      <div class="wr-board">
        <div class="wr-hud" hidden>
          <div class="wr-bar">
            <div class="wr-cell wr-tips" title="Tips">${ICON.coin}<b>$0</b></div>
            <div class="wr-cell wr-served" title="Diners served">${ICON.people}<b>0</b></div>
            <div class="wr-cell wr-time" title="Shift time">${ICON.clock}<b>0:00</b></div>
            <div class="wr-cell wr-rep" title="Reputation" role="meter" aria-label="Reputation" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100">${ICON.heart}<span class="wr-rep-bar"><i></i></span></div>
          </div>
          <div class="wr-row2">
            <span class="wr-streak" title="Service streak">${ICON.flame}<b>0</b><em>×1</em></span>
            <span class="wr-chips"></span>
          </div>
        </div>
        <div class="wr-banner" role="status"><b></b><span></span></div>
        <div class="wr-callout" aria-hidden="true"></div>
        <div class="wr-hint" aria-live="polite"></div>
        <button type="button" class="wr-power" data-act="power" aria-label="No power-up yet" hidden><span class="wr-power-ico"></span><span class="wr-power-txt"></span><i class="wr-power-ring"></i></button>
      </div>
      <div class="wr-screen wr-welcome" data-screen="welcome">
        <div class="wr-card wr-welcome-card">
          <h1 class="wr-title">WAITER<span>RUSH</span></h1>
          <p class="wr-tagline">Happy diners. Bigger tips. Total chaos.</p>
          <p class="wr-intro">Take orders, serve food, collect tips and survive the dinner rush. How long can you keep your diners happy?</p>
          <ol class="wr-steps" aria-label="How to play">
            <li data-step="0"><canvas width="44" height="44" data-ico="order"></canvas><span>Tap a table to take the order</span></li>
            <li data-step="1"><canvas width="44" height="44" data-ico="pickup"></canvas><span>Tap the kitchen to pick up food</span></li>
            <li data-step="2"><canvas width="44" height="44" data-ico="serve"></canvas><span>Tap the table with the same number</span></li>
            <li data-step="3"><canvas width="44" height="44" data-ico="tip"></canvas><span>Bring the bill, collect the tip</span></li>
          </ol>
          <p class="wr-step-cap" aria-hidden="true">Tap a table to take the order</p>
          <button type="button" class="wr-btn wr-btn-primary" data-act="play">Play now</button>
          <div class="wr-bests"></div>
          <button type="button" class="wr-link" data-act="sound"><span class="wr-sound-label">Sound is off</span></button>
        </div>
      </div>
      <div class="wr-screen wr-count" data-screen="count" hidden><div class="wr-countnum">3</div></div>
      <div class="wr-screen wr-pause" data-screen="pause" hidden>
        <div class="wr-card">
          <h2>Paused</h2>
          <p>The whole restaurant is frozen in time. Lucky you.</p>
          <div class="wr-stack">
            <button type="button" class="wr-btn wr-btn-primary" data-act="resume">Resume</button>
            <button type="button" class="wr-btn" data-act="endshift">End shift</button>
            <button type="button" class="wr-btn" data-act="restart">Restart</button>
            <button type="button" class="wr-btn wr-btn-quiet" data-act="menu">Main menu</button>
          </div>
        </div>
      </div>
      <div class="wr-screen wr-over" data-screen="over" hidden><div class="wr-card wr-over-card"></div></div>
    </div>
    <p class="wr-foot">A fictional restaurant game. No real payments. Built for putik.ai.</p>
  </div>`;

  function mount(rootEl) {
    rootEl.classList.add('wr-root');
    rootEl.innerHTML = TEMPLATE();
    // On putik.ai the results screen's house button goes back to the Games page (the page sets this attribute).
    const GAMES_URL = rootEl.getAttribute('data-games-url') || '';
    A.useTokens(n => { try { return getComputedStyle(rootEl).getPropertyValue(n).trim(); } catch (e) { return ''; } });
    // Tells the page a run started or ended (putik.ai turns this into a leaderboard entry). Harmless when nothing listens.
    const emitRun = detail => { try { rootEl.dispatchEvent(new CustomEvent('putik:run', { bubbles: true, composed: true, detail })); } catch (e) { /* old browsers */ } };
    const $ = q => rootEl.querySelector(q);
    const els = {
      stage: $('.wr-stage'), canvas: $('.wr-canvas'), board: $('.wr-board'), hud: $('.wr-hud'),
      tips: $('.wr-tips b'), served: $('.wr-served b'), time: $('.wr-time b'), rep: $('.wr-rep'), repBar: $('.wr-rep-bar i'),
      streak: $('.wr-streak'), streakN: $('.wr-streak b'), streakM: $('.wr-streak em'), chips: $('.wr-chips'),
      banner: $('.wr-banner'), callout: $('.wr-callout'), hint: $('.wr-hint'),
      power: $('.wr-power'), powerIco: $('.wr-power-ico'), powerTxt: $('.wr-power-txt'), powerRing: $('.wr-power-ring'),
      screens: rootEl.querySelectorAll('[data-screen]'), countNum: $('.wr-countnum'),
      over: $('.wr-over-card'), bests: $('.wr-bests'), steps: rootEl.querySelectorAll('.wr-steps li'), stepCap: $('.wr-step-cap'),
      pauseBtn: $('[data-act="pause"]'), soundBtn: $('.wr-icon-btn[data-act="sound"]'), soundLabel: $('.wr-sound-label'), expandBtn: $('[data-act="expand"]')
    };
    const ctx = els.canvas.getContext('2d');
    let store = Store.load();
    const reduceMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!(reduceMq && reduceMq.matches);

    // ---- state ----
    let mode = 'welcome', game = null, bot = null, result = null, isDemo = true;
    let raf = 0, lastTs = 0, timers = [];
    let cssW = 0, cssH = 0, dpr = 1, k = 1, ox = 0, oy = 0;
    let particles = [], floaters = [], hot = 0, hotUntil = 0;
    let shown = {}, bannerQ = [], bannerUntil = 0, calloutUntil = 0, hintKey = '', stepT = 0, step = 0;
    let flags = {};
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

    /* ---------- sizing: the 400 x 640 floor is letterboxed into the stage ---------- */
    function resize() {
      const r = els.stage.getBoundingClientRect();
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
      dpr = Math.min(2, root.devicePixelRatio || 1);
      els.canvas.width = Math.round(cssW * dpr); els.canvas.height = Math.round(cssH * dpr);
      k = Math.min(cssW / LW, cssH / LH);
      // tall phones: the floor sits at the bottom and the kitchen wall carries on above it
      ox = (cssW - LW * k) / 2; oy = cssH - LH * k;
      Object.assign(els.board.style, { left: ox + 'px', top: oy + 'px', width: LW * k + 'px', height: LH * k + 'px' });
      els.board.style.setProperty('--k', k.toFixed(4));
      // on tall screens banners use the free space above the kitchen instead of covering tables
      const free = oy / k;
      els.board.style.setProperty('--banner-y', String(free > 100 ? Math.round(-free / 2 - 30) : 62));
      drawStepIcons();
    }
    const ro = root.ResizeObserver ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(els.stage); else root.addEventListener('resize', resize);

    /* ---------- effects (in game time, so they freeze with the game) ---------- */
    const now = () => (game ? game.state.t : 0);
    function float(x, y, text, color, size, opts) {
      opts = opts || {};
      if (floaters.length > 14) floaters.shift();
      floaters.push({ x: clamp(x, 40, 360), y, text, color, size: size || 12, t0: now() + (opts.delay || 0), life: opts.life || 1100, rise: opts.rise, big: opts.big, outline: opts.outline });
    }
    function burst(x, y, n, colors, o) {
      o = o || {};
      if (reduced()) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const a = rand(0, Math.PI * 2), sp = rand(20, o.max || 120);
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.up || 40), g: o.g == null ? 1 : o.g, color: pickR(colors), kind: o.kind || 'conf', t0: now(), life: o.life || rand(600, 1000) });
      }
      if (particles.length > 220) particles.splice(0, particles.length - 220);
    }
    function sweepFx() {
      const t = now();
      floaters = floaters.filter(f => t - f.t0 < f.life);
      particles = particles.filter(p => t - p.t0 < p.life);
    }
    function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

    function banner(title, sub, kind) {
      const t = performance.now();
      if (t < bannerUntil || mode !== 'play') { if (bannerQ.length < 3) bannerQ.push([title, sub, kind]); return; }
      els.banner.querySelector('b').textContent = title;
      els.banner.querySelector('span').textContent = sub;
      els.banner.className = 'wr-banner' + (kind ? ' k-' + kind : '');
      restart(els.banner, 'go');
      bannerUntil = t + 2500;
    }
    function callout(text) {
      els.callout.textContent = text;
      restart(els.callout, 'go');
      calloutUntil = performance.now() + 1400;
    }

    /* ---------- the "how it works" strip on the welcome card ---------- */
    function drawStepIcons() {
      rootEl.querySelectorAll('canvas[data-ico]').forEach(cv => {
        const s = Math.min(2, root.devicePixelRatio || 1);
        cv.width = 44 * s; cv.height = 44 * s;
        const c = cv.getContext('2d');
        c.setTransform(s * 1.25, 0, 0, s * 1.25, 22 * s, 22 * s);
        const kind = cv.dataset.ico;
        if (kind === 'order') A.icon(c, 'order', 0, 0);
        else if (kind === 'pickup') { A.dish(c, 'burger', -2, 3, 1); A.tag(c, 3, 9, -8, 0.9); }
        else if (kind === 'serve') { A.dish(c, 'pizza', 0, 2, 1); A.tag(c, 3, 9, -8, 0.9); }
        else { c.fillStyle = '#f2c46b'; c.strokeStyle = '#a86f37'; c.lineWidth = 1.4; for (const [x, y] of [[-6, 4], [2, 6], [-1, -1], [7, 1]]) { c.beginPath(); c.arc(x, y, 5, 0, Math.PI * 2); c.fill(); c.stroke(); } }
      });
    }

    /* ---------- HUD ---------- */
    function set(key, val, fn) { if (shown[key] !== val) { shown[key] = val; fn(val); } }
    function renderHud() {
      const s = game.state;
      set('tips', s.tips, v => { els.tips.textContent = money(v); });
      set('diners', s.diners, v => { els.served.textContent = num(v); });
      set('time', Math.floor(s.t / 1000), v => { els.time.textContent = clock(v); });
      const rep = Math.round(s.reputation);
      set('rep', rep, v => {
        els.repBar.style.transform = `scaleX(${v / CFG.reputation.start})`;
        els.rep.classList.toggle('low', v <= 30);
        els.rep.classList.toggle('mid', v > 30 && v <= 60);
        els.rep.setAttribute('aria-valuenow', String(v));
      });
      set('streak', s.streak + '|' + s.mult, () => {
        els.streakN.textContent = s.streak;
        els.streakM.textContent = '×' + s.mult;
        els.streak.classList.toggle('hot', s.mult > 1);
      });
      // context chips: phase, event, active power-up
      const chips = [];
      if (s.event) chips.push(['event', s.event.title, s.event.left / s.event.total]);
      else chips.push(['phase', game.phase().name, null]);
      const ck = chips.map(c => c[0] + c[1]).join();
      set('chips', ck, () => { els.chips.innerHTML = chips.map(([kk, l, f]) => `<span class="wr-chip k-${kk}">${esc(l)}${f != null ? '<i></i>' : ''}</span>`).join(''); });
      if (s.event) { const i = els.chips.querySelector('i'); if (i) i.style.transform = `scaleX(${clamp(s.event.left / s.event.total, 0, 1)})`; }
      // power-up button
      const P = s.power;
      const pk = (P.held || '') + '|' + (P.active || '');
      set('power', pk, () => {
        const kind = P.active || P.held;
        els.power.hidden = !kind;
        if (!kind) return;
        els.powerIco.innerHTML = ICON[kind];
        els.powerTxt.textContent = P.active ? POWER[kind][2] : 'Use';
        els.power.classList.toggle('ready', !!P.held);
        els.power.classList.toggle('active', !!P.active);
        els.power.setAttribute('aria-label', P.held ? `Use power-up: ${POWER[kind][0].toLowerCase()}` : `${POWER[kind][0].toLowerCase()} is active`);
      });
      if (P.active) els.powerRing.style.setProperty('--f', clamp(P.left / P.total, 0, 1).toFixed(3));
      els.hud.classList.toggle('busy', s.pressure > 1.4);
    }
    function renderHint() {
      if (isDemo || mode !== 'play' || store.plays >= 2) { set('hint', '', v => { els.hint.textContent = v; els.hint.classList.remove('on'); }); return; }
      const s = game.state;
      let h = '';
      if (s.tablesDone < 3) {
        const W = s.waiter;
        const ord = s.tables.find(t => t.state === 'order');
        const bill = s.tables.find(t => t.state === 'bill');
        const dirty = s.tables.find(t => t.state === 'dirty');
        if (W.carry.length) h = `Tap table ${W.carry[0].table} to serve the ${DISH_NAMES[W.carry[0].kind].toLowerCase()}`;
        else if (s.kitchen.counter.length) h = 'Food is ready. Tap the kitchen pass to pick it up';
        else if (ord) h = `Table ${ord.id} is ready to order. Tap the table`;
        else if (bill) h = `Table ${bill.id} wants the bill. Tap the table`;
        else if (dirty && s.queue.length) h = `Tap table ${dirty.id} to clean it for the next guests`;
        else if (s.queue.length && s.tables.some(t => t.open && t.state === 'free')) h = 'Guests are waiting. Tap the door to seat them';
        else if (s.kitchen.tickets.length) h = 'The kitchen is cooking. You can queue up to 3 tasks';
        else if (s.t < 8000) h = 'Diners are reading the menu…';
        if (s.waiter.cur || s.actions.length) h = h && s.actions.length ? '' : h;
      }
      set('hint', h, v => { els.hint.textContent = v; els.hint.classList.toggle('on', !!v); });
    }

    /* ---------- engine events → feedback ---------- */
    const T = id => game.state.tables[id - 1];
    function onEvents(evs, demo) {
      const s = game.state;
      for (const e of evs) {
        switch (e.type) {
          case 'queued': if (!demo) Sfx.tap(); break;
          case 'cancel': if (!demo) Sfx.cancel(); break;
          case 'queueFull': if (!demo) { Sfx.nope(); float(s.waiter.x, s.waiter.y - 46, '3 tasks max', '#fff3d6', 11); } break;
          case 'nothing': if (!demo) { Sfx.nope(); const p = posOf(e.target); float(p[0], p[1] + 30, 'Nothing to do yet', '#fff3d6', 10, { life: 900 }); } break;
          case 'skip': if (!demo && e.arrived) { const p = posOf(e.target); float(p[0], p[1] + 30, 'Nothing needed', '#fff3d6', 10, { life: 900 }); } break;
          case 'arrive': if (!demo) Sfx.door(); break;
          case 'seat': case 'hostSeat': if (!demo) Sfx.seat(); break;
          case 'points': if (e.x != null && e.points >= 20) float(e.x, e.y - 24, '+' + e.points, '#fff3d6', 10, { life: 800, rise: 18 }); break;
          case 'ordered': if (!demo) { Sfx.order(); } burst(T(e.table).x, T(e.table).y - 20, 5, ['#fffaf0', '#f2c46b'], { max: 60, g: 0.6 }); break;
          case 'qrOrder': float(T(e.table).x, T(e.table).y - 74, 'Ordered by QR', '#bfe6a8', 10); if (!demo) Sfx.qr(); flags.qrOrder = true; break;
          case 'dishReady': hot = e.dish.id; hotUntil = now() + 900; if (!demo) Sfx.bell(); break;
          case 'pickup': if (!demo) Sfx.pickup(); break;
          case 'served': {
            const t = T(e.table);
            burst(t.x, t.y - 6, 10, ['#f2c46b', '#fffaf0', '#d2b3e6'], { kind: 'spark', max: 90, g: 0 });
            if (!demo) {
              Sfx.serve(); buzz(10);
              if (e.multi) float(t.x, t.y - 80, 'Double delivery!', '#f2c46b', 13, { big: true });
              else if (Math.random() < 0.3) float(t.x, t.y - 80, pickR(SERVE_LINES), '#fffaf0', 12);
            }
            break;
          }
          case 'wrong': { const t = T(e.table); float(t.x, t.y - 80, 'Wrong table!', '#ffc7b5', 13, { big: true }); if (!demo) { Sfx.wrong(); buzz([30, 30, 30]); } break; }
          case 'request': if (!demo) Sfx.request(); break;
          case 'requestDone': if (!demo) Sfx.serve(); break;
          case 'requestMissed': { const t = T(e.table); float(t.x, t.y - 80, 'They gave up waiting', '#ffc7b5', 11); if (!demo) Sfx.leave(); break; }
          case 'qrPay': { const t = T(e.table); float(t.x, t.y - 82, 'Paying by QR', '#bfe6a8', 11); if (!demo) Sfx.qr(); break; }
          case 'qrPaid': if (!demo) Sfx.qr(); break;
          case 'paid': { const t = T(e.table); if (e.tap) float(t.x, t.y - 92, 'Tap to Pay', '#bfe6a8', 10, { life: 900 }); else if (e.split) float(t.x, t.y - 92, s.unlocked.split ? 'Split in one tap' : 'Splitting the bill…', '#fff3d6', 10, { life: 900 }); break; }
          case 'tip': {
            const t = T(e.table);
            if (e.grumpy) { float(t.x, t.y - 64, 'No tip', '#ffc7b5', 14, { big: true }); if (!demo) Sfx.leave(); break; }
            float(t.x, t.y - 64, '+' + money(e.tip) + ' tip', '#f2c46b', e.tip >= 25 ? 18 : 15, { big: true, life: 1400, rise: 34 });
            float(t.x, t.y - 46, '★'.repeat(e.stars), '#f2c46b', 10, { life: 1300, rise: 30, delay: 120 });
            burst(t.x, t.y - 20, Math.min(22, 6 + e.tip), ['#f2c46b'], { kind: 'coin', max: 110, up: 90, g: 1.4 });
            if (!demo) {
              Sfx.tip(e.tip); buzz([15, 30, 15]);
              if (e.stars <= 2 || Math.random() < 0.35) float(t.x, t.y - 96, pickR(TIP_LINES[e.stars]), '#fffaf0', 11, { delay: 250 });
            }
            break;
          }
          case 'leave': { const t = T(e.table); float(t.x, t.y - 64, 'Walked out', '#ffc7b5', 14, { big: true }); if (!demo) { Sfx.leave(); buzz([40, 30, 40]); restart(els.rep, 'hurt'); } break; }
          case 'leaveDoor': float(112, 520, 'Gave up waiting', '#ffc7b5', 12); if (!demo) { Sfx.leave(); restart(els.rep, 'hurt'); } break;
          case 'binned': float(200, 160, 'Dish sent back', '#fff3d6', 10); break;
          case 'clean': { const t = T(e.table); burst(t.x, t.y, 10, ['#fffaf0', '#f2c46b'], { kind: 'spark', max: 70, g: 0 }); if (!demo) Sfx.clean(); break; }
          case 'reputation': if (e.delta < 0 && !demo) restart(els.rep, 'hurt'); else if (e.delta > 0 && !demo) restart(els.rep, 'heal'); break;
          case 'streak': if (!demo) { callout(e.text); Sfx.streak(); buzz(12); } break;
          case 'streakLost': if (!demo) float(s.waiter.x, s.waiter.y - 50, 'Streak lost', '#ffc7b5', 11); break;
          case 'multUp': if (!demo) restart(els.streak, 'pop'); break;
          case 'unlock': if (!demo) { banner(e.title, e.sub, 'tech'); Sfx.unlock(); buzz([10, 30, 10]); } break;
          case 'event': if (!demo) { banner(e.title, e.sub, 'event'); Sfx.event(); flags[e.kind] = true; } break;
          case 'inspection': if (!demo) banner(e.passed ? 'INSPECTION PASSED' : 'INSPECTION NOTED', e.passed ? 'Spotless. +$30 and a little reputation' : 'A few messy tables. Nothing lost', e.passed ? 'tech' : 'event'); break;
          case 'phase': if (!demo && e.index > 0) { banner(e.name.toUpperCase(), PHASE_SUB[e.index] || '', 'phase'); Sfx.setEnergy(e.index * 2); } break;
          case 'tableOpen': { const t = T(e.table); burst(t.x, t.y, 14, ['#f2c46b', '#fffaf0'], { kind: 'spark', max: 100, g: 0 }); float(t.x, t.y - 40, 'Table ' + e.table + ' is open', '#f2c46b', 12); break; }
          case 'powerReady': if (!demo) { restart(els.power, 'pop'); Sfx.power(); float(360, 556, 'Power-up!', '#f2c46b', 12); } break;
          case 'power': if (!demo) { const p = POWER[e.kind]; banner(p[0], p[1], 'power'); Sfx.power(); buzz(15); } break;
          case 'over': if (!demo) finish(); break;
        }
      }
    }
    function posOf(target) {
      if (!target) return [200, 300];
      if (target.kind === 'kitchen') { if (target.dish) { const i = game.state.kitchen.counter.findIndex(d => d.id === target.dish); if (i >= 0) return [A.SLOT_X(i), 120]; } return [200, 128]; }
      if (target.kind === 'door') return [112, 548];
      const t = T(target.id); return [t.x, t.y];
    }
    function badgePos(target) {
      if (target.kind === 'kitchen') { const p = posOf(target); return [p[0] + (target.dish ? 0 : 0), target.dish ? 100 : 146]; }
      if (target.kind === 'door') return [80, 534];
      const t = T(target.id); return [t.x + (t.x < 200 ? -44 : 44), t.y - 40];
    }

    /* ---------- drawing ---------- */
    function draw() {
      const s = game.state;
      const c = ctx;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#26102f'; c.fillRect(0, 0, cssW, cssH);
      if (ox > 4) { // quiet striped wallpaper either side on wide screens
        c.fillStyle = 'rgba(246,236,217,.035)';
        for (let x = ox - 14; x > -14; x -= 28) c.fillRect(x, 0, 12, cssH);
        for (let x = ox + LW * k + 2; x < cssW; x += 28) c.fillRect(x, 0, 12, cssH);
      }
      if (oy > 4) { c.fillStyle = '#32173f'; c.fillRect(ox, 0, LW * k, oy + 1); decorTop(c); }
      c.save();
      c.translate(ox, oy); c.scale(k, k);
      c.beginPath(); c.rect(0, 0, LW, LH); c.clip();
      const readyFor = {}, readyIds = {};
      for (const d of s.kitchen.counter) { readyFor[d.party] = true; readyIds[d.id] = true; }
      const badges = [];
      const W = s.waiter;
      const list = (W.cur ? [W.cur.target] : []).concat(s.actions);
      list.forEach((tg, i) => { const p = badgePos(tg); badges.push({ x: p[0], y: p[1], n: i + 1, active: i === 0 && !!W.cur }); });
      let path = null;
      if (W.cur && W.cur.stage === 'walk' && W.cur.path.length) path = [[W.x, W.y]].concat(W.cur.path.map(n => CFG.nodes[n]));
      A.frame(c, s, CFG, s.t, {
        dpr: Math.round(dpr * k * 100) / 100, sec: s.t / 1000, labels: LABELS, readyFor, readyIds, reduced: reduced(),
        qrSec: CFG.qrPayMs / 1000, isSplit: t => !!(t.party && CFG.types[t.party.type].split && !s.unlocked.split),
        particles, floaters, badges, path, speedy: s.power.active === 'speedy', hot: s.t < hotUntil ? hot : 0
      });
      c.restore();
    }

    // string lights and a chalkboard of today's specials above the kitchen on tall screens
    function decorTop(c) {
      const h = oy / k;
      c.save(); c.translate(ox, 0); c.scale(k, k);
      c.beginPath(); c.rect(0, 0, LW, h + 1); c.clip();
      const yb = h - 4;
      if (h > 70) {
        const bw = 190, bh = Math.min(64, h - 30), by = yb - bh - 6;
        c.fillStyle = '#a86f37'; c.beginPath(); c.roundRect ? c.roundRect(200 - bw / 2 - 5, by - 5, bw + 10, bh + 10, 8) : c.rect(200 - bw / 2 - 5, by - 5, bw + 10, bh + 10); c.fill();
        c.fillStyle = '#2b3a33'; c.fillRect(200 - bw / 2, by, bw, bh);
        c.fillStyle = '#f2c46b'; c.font = '800 11px Sora, Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText("TODAY'S SPECIALS", 200, by + bh * 0.3);
        c.fillStyle = 'rgba(246,236,217,.82)'; c.font = '600 9.5px Inter, sans-serif';
        const later = game.state.t / 1000 >= CFG.menu.laterAt;
        c.fillText(later ? 'Steak · Fries · Pasta · Pizza' : 'Burger · Pizza · Pasta · Salad', 200, by + bh * 0.62);
        if (bh > 50) { c.fillStyle = 'rgba(246,236,217,.5)'; c.font = '500 8px Inter, sans-serif'; c.fillText('Tips appreciated', 200, by + bh * 0.85); }
      }
      // a sagging string of warm bulbs
      const y0 = Math.max(10, h - (h > 70 ? 96 : 16));
      c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.2; c.beginPath();
      for (let x = 0; x <= 400; x += 4) { const y = y0 + Math.sin((x / 100) * Math.PI) * 8; x ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
      for (let x = 20; x < 400; x += 40) {
        const y = y0 + Math.sin((x / 100) * Math.PI) * 8 + 4;
        const g = c.createRadialGradient(x, y, 1, x, y, 14); g.addColorStop(0, 'rgba(255,214,130,.55)'); g.addColorStop(1, 'rgba(255,214,130,0)');
        c.fillStyle = g; c.fillRect(x - 14, y - 14, 28, 28);
        c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    /* ---------- screens ---------- */
    function show(name) {
      mode = name;
      els.screens.forEach(el => { el.hidden = el.dataset.screen !== name; });
      els.hud.hidden = !(name === 'play' || name === 'pause' || name === 'count');
      els.pauseBtn.hidden = name !== 'play';
      if (name !== 'play') { els.power.hidden = true; shown.power = undefined; }
      els.hint.classList.remove('on'); shown.hint = undefined;
      rootEl.classList.toggle('is-playing', name === 'play' || name === 'count');
      rootEl.classList.toggle('is-paused', name === 'pause');
      rootEl.dataset.mode = name;
    }
    function renderWelcome() {
      const b = store.best;
      els.bests.innerHTML = b.score
        ? `<span>${ICON.trophy}Best <b>${num(b.score)}</b></span><span>${ICON.clock}Longest shift <b>${clock(b.seconds)}</b></span><span>${ICON.coin}Best tips <b>${money(b.tips)}</b></span>`
        : '<span>No personal best yet. Your first table is waiting.</span>';
      syncSound();
    }
    function newDemo() {
      game = E.createGame(CFG, Math.random, {});
      bot = E.autopilot(game, CFG, { think: 0.35, sloppy: 0.04, plan: true }, Math.random);
      isDemo = true;
      // start the preview mid-service so the room is already lively
      for (let i = 0; i < 1500 && !game.state.over; i++) { bot.update(0.016); game.update(16); }
      game.drain();
      particles = []; floaters = []; shown = {};
    }
    function startGame() {
      clearTimers();
      emitRun({ phase: 'start', board: 'main' });
      game = E.createGame(CFG, Math.random, {});
      bot = null; result = null; isDemo = false; flags = {};
      particles = []; floaters = []; shown = {}; bannerQ = []; bannerUntil = 0;
      els.banner.className = 'wr-banner'; els.callout.className = 'wr-callout';
      renderHud();
      show('count');
      const seq = ['3', '2', '1', 'Doors open!'];
      seq.forEach((n, i) => later(() => { els.countNum.textContent = n; restart(els.countNum, 'tick'); Sfx.count(i === seq.length - 1); }, i * 420));
      later(() => {
        show('play'); lastTs = 0;
        Sfx.setEnergy(0);
        if (Sfx.enabled) Sfx.musicStart();
      }, seq.length * 420 + 200);
    }
    function pause(p) {
      if (p && mode === 'play') { show('pause'); Sfx.musicStop(); const b = rootEl.querySelector('[data-act="resume"]'); b && b.focus({ preventScroll: true }); }
      else if (!p && mode === 'pause') { show('play'); lastTs = 0; bannerUntil = 0; if (Sfx.enabled) Sfx.musicStart(); }
    }
    function toMenu() { clearTimers(); Sfx.musicStop(); newDemo(); renderWelcome(); show('welcome'); }
    function endShift() { if (mode === 'pause' || mode === 'play') { show('play'); game.endShift(); onEvents(game.drain(), false); } }

    function finish() {
      Sfx.musicStop();
      mode = 'ending';
      const R = game.results();
      emitRun({ phase: 'end', board: 'main', score: R.score, stats: { tips: R.tips, diners: R.diners, seconds: R.seconds } });
      const d = store;
      const prevBest = d.best.score;
      const isBest = R.score > prevBest && R.score > 0;
      const msg = E.messageFor(R, { isBest, plays: d.plays, billRush: !!flags.billRush, birthday: !!flags.birthday });
      d.best.score = Math.max(d.best.score, R.score);
      d.best.tips = Math.max(d.best.tips, R.tips);
      d.best.seconds = Math.max(d.best.seconds, R.seconds);
      d.best.diners = Math.max(d.best.diners, R.diners);
      d.best.streak = Math.max(d.best.streak, R.bestStreak);
      d.totals.tips += R.tips; d.totals.diners += R.diners; d.totals.tables += R.tables; d.totals.qr += R.qrPays;
      d.last = { score: R.score, tips: R.tips, diners: R.diners, seconds: R.seconds };
      d.plays++;
      Store.save();
      result = Object.assign({}, R, { msg, isBest, prevBest, causeLine: E.causeText(R) });
      later(() => { renderOver(result); show('over'); if (isBest && d.plays > 1) { Sfx.best(); buzz([20, 40, 20, 40, 60]); } else Sfx.over(); }, R.cause === 'ended' ? 200 : 1100);
    }
    function renderOver(R) {
      const stat = (v, l) => `<div class="wr-stat"><b>${v}</b><span>${l}</span></div>`;
      els.over.innerHTML = `
        <p class="wr-cause">${esc(R.causeLine)}</p>
        <div class="wr-final">0</div>
        <p class="wr-final-sub">points</p>
        ${R.isBest && store.plays > 1 ? '<div class="wr-best-badge">NEW PERSONAL BEST</div>' : ''}
        <div><span class="wr-rank">${ICON.trophy}<span>${esc(R.rank)}</span></span></div>
        <p class="wr-msg">${esc(R.msg)}</p>
        <div class="wr-stats">
          ${stat(money(R.tips), 'Tips earned')}
          ${stat(R.diners, 'Diners served')}
          ${stat(R.tables, 'Tables completed')}
          ${stat(clock(R.seconds), 'Shift length')}
          ${stat(R.bestStreak, 'Highest streak')}
          ${stat(R.tables ? '★ ' + R.rating.toFixed(1) : '–', 'Satisfaction')}
          ${stat(R.correct, 'Correct deliveries')}
          ${stat(R.unhappy, 'Unhappy diners')}
          ${stat(R.qrPays, 'QR payments')}
        </div>
        <p class="wr-pb">Personal best <b>${num(Math.max(R.prevBest, R.score))}</b> · Longest shift <b>${clock(store.best.seconds)}</b></p>
        <div class="wr-actions">
          <button type="button" class="wr-btn wr-btn-primary" data-act="again">Play again</button>
          <div class="wr-row">
            <button type="button" class="wr-btn" data-act="share">${ICON.share}Share</button>
            ${GAMES_URL ? `<button type="button" class="wr-btn" data-act="games">${ICON.menu}All games</button>` : `<button type="button" class="wr-btn" data-act="menu">${ICON.menu}Menu</button>`}
          </div>
          <p class="wr-status" aria-live="polite"></p>
        </div>`;
      const fin = els.over.querySelector('.wr-final'), rank = els.over.querySelector('.wr-rank');
      const dur = reduced() ? 0 : 1100, t0 = performance.now();
      (function count(t) {
        const q = dur ? Math.min(1, (t - t0) / dur) : 1;
        fin.textContent = num(R.score * (1 - Math.pow(1 - q, 3)));
        if (q < 1) requestAnimationFrame(count); else rank.classList.add('go');
      })(t0);
      const again = els.over.querySelector('[data-act="again"]'); again && again.focus({ preventScroll: true });
    }

    /* ---------- loop ---------- */
    function frame(ts) {
      raf = requestAnimationFrame(frame);
      const dt = lastTs ? Math.min(50, ts - lastTs) : 16;
      lastTs = ts;
      if (!game) return;
      const live = mode === 'play' || mode === 'welcome';
      if (live && !game.state.over) {
        if (bot) bot.update(dt / 1000);
        game.update(dt);
        onEvents(game.drain(), isDemo);
        if (isDemo && game.state.over) newDemo();
        sweepFx();
      }
      if (mode === 'welcome' && !reduced()) {
        stepT += dt;
        if (stepT > 1600) { stepT = 0; step = (step + 1) % 4; els.steps.forEach((li, i) => li.classList.toggle('on', i === step)); els.stepCap.textContent = els.steps[step].textContent.trim(); }
      }
      if (mode === 'play' && bannerQ.length && performance.now() > bannerUntil) banner(...bannerQ.shift());
      if (mode === 'play' && calloutUntil && performance.now() > calloutUntil) { calloutUntil = 0; }
      draw();
      if (mode === 'play' || mode === 'pause' || mode === 'count') { renderHud(); renderHint(); }
    }

    /* ---------- input ---------- */
    function targetAt(lx, ly) {
      const s = game.state;
      // dishes on the pass first, then tables (including their speech bubbles), then the kitchen and the door
      for (let i = 0; i < s.kitchen.counter.length; i++) {
        if (Math.abs(lx - A.SLOT_X(i)) < 19 && Math.abs(ly - 120) < 16) return { kind: 'kitchen', dish: s.kitchen.counter[i].id };
      }
      for (const t of s.tables) if (Math.abs(lx - t.x) < 66 && ly > t.y - 78 && ly < t.y + 46) return { kind: 'table', id: t.id };
      if (ly >= 40 && ly <= 160) return { kind: 'kitchen' };
      if (ly > 520) return { kind: 'door' };
      return null;
    }
    function tapTarget(target) {
      if (mode !== 'play' || !target) return;
      // a tapped dish that is not on the counter any more just means "the kitchen"
      game.tap(target);
      onEvents(game.drain(), false);
    }
    els.stage.addEventListener('pointerdown', e => {
      if (mode !== 'play') return;
      if (e.target.closest('button')) return;
      const r = els.stage.getBoundingClientRect();
      const lx = (e.clientX - r.left - ox) / k, ly = (e.clientY - r.top - oy) / k;
      if (lx < 0 || ly < 0 || lx > LW || ly > LH) return;
      e.preventDefault();
      const target = targetAt(lx, ly);
      if (target) {
        burst(lx, ly, 4, ['#fffaf0'], { kind: 'spark', max: 40, g: 0, life: 380 });
        tapTarget(target);
      }
    });
    els.stage.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });
    function usePower() { if (mode === 'play' && game.activatePower()) onEvents(game.drain(), false); }
    function onKey(e) {
      const key = e.key;
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (mode === 'play') {
        if (/^[1-6]$/.test(key)) { e.preventDefault(); tapTarget({ kind: 'table', id: +key }); }
        else if (key === 'k' || key === 'K') { e.preventDefault(); tapTarget({ kind: 'kitchen' }); }
        else if (key === 'd' || key === 'D' || key === 'e' || key === 'E') { e.preventDefault(); tapTarget({ kind: 'door' }); }
        else if (key === ' ') { e.preventDefault(); usePower(); }
        else if (key === 'Escape' || key === 'p' || key === 'P') { e.preventDefault(); pause(true); }
      } else if (mode === 'pause' && (key === 'Escape' || key === 'p' || key === 'P')) { e.preventDefault(); pause(false); }
      else if (key === 'Escape' && rootEl.classList.contains('is-expanded')) toggleExpand(false);
    }
    document.addEventListener('keydown', onKey);

    function syncSound() {
      els.soundBtn.setAttribute('aria-pressed', String(Sfx.enabled));
      els.soundBtn.setAttribute('aria-label', Sfx.enabled ? 'Turn sound off' : 'Turn sound on');
      els.soundBtn.innerHTML = Sfx.enabled ? ICON.soundOn : ICON.soundOff;
      els.soundLabel.innerHTML = (Sfx.enabled ? ICON.soundOn : ICON.soundOff) + (Sfx.enabled ? 'Sound is on' : 'Sound is off');
    }
    function toggleSound() {
      Sfx.setEnabled(!Sfx.enabled);
      store.sound = Sfx.enabled; Store.save();
      syncSound();
      if (Sfx.enabled && mode === 'play') Sfx.musicStart();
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
      later(resize, 30);
    }
    function status(t) { const el = els.over.querySelector('.wr-status'); if (el) el.textContent = t; }
    // On putik.ai the site's share sheet makes an Instagram Story image from this result;
    // elsewhere (or if the sheet can't load) the text share below is used.
    function shareSheet(detail) {
      if (!rootEl.hasAttribute('data-share-sheet')) return false;
      try { rootEl.dispatchEvent(new CustomEvent('putik:share', { bubbles: true, composed: true, detail: Object.assign({ fallback: textShare }, detail) })); return true; }
      catch (e) { return false; }
    }
    function share() {
      const R = result;
      if (!R) return;
      if (!shareSheet({ game: 'waiter-rush', results: R, extras: { best: Math.max(R.prevBest || 0, R.score), isBest: !!(R.isBest && store.plays > 1) } })) textShare();
    }
    async function textShare() {
      const R = result;
      const m = Math.floor(R.seconds / 60);
      const dur = R.seconds < 60 ? `${R.seconds} seconds` : `${m} ${m === 1 ? 'minute' : 'minutes'}`;
      const text = `I served ${R.diners} ${R.diners === 1 ? 'diner' : 'diners'}, earned ${money(R.tips)} in tips and survived ${dur} of ${R.seconds >= 120 ? 'dinner rush' : 'service'}. Think you can handle the restaurant? Play Waiter Rush at putik.ai.`;
      if (navigator.share) { try { await navigator.share({ title: 'Waiter Rush', text }); status('Shared. Good luck to them.'); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(text); status('Result copied. Paste it anywhere.'); }
      catch (e) { status(text); }
    }
    rootEl.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || !rootEl.contains(b)) return;
      const act = b.dataset.act;
      if (act === 'play' || act === 'again' || act === 'restart') startGame();
      else if (act === 'pause') pause(true);
      else if (act === 'resume') pause(false);
      else if (act === 'endshift') endShift();
      else if (act === 'games') location.href = GAMES_URL;
      else if (act === 'menu') toMenu();
      else if (act === 'sound') toggleSound();
      else if (act === 'expand') toggleExpand();
      else if (act === 'share') share();
      else if (act === 'power') usePower();
    });
    // Never keep serving in a background tab
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
    root.addEventListener('blur', () => pause(true));
    // The sound preference applies from the first interaction (browsers need a gesture)
    if (store.sound) {
      const arm = () => { if (!Sfx.enabled) toggleSound(); rootEl.removeEventListener('pointerdown', arm); document.removeEventListener('keydown', arm); };
      rootEl.addEventListener('pointerdown', arm); document.addEventListener('keydown', arm);
    }
    resize();
    newDemo();
    renderWelcome();
    show('welcome');
    els.steps[0].classList.add('on');
    raf = requestAnimationFrame(frame);
    return { start: startGame, get state() { return game && game.state; }, get mode() { return mode; }, get game() { return game; }, tap: tapTarget, pause, endShift, get result() { return result; } };
  }
  root.WaiterRush = { mount };
  function auto() { document.querySelectorAll('[data-waiter-rush]').forEach(el => { if (!el.__wr) el.__wr = mount(el); }); }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto(); }
})(typeof window !== 'undefined' ? window : globalThis);
