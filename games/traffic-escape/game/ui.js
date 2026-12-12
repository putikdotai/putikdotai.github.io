/* Traffic Escape — interface. Draws the city on a canvas, runs the HUD, input, screens and
   storage. Mount anywhere with:
     TrafficEscape.mount(document.querySelector('#traffic-escape'))
   or add data-traffic-escape to an element and it mounts itself. */
(function (root) {
  'use strict';

  const CFG = root.TrafficEscapeConfig, E = root.TrafficEscapeEngine, A = root.TrafficEscapeArt;
  const { Sfx, buzz } = root.TrafficEscapeAudio;
  const PY = CFG.playerY, VH = CFG.viewH, LW = CFG.laneW;
  const ROAD_HALF = LW * 1.5, WALK = 16;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const money = n => '$' + Math.round(Math.max(0, n)).toLocaleString('en-US');
  const num = n => Math.round(Math.max(0, n)).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rand = (a, b) => a + Math.random() * (b - a);
  const pickR = arr => arr[Math.floor(Math.random() * arr.length)];

  /* ---------- storage (its own key; works without localStorage too) ---------- */
  const Store = (() => {
    const KEY = CFG.storageKey;
    const blank = () => ({ schema: 1, best: { score: 0, fare: 0, streak: 0, km: 0 }, last: null, plays: 0,
      totals: { fare: 0, rides: 0, coins: 0, near: 0, perfect: 0 }, unlocked: ['compact'], car: 'compact', sound: false });
    let mem = blank();
    return {
      load() {
        try {
          const v = JSON.parse(root.localStorage.getItem(KEY));
          if (v && typeof v === 'object') {
            mem = Object.assign(blank(), v);
            mem.best = Object.assign(blank().best, v.best || {});
            mem.totals = Object.assign(blank().totals, v.totals || {});
            if (!Array.isArray(mem.unlocked) || !mem.unlocked.includes('compact')) mem.unlocked = ['compact'].concat(Array.isArray(mem.unlocked) ? mem.unlocked : []);
          }
        } catch (e) { /* private mode */ }
        return mem;
      },
      save() { try { root.localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* keep in memory */ } return mem; },
      get data() { return mem; }
    };
  })();

  /* ---------- small SVG icons for the HUD (currentColor) ---------- */
  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    logo: `<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="28" height="28" rx="8" fill="#10202a"/><path d="M11 4v24M21 4v24" stroke="#3a4a58" stroke-width="2" stroke-dasharray="3 3"/><rect x="12.5" y="15" width="7" height="12" rx="3" fill="#21aa58"/><rect x="13.5" y="17" width="5" height="3" rx="1" fill="#0d3d22"/><rect x="5" y="6" width="5" height="9" rx="2" fill="#ffc93c"/><rect x="22" y="9" width="5" height="9" rx="2" fill="#e05a47"/></svg>`,
    pause: `<svg viewBox="0 0 24 24" ${S}><path d="M9 5v14M15 5v14" stroke-width="2.6"/></svg>`,
    soundOff: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`,
    soundOn: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.6 6.4a7.6 7.6 0 0 1 0 11.2"/></svg>`,
    expand: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`,
    collapse: `<svg viewBox="0 0 24 24" ${S}><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>`,
    left: `<svg viewBox="0 0 24 24" ${S}><path d="M14.5 5.5L8 12l6.5 6.5" stroke-width="3"/></svg>`,
    right: `<svg viewBox="0 0 24 24" ${S}><path d="M9.5 5.5L16 12l-6.5 6.5" stroke-width="3"/></svg>`,
    bolt: `<svg viewBox="0 0 24 24"><path d="M13.5 2L5 13.5h6L9.5 22 19 9.5h-6.2z" fill="currentColor"/></svg>`,
    heart: `<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.8 4.5 7 4.5c2 0 3.5 1.1 5 3 1.5-1.9 3-3 5-3 3.2 0 5.4 3.1 4.2 6.6C19.5 15.9 12 20.5 12 20.5z" fill="currentColor"/></svg>`,
    star: `<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z" fill="currentColor"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>`,
    share: `<svg viewBox="0 0 24 24" ${S}><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`,
    garage: `<svg viewBox="0 0 24 24" ${S}><path d="M3 10l9-6 9 6v10H3z"/><path d="M7 20v-6h10v6M7 17h10"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" ${S}><path d="M10 6L4 12l6 6M4 12h16"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" ${S}><rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" ${S}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.8M16 6h3.5c0 3-1.5 4.5-3.7 4.8M12 13v4M8.5 20h7M10 17h4"/></svg>`,
    pin: `<svg viewBox="0 0 24 24"><path d="M12 22s-7-6.6-7-12a7 7 0 0 1 14 0c0 5.4-7 12-7 12z" fill="currentColor"/><circle cx="12" cy="10" r="2.6" fill="#0b1a14"/></svg>`
  };
  const DEST_ICON = {
    airport: '<path d="M2.5 13.5l8-1.5L14 4.5c.6-1.3 2.2-1.3 2.4 0l-.9 7 5.5 1-1 2-5-.3-2 5h-2l.4-5.2-6.4 1.5z" fill="currentColor"/>',
    cafe: '<path d="M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 9h2a2.5 2.5 0 0 1 0 5h-2M8 3v3M12 3v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    office: '<path d="M5 21V4h10v17M15 9h4v12M8 7h4M8 11h4M8 15h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    hotel: '<path d="M3 20V6M3 13h18v7M21 20v-4M7 13v-3h5v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    park: '<path d="M12 21v-6M12 3l6 9H6zM8 21h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
    station: '<path d="M6 4h12v12H6zM6 11h12M8 20l2-4M16 20l-2-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    home: '<path d="M4 11l8-7 8 7v9H4zM10 20v-5h4v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    museum: '<path d="M3 9l9-5 9 5M5 9v9M10 9v9M14 9v9M19 9v9M3 20h18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    market: '<path d="M4 9l2-5h12l2 5M4 9h16v11H4zM4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    shop: '<path d="M6 8h12l-1 12H7zM9 8V6a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'
  };
  const destIcon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${DEST_ICON[k] || DEST_ICON.shop}</svg>`;

  const EVENT_TEXT = {
    rushHour: ['RUSH HOUR', 'Traffic is piling up'],
    rain: ['RAINY DAY', 'Wet roads: lane changes are a touch slower'],
    roadClosed: ['ROAD CLOSED', 'A lane is closed ahead. Watch the arrow'],
    clearHighway: ['CLEAR HIGHWAY', 'Open road. Grab the coins'],
    airportRush: ['AIRPORT RUSH', 'Premium airport fare ×1.5'],
    midnight: ['MIDNIGHT MADNESS', 'Night fares +25%']
  };
  const POWER_TEXT = {
    turbo: ['TURBO', 'Full speed ahead, nothing can hurt you'], time: ['+6 SECONDS', 'Extra time for this passenger'],
    repair: ['REPAIR KIT', 'One health point back'], magnet: ['COIN MAGNET', 'Coins come to you for 7 seconds'],
    shield: ['SHIELD', 'Your next bump is on the house'], clear: ['CLEAR ROAD', 'Traffic pulls over for a moment']
  };
  const DROP_LINES = {
    5: ['Five-star ride!', 'Perfect drop-off!', 'Another happy passenger!', 'Your passenger left a tip!'],
    4: ['Smooth ride!', 'Another happy passenger!', 'Nicely done!'],
    3: ['A little bumpy, but we made it.', 'Arrived. Mostly intact.'],
    2: ['Your passenger is reconsidering their review.', 'That was… a ride.'],
    1: ['They tipped in sighs.', 'Your passenger needs a moment.']
  };

  const TEMPLATE = () => `
  <div class="te-shell">
    <header class="te-top">
      <div class="te-brand">${ICON.logo}<span>TRAFFIC ESCAPE</span></div>
      <div class="te-controls">
        <button type="button" class="te-icon-btn" data-act="pause" aria-label="Pause" hidden>${ICON.pause}</button>
        <button type="button" class="te-icon-btn" data-act="sound" aria-pressed="false" aria-label="Turn sound on">${ICON.soundOff}</button>
        <button type="button" class="te-icon-btn" data-act="expand" aria-pressed="false" aria-label="Expand game">${ICON.expand}</button>
      </div>
    </header>
    <div class="te-stage" aria-label="Traffic Escape road">
      <canvas class="te-canvas" aria-hidden="true"></canvas>
      <div class="te-hud" hidden>
        <div class="te-bar">
          <div class="te-fare"><span class="te-fare-num">$0</span><span class="te-combo" hidden></span></div>
          <div class="te-mission">
            <div class="te-dest"><span class="te-dest-ico"></span><b class="te-dest-name"></b><em class="te-type"></em></div>
            <div class="te-prog"><i></i></div>
            <div class="te-sub"><span class="te-dist">0 m</span><span class="te-obj" hidden></span></div>
          </div>
          <span class="te-timer">${ICON.clock}<b>0</b></span>
        </div>
        <div class="te-bubble" aria-live="polite"></div>
        <div class="te-banner" role="status"><b></b><span></span></div>
        <div class="te-big" aria-hidden="true"></div>
        <div class="te-power-chips"></div>
        <div class="te-vitals"><span class="te-hearts" aria-label="Health"></span><span class="te-rating" aria-label="Passenger rating">${ICON.star}<b>5.0</b></span></div>
      </div>
      <div class="te-screen te-welcome" data-screen="welcome">
        <div class="te-card te-welcome-card">
          <h1 class="te-title">TRAFFIC<span>ESCAPE</span></h1>
          <p class="te-tagline">Beat the traffic. Beat the clock.</p>
          <p class="te-intro">Pick up passengers, dodge traffic and keep your five-star streak alive. How many rides can you complete?</p>
          <button type="button" class="te-btn te-btn-primary" data-act="play">Play now</button>
          <div class="te-bests"></div>
          <div class="te-howto">
            <span><kbd>←</kbd><kbd>→</kbd> or swipe to change lanes</span>
            <span><kbd>Space</kbd> or ${ICON.bolt} to boost</span>
          </div>
          <button type="button" class="te-link te-car-pick" data-act="garage"></button>
        </div>
      </div>
      <div class="te-screen te-count" data-screen="count" hidden><div class="te-countnum">3</div></div>
      <div class="te-screen te-pause" data-screen="pause" hidden>
        <div class="te-card">
          <h2>Paused</h2>
          <p>Your passenger is checking their phone. Take your time.</p>
          <div class="te-stack">
            <button type="button" class="te-btn te-btn-primary" data-act="resume">Resume</button>
            <button type="button" class="te-btn" data-act="restart">Restart</button>
            <button type="button" class="te-btn" data-act="menu">Main menu</button>
          </div>
        </div>
      </div>
      <div class="te-screen te-over" data-screen="over" hidden><div class="te-card te-over-card"></div></div>
      <div class="te-screen te-garage" data-screen="garage" hidden><div class="te-card te-garage-card"></div></div>
    </div>
    <div class="te-pad" aria-label="Driving controls">
      <button type="button" class="te-pad-btn" data-pad="left" aria-label="Change lane left">${ICON.left}</button>
      <button type="button" class="te-pad-btn te-boost-btn" data-pad="boost" aria-label="Boost"><span class="te-boost-ico">${ICON.bolt}</span><span class="te-boost-txt">Boost</span><span class="te-charges"></span></button>
      <button type="button" class="te-pad-btn" data-pad="right" aria-label="Change lane right">${ICON.right}</button>
    </div>
    <p class="te-foot">A fictional arcade game. Please don't drive like this. Built for putik.ai.</p>
  </div>`;

  function mount(rootEl) {
    rootEl.classList.add('te-root');
    rootEl.innerHTML = TEMPLATE();
    // On putik.ai the results screen's house button goes back to the Games page (the page sets this attribute).
    const GAMES_URL = rootEl.getAttribute('data-games-url') || '';
    // Tells the page a run started or ended (putik.ai turns this into a leaderboard entry). Harmless when nothing listens.
    const emitRun = detail => { try { rootEl.dispatchEvent(new CustomEvent('putik:run', { bubbles: true, composed: true, detail })); } catch (e) { /* old browsers */ } };
    const $ = q => rootEl.querySelector(q);
    const els = {
      stage: $('.te-stage'), canvas: $('.te-canvas'), hud: $('.te-hud'),
      fare: $('.te-fare-num'), combo: $('.te-combo'), hearts: $('.te-hearts'), rating: $('.te-rating b'),
      destIco: $('.te-dest-ico'), destName: $('.te-dest-name'), type: $('.te-type'), prog: $('.te-prog i'), obj: $('.te-obj'),
      timer: $('.te-timer'), timerNum: $('.te-timer b'), dist: $('.te-dist'), mission: $('.te-bar'),
      bubble: $('.te-bubble'), banner: $('.te-banner'), big: $('.te-big'), chips: $('.te-power-chips'),
      screens: rootEl.querySelectorAll('[data-screen]'), countNum: $('.te-countnum'),
      over: $('.te-over-card'), garage: $('.te-garage-card'), bests: $('.te-bests'), carPick: $('.te-car-pick'),
      pauseBtn: $('[data-act="pause"]'), soundBtn: $('[data-act="sound"]'), expandBtn: $('[data-act="expand"]'),
      boostBtn: $('.te-boost-btn'), charges: $('.te-charges')
    };
    const ctx = els.canvas.getContext('2d');
    let store = Store.load();

    const reduceMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!(reduceMq && reduceMq.matches);

    // ---- state ----
    let mode = 'welcome', game = null, bot = null, result = null;
    let raf = 0, lastTs = 0, timers = [], visT = 0;
    let W = 360, scale = 1, dpr = 1, cssW = 0, cssH = 0;
    let props = { '-1': [], '1': [] }, nextWy = { '-1': 0, '1': 0 }, decals = [], nextDecal = 0;
    let particles = [], floaters = [], walkers = [], shakeT = 0, shakeA = 0, hintT = 0;
    let groundCol = A.THEMES.downtown.ground, nightK = 0, rainK = 0, drops = [];
    let shown = {}, bubbleT = 0, bigT = 0, bannerQ = [], bannerUntil = 0;
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

    /* ---------- sizing: fixed 640-unit height, width follows the stage ---------- */
    function resize() {
      const r = els.stage.getBoundingClientRect();
      cssW = Math.max(1, r.width); cssH = Math.max(1, r.height);
      dpr = Math.min(2, root.devicePixelRatio || 1);
      els.canvas.width = Math.round(cssW * dpr); els.canvas.height = Math.round(cssH * dpr);
      scale = cssH / VH;
      W = clamp(cssW / scale, 300, 760);
    }
    const ro = root.ResizeObserver ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(els.stage); else root.addEventListener('resize', resize);
    resize();

    /* ---------- scenery streams ---------- */
    function resetScenery(d) {
      props = { '-1': [], '1': [] }; decals = [];
      nextWy = { '-1': d - (VH - PY) - 40, '1': d - (VH - PY) - 60 };
      nextDecal = d + 400;
    }
    function zoneW() { return W / 2 - ROAD_HALF - WALK; }
    function makeProp(side, wy, th) {
      const zw = zoneW(), t = th.theme, night = th.night;
      const T = A.THEMES[t];
      const p = { side, wy, theme: t, night, seed: Math.floor(Math.random() * 1000) };
      const w = Math.max(24, zw - 6);
      const r = Math.random();
      if (t === 'downtown') {
        if (r < 0.45) Object.assign(p, { kind: 'office', w: w * rand(0.75, 1), h: rand(80, 150), col: pickR(T.block), units: 2 + Math.floor(Math.random() * 4), style: pickR([0, 0, 1, 1, 2, 3, 3, 3]) });
        else if (r < 0.75) Object.assign(p, { kind: 'shop', w: Math.min(w, 90), h: rand(44, 70), col: pickR(T.block), awn: pickR(['#e05a47', '#22c46c', '#ffc93c', '#4f8bd6', '#a98bff']) });
        else if (r < 0.9) Object.assign(p, { kind: 'tree', w: 30, h: 34, r: 12, col: '#3f8f4c' });
        else Object.assign(p, { kind: 'lamp', w: 20, h: 30 });
      } else if (t === 'residential') {
        if (r < 0.45) Object.assign(p, { kind: 'house', w: Math.min(w, 84), h: rand(56, 74), col: pickR(T.block), roof: pickR(['#b05b45', '#7a5c8f', '#4e6f8f', '#9b6a3c']) });
        else if (r < 0.62) Object.assign(p, { kind: 'pool', w: Math.min(w, 80), h: rand(50, 64) });
        else if (r < 0.8) { const n = 2 + Math.floor(Math.random() * 2); Object.assign(p, { kind: 'trees', n, w: Math.min(w, 70), h: 60, r: 11, col: '#4a9a4f', xs: Array.from({ length: n }, () => rand(12, Math.min(w, 70) - 12)), ys: Array.from({ length: n }, () => rand(12, 48)), rs: Array.from({ length: n }, () => rand(0.8, 1.3)) }); }
        else Object.assign(p, { kind: 'park', w: Math.min(w, 120), h: rand(90, 130), trees: Array.from({ length: 4 }, () => [rand(10, Math.min(w, 120) - 10), rand(10, 110), rand(7, 12)]), pond: Math.random() < 0.5 });
      } else if (t === 'highway') {
        if (r < 0.32) Object.assign(p, { kind: 'field', w, h: rand(110, 190), col: pickR(['#9bb35a', '#c2b45c', '#86a95a', '#b3c172']), rot: Math.random() < 0.5 });
        else if (r < 0.62) { const n = 3 + Math.floor(Math.random() * 4); const hh = rand(50, 90); Object.assign(p, { kind: 'trees', n, w, h: hh, r: 10, col: '#5d8f45', xs: Array.from({ length: n }, () => rand(10, w - 10)), ys: Array.from({ length: n }, () => rand(10, hh - 10)), rs: Array.from({ length: n }, () => rand(0.8, 1.4)) }); }
        else if (r < 0.74) Object.assign(p, { kind: 'billboard', w: Math.min(w, 90), h: 56, col: pickR(['#22c46c', '#e05a47', '#ffc93c', '#4f8bd6']) });
        else if (r < 0.88) Object.assign(p, { kind: 'lamp', w: 20, h: 40 });
        else Object.assign(p, { kind: 'grass', w, h: rand(50, 80), bushes: Array.from({ length: 4 }, () => [rand(8, w - 8), rand(8, 60), rand(5, 10)]) });
      } else {
        if (r < 0.35) Object.assign(p, { kind: 'terminal', w, h: rand(120, 200) });
        else if (r < 0.65) Object.assign(p, { kind: 'plane', w: Math.max(60, Math.min(w, 110)), h: 100, rot: rand(-0.5, 0.5) + (Math.random() < 0.5 ? 0 : Math.PI), col: pickR(['#e05a47', '#22c46c', '#4f8bd6', '#ffc93c']) });
        else if (r < 0.8) Object.assign(p, { kind: 'tower', w: 40, h: 46 });
        else Object.assign(p, { kind: 'lamp', w: 20, h: 36 });
      }
      p.w = Math.min(p.w, w);
      return p;
    }
    function updateScenery() {
      const s = game.state;
      const top = s.d + PY + 40;               // world position of the top of the screen (+ margin)
      for (const side of [-1, 1]) {
        const list = props[side];
        while (nextWy[side] < top) {
          const th = game.themeAt(nextWy[side] + 20);
          // the destination gets its own landmark at the drop-off, on the right
          let p = null;
          const m = th.mission;
          if (side === 1 && m && !m.landmarkPlaced && nextWy[side] + 140 >= m.endD - 60) {
            m.landmarkPlaced = true;
            p = { side, kind: 'landmark', w: Math.max(40, Math.min(zoneW() - 4, 120)), h: 120, dest: m.dest.kind, theme: th.theme, night: th.night };
            p.wy = Math.max(nextWy[side], m.endD - 110);
          } else p = makeProp(side, nextWy[side], th);
          p.wy = p.wy || nextWy[side];
          list.push(p);
          nextWy[side] = p.wy + p.h + (p.kind === 'landmark' ? 10 : rand(4, 16));
        }
        while (list.length && PY + (s.d - list[0].wy) - list[0].h > VH + 20) list.shift();
      }
      // road decals: crosswalks in town, gantry signs on the highway, the drop-off zone
      while (nextDecal < top + 200) {
        const th = game.themeAt(nextDecal);
        if (th.theme === 'downtown' || th.theme === 'residential') decals.push({ kind: 'crossing', wy: nextDecal });
        else if (th.theme === 'highway') decals.push({ kind: 'gantry', wy: nextDecal, text: pickR(['AIRPORT  →', 'CITY CENTRE', 'EXIT 12', 'HARBOUR', 'AIRPORT 3 km']) });
        nextDecal += rand(1500, 2400);
      }
      for (const m of s.missions) if (!m.zoneDecal && m.endD < top + 400) { m.zoneDecal = true; decals.push({ kind: 'zone', wy: m.endD, m }); }
      decals = decals.filter(d => PY + (s.d - d.wy) < VH + 160);
    }

    /* ---------- drawing ---------- */
    function draw(now) {
      const s = game.state;
      const c = ctx;
      c.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
      let ox = 0, oy = 0;
      if (shakeT > 0 && !reduced()) { ox = (Math.random() - 0.5) * shakeA; oy = (Math.random() - 0.5) * shakeA; }
      c.translate(ox, oy);
      const cx = W / 2;
      const th = game.themeAt(s.d);
      const T = A.THEMES[th.theme];
      // colours ease between themes and into the night
      groundCol = A.mix(groundCol, T.ground, 0.04);
      nightK += ((th.night ? 1 : 0) - nightK) * 0.03;
      rainK += ((th.rain ? 1 : 0) - rainK) * 0.03;
      const N = A.NIGHT;
      c.fillStyle = A.mix(groundCol, N.ground, nightK * 0.85);
      c.fillRect(-20, -20, W + 40, VH + 40);

      // roadside
      for (const side of [-1, 1]) for (const p of props[side]) {
        const yb = PY + (s.d - p.wy);
        const y = yb - p.h;
        if (yb < -10 || y > VH + 10) continue;
        const zw = zoneW();
        const x = side < 0 ? (cx - ROAD_HALF - WALK) - p.w - 3 : cx + ROAD_HALF + WALK + 3;
        if (zw < 22 && p.kind !== 'landmark') continue;
        c.save(); c.translate(x, y);
        A.prop(c, p, p.night && nightK > 0.4, now);
        c.restore();
      }
      // sidewalks and curbs
      const walk = A.mix(T.walk, N.walk, nightK * 0.85), curb = A.mix(T.curb, N.curb, nightK * 0.85);
      if (th.theme !== 'highway') {
        c.fillStyle = walk;
        c.fillRect(cx - ROAD_HALF - WALK, -20, WALK, VH + 40); c.fillRect(cx + ROAD_HALF, -20, WALK, VH + 40);
        c.fillStyle = 'rgba(0,0,0,0.08)';
        const off = s.d % 22;
        for (let y = -22 + off; y < VH + 20; y += 22) { c.fillRect(cx - ROAD_HALF - WALK, y, WALK, 1); c.fillRect(cx + ROAD_HALF, y, WALK, 1); }
      } else {
        c.fillStyle = A.mix('#8f9a70', N.walk, nightK * 0.85);
        c.fillRect(cx - ROAD_HALF - WALK, -20, WALK, VH + 40); c.fillRect(cx + ROAD_HALF, -20, WALK, VH + 40);
        // guard rails with posts
        const rail = A.mix('#d7dbe2', '#5a6276', nightK), post = A.mix('#8c929c', '#3a4152', nightK);
        const off = s.d % 26;
        for (const rx of [cx - ROAD_HALF - WALK + 2, cx + ROAD_HALF + WALK - 6]) {
          c.fillStyle = post; for (let y = -26 + off; y < VH + 20; y += 26) c.fillRect(rx - 1, y, 6, 4);
          c.fillStyle = rail; c.fillRect(rx, -20, 4, VH + 40);
        }
      }
      c.fillStyle = curb; c.fillRect(cx - ROAD_HALF - 3, -20, 3, VH + 40); c.fillRect(cx + ROAD_HALF, -20, 3, VH + 40);
      // road
      const roadCol = A.mix(T.road, N.road, nightK * 0.85);
      c.fillStyle = roadCol; c.fillRect(cx - ROAD_HALF, -20, ROAD_HALF * 2, VH + 40);
      c.fillStyle = 'rgba(0,0,0,0.12)';
      for (let l = 0; l < 3; l++) { const lx = cx + (l - 1) * LW; c.fillRect(lx - 12, -20, 4, VH + 40); c.fillRect(lx + 8, -20, 4, VH + 40); }
      if (rainK > 0.02) {
        const g = c.createLinearGradient(0, 0, 0, VH);
        g.addColorStop(0, `rgba(160,190,230,${0.04 * rainK})`); g.addColorStop(1, `rgba(160,190,230,${0.14 * rainK})`);
        c.fillStyle = g; c.fillRect(cx - ROAD_HALF, -20, ROAD_HALF * 2, VH + 40);
      }
      // markings
      const lineCol = A.mix(T.line, N.line, nightK * 0.7);
      c.fillStyle = A.mix(T.edge, N.edge, nightK * 0.6);
      c.fillRect(cx - ROAD_HALF + 4, -20, 3, VH + 40); c.fillRect(cx + ROAD_HALF - 7, -20, 3, VH + 40);
      c.fillStyle = lineCol;
      const dash = 28, gap = 22, off2 = s.d % (dash + gap);
      for (const lx of [cx - LW / 2, cx + LW / 2]) for (let y = -dash - gap + off2; y < VH + 20; y += dash + gap) c.fillRect(lx - 1.5, y, 3, dash);

      // decals on the road
      for (const d of decals) {
        const y = PY + (s.d - d.wy);
        if (d.kind === 'crossing') {
          c.fillStyle = `rgba(255,255,255,${0.75 - nightK * 0.35})`;
          for (let x = cx - ROAD_HALF + 10; x < cx + ROAD_HALF - 10; x += 16) c.fillRect(x, y - 18, 9, 36);
        } else if (d.kind === 'zone') {
          const zy0 = y - 75, zh = 150;
          const pulse = 0.5 + Math.sin(now / 200) * 0.2;
          c.fillStyle = `rgba(56,242,176,${0.16 + pulse * 0.1})`; c.fillRect(cx - ROAD_HALF + 6, zy0, ROAD_HALF * 2 - 12, zh);
          c.strokeStyle = '#22c46c'; c.lineWidth = 3; c.setLineDash([10, 8]); c.lineDashOffset = -now / 40;
          c.strokeRect(cx - ROAD_HALF + 8, zy0 + 2, ROAD_HALF * 2 - 16, zh - 4); c.setLineDash([]);
          c.fillStyle = '#22c46c'; c.font = '800 18px Sora, Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('DROP-OFF', cx, zy0 + zh / 2);
          c.font = '700 10px Inter, sans-serif'; c.fillText(d.m.dest.name.toUpperCase(), cx, zy0 + zh / 2 + 20);
        }
      }

      // pickups, then traffic (top to bottom), then the player
      const objs = s.objects;
      for (const o of objs) {
        if (!o.pickup || o.gone || o.y < -40 || o.y > VH + 30) continue;
        c.save(); c.translate(cx + o.x, o.y);
        if (o.kind === 'coin') A.coin(c, now + o.id * 70, s.magnet > 0);
        else A.power(c, o.power, now);
        c.restore();
      }
      // lane-change warnings painted on the road
      for (const o of objs) {
        if (!o.change || o.pickup || o.hit || !o.signalled || o.y > o.change.atY + o.change.moveY) continue;
        const dir = o.change.to > o.lane ? 1 : -1;
        const a = 0.35 + 0.35 * (Math.floor(now / 220) % 2);
        c.save(); c.translate(cx + o.x + dir * 30, o.y - 10); c.scale(dir, 1);
        c.fillStyle = `rgba(255,176,32,${a})`;
        c.beginPath(); c.moveTo(-8, -10); c.lineTo(4, 0); c.lineTo(-8, 10); c.lineTo(-4, 0); c.closePath(); c.fill();
        c.restore();
      }
      const nightOn = nightK > 0.4;
      for (const o of objs) {
        if (o.pickup || o.gone || o.y < -o.len || o.y > VH + o.len) continue;
        c.save();
        let x = cx + o.x, y = o.y;
        if (o.knock) {
          o.knockT = (o.knockT || 0) + 16;
          const k = Math.min(1, o.knockT / 500);
          x += o.knock * k * 90; c.globalAlpha = 1 - k;
          c.translate(x, y); c.rotate(o.knock * k * 1.4);
        } else c.translate(x, y);
        o.blink = o.change && o.signalled && o.y < o.change.atY + o.change.moveY ? (o.change.to > o.lane ? 1 : -1) : 0;
        A.vehicle(c, o, now, nightOn);
        if (o.sign) { c.translate(0, -o.len / 2 - 22); A.closureSign(c, o.lane === 0 ? 1 : -1, now); }
        c.restore();
      }
      // gantries pass overhead
      for (const d of decals) if (d.kind === 'gantry') {
        const y = PY + (s.d - d.wy);
        if (y > -30 && y < VH + 30) { c.save(); c.translate(0, y); A.gantry(c, cx - ROAD_HALF - WALK, cx + ROAD_HALF + WALK, d.text, nightOn); c.restore(); }
      }
      drawPlayer(c, s, cx, now, nightOn);

      // night: darken, then light the headlights
      if (nightK > 0.02) {
        c.fillStyle = `rgba(6,10,28,${0.32 * nightK})`; c.fillRect(-20, -20, W + 40, VH + 40);
        c.save(); c.globalCompositeOperation = 'lighter';
        const beam = (x, y, len, a) => {
          const g = c.createLinearGradient(0, y, 0, y - len);
          g.addColorStop(0, `rgba(255,236,170,${0.22 * a})`); g.addColorStop(1, 'rgba(255,236,170,0)');
          c.fillStyle = g; c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.lineTo(x + 26, y - len); c.lineTo(x - 26, y - len); c.closePath(); c.fill();
        };
        beam(cx + s.x, PY - 28, 170, nightK);
        for (const side of [-1, 1]) for (const p of props[side]) {
          if (p.kind !== 'lamp' && p.kind !== 'landmark') continue;
          const yb = PY + (s.d - p.wy), y = yb - p.h / 2;
          if (y < -60 || y > VH + 60) continue;
          const x = side < 0 ? cx - ROAD_HALF - WALK - 8 : cx + ROAD_HALF + WALK + 8;
          const g = c.createRadialGradient(x, y, 2, x, y, p.kind === 'landmark' ? 80 : 46);
          g.addColorStop(0, p.kind === 'landmark' ? `rgba(56,242,176,${0.35 * nightK})` : `rgba(255,214,140,${0.4 * nightK})`); g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g; c.beginPath(); c.arc(x, y, p.kind === 'landmark' ? 80 : 46, 0, 7); c.fill();
        }
        for (const o of objs) if (!o.pickup && !o.gone && o.rel < 1 && o.y > -60 && o.y < VH) {
          beam(cx + o.x, o.y - o.len / 2, 90, nightK * 0.7);
          c.fillStyle = `rgba(255,60,50,${0.25 * nightK})`; c.beginPath(); c.arc(cx + o.x, o.y + o.len / 2, 14, 0, 7); c.fill();
        }
        c.restore();
      }
      // rain
      if (rainK > 0.02) {
        const n = reduced() ? 30 : 90;
        while (drops.length < n) drops.push({ x: Math.random() * W, y: Math.random() * VH, v: rand(700, 1000) });
        c.strokeStyle = `rgba(200,220,255,${0.35 * rainK})`; c.lineWidth = 1;
        c.beginPath();
        for (const d of drops) { c.moveTo(d.x, d.y); c.lineTo(d.x - 4, d.y + 14); }
        c.stroke();
      }
      // speed lines while boosting
      if (s.boost.left > 0 && !reduced()) {
        c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i < 14; i++) { const x = (i * 97 + (now * 0.37) % 97) % W, y = (now * 1.6 + i * 173) % (VH + 120) - 60; c.moveTo(x, y); c.lineTo(x, y + 50); }
        c.stroke();
      }
      // particles and floating text
      for (const p of particles) {
        c.globalAlpha = Math.max(0, p.life / p.max);
        c.fillStyle = p.col;
        if (p.sq) c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r * 0.6); else { c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fill(); }
      }
      c.globalAlpha = 1;
      for (const w of walkers) {
        const k = Math.min(1, w.t / 700), e = 1 - Math.pow(1 - k, 2);
        const x = w.x0 + (w.x1 - w.x0) * e, y = w.y0 - Math.sin(Math.min(1, w.t / 350) * Math.PI) * 12 + (w.t / 1000) * (game.state.V * 0.25);
        c.globalAlpha = w.t > 800 ? 1 - (w.t - 800) / 300 : 1;
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(x + 2, y + 9, 6, 3, 0, 0, 7); c.fill();
        c.fillStyle = w.col; c.beginPath(); c.ellipse(x, y + 2, 6, 7, 0, 0, 7); c.fill();
        c.fillStyle = '#f2c9a0'; c.beginPath(); c.arc(x, y - 6, 4.2, 0, 7); c.fill();
        if (w.bag) { c.fillStyle = '#4a5266'; c.fillRect(x + 6, y, 6, 8); }
      }
      c.globalAlpha = 1;
      // first-ride hint
      if (hintT > 0) {
        c.globalAlpha = Math.min(1, hintT / 400);
        const hx = cx + s.x, hy = PY + 46;
        c.fillStyle = 'rgba(10,14,24,0.8)'; A.rr(c, hx - 78, hy - 12, 156, 24, 12); c.fill();
        c.fillStyle = '#fff'; c.font = '700 11px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('◀  Swipe or arrow keys  ▶', hx, hy + 0.5);
        c.globalAlpha = 1;
      }
      for (const f of floaters) {
        const k = 1 - f.life / f.max;
        c.globalAlpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
        const sc = k < 0.15 ? 0.7 + k * 2.4 : 1.06 - Math.min(0.06, (k - 0.15) * 0.2);
        c.save(); c.translate(f.x, f.y - k * (f.rise || 46)); c.scale(sc, sc);
        c.font = `800 ${f.size || 18}px Sora, Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,12,22,0.75)'; c.strokeText(f.text, 0, 0);
        c.fillStyle = f.col; c.fillText(f.text, 0, 0);
        c.restore();
      }
      c.globalAlpha = 1;
      c.setTransform(1, 0, 0, 1, 0, 0);
    }

    function drawPlayer(c, s, cx, now, nightOn) {
      const model = A.CARS.find(x => x.id === store.car) || A.CARS[0];
      const tx = game.laneX(s.lane);
      const tilt = clamp((tx - s.x) / LW, -1, 1) * 0.22;
      const bob = Math.sin(now / 90) * 0.6 * (s.V / 400);
      c.save();
      c.translate(cx + s.x, PY + bob);
      // boost flame and trail
      if (s.boost.left > 0) {
        for (let i = 0; i < 2; i++) {
          const fl = 18 + Math.random() * 14;
          const g = c.createLinearGradient(0, model.len / 2, 0, model.len / 2 + fl);
          g.addColorStop(0, 'rgba(255,240,180,0.95)'); g.addColorStop(0.4, 'rgba(255,140,60,0.8)'); g.addColorStop(1, 'rgba(255,80,40,0)');
          c.fillStyle = g; c.beginPath(); const fx = i ? 7 : -7; c.moveTo(fx - 4, model.len / 2 - 2); c.lineTo(fx + 4, model.len / 2 - 2); c.lineTo(fx, model.len / 2 + fl); c.closePath(); c.fill();
        }
        c.fillStyle = 'rgba(34,196,108,0.18)'; c.beginPath(); c.ellipse(0, 18, 26, 54, 0, 0, 7); c.fill();
      }
      if (s.magnet > 0) { c.strokeStyle = `rgba(169,139,255,${0.35 + 0.2 * Math.sin(now / 120)})`; c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 44 + Math.sin(now / 150) * 4, 0, 7); c.stroke(); }
      c.rotate(tilt);
      if (s.invuln > 0 && s.boost.left <= 0 && Math.floor(now / 90) % 2 === 0) c.globalAlpha = 0.45;
      // glow under the hero car
      c.fillStyle = nightOn ? 'rgba(34,196,108,0.2)' : 'rgba(34,196,108,0.1)';
      c.strokeStyle = 'rgba(34,196,108,0.45)'; c.lineWidth = 1.5;
      c.beginPath(); c.ellipse(0, 3, 24, 36, 0, 0, 7); c.fill(); c.stroke();
      A.car(c, Object.assign({}, model, { t: now, night: nightOn }));
      c.globalAlpha = 1;
      if (s.shield) {
        c.strokeStyle = `rgba(143,211,255,${0.6 + 0.25 * Math.sin(now / 140)})`; c.lineWidth = 2.5;
        c.fillStyle = 'rgba(143,211,255,0.12)';
        c.beginPath(); c.ellipse(0, 0, 27, 40, 0, 0, 7); c.fill(); c.stroke();
      }
      c.restore();
    }

    /* ---------- particles ---------- */
    function burst(x, y, n, cols, opts) {
      opts = opts || {};
      if (reduced()) n = Math.ceil(n / 3);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = rand(opts.min || 60, opts.max || 220);
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (opts.up || 0), life: rand(350, 700), max: 700, r: rand(1.5, opts.size || 3.5), col: pickR(cols), sq: Math.random() < (opts.sq || 0.3), g: opts.g || 0 });
      }
    }
    function float(x, y, text, col, size, rise) { floaters.push({ x, y, text, col, size, life: 1100, max: 1100, rise }); }
    function stepFx(dt) {
      for (const p of particles) { p.life -= dt; p.x += p.vx * dt / 1000; p.y += p.vy * dt / 1000; p.vx *= 0.96; p.vy = p.vy * 0.96 + (p.g || 0) * dt / 1000; }
      particles = particles.filter(p => p.life > 0);
      for (const w of walkers) w.t += dt;
      walkers = walkers.filter(w => w.t < 1100);
      if (hintT > 0) hintT -= dt;
      for (const f of floaters) f.life -= dt;
      floaters = floaters.filter(f => f.life > 0);
      if (shakeT > 0) shakeT -= dt;
      for (const d of drops) { d.y += d.v * dt / 1000; d.x -= d.v * dt / 1000 * 0.28; if (d.y > VH) { d.y = -20; d.x = Math.random() * (W + 40); } }
    }

    /* ---------- HUD ---------- */
    function hearts(n) { let h = ''; for (let i = 0; i < CFG.health; i++) h += `<i class="${i < n ? 'on' : ''}">${ICON.heart}</i>`; return h; }
    function fmtDist(u) { const m = Math.max(0, u) / CFG.unitsPerKm * 1000; return m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m'; }
    function renderHud() {
      const s = game.state, m = s.mission;
      const set = (k, v, fn) => { if (shown[k] !== v) { shown[k] = v; fn(v); } };
      set('fare', Math.round(s.fare), v => { els.fare.textContent = money(v); });
      set('mult', s.mult, v => { els.combo.hidden = v <= 1; els.combo.textContent = `×${v} combo`; if (v > 1) restart(els.combo, 'pop'); });
      set('health', s.health, v => { els.hearts.innerHTML = hearts(v); els.hearts.setAttribute('aria-label', `Health ${v} of ${CFG.health}`); });
      set('rating', s.rating.toFixed(1), v => { els.rating.textContent = v; });
      if (!m) return;
      set('mid', m.ride, () => {
        els.destName.textContent = m.dest.name;
        els.type.textContent = m.label;
        els.type.dataset.type = m.type;
        els.destIco.innerHTML = destIcon(m.dest.kind);
      });
      const left = m.endD - s.d;
      set('dist', fmtDist(left), v => { els.dist.textContent = v; });
      els.prog.style.transform = `scaleX(${clamp(1 - left / m.dist, 0, 1)})`;
      const sec = Math.ceil(m.left / 1000);
      set('sec', sec, v => { els.timerNum.textContent = v; els.timer.classList.toggle('low', v <= 5); });
      els.mission.classList.toggle('near', left < 1200);
      let obj = '';
      if (m.objective) {
        const o = m.objective;
        if (o.kind === 'coins') obj = `${o.label} · ${Math.min(m.coins, o.target)}/${o.target}`;
        else if (o.kind === 'near') obj = `${o.label} · ${Math.min(m.near, o.target)}/${o.target}`;
        else obj = `${o.label}${m.hits ? ' · missed' : ''}`;
      }
      set('obj', obj, v => { els.obj.hidden = !v; els.obj.textContent = v; });
      const pk = `${s.boost.charges}|${s.boost.left > 0}`;
      set('boost', pk, () => {
        els.charges.innerHTML = Array.from({ length: CFG.boost.maxCharges }, (_, i) => `<i class="${i < s.boost.charges ? 'on' : ''}"></i>`).join('');
        els.boostBtn.classList.toggle('ready', s.boost.charges > 0 && s.boost.left <= 0);
        els.boostBtn.classList.toggle('active', s.boost.left > 0);
        els.boostBtn.setAttribute('aria-label', `Boost, ${s.boost.charges} charge${s.boost.charges === 1 ? '' : 's'}`);
      });
      const chips = [];
      if (s.boost.left > 0) chips.push(['turbo', 'Boost', s.boost.left / CFG.boost.ms]);
      if (s.magnet > 0) chips.push(['magnet', 'Magnet', s.magnet / CFG.powers.magnetMs]);
      if (s.shield) chips.push(['shield', 'Shield', 1]);
      const ck = chips.map(x => x[0]).join();
      set('chips', ck, () => { els.chips.innerHTML = chips.map(([k, l]) => `<span class="te-chip k-${k}" data-k="${k}">${l}<i></i></span>`).join(''); });
      for (const [k, , f] of chips) { const i = els.chips.querySelector(`[data-k="${k}"] i`); if (i) i.style.transform = `scaleX(${f})`; }
    }
    function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
    function banner(title, sub, kind) {
      const now = performance.now();
      if (now < bannerUntil) { if (bannerQ.length < 2) bannerQ.push([title, sub, kind]); return; }
      els.banner.querySelector('b').textContent = title;
      els.banner.querySelector('span').textContent = sub;
      els.banner.className = 'te-banner' + (kind ? ' k-' + kind : '');
      restart(els.banner, 'go');
      bannerUntil = now + 2300;
      later(() => { const n = bannerQ.shift(); if (n) banner(...n); }, 2350);
    }
    function big(text, sub, kind) {
      els.big.innerHTML = esc(text) + (sub ? `<small>${sub}</small>` : '');
      els.big.className = 'te-big' + (kind ? ' k-' + kind : '');
      restart(els.big, 'go');
    }
    function bubble(m) {
      const col = ['#22c46c', '#ffc93c', '#a98bff', '#ff8a5b', '#3db8ff', '#ef6fa0'][m.name.length % 6];
      els.bubble.innerHTML = `<span class="te-ava" style="--c:${col}">${esc(m.name[0])}</span><div><b>${esc(m.name)} · ${esc(m.label)}</b><span>“${esc(m.line)}”</span></div>`;
      restart(els.bubble, 'go');
    }

    /* ---------- engine events → feedback ---------- */
    function onEvents(evs, demo) {
      const s = game.state, cx = W / 2;
      for (const e of evs) {
        switch (e.type) {
          case 'steer': if (!demo) { Sfx.lane(e.dir); if (hintT > 400) hintT = 400; } break;
          case 'edge': if (!demo) { Sfx.edge(); restart(els.stage, 'nudge-' + (e.dir < 0 ? 'l' : 'r')); } break;
          case 'coin':
            burst(cx + e.x, e.y, 6, ['#ffd23f', '#fff3b0'], { max: 120, size: 2.5, sq: 0 });
            if (!demo) Sfx.coin(s.coins);
            break;
          case 'near':
            float(cx + s.x, PY - 64, 'NEAR MISS! +' + e.points, '#8fd3ff', 15, 40);
            burst(cx + e.x, e.y + 20, 8, ['#8fd3ff', '#ffffff'], { max: 160, sq: 0.5 });
            if (!demo) { Sfx.near(); buzz(12); }
            break;
          case 'hit':
            shakeT = 280; shakeA = 9;
            burst(cx + e.x, e.y, 22, ['#ffffff', '#ffd166', '#ff6b5b', '#9aa3b2'], { max: 260, sq: 0.7, size: 4 });
            float(cx + s.x, PY - 70, e.health > 0 ? 'OUCH!' : 'WRECKED!', '#ff6b5b', 20);
            if (!demo) { Sfx.hit(); buzz([40, 30, 40]); restart(els.hearts, 'hurt'); }
            break;
          case 'bump': burst(cx + e.x, e.y, 12, ['#ffffff', '#ffd166'], { max: 200 }); if (!demo) Sfx.bump(); break;
          case 'shield': burst(cx + e.x, e.y, 14, ['#8fd3ff', '#ffffff'], { max: 200 }); float(cx + s.x, PY - 64, 'SHIELDED', '#8fd3ff', 16); if (!demo) Sfx.shield(); break;
          case 'poof': burst(cx + e.x, e.y, 10, ['#ffffff', '#ffc93c'], { max: 140 }); break;
          case 'boost': if (!demo) { Sfx.boost(); buzz(20); } shakeT = 160; shakeA = 3; break;
          case 'charge': if (!demo) { restart(els.boostBtn, 'pop'); Sfx.power(); } break;
          case 'power': {
            const P = A.POWER[e.kind];
            burst(cx + e.x, e.y, 16, [P.col, '#ffffff'], { max: 220 });
            if (!demo) { const [t, sub] = POWER_TEXT[e.kind]; banner(t, sub, 'power'); Sfx.power(); buzz(15); }
            break;
          }
          case 'mission':
            if (!demo) { bubble(e.mission); Sfx.pickup(); Sfx.setEnergy(e.mission.ride); }
            break;
          case 'dropoff': {
            const stars = '★'.repeat(e.stars) + '☆'.repeat(5 - e.stars);
            float(cx + s.x, PY - 90, '+' + money(e.fare), '#22c46c', 26, 70);
            walkers.push({ t: 0, x0: cx + s.x, y0: PY, x1: cx + ROAD_HALF + WALK / 2, col: pickR(['#22c46c', '#ffc93c', '#a98bff', '#ff8a5b', '#3db8ff']), bag: e.mission.type === 'airport' });
            burst(cx + s.x, PY - 40, reduced() ? 10 : 34, ['#22c46c', '#ffc93c', '#ffffff', '#a98bff', '#ff8a5b'], { max: 300, up: 120, g: 380, sq: 0.8 });
            if (!demo) {
              const line = e.mission.type === 'airport' && e.ratio < 0.25 ? 'Airport arrival: just in time!' : e.parts.tip ? (e.stars === 5 ? 'Your passenger left a generous tip.' : 'Your passenger left a tip!') : pickR(DROP_LINES[e.stars]);
              big(stars, esc(line) + (e.objectiveMet ? '<br><em>Bonus: ' + esc(e.mission.objective.label) + '</em>' : ''), e.stars >= 4 ? 'good' : 'meh');
              Sfx.dropoff(); buzz([20, 40, 20]);
              for (let i = 0; i < e.stars; i++) later(() => Sfx.star(i), 250 + i * 90);
              if (e.milestone) later(() => { banner(e.milestone.toUpperCase(), `${e.rides} rides in a row${e.healed ? ' · +1 health' : ''}`, 'streak'); Sfx.milestone(); }, 1300);
              else if (e.healed) later(() => banner('REPAIRED', 'Perfect ride: +1 health', 'power'), 1300);
            }
            break;
          }
          case 'event': if (!demo) { const [t, sub] = EVENT_TEXT[e.kind]; later(() => { banner(t, sub, 'event'); Sfx.event(); }, 900); } break;
          case 'tick': if (!demo) Sfx.tick(e.sec); break;
          case 'comboUp': break; // the combo chip in the HUD pops instead
          case 'over': if (!demo) finish(); break;
        }
      }
    }

    /* ---------- screens ---------- */
    function show(name) {
      mode = name === 'count' ? 'count' : name;
      els.screens.forEach(el => { el.hidden = el.dataset.screen !== name; });
      const inGame = name === 'play' || name === 'count' || name === 'pause';
      els.hud.hidden = !inGame && name !== 'over';
      els.pauseBtn.hidden = name !== 'play';
      rootEl.classList.toggle('is-playing', name === 'play' || name === 'count');
      rootEl.dataset.mode = name;
    }
    function renderWelcome() {
      const b = store.best;
      els.bests.innerHTML = b.score
        ? `<span>${ICON.trophy}Best <b>${num(b.score)}</b></span><span>Best streak <b>${b.streak} ${b.streak === 1 ? 'ride' : 'rides'}</b></span>`
        : '<span>No personal best yet. Your first passenger is waiting.</span>';
      const car = A.CARS.find(x => x.id === store.car) || A.CARS[0];
      els.carPick.innerHTML = `${ICON.garage}<span>Car: <b>${esc(car.name)}</b></span><em>${store.unlocked.length}/${A.CARS.length} unlocked</em>`;
    }

    function newDemo() {
      game = E.createGame(CFG, Math.random, {});
      bot = E.autopilot(game, CFG, { rt: 0, coins: true }, Math.random);
      resetScenery(game.state.d);
      particles = []; floaters = [];
    }
    function startGame() {
      clearTimers();
      emitRun({ phase: 'start', board: 'main' });
      game = E.createGame(CFG, Math.random, {});
      bot = null; result = null;
      resetScenery(game.state.d);
      particles = []; floaters = []; walkers = []; shown = {}; bannerQ = []; bannerUntil = 0; hintT = 0;
      els.big.className = 'te-big'; els.banner.className = 'te-banner'; els.bubble.className = 'te-bubble';
      renderHud();
      show('count');
      const seq = ['3', '2', '1', 'GO!'];
      seq.forEach((n, i) => later(() => { els.countNum.textContent = n; restart(els.countNum, 'tick'); Sfx.count(n === 'GO!'); }, i * 420));
      later(() => {
        show('play'); lastTs = 0;
        if (store.plays < 2) hintT = 4500;
        onEvents(game.drain().filter(e => e.type === 'mission'), false);
        if (Sfx.enabled) Sfx.musicStart();
      }, seq.length * 420);
    }
    function pause(p) {
      if (p && mode === 'play') { show('pause'); Sfx.musicStop(); const b = rootEl.querySelector('[data-act="resume"]'); b && b.focus({ preventScroll: true }); }
      else if (!p && mode === 'pause') { show('play'); lastTs = 0; if (Sfx.enabled) Sfx.musicStart(); }
    }
    function toMenu() { clearTimers(); Sfx.musicStop(); newDemo(); renderWelcome(); show('welcome'); }

    function finish() {
      Sfx.musicStop();
      const R = game.results();
      emitRun({ phase: 'end', board: 'main', score: R.score, stats: { rides: R.rides, fare: R.fare, km: Math.round(R.km * 10) / 10 } });
      const d = store;
      const prevBest = d.best.score;
      const isBest = R.score > prevBest && R.score > 0;
      const msg = E.messageFor(CFG, R, { isBest, plays: d.plays });
      d.best.score = Math.max(d.best.score, R.score);
      d.best.fare = Math.max(d.best.fare, R.fare);
      d.best.streak = Math.max(d.best.streak, R.rides);
      d.best.km = Math.max(d.best.km, Math.round(R.km * 10) / 10);
      d.totals.fare += R.fare; d.totals.rides += R.rides; d.totals.coins += R.coins; d.totals.near += R.nearMisses; d.totals.perfect += R.perfect;
      d.last = { score: R.score, fare: R.fare, rides: R.rides };
      d.plays++;
      // cosmetic unlocks
      const rules = { taxi: R.rides >= 5, executive: d.totals.fare >= 1000, electric: R.perfect >= 3, suv: R.airportClean, retro: R.score >= 25000, golden: R.rides >= 15 };
      const fresh = [];
      for (const k in rules) if (rules[k] && !d.unlocked.includes(k)) { d.unlocked.push(k); fresh.push(k); }
      Store.save();
      result = Object.assign({}, R, { msg, isBest, prevBest, fresh, cause: E.causeText(R) });
      later(() => { renderOver(result); show('over'); if (isBest && d.plays > 1) { Sfx.best(); buzz([20, 40, 20, 40, 60]); } else Sfx.over(); if (fresh.length) later(() => Sfx.unlock(), 1600); }, 900);
    }
    function renderOver(R) {
      const stat = (v, l) => `<div class="te-stat"><b>${v}</b><span>${l}</span></div>`;
      const unlock = R.fresh.map(id => { const c = A.CARS.find(x => x.id === id); return `<div class="te-unlock"><canvas width="64" height="96" data-car="${id}"></canvas><div><small>New car unlocked</small><b>${esc(c.name)}</b></div></div>`; }).join('');
      els.over.innerHTML = `
        <p class="te-cause">${esc(R.cause)}</p>
        <div class="te-final">0</div>
        <p class="te-final-sub">points</p>
        ${R.isBest && store.plays > 1 ? '<div class="te-best-badge">NEW PERSONAL BEST</div>' : ''}
        <div><span class="te-rank">${ICON.trophy}<span>${esc(R.rank)}</span></span></div>
        <p class="te-msg">${esc(R.msg)}</p>
        <div class="te-stats">
          ${stat(money(R.fare), 'Fares earned')}
          ${stat(R.rides, R.rides === 1 ? 'Ride completed' : 'Rides completed')}
          ${stat(R.km.toFixed(1) + ' km', 'Distance')}
          ${stat('★ ' + R.rating.toFixed(1), 'Rating')}
          ${stat(R.perfect, 'Perfect rides')}
          ${stat(R.nearMisses, 'Near misses')}
        </div>
        <p class="te-pb">Personal best <b>${num(Math.max(R.prevBest, R.score))}</b> · Best streak <b>${store.best.streak}</b></p>
        ${unlock}
        <div class="te-actions">
          <button type="button" class="te-btn te-btn-primary" data-act="again">Play again</button>
          <div class="te-row">
            <button type="button" class="te-btn" data-act="share">${ICON.share}Share</button>
            <button type="button" class="te-btn" data-act="garage">${ICON.garage}Garage</button>
            ${GAMES_URL ? `<button type="button" class="te-btn" data-act="games">${ICON.menu}All games</button>` : `<button type="button" class="te-btn" data-act="menu">${ICON.menu}Menu</button>`}
          </div>
          <p class="te-status" aria-live="polite"></p>
        </div>`;
      els.over.querySelectorAll('canvas[data-car]').forEach(drawCarThumb);
      const fin = els.over.querySelector('.te-final'), rank = els.over.querySelector('.te-rank');
      const dur = reduced() ? 0 : 1200, t0 = performance.now();
      (function count(now) {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        fin.textContent = num(R.score * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(count); else rank.classList.add('go');
      })(t0);
      if (R.isBest && store.plays > 1 && !reduced()) later(() => burst(W / 2, VH * 0.3, 60, ['#22c46c', '#ffc93c', '#a98bff', '#ff8a5b', '#ffffff'], { max: 380, up: 200, g: 420, sq: 0.8 }), 1200);
      const again = els.over.querySelector('[data-act="again"]'); again && again.focus({ preventScroll: true });
    }
    function drawCarThumb(cv) {
      const id = cv.dataset.car, car = A.CARS.find(x => x.id === id);
      const k = Math.min(2, root.devicePixelRatio || 1);
      cv.width = 64 * k; cv.height = 96 * k;
      const c = cv.getContext('2d');
      c.setTransform(k * 1.25, 0, 0, k * 1.25, 32 * k, 48 * k);
      A.car(c, Object.assign({}, car, { t: performance.now() }));
    }
    function renderGarage() {
      const d = store;
      els.garage.innerHTML = `
        <h2>Garage</h2>
        <p class="te-sub">Every car drives the same. Pick the one that makes you smile.</p>
        <div class="te-cars">${A.CARS.map(c => {
          const open = d.unlocked.includes(c.id);
          return `<button type="button" class="te-carbtn${open ? '' : ' locked'}${d.car === c.id ? ' on' : ''}" data-act="car" data-id="${c.id}" ${open ? '' : 'aria-disabled="true"'} aria-pressed="${d.car === c.id}">
            <canvas data-car="${c.id}" width="64" height="96"></canvas>
            <b>${esc(c.name)}</b><small>${open ? (d.car === c.id ? 'Driving' : 'Tap to drive') : ICON.lock + esc(c.unlock)}</small></button>`;
        }).join('')}</div>
        <button type="button" class="te-btn te-btn-primary" data-act="garage-done">Done</button>`;
      els.garage.querySelectorAll('canvas[data-car]').forEach(drawCarThumb);
    }
    let garageFrom = 'welcome';

    /* ---------- loop ---------- */
    function frame(ts) {
      raf = requestAnimationFrame(frame);
      const dt = lastTs ? Math.min(50, ts - lastTs) : 16;
      lastTs = ts;
      if (!game) return;
      const live = mode === 'play' || mode === 'welcome' || mode === 'garage' && garageFrom === 'welcome';
      if (live && !game.state.over) {
        if (bot) bot.update(dt);
        game.update(dt);
        const evs = game.drain();
        onEvents(evs, !!bot);
        if (bot && game.state.over) newDemo();
      }
      if (mode !== 'pause') stepFx(dt);
      updateScenery();
      draw(ts);
      if (mode === 'play' || mode === 'pause' || mode === 'count') renderHud();
    }

    /* ---------- input ---------- */
    function steer(dir) { if (mode === 'play') game.steer(dir); }
    function doBoost() { if (mode === 'play' && game.boost()) { /* handled by events */ } else if (mode === 'play' && game.state.boost.charges === 0) { restart(els.boostBtn, 'nope'); } }
    function onKey(e) {
      const k = e.key;
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (mode === 'play') {
        if (k === 'ArrowLeft' || k === 'a' || k === 'A') { e.preventDefault(); steer(-1); }
        else if (k === 'ArrowRight' || k === 'd' || k === 'D') { e.preventDefault(); steer(1); }
        else if (k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W') { e.preventDefault(); doBoost(); }
        else if (k === 'Escape' || k === 'p' || k === 'P') { e.preventDefault(); pause(true); }
      } else if (mode === 'pause' && (k === 'Escape' || k === 'p' || k === 'P')) { e.preventDefault(); pause(false); }
      else if (k === 'Escape' && rootEl.classList.contains('is-expanded')) toggleExpand(false);
    }
    document.addEventListener('keydown', onKey);
    // swipe anywhere on the road; several swipes in one gesture work too
    let sw = null;
    els.stage.addEventListener('pointerdown', e => {
      if (mode !== 'play') return;
      if (e.target.closest('button')) return;
      sw = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try { els.stage.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
    });
    els.stage.addEventListener('pointermove', e => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x;
      if (Math.abs(dx) > 24) { steer(dx < 0 ? -1 : 1); sw.x = e.clientX; }
    });
    const endSwipe = e => { if (sw && e.pointerId === sw.id) sw = null; };
    els.stage.addEventListener('pointerup', endSwipe);
    els.stage.addEventListener('pointercancel', endSwipe);
    els.stage.addEventListener('touchmove', e => { if (mode === 'play') e.preventDefault(); }, { passive: false });
    rootEl.querySelectorAll('[data-pad]').forEach(b => {
      b.addEventListener('pointerdown', e => {
        e.preventDefault();
        const p = b.dataset.pad;
        if (p === 'left') steer(-1); else if (p === 'right') steer(1); else doBoost();
        restart(b, 'press');
      });
      b.addEventListener('click', e => e.preventDefault());
    });

    function toggleSound() {
      Sfx.setEnabled(!Sfx.enabled);
      store.sound = Sfx.enabled; Store.save();
      els.soundBtn.setAttribute('aria-pressed', String(Sfx.enabled));
      els.soundBtn.setAttribute('aria-label', Sfx.enabled ? 'Turn sound off' : 'Turn sound on');
      els.soundBtn.innerHTML = Sfx.enabled ? ICON.soundOn : ICON.soundOff;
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
    function status(t) { const el = els.over.querySelector('.te-status'); if (el) el.textContent = t; }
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
      if (!shareSheet({ game: 'traffic-escape', results: R, extras: { best: Math.max(R.prevBest || 0, R.score), isBest: !!(R.isBest && store.plays > 1) } })) textShare();
    }
    async function textShare() {
      const R = result;
      const text = `I completed ${R.rides} ${R.rides === 1 ? 'ride' : 'rides'}, earned ${money(R.fare)} and became a ${R.rank} in Traffic Escape. Think you can beat me? Play at putik.ai.`;
      if (navigator.share) { try { await navigator.share({ title: 'Traffic Escape', text }); status('Shared. Good luck to them.'); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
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
      else if (act === 'games') location.href = GAMES_URL;
      else if (act === 'menu') toMenu();
      else if (act === 'sound') toggleSound();
      else if (act === 'expand') toggleExpand();
      else if (act === 'share') share();
      else if (act === 'garage') { garageFrom = mode === 'over' ? 'over' : 'welcome'; renderGarage(); show('garage'); }
      else if (act === 'garage-done') { if (garageFrom === 'over') { renderOver(result); show('over'); } else { renderWelcome(); show('welcome'); } }
      else if (act === 'car') { const id = b.dataset.id; if (store.unlocked.includes(id)) { store.car = id; Store.save(); renderGarage(); } }
    });
    // Never keep driving in a background tab
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
    root.addEventListener('blur', () => pause(true));
    // Sound preference applies from the first interaction (browsers need a gesture)
    if (store.sound) {
      const arm = () => { if (!Sfx.enabled) toggleSound(); rootEl.removeEventListener('pointerdown', arm); document.removeEventListener('keydown', arm); };
      rootEl.addEventListener('pointerdown', arm); document.addEventListener('keydown', arm);
    }

    newDemo();
    renderWelcome();
    show('welcome');
    raf = requestAnimationFrame(frame);
    return { start: startGame, get state() { return game && game.state; }, get mode() { return mode; }, steer, boost: doBoost };
  }

  root.TrafficEscape = { mount };
  function auto() { document.querySelectorAll('[data-traffic-escape]').forEach(el => { if (!el.__te) el.__te = mount(el); }); }
  if (typeof document !== 'undefined') { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto(); }
})(typeof window !== 'undefined' ? window : globalThis);
