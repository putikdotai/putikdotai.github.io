/* Ride Rush — interface. Draws the city, cars and passengers in one SVG, handles drag and tap
   dispatch, the HUD, the welcome demo and the game-over screen. Mount anywhere with:
     RideRush.mount(document.querySelector('#ride-rush'))
   or add data-ride-rush to an element and it mounts itself. */
(function (root) {
  'use strict';

  const CFG = root.RideRushConfig, CITY = root.RideRushCity, E = root.RideRushEngine, ART = root.RideRushArt;
  const { Sfx, buzz } = root.RideRushAudio;
  const { ICON, GLYPH } = ART;
  const NS = 'http://www.w3.org/2000/svg';
  const HIT = 22, SNAP = 34, RING_C = 2 * Math.PI * 12.5;
  const f1 = n => Math.round(n * 10) / 10;
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let uidN = 0;

  /* ---------- storage (its own key; works without localStorage too) ---------- */
  const Store = (() => {
    const KEY = CFG.storageKey;
    let mem = {};
    return {
      load() { try { const v = JSON.parse(root.localStorage.getItem(KEY)); if (v && typeof v === 'object') mem = Object.assign(mem, v); } catch (e) { /* private mode */ } return mem; },
      save(d) { mem = Object.assign({}, mem, d); try { root.localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* keep in memory */ } return mem; }
    };
  })();

  const PHASE_CHIP = { quiet: ['Morning', 'sun'], busy: ['Busy', 'clock'], rush: ['Rush hour', 'flame'], frenzy: ['Frenzy', 'bolt'] };
  const EVENT_CHIP = { rain: ['Rain', 'rain'], concert: ['Concert', 'music'], airport: ['Airport', 'plane'], jam: ['Jam', 'cone'] };
  const PHASE_BANNER = {
    busy: ['GETTING BUSY', 'More people are booking rides'],
    rush: ['RUSH HOUR', 'VIPs and long trips. Bigger fares'],
    frenzy: ['CITY FRENZY', 'Final 15 seconds. Every ride counts']
  };
  const TYPE_INTRO = {
    vip: ['VIP PASSENGER', 'Worth 250 points, but less patient', 'VIP', 'vip'],
    urgent: ['URGENT PASSENGER', 'Only 7 seconds of patience. Go now', 'Urgent!', 'bad'],
    long: ['LONG TRIP', 'A far destination and a bigger fare', 'Long trip', 'long']
  };
  const POWER_SUB = {
    turbo: 'Turbo: cars drive 50% faster for 6s',
    patience: 'Everyone waiting gets 5 more seconds',
    double: 'Double points for 8 seconds'
  };

  function TEMPLATE(uid) {
    const L = ART.legendIcon;
    return `
  <div class="rr-shell">
    <div class="rr-top">
      <div class="rr-brand">${ART.LOGO}<div>RIDE <span>RUSH</span></div></div>
      <div class="rr-tools">
        <button type="button" class="rr-icon-btn" data-act="sound" aria-pressed="false" aria-label="Turn sound on">${ICON.soundOff}</button>
        <button type="button" class="rr-icon-btn" data-act="expand" aria-pressed="false" aria-label="Expand game">${ICON.expand}</button>
        <button type="button" class="rr-icon-btn" data-act="pause" aria-label="Pause" hidden>${ICON.pause}</button>
      </div>
    </div>
    <div class="rr-body">
      <div class="rr-play">
      <div class="rr-hud">
        <div class="rr-hud-row">
          <div class="rr-hud-score"><span class="rr-stat-label">Score</span><b class="rr-score-num">0</b></div>
          <div class="rr-hud-rides"><span class="rr-stat-label">Rides</span><b class="rr-rides-num">0</b></div>
          <div class="rr-hud-time"><span class="rr-stat-label">Time</span><b class="rr-time-num">${CFG.duration / 1000}</b></div>
        </div>
        <div class="rr-timebar"><i></i></div>
        <div class="rr-hud-row2">
          <div class="rr-combo">
            <span class="rr-mult">×1</span>
            <div class="rr-combo-info"><span class="rr-combo-txt">Combo <b class="rr-combo-n">0</b><span class="rr-combo-next"></span></span><span class="rr-combo-bar"><i></i></span></div>
          </div>
          <div class="rr-chips"></div>
        </div>
      </div>
      <div class="rr-stage-wrap"><div class="rr-stage">
        <svg class="rr-map" viewBox="0 0 400 520" role="img" aria-label="City map with cars and waiting passengers">
          <g class="rr-l-city">${ART.cityMarkup(uid)}<g class="rr-plane">${ART.planeShape('#ffffff')}</g></g>
          <rect class="rr-tint" width="400" height="520"/>
          <g class="rr-l-jam"></g>
          <g class="rr-l-ambient"></g>
          ${ART.weatherMarkup(uid)}
          ${ART.rainMarkup(uid)}
          <g class="rr-l-preview"><path class="rr-route preview" d=""/><path class="rr-route preview-top" d=""/></g>
          <g class="rr-l-routes"></g>
          <g class="rr-l-dests"></g>
          <g class="rr-l-pax"></g>
          <g class="rr-l-cars"></g>
          <g class="rr-l-sel">
            <g class="rr-eta-layer"></g>
            <line class="rr-drag-line" x1="0" y1="0" x2="0" y2="0" visibility="hidden"/>
            <g class="rr-hint" opacity="0">
              <line class="rr-hint-line rr-drag-line" x1="0" y1="0" x2="0" y2="0"/>
              <g class="rr-hint-hand"><circle r="10" fill="#fff" opacity="0.55"/><path d="M-1 -6C-1 -8 2 -8 2 -6V1L5 0.5C7 0.2 8 1.5 7.5 3.5L6 9H-2L-5 3C-6 1 -4 0 -3 1.5L-1 3.5Z" fill="#fff" stroke="#1d2433" stroke-width="1.2" stroke-linejoin="round"/></g>
            </g>
          </g>
          <g class="rr-l-fx"></g>
        </svg>
        <div class="rr-overlay">
          <div class="rr-bigcount"></div>
          <div class="rr-milestone"></div>
          <div class="rr-banner"><b></b><span></span></div>
          <div class="rr-tip" aria-live="polite"></div>
        </div>
        <div class="rr-cover rr-countin-cover" hidden><div><div class="rr-countin">3</div><p class="rr-countin-tip">Drag a green car onto a waiting passenger</p></div></div>
        <div class="rr-cover rr-pause-cover" hidden>
          <div class="rr-pause-box">
            <h2>Paused</h2>
            <p>The city will wait for you.</p>
            <button type="button" class="rr-btn rr-btn-primary" data-act="resume">Resume</button>
            <div class="rr-actions-row">
              <button type="button" class="rr-btn" data-act="restart">${ICON.restart}Restart</button>
              <button type="button" class="rr-btn" data-act="quit">${ICON.menu}Menu</button>
            </div>
          </div>
        </div>
      </div></div>
      </div>
      <div class="rr-screen" data-screen="welcome">
        <div class="rr-card rr-welcome">
          <h1 class="rr-logo">RIDE <span>RUSH</span></h1>
          <p class="rr-tag">Sixty seconds of rush hour. Send the right car to the right person.</p>
          <div class="rr-demo">${ART.demoMarkup()}</div>
          <ol class="rr-steps">
            <li><b>1</b><span>Drag a green car onto a waiting passenger</span></li>
            <li><b>2</b><span>It picks them up and drives to their flag</span></li>
            <li><b>3</b><span>Chain rides for up to ×5. Don't let rings run out</span></li>
          </ol>
          <div class="rr-legend"><span>${L('vip')}VIP · big fare</span><span>${L('urgent')}Urgent · hurry</span><span>${L('long')}Long trip · bonus</span></div>
          <button type="button" class="rr-btn rr-btn-primary" data-act="play">Start shift</button>
          <p class="rr-best"></p>
          <p class="rr-fine">Tip: you can also tap a car, then a passenger. Sound is off until you turn it on.</p>
        </div>
      </div>
      <div class="rr-screen" data-screen="over" hidden></div>
    </div>
  </div>`;
  }

  function el(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function mount(rootEl) {
    if (rootEl.__rr) return rootEl.__rr;
    const uid = 'rr' + (++uidN) + Math.floor(Math.random() * 1e4);
    rootEl.classList.add('rr-root');
    rootEl.innerHTML = TEMPLATE(uid);
    // On putik.ai the results screen's house button goes back to the Games page (the page sets this attribute).
    const GAMES_URL = rootEl.getAttribute('data-games-url') || '';
    // Tells the page a run started or ended (putik.ai turns this into a leaderboard entry). Harmless when nothing listens.
    const emitRun = detail => { try { rootEl.dispatchEvent(new CustomEvent('putik:run', { bubbles: true, composed: true, detail })); } catch (e) { /* old browsers */ } };
    const $ = s => rootEl.querySelector(s);
    const els = {
      screens: rootEl.querySelectorAll('[data-screen]'),
      pauseBtn: $('[data-act="pause"]'), soundBtn: $('[data-act="sound"]'), expandBtn: $('[data-act="expand"]'),
      best: $('.rr-best'),
      score: $('.rr-score-num'), rides: $('.rr-rides-num'), time: $('.rr-hud-time'), timeNum: $('.rr-time-num'),
      timebar: $('.rr-timebar'), timebarI: $('.rr-timebar i'),
      mult: $('.rr-mult'), comboN: $('.rr-combo-n'), comboNext: $('.rr-combo-next'), comboBar: $('.rr-combo-bar i'), comboInfo: $('.rr-combo-info'),
      chips: $('.rr-chips'),
      stage: $('.rr-stage'), map: $('.rr-map'),
      bigcount: $('.rr-bigcount'), milestone: $('.rr-milestone'), banner: $('.rr-banner'), tip: $('.rr-tip'),
      countCover: $('.rr-countin-cover'), countNum: $('.rr-countin'), countTip: $('.rr-countin-tip'), pauseCover: $('.rr-pause-cover'),
      over: $('[data-screen="over"]'),
      preview: $('.rr-route.preview'), previewTop: $('.rr-route.preview-top'),
      etaLayer: $('.rr-eta-layer'), dragLine: $('.rr-l-sel > .rr-drag-line'),
      hint: $('.rr-hint'), hintLine: $('.rr-hint-line'), hintHand: $('.rr-hint-hand')
    };
    const svg = els.map;
    const Lr = {
      jam: $('.rr-l-jam'), ambient: $('.rr-l-ambient'), routes: $('.rr-l-routes'), dests: $('.rr-l-dests'),
      pax: $('.rr-l-pax'), cars: $('.rr-l-cars'), fx: $('.rr-l-fx')
    };

    let store = Store.load();
    let game = null, screen = 'welcome', running = false, paused = false;
    let raf = 0, lastTs = 0, timers = [], visible = true, destroyed = false;
    let sel = null, cursor = null, snapId = null, result = null;
    let V = null;
    let bannerQueue = [], bannerBusy = false;
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

    const reduceMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!(reduceMq && reduceMq.matches);
    const applyReduce = () => rootEl.classList.toggle('rr-reduce', reduced());
    applyReduce();
    if (reduceMq && reduceMq.addEventListener) reduceMq.addEventListener('change', applyReduce);

    const drv = id => game && game.state.drivers.find(d => d.id === id);
    const pax = id => game && game.state.passengers.find(p => p.id === id);

    /* ---------- screens ---------- */
    function show(name) {
      screen = name;
      els.screens.forEach(s => { s.hidden = s.dataset.screen !== name; });
      els.pauseBtn.hidden = name !== 'game';
      if (name !== 'game') ['tier', 'phase', 'event', 'turbo'].forEach(k => rootEl.removeAttribute('data-' + k));
    }
    function renderWelcome() {
      els.best.innerHTML = store.best
        ? `${ICON.trophy.replace('<svg', '<svg width="17" height="17" style="vertical-align:-3px;margin-right:6px"')}Personal best <b>${fmt(store.best)}</b>`
        : 'No personal best yet. The city is waiting.';
    }

    /* ---------- per-round view state ---------- */
    function newView() {
      return {
        cars: new Map(), pax: new Map(), dests: new Map(), routes: new Map(),
        disp: 0, score: -1, rides: -1, sec: -1, combo: -1, chipKey: '', etaKey: '', etaAt: 0, prevKey: '',
        assigns: 0, introduced: {}, patienceChipUntil: 0, hot: false
      };
    }
    function resetView() {
      ['jam', 'routes', 'dests', 'pax', 'cars', 'fx'].forEach(k => { Lr[k].innerHTML = ''; });
      els.etaLayer.innerHTML = '';
      els.dragLine.setAttribute('visibility', 'hidden');
      els.preview.setAttribute('d', ''); els.previewTop.setAttribute('d', '');
      els.hint.setAttribute('opacity', '0');
      els.milestone.className = 'rr-milestone';
      els.banner.className = 'rr-banner';
      els.bigcount.className = 'rr-bigcount';
      els.tip.textContent = '';
      els.chips.innerHTML = '';
      els.comboInfo.classList.remove('broke');
      els.time.classList.remove('hot'); els.timebar.classList.remove('hot');
      els.timebarI.style.transform = 'scaleX(1)';
      els.score.textContent = '0'; els.rides.textContent = '0'; els.timeNum.textContent = String(CFG.duration / 1000);
      els.mult.textContent = '×1'; els.comboN.textContent = '0'; els.comboNext.textContent = ''; els.comboBar.style.transform = 'scaleX(0)';
      ['tier', 'phase', 'event', 'turbo'].forEach(k => rootEl.removeAttribute('data-' + k));
      bannerQueue = []; bannerBusy = false;
      V = newView();
    }

    /* ---------- round lifecycle ---------- */
    function startRound() {
      clearTimers(); clearSel(); closeOverlays();
      emitRun({ phase: 'start', board: 'main' });
      running = false; paused = false;
      game = E.createGame(CFG, CITY);
      resetView();
      rootEl.dataset.phase = 'quiet';
      show('game');
      game.update(0);                     // first passengers appear, so you can plan during the count-in
      process(game.drain());
      renderGame(16);
      els.countTip.textContent = (store.plays || 0) < 3 ? 'Drag a green car onto a waiting passenger' : 'Get ready. Rush hour starts now';
      els.countCover.hidden = false;
      const seq = ['3', '2', '1', 'GO'];
      seq.forEach((n, i) => later(() => {
        els.countNum.textContent = n;
        restart(els.countNum, 'tick');
        Sfx.count(n === 'GO');
      }, i * 430));
      later(() => {
        els.countCover.hidden = true;
        running = true; lastTs = 0;
        if (document.hidden) setPaused(true);
        ensureLoop();
      }, seq.length * 430);
      ensureLoop();
    }
    function closeOverlays() {
      els.countCover.hidden = true;
      els.pauseCover.hidden = true;
      rootEl.classList.remove('is-paused');
    }
    function setPaused(p) {
      if (!running || !game || game.state.over) return;
      paused = p;
      rootEl.classList.toggle('is-paused', p);
      els.pauseCover.hidden = !p;
      clearSel();
      lastTs = 0;
      if (p) { const b = els.pauseCover.querySelector('[data-act="resume"]'); b && b.focus({ preventScroll: true }); }
    }
    function finish() {
      running = false;
      clearSel();
      const r = game.results();
      emitRun({ phase: 'end', board: 'main', score: r.score, stats: { rides: r.rides, maxCombo: r.maxCombo } });
      const plays = store.plays || 0, prevBest = store.best || 0, last = store.last || null;
      const isBest = r.score > prevBest && r.score > 0;
      const msg = E.messageFor(CFG, r, { isBest, plays, last });
      store = Store.save({
        plays: plays + 1, best: Math.max(prevBest, r.score), last: { score: r.score, rides: r.rides },
        bestCombo: Math.max(store.bestCombo || 0, r.maxCombo), bestRides: Math.max(store.bestRides || 0, r.rides)
      });
      result = Object.assign({}, r, { isBest, plays, prevBest, last, msg });
      if (isBest && plays > 0) Sfx.best(); else Sfx.end();
      buzz([30, 60, 30]);
      later(() => { renderOver(result); show('over'); }, 650);
    }
    function quit() {
      clearTimers(); clearSel(); closeOverlays();
      running = false; paused = false; game = null;
      resetView();
      renderWelcome();
      show('welcome');
      const b = rootEl.querySelector('[data-act="play"]'); b && b.focus({ preventScroll: true });
    }

    /* ---------- main loop (also animates the ambient city on the welcome screen) ---------- */
    function loop(ts) {
      raf = 0;
      if (destroyed) return;
      const dt = lastTs ? Math.min(100, ts - lastTs) : 16;
      lastTs = ts;
      if (game && running && !paused) game.update(dt);
      if (game) { process(game.drain()); renderGame(dt); }
      ambientStep(dt);
      if (game && running && game.state.over) finish();
      if (wantLoop()) raf = requestAnimationFrame(loop);
    }
    const wantLoop = () => visible && !document.hidden && !destroyed;
    function ensureLoop() { if (!raf && wantLoop()) { lastTs = 0; raf = requestAnimationFrame(loop); } }

    /* ---------- rendering ---------- */
    function renderGame(dt) {
      validateSel();
      const s = game.state;
      renderRoutes(s);
      renderDests(s);
      renderPax(s);
      renderCars(s);
      renderSel();
      renderHint();
      renderHud(s, dt);
      updateTip();
    }

    function makeCar(d) {
      const g = el('g', { class: 'rr-car idle' });
      g.innerHTML = `<g class="rr-car-in"><circle class="rr-car-ping" r="14"/><circle class="rr-car-sel" r="15"/>` +
        `<g class="rr-car-rot"><path class="rr-car-trail" d="M-11 -3H-22M-11 3H-19M-11 0H-25" stroke="#2f6bff" stroke-width="1.4" stroke-linecap="round"/>${ART.carShape('rr-car-body')}</g>` +
        `<g class="rr-car-badge" transform="translate(0 -14)"></g></g>`;
      Lr.cars.appendChild(g);
      return { g, rot: g.querySelector('.rr-car-rot'), badge: g.querySelector('.rr-car-badge'), cls: '', badgeKey: null, born: V.assigns === 0 && game.state.t < 100 ? 0 : performance.now(), busyUntil: 0 };
    }
    function badgeFor(k) {
      if (!k) return '';
      if (k === 'pick') return `<circle r="5" fill="#2f6bff" stroke="#fff" stroke-width="1.2"/><g fill="#fff" transform="scale(0.75)">${GLYPH.person}</g>`;
      if (k === 'std') return `<circle r="5" fill="#1b2a59" stroke="#fff" stroke-width="1.2"/><g fill="#fff" transform="scale(0.75)">${GLYPH.person}</g>`;
      return ART.typeBadge(k, 5);
    }
    function renderCars(s) {
      const now = performance.now();
      const seen = new Set();
      for (const d of s.drivers) {
        seen.add(d.id);
        let v = V.cars.get(d.id);
        if (!v) { v = makeCar(d); V.cars.set(d.id, v); }
        v.g.setAttribute('transform', `translate(${f1(d.x)} ${f1(d.y)})`);
        v.rot.setAttribute('transform', `rotate(${f1(d.heading * 180 / Math.PI)})`);
        const st = d.state === 'idle' ? 'idle' : d.state === 'pickup' ? 'pickup' : 'onboard';
        let cls = 'rr-car ' + st;
        if (sel && sel.kind === 'car' && sel.id === d.id) cls += ' sel';
        if (sel && sel.kind === 'pax' && snapId === d.id) cls += ' target';
        if (v.born && now - v.born < 650) cls += ' new';
        if (now < v.busyUntil) cls += ' busy';
        if (cls !== v.cls) { v.g.setAttribute('class', cls); v.cls = cls; }
        const bk = st === 'idle' ? '' : st === 'pickup' ? 'pick' : (d.pax ? d.pax.type : '');
        if (bk !== v.badgeKey) { v.badge.innerHTML = badgeFor(bk); v.badgeKey = bk; }
      }
      for (const [id, v] of V.cars) if (!seen.has(id)) { v.g.remove(); V.cars.delete(id); }
    }

    function makePax(p) {
      const g = el('g', { class: 'rr-pax waiting in', transform: `translate(${f1(p.x)} ${f1(p.y)})` });
      g.innerHTML = `<g class="rr-pax-in"><circle class="rr-ring-bg" r="12.5"/>` +
        `<circle class="rr-ring" r="12.5" transform="rotate(-90)" stroke-dasharray="${f1(RING_C)}" stroke-dashoffset="0" stroke="#1fbf6f"/>` +
        `<circle class="rr-pax-disc" r="8.6" fill="#fff"/><g class="rr-wave" fill="#1d2433">${GLYPH.person}</g>` +
        (p.type !== 'std' ? `<g transform="translate(8.6 -8.6)">${ART.typeBadge(p.type, 5)}</g>` : '') + `</g>`;
      Lr.pax.appendChild(g);
      return { g, ring: g.querySelector('.rr-ring'), cls: '', col: '#1fbf6f', off: -1, born: performance.now() };
    }
    function renderPax(s) {
      const now = performance.now();
      const seen = new Set();
      for (const p of s.passengers) {
        seen.add(p.id);
        let v = V.pax.get(p.id);
        if (!v) { v = makePax(p); V.pax.set(p.id, v); }
        let cls;
        if (p.state === 'out') cls = 'rr-pax ' + (p.how === 'picked' ? 'picked' : 'cancel');
        else {
          const frac = clamp(p.waited / p.patience, 0, 1), rem = 1 - frac;
          const off = f1(RING_C * frac);
          if (off !== v.off) { v.ring.setAttribute('stroke-dashoffset', off); v.off = off; }
          const col = rem > 0.5 ? '#1fbf6f' : rem > 0.25 ? '#f29a16' : '#ef4b3f';
          if (col !== v.col) { v.ring.setAttribute('stroke', col); v.col = col; }
          cls = 'rr-pax ' + p.state;
          if (rem < 0.22) cls += ' urgent-low';
          if (sel && sel.kind === 'pax' && sel.id === p.id) cls += ' sel';
          if (sel && sel.kind === 'car' && snapId === p.id) cls += ' target';
          if (now - v.born < 420) cls += ' in';
        }
        if (cls !== v.cls) { v.g.setAttribute('class', cls); v.cls = cls; }
      }
      for (const [id, v] of V.pax) if (!seen.has(id)) { v.g.remove(); V.pax.delete(id); }
    }

    function renderDests(s) {
      const want = new Map();
      for (const d of s.drivers) if (d.pax && d.state !== 'pickup') want.set(d.pax.id, d.pax);
      for (const [id, p] of want) {
        if (V.dests.has(id)) continue;
        const st = CITY.stops[p.dest], col = ART.TYPE_COLOR[p.type];
        const g = el('g', { class: 'rr-dest', transform: `translate(${f1(st.x)} ${f1(st.y)})` });
        g.innerHTML = `<circle class="rr-dest-pulse" r="9" fill="none" stroke="${col}" stroke-width="2"/>` +
          `<g class="rr-dest-in"><ellipse rx="5" ry="2" fill="#000" opacity="0.2"/><path d="M0 0V-17" stroke="#1d2433" stroke-width="1.5"/>` +
          `<path d="M0 -17L11 -13L0 -9Z" fill="${col}" stroke="#fff" stroke-width="0.8"/></g>`;
        Lr.dests.appendChild(g);
        V.dests.set(id, g);
      }
      for (const [id, g] of V.dests) if (!want.has(id)) { g.remove(); V.dests.delete(id); }
    }

    function pathD(x, y, path, from) {
      let d = `M${f1(x)} ${f1(y)}`;
      for (let i = from; i < path.segs.length; i++) d += `L${f1(path.segs[i].bx)} ${f1(path.segs[i].by)}`;
      return d;
    }
    function renderRoutes(s) {
      const seen = new Set();
      for (const d of s.drivers) {
        if (!d.path || (d.state !== 'pickup' && d.state !== 'trip')) continue;
        seen.add(d.id);
        let p = V.routes.get(d.id);
        if (!p) { p = el('path', { class: 'rr-route' }); Lr.routes.appendChild(p); V.routes.set(d.id, p); }
        const cls = 'rr-route ' + (d.state === 'pickup' ? 'pick' : 'trip');
        if (p.getAttribute('class') !== cls) p.setAttribute('class', cls);
        p.setAttribute('d', pathD(d.x, d.y, d.path, d.si));
      }
      for (const [id, p] of V.routes) if (!seen.has(id)) { p.remove(); V.routes.delete(id); }
    }

    /* ---------- selection, ETA badges and route preview ---------- */
    function validateSel() {
      if (!sel) return;
      if (!game || !running || paused) { clearSel(); return; }
      if (sel.kind === 'car') { const d = drv(sel.id); if (!d || d.state !== 'idle') { clearSel(); return; } }
      else { const p = pax(sel.id); if (!p || p.state !== 'waiting') { clearSel(); return; } }
      if (snapId != null) {
        const ok = sel.kind === 'car' ? (pax(snapId) || {}).state === 'waiting' : (drv(snapId) || {}).state === 'idle';
        if (!ok) snapId = null;
      }
    }
    function etaInfo(carId, paxId) {
      const p = pax(paxId);
      const eta = game.etaMs(carId, paxId);
      const margin = p.patience - p.waited - eta;
      return { eta, cls: margin > 2500 ? 'ok' : margin > 0 ? 'tight' : 'late' };
    }
    function renderSel() {
      if (!sel || !game) {
        els.dragLine.setAttribute('visibility', 'hidden');
        if (V.prevKey) { els.preview.setAttribute('d', ''); els.previewTop.setAttribute('d', ''); V.prevKey = ''; }
        if (V.etaKey) { els.etaLayer.innerHTML = ''; V.etaKey = ''; }
        return;
      }
      const s = game.state;
      const src = sel.kind === 'car' ? drv(sel.id) : pax(sel.id);
      const snapObj = snapId == null ? null : (sel.kind === 'car' ? pax(snapId) : drv(snapId));
      // the line you are drawing
      if (sel.drag && sel.moved && cursor) {
        const t = snapObj || cursor;
        els.dragLine.setAttribute('x1', f1(src.x)); els.dragLine.setAttribute('y1', f1(src.y));
        els.dragLine.setAttribute('x2', f1(t.x)); els.dragLine.setAttribute('y2', f1(t.y));
        els.dragLine.setAttribute('visibility', 'visible');
      } else els.dragLine.setAttribute('visibility', 'hidden');
      // route preview to the target under your finger
      if (snapObj) {
        const carId = sel.kind === 'car' ? sel.id : snapObj.id, paxId = sel.kind === 'car' ? snapObj.id : sel.id;
        const key = carId + '-' + paxId;
        if (key !== V.prevKey) {
          const car = drv(carId), path = game.preview(carId, paxId);
          const d = path ? pathD(car.x, car.y, path, 0) : '';
          const info = etaInfo(carId, paxId);
          els.preview.setAttribute('d', d); els.previewTop.setAttribute('d', d);
          els.previewTop.setAttribute('stroke', info.cls === 'ok' ? '#0f7a45' : info.cls === 'tight' ? '#f29a16' : '#ef4b3f');
          V.prevKey = key;
        }
      } else if (V.prevKey) { els.preview.setAttribute('d', ''); els.previewTop.setAttribute('d', ''); V.prevKey = ''; }
      // ETA labels on every possible target
      const now = performance.now();
      const targets = sel.kind === 'car'
        ? s.passengers.filter(p => p.state === 'waiting')
        : s.drivers.filter(d => d.state === 'idle');
      const key = sel.kind + sel.id + '|' + targets.map(t => t.id).join(',') + '|' + snapId;
      if (key !== V.etaKey || now - V.etaAt > 250) {
        let h = '';
        for (const t of targets) {
          const info = sel.kind === 'car' ? etaInfo(sel.id, t.id) : etaInfo(t.id, sel.id);
          if (!isFinite(info.eta)) continue;
          const label = info.cls === 'late' ? 'late' : Math.max(1, Math.round(info.eta / 1000)) + 's';
          const y = clamp(t.y - 22, 10, 512);
          h += `<g class="rr-eta ${info.cls}" transform="translate(${f1(t.x)} ${f1(y)})"><rect x="-13" y="-7" width="26" height="14" rx="7"/><text>${label}</text></g>`;
        }
        els.etaLayer.innerHTML = h;
        V.etaKey = key; V.etaAt = now;
      }
    }
    function clearSel() {
      sel = null; cursor = null; snapId = null;
      svg.classList.remove('grab');
    }

    /* ---------- first-round hint: a hand that drags a car to a passenger ---------- */
    function renderHint() {
      const s = game.state;
      const on = !reduced() && running && !paused && !sel && V.assigns === 0 && (store.plays || 0) < 3;
      if (!on) { if (V.hintOn) { els.hint.setAttribute('opacity', '0'); V.hintOn = false; } return; }
      let best = null, bd = Infinity;
      for (const d of s.drivers) if (d.state === 'idle') for (const p of s.passengers) if (p.state === 'waiting') {
        const dd = Math.hypot(d.x - p.x, d.y - p.y);
        if (dd < bd) { bd = dd; best = [d, p]; }
      }
      if (!best) { els.hint.setAttribute('opacity', '0'); V.hintOn = false; return; }
      const [d, p] = best;
      const k = (performance.now() % 2200) / 2200;
      const m = k < 0.15 ? 0 : k > 0.75 ? 1 : (1 - Math.cos((k - 0.15) / 0.6 * Math.PI)) / 2;
      const x = d.x + (p.x - d.x) * m, y = d.y + (p.y - d.y) * m;
      els.hintHand.setAttribute('transform', `translate(${f1(x + 4)} ${f1(y + 8)})`);
      els.hintLine.setAttribute('x1', f1(d.x)); els.hintLine.setAttribute('y1', f1(d.y));
      els.hintLine.setAttribute('x2', f1(x)); els.hintLine.setAttribute('y2', f1(y));
      els.hint.setAttribute('opacity', k > 0.85 ? f1((1 - k) / 0.15) : '1');
      V.hintOn = true;
    }
    function updateTip() {
      let t = '';
      if (running && !paused && game) {
        if (sel && !sel.drag) t = sel.kind === 'car' ? 'Now tap a passenger. Green times are safe' : 'Now tap a green car to send it';
        else if (!sel && V.assigns === 0 && (store.plays || 0) < 3) t = 'Drag a green car onto a waiting passenger';
      }
      if (t !== els.tip.textContent) els.tip.textContent = t;
    }

    /* ---------- HUD ---------- */
    function renderHud(s, dt) {
      V.disp += (s.score - V.disp) * Math.min(1, dt / 110);
      if (Math.abs(s.score - V.disp) < 1) V.disp = s.score;
      const sc = Math.round(V.disp);
      if (sc !== V.score) { els.score.textContent = fmt(sc); V.score = sc; }
      if (s.rides !== V.rides) { els.rides.textContent = s.rides; V.rides = s.rides; }
      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== V.sec) { els.timeNum.textContent = sec; V.sec = sec; }
      els.timebarI.style.transform = `scaleX(${f1(s.timeLeft / CFG.duration * 1000) / 1000})`;
      const hot = sec <= 10 && !s.over;
      if (hot !== V.hot) { els.time.classList.toggle('hot', hot); els.timebar.classList.toggle('hot', hot); V.hot = hot; }
      if (s.combo !== V.combo) {
        V.combo = s.combo;
        const tier = E.tierFor(CFG, s.combo), cur = CFG.comboTiers[tier], next = E.nextTier(CFG, s.combo);
        els.comboN.textContent = s.combo;
        els.mult.textContent = '×' + s.mult;
        els.comboNext.textContent = next ? ` · ×${next.mult} at ${next.at}` : ' · max';
        els.comboBar.style.transform = `scaleX(${next ? (s.combo - cur.at) / (next.at - cur.at) : 1})`;
        if (tier) rootEl.dataset.tier = tier; else rootEl.removeAttribute('data-tier');
      }
      if (s.power.turbo > 0) rootEl.dataset.turbo = ''; else rootEl.removeAttribute('data-turbo');
      renderChips(s);
    }
    function chip(kind, icon, label, bar) {
      return `<span class="rr-chip rr-chip-${kind} in">${ICON[icon]}<span>${esc(label)}</span>${bar ? '<i></i>' : ''}</span>`;
    }
    function renderChips(s) {
      const list = [];
      if (s.power.turbo > 0) list.push(['turbo', 'bolt', 'Turbo', s.power.turbo / CFG.power.turbo.ms]);
      if (s.power.double > 0) list.push(['double', 'star', '×2 points', s.power.double / CFG.power.double.ms]);
      if (s.t < V.patienceChipUntil) list.push(['patience', 'heart', '+5s patience', null]);
      if (s.event) { const c = EVENT_CHIP[s.event.kind]; list.push(['event', c[1], c[0], s.event.left / s.event.total]); }
      if (s.phase) { const c = PHASE_CHIP[s.phase.name]; list.push(['phase', c[1], c[0], null]); }
      const key = list.map(c => c[0] + c[2]).join('|');
      if (key !== V.chipKey) {
        els.chips.innerHTML = list.map(c => chip(c[0], c[1], c[2], c[3] != null)).join('');
        V.chipKey = key;
      }
      const bars = els.chips.querySelectorAll('i');
      let i = 0;
      for (const c of list) if (c[3] != null && bars[i]) bars[i++].style.width = `${clamp(c[3], 0, 1) * 100}%`;
    }

    /* ---------- feedback ---------- */
    function restart(n, cls) { n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); }
    function floater(x, y, text, cls, delay) {
      const hw = String(text).length * (/small/.test(cls || '') ? 2.6 : 4.2) + 6;
      const t = el('text', { class: 'rr-float ' + (cls || ''), x: f1(clamp(x, hw, 400 - hw)), y: f1(clamp(y, 26, 508)) });
      t.textContent = text;
      if (delay) t.style.animationDelay = delay + 'ms';
      Lr.fx.appendChild(t);
      setTimeout(() => t.remove(), 1150 + (delay || 0));
    }
    function sparks(x, y, color, n) {
      if (reduced()) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, r = 14 + Math.random() * 12;
        const c = el('circle', { class: 'rr-spark', cx: f1(x), cy: f1(y), r: f1(1.6 + Math.random() * 1.4), fill: color });
        c.style.setProperty('--dx', f1(Math.cos(a) * r) + 'px');
        c.style.setProperty('--dy', f1(Math.sin(a) * r) + 'px');
        Lr.fx.appendChild(c);
        setTimeout(() => c.remove(), 650);
      }
    }
    function puff(x, y) {
      const c = el('circle', { class: 'rr-puff', cx: f1(x), cy: f1(y), r: 10 });
      Lr.fx.appendChild(c);
      setTimeout(() => c.remove(), 550);
    }
    function shake() { if (!reduced()) restart(els.stage, 'shake'); }
    function banner(kind, title, sub) { bannerQueue.push({ kind, title, sub }); pumpBanner(); }
    function pumpBanner() {
      if (bannerBusy || !bannerQueue.length) return;
      // drop stale banners so they never lag far behind the action
      while (bannerQueue.length > 2) bannerQueue.shift();
      const b = bannerQueue.shift();
      bannerBusy = true;
      els.banner.className = 'rr-banner ' + b.kind;
      els.banner.querySelector('b').textContent = b.title;
      els.banner.querySelector('span').textContent = b.sub || '';
      void els.banner.offsetWidth;
      els.banner.classList.add('on');
      later(() => {
        els.banner.classList.remove('on');
        later(() => { bannerBusy = false; pumpBanner(); }, 360);
      }, 1900);
    }
    function milestone(text, sub) {
      els.milestone.innerHTML = `${esc(text)}<small>${esc(sub)}</small>`;
      restart(els.milestone, 'go');
      if (reduced()) later(() => els.milestone.classList.remove('go'), 1500);
    }
    function drawJam(eid) {
      const e = CITY.edges[eid], a = CITY.nodes[e.u], b = CITY.nodes[e.v];
      const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
      let h = `<line class="rr-jam-line" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#ef4b3f" stroke-width="15" opacity="0.32"/>`;
      const cols = ['#e9e4da', '#c9ced6', '#f0d9a8', '#d7d2c8', '#bfc6d2'];
      for (let i = 1; i <= 5; i++) {
        const t = i / 6, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
        const off = i % 2 ? 3.5 : -3.5, nx = -(b.y - a.y) / e.len * off, ny = (b.x - a.x) / e.len * off;
        h += `<g transform="translate(${f1(x + nx)} ${f1(y + ny)}) rotate(${f1(ang + (off < 0 ? 180 : 0))})"><rect x="-5.5" y="-3" width="11" height="6" rx="2" fill="${cols[i % 5]}" stroke="#8d939b" stroke-width="0.5"/><circle cx="-5.2" cy="-2" r="0.9" fill="#ef4b3f"/><circle cx="-5.2" cy="2" r="0.9" fill="#ef4b3f"/></g>`;
      }
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      h += `<g transform="translate(${mx} ${my - 15})"><rect x="-15" y="-7" width="30" height="14" rx="7" fill="#ef4b3f"/><text text-anchor="middle" y="3.2" font-size="8.5" font-weight="800" fill="#fff">JAM</text></g>`;
      Lr.jam.innerHTML = h;
    }

    function process(events) {
      if (!events.length) return;
      const s = game.state;
      for (const e of events) {
        switch (e.type) {
          case 'spawn': {
            const p = pax(e.pax);
            if (p && TYPE_INTRO[e.ptype]) {
              const t = TYPE_INTRO[e.ptype];
              floater(p.x, p.y - 18, t[2], 'small ' + t[3]);
              if (!V.introduced[e.ptype] && (store.plays || 0) < 2) banner('power', t[0], t[1]);
              V.introduced[e.ptype] = true;
            }
            break;
          }
          case 'assign': {
            V.assigns++;
            Sfx.assign(); buzz(10);
            const p = pax(e.pax);
            if (p && e.late) floater(p.x, p.y - 18, 'Might be late!', 'small warn');
            break;
          }
          case 'pickup':
            Sfx.pickup(); buzz(8);
            floater(e.x, e.y - 16, e.perfect ? 'Quick pickup!' : 'Picked up', 'small ' + (e.perfect ? 'good' : 'info'));
            break;
          case 'complete': {
            const cls = e.ptype === 'vip' ? 'vip' : e.ptype === 'long' ? 'long' : (e.mult >= 3 || e.double) ? 'big' : 'good';
            floater(e.x, e.y - 14, '+' + fmt(e.total), cls);
            const tags = [e.double ? 'Double!' : '', e.fast >= CFG.fastBonus.max ? 'Fast' : '', e.smart ? 'Closest car' : '', e.mult > 1 ? '×' + e.mult : ''].filter(Boolean);
            if (tags.length) floater(e.x, e.y + 2, tags.join(' · '), 'small info', 90);
            sparks(e.x, e.y, e.ptype === 'vip' ? '#f2b53a' : e.ptype === 'long' ? '#7b5cff' : '#1fbf6f', 9);
            Sfx.complete(e.combo, e.ptype === 'vip'); buzz(14);
            restart(els.score, 'bump');
            if (e.tierUp) restart(els.mult, 'bump');
            break;
          }
          case 'cancel':
            Sfx.cancel(); buzz([40, 30, 40]);
            puff(e.x, e.y);
            if (e.lost > 0) floater(e.x, e.y - 14, '−' + e.lost, 'bad');
            floater(e.x, e.y + 3, e.combo >= 3 ? 'Cancelled · combo lost' : 'Cancelled', 'small bad', 80);
            if (e.combo >= 3) restart(els.comboInfo, 'broke');
            restart(els.score, 'drop');
            shake();
            break;
          case 'milestone':
            milestone(e.text, e.power ? POWER_SUB[e.power] : `Combo ${e.combo} · ×${e.mult} points`);
            Sfx.milestone(E.tierFor(CFG, e.combo));
            break;
          case 'power':
            Sfx.power(); buzz([15, 30, 15]);
            if (e.kind === 'patience') {
              V.patienceChipUntil = s.t + 1800;
              for (const p of s.passengers) if (p.state === 'waiting' || p.state === 'assigned') floater(p.x, p.y - 16, '+5s', 'small good');
            }
            break;
          case 'driverJoined': {
            const d = drv(e.driver);
            banner('driver', 'NEW DRIVER', e.reason === 'earned' ? 'Nice work. A fourth car joins your fleet' : 'Backup has arrived. A fourth car joins your fleet');
            if (d) { sparks(d.x, d.y, '#1fbf6f', 12); floater(d.x, d.y - 18, 'New car!', 'small good'); }
            Sfx.driver(); buzz(20);
            break;
          }
          case 'eventStart': {
            const k = CFG.events.kinds[e.kind];
            rootEl.dataset.event = e.kind;
            banner('event', k.label, k.sub);
            if (e.kind === 'jam') drawJam(e.e);
            Sfx.event(); buzz(20);
            break;
          }
          case 'eventEnd': rootEl.removeAttribute('data-event'); break;
          case 'jamEnd': Lr.jam.innerHTML = ''; break;
          case 'phase': {
            rootEl.dataset.phase = e.name;
            const b = PHASE_BANNER[e.name];
            if (b) banner('phase', b[0], b[1]);
            break;
          }
          case 'tick':
            els.bigcount.textContent = e.sec;
            restart(els.bigcount, 'go');
            Sfx.tick(e.sec);
            break;
        }
      }
    }

    /* ---------- game over ---------- */
    function renderOver(R) {
      const best = Math.max(R.prevBest, R.score);
      const diff = R.last ? R.score - R.last.score : null;
      const done = R.rides + R.cancelled;
      els.over.innerHTML = `
        <div class="rr-card">
          <p class="rr-over-top">Shift over. You scored</p>
          <div class="rr-final">0</div>
          ${R.isBest && R.plays > 0 ? '<div class="rr-best-badge">NEW PERSONAL BEST</div>' : ''}
          <div><span class="rr-rank">${ICON.medal}<span>${esc(R.rank)}</span></span></div>
          <p class="rr-msg">${esc(R.msg)}</p>
          <div class="rr-stats">
            <div class="rr-stat"><b>${R.rides}</b><span>Rides completed</span></div>
            <div class="rr-stat"><b>${done ? Math.round(R.completion * 100) + '%' : '–'}</b><span>Completion rate</span></div>
            <div class="rr-stat"><b>${R.avgPickup ? R.avgPickup.toFixed(1) + 's' : '–'}</b><span>Average pickup time</span></div>
            <div class="rr-stat"><b>${R.maxCombo}</b><span>Highest combo</span></div>
          </div>
          <div class="rr-compare">
            <span>Personal best <b>${fmt(best)}</b></span>
            ${diff !== null ? `<span>vs last game <b class="${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : '−'}${fmt(Math.abs(diff))}</b></span>` : ''}
          </div>
          <div class="rr-actions">
            <button type="button" class="rr-btn rr-btn-primary" data-act="again">Play again</button>
            <div class="rr-actions-row">
              <button type="button" class="rr-btn" data-act="share">${ICON.share}Share</button>
              ${GAMES_URL ? `<button type="button" class="rr-btn" data-act="games">${ICON.menu}All games</button>` : `<button type="button" class="rr-btn" data-act="quit">${ICON.menu}Menu</button>`}
            </div>
            <p class="rr-status" aria-live="polite"></p>
          </div>
        </div>`;
      const fin = els.over.querySelector('.rr-final'), rank = els.over.querySelector('.rr-rank');
      const dur = reduced() ? 0 : 1100, t0 = performance.now();
      (function count(now) {
        if (!fin.isConnected) return;
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        fin.textContent = fmt(R.score * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(count); else rank.classList.add('go');
      })(t0);
      if (R.isBest && R.plays > 0 && !reduced()) later(confetti, 1100);
      els.over.scrollTop = 0;
      const again = els.over.querySelector('[data-act="again"]');
      again && again.focus({ preventScroll: true });
    }
    function confetti() {
      const colors = ['#1fbf6f', '#f2b53a', '#7b5cff', '#2f6bff', '#ef4b3f', '#1fb5b0'];
      for (let i = 0; i < 36; i++) {
        const c = document.createElement('span');
        c.className = 'rr-confetti';
        c.style.background = colors[i % colors.length];
        c.style.setProperty('--dx', `${(Math.random() - 0.5) * 480}px`);
        c.style.setProperty('--dy', `${120 + Math.random() * 260}px`);
        c.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`);
        c.style.animationDelay = `${Math.random() * 0.2}s`;
        els.over.appendChild(c);
        setTimeout(() => c.remove(), 1900);
      }
    }
    function shareText(R) {
      return `I completed ${R.rides} rides and scored ${fmt(R.score)} in Ride Rush. Rank: ${R.rank}. Can you beat the rush? Play at putik.ai`;
    }
    function status(text) { const n = els.over.querySelector('.rr-status'); if (n) n.textContent = text; }
    async function copyText(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back */ }
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        rootEl.appendChild(ta); ta.select();
        const ok = document.execCommand('copy'); ta.remove(); return ok;
      } catch (e) { return false; }
    }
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
      if (!shareSheet({ game: 'ride-rush', results: R, extras: { best: Math.max(R.prevBest || 0, R.score), isBest: !!(R.isBest && R.plays > 0) } })) textShare();
    }
    async function textShare() {
      if (!result) return;
      const text = shareText(result);
      if (navigator.share) {
        try { await navigator.share({ title: 'Ride Rush', text }); status('Shared. Good luck to them.'); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      status((await copyText(text)) ? 'Result copied. Paste it anywhere.' : text);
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
      if (on === rootEl.classList.contains('is-expanded')) return;
      rootEl.classList.toggle('is-expanded', on);
      els.expandBtn.setAttribute('aria-pressed', String(on));
      els.expandBtn.setAttribute('aria-label', on ? 'Exit expanded mode' : 'Expand game');
      els.expandBtn.innerHTML = on ? ICON.collapse : ICON.expand;
      if (on) { prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; }
      else document.documentElement.style.overflow = prevOverflow;
    }

    function onClick(e) {
      const b = e.target.closest('[data-act]');
      if (!b || !rootEl.contains(b)) return;
      const act = b.dataset.act;
      if (act === 'play' || act === 'again' || act === 'restart') startRound();
      else if (act === 'pause') setPaused(!paused);
      else if (act === 'resume') setPaused(false);
      else if (act === 'games') location.href = GAMES_URL;
      else if (act === 'quit') quit();
      else if (act === 'sound') toggleSound();
      else if (act === 'expand') toggleExpand();
      else if (act === 'share') share();
    }
    rootEl.addEventListener('click', onClick);

    /* ---------- dispatch input: drag a car onto a passenger, or tap one then the other ---------- */
    function svgPoint(e) {
      const m = svg.getScreenCTM();
      if (!m) return null;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(m.inverse());
    }
    function nearestCar(p, onlyIdle, r) {
      let best = null, bd = r;
      for (const d of game.state.drivers) {
        if (onlyIdle && d.state !== 'idle') continue;
        const dd = Math.hypot(d.x - p.x, d.y - p.y);
        if (dd < bd) { bd = dd; best = d; }
      }
      return best ? { o: best, dist: bd } : null;
    }
    function nearestPax(p, r, states) {
      let best = null, bd = r;
      for (const q of game.state.passengers) {
        if (!states.includes(q.state)) continue;
        const dd = Math.hypot(q.x - p.x, q.y - p.y);
        if (dd < bd) { bd = dd; best = q; }
      }
      return best ? { o: best, dist: bd } : null;
    }
    function findSnap(p) {
      const h = sel.kind === 'car' ? nearestPax(p, SNAP, ['waiting']) : nearestCar(p, true, SNAP);
      return h ? h.o.id : null;
    }
    function tryAssign(carId, paxId) {
      const ok = game.assign(carId, paxId);
      if (ok) process(game.drain());
      return ok;
    }
    function onDown(e) {
      if (!game || !running || paused || game.state.over) return;
      if (e.button != null && e.button > 0) return;
      const p = svgPoint(e);
      if (!p) return;
      e.preventDefault();
      const c = nearestCar(p, false, HIT), q = nearestPax(p, HIT + 2, ['waiting']);
      let hit = null;
      if (c && (!q || c.dist <= q.dist)) hit = { kind: 'car', o: c.o };
      else if (q) hit = { kind: 'pax', o: q.o };
      // second half of a tap-tap dispatch
      if (sel && !sel.drag && hit && hit.kind !== sel.kind) {
        if (hit.kind === 'car' && hit.o.state !== 'idle') { busy(hit.o); return; }
        tryAssign(sel.kind === 'car' ? sel.id : hit.o.id, sel.kind === 'car' ? hit.o.id : sel.id);
        clearSel();
        return;
      }
      if (!hit) {
        const a = nearestPax(p, HIT, ['assigned']);
        if (a) floater(a.o.x, a.o.y - 18, 'Car on the way', 'small info');
        clearSel();
        return;
      }
      if (hit.kind === 'car' && hit.o.state !== 'idle') { busy(hit.o); clearSel(); return; }
      if (sel && !sel.drag && sel.kind === hit.kind && sel.id === hit.o.id) { clearSel(); return; } // tap again to let go
      sel = { kind: hit.kind, id: hit.o.id, pointerId: e.pointerId, drag: true, sx: p.x, sy: p.y, moved: false };
      cursor = p; snapId = null; V.etaKey = '';
      try { svg.setPointerCapture(e.pointerId); } catch (err) { /* not supported */ }
      svg.classList.add('grab');
      Sfx.select();
      renderGame(0);
    }
    function onMove(e) {
      if (!sel || !game) return;
      const p = svgPoint(e);
      if (!p) return;
      if (sel.drag && e.pointerId === sel.pointerId) {
        cursor = p;
        if (!sel.moved && Math.hypot(p.x - sel.sx, p.y - sel.sy) > 7) sel.moved = true;
        snapId = sel.moved ? findSnap(p) : null;
      } else if (!sel.drag && e.pointerType === 'mouse') {
        snapId = findSnap(p);
      }
    }
    function onUp(e) {
      if (!sel || !sel.drag || e.pointerId !== sel.pointerId) return;
      try { svg.releasePointerCapture(e.pointerId); } catch (err) { /* fine */ }
      svg.classList.remove('grab');
      sel.drag = false;
      if (sel.moved) {
        if (snapId != null) tryAssign(sel.kind === 'car' ? sel.id : snapId, sel.kind === 'car' ? snapId : sel.id);
        clearSel();
      } else { cursor = null; snapId = null; }
      if (game) renderGame(0);
    }
    function onCancel(e) { if (sel && sel.pointerId === e.pointerId) clearSel(); }
    function busy(d) {
      const v = V.cars.get(d.id);
      if (v) v.busyUntil = performance.now() + 500;
      floater(d.x, d.y - 18, d.state === 'pickup' ? 'On the way' : 'Busy', 'small info');
    }
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onCancel);
    svg.addEventListener('lostpointercapture', e => { if (sel && sel.drag && sel.pointerId === e.pointerId) onUp(e); });
    els.stage.addEventListener('contextmenu', e => e.preventDefault());
    els.stage.addEventListener('touchmove', e => { if (screen === 'game') e.preventDefault(); }, { passive: false });

    function onKey(e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      const k = e.key.toLowerCase();
      if (screen === 'game' && running) {
        if (k === 'escape' || k === 'p') { e.preventDefault(); if (sel) { clearSel(); if (k === 'escape') return; } setPaused(!paused); return; }
        if (k === 'r' && paused) { e.preventDefault(); startRound(); return; }
      } else if (screen === 'over' && k === 'r') { e.preventDefault(); startRound(); return; }
      if (k === 'escape' && rootEl.classList.contains('is-expanded')) toggleExpand(false);
    }
    const onVis = () => { if (document.hidden) { if (running) setPaused(true); } else ensureLoop(); };
    const onBlur = () => { if (running) setPaused(true); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVis);
    root.addEventListener('blur', onBlur);
    let io = null;
    if (root.IntersectionObserver) {
      io = new IntersectionObserver(entries => {
        visible = entries.some(x => x.isIntersecting);
        if (!visible && running) setPaused(true);
        ensureLoop();
      });
      io.observe(rootEl);
    }

    /* ---------- ambient traffic, purely decorative ---------- */
    const AMB_COL = ['#f4f1ea', '#d9d4ca', '#c3cad4', '#efdcb4', '#e7e2d8', '#b9c1cc'];
    const amb = [];
    (function initAmbient() {
      const rnd = Math.random;
      for (let i = 0; i < 6; i++) {
        const e = CITY.edges[Math.floor(rnd() * CITY.edges.length)];
        const g = el('g');
        g.innerHTML = `<rect x="-5.5" y="-2.2" width="11" height="6" rx="2" fill="#000" opacity="0.14"/><rect x="-6" y="-3" width="12" height="6.4" rx="2.2" fill="${AMB_COL[i]}" stroke="#a7a198" stroke-width="0.5"/><rect x="1.8" y="-2.3" width="2" height="4.6" rx="0.8" fill="#9fb3c8"/>`;
        Lr.ambient.appendChild(g);
        amb.push({ e: e.id, dir: rnd() < 0.5 ? 1 : -1, t: rnd(), speed: 20 + rnd() * 14, g });
      }
      ambientStep(0, true);
    })();
    function ambientStep(dt, force) {
      if (reduced() && !force) return;
      for (const a of amb) {
        let e = CITY.edges[a.e];
        const slow = game && game.state.jam && game.state.jam.e === a.e ? 0.25 : 1;
        a.t += a.dir * a.speed * slow * dt / 1000 / e.len;
        if (a.t > 1 || a.t < 0) {
          const node = a.t > 1 ? e.v : e.u;
          const opts = CITY.adj[node].filter(x => x.e !== a.e);
          const nx = opts.length ? opts[Math.floor(Math.random() * opts.length)] : CITY.adj[node][0];
          a.e = nx.e; e = CITY.edges[a.e];
          a.dir = e.u === node ? 1 : -1;
          a.t = a.dir === 1 ? 0 : 1;
        }
        const A = CITY.nodes[e.u], B = CITY.nodes[e.v];
        const dx = (B.x - A.x) / e.len * a.dir, dy = (B.y - A.y) / e.len * a.dir;
        const x = A.x + (B.x - A.x) * a.t - dy * 4, y = A.y + (B.y - A.y) * a.t + dx * 4;
        a.g.setAttribute('transform', `translate(${f1(x)} ${f1(y)}) rotate(${f1(Math.atan2(dy, dx) * 180 / Math.PI)})`);
      }
    }

    function destroy() {
      destroyed = true;
      cancelAnimationFrame(raf); raf = 0;
      clearTimers();
      toggleExpand(false);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onVis);
      root.removeEventListener('blur', onBlur);
      if (io) io.disconnect();
      rootEl.removeEventListener('click', onClick);
      rootEl.innerHTML = '';
      rootEl.classList.remove('rr-root', 'rr-reduce', 'is-expanded', 'is-paused');
      delete rootEl.__rr;
    }

    renderWelcome();
    show('welcome');
    V = newView();
    ensureLoop();
    const api = { start: startRound, quit, destroy, get state() { return game && game.state; } };
    rootEl.__rr = api;
    return api;
  }

  root.RideRush = { mount };
  // Auto-mount: <div data-ride-rush></div>
  function auto() { document.querySelectorAll('[data-ride-rush]').forEach(n => { if (!n.__rr) mount(n); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})(window);
