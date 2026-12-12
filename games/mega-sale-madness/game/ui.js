/* Mega Sale Madness — interface. Draws the warehouse and packages in one SVG, handles drag and
   tap sorting, the HUD, the welcome demo and the game-over screen. Mount anywhere with:
     MegaSale.mount(document.querySelector('#mega-sale'))
   or add data-mega-sale to an element and it mounts itself. */
(function (root) {
  'use strict';

  const CFG = root.MegaSaleConfig, T = root.MegaSaleTrack, E = root.MegaSaleEngine, ART = root.MegaSaleArt;
  const { Sfx, buzz } = root.MegaSaleAudio;
  const { ICON, ICONS, COL } = ART;
  const NS = 'http://www.w3.org/2000/svg';
  const HIT = 31;
  const EXPRESS_C = 2 * Math.PI * 9.5;
  const f1 = n => Math.round(n * 10) / 10;
  const fmt = n => Math.round(n).toLocaleString('en-US');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = k => 1 - Math.pow(1 - k, 3);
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

  const PHASE_CHIP = { open: 'Opening sale', busy: 'Orders coming in', rush: 'Mega sale rush', madness: 'Absolute madness' };
  const PHASE_BANNER = {
    busy: ['ORDERS ARE COMING IN', 'Express and damaged packages incoming'],
    rush: ['MEGA SALE RUSH', 'Faster belts. Watch for duplicate orders'],
    madness: ['ABSOLUTE MADNESS', 'Final 15 seconds. Ship everything!']
  };
  const EVENT_CHIP = { mega: '11.11 ×1.5', flash: 'Flash ×2', free: 'Free shipping', glitch: 'Voucher glitch', express: 'Express rush' };
  const INTRO = {
    express: ['EXPRESS ORDER', 'Ship it before the gold timer runs out: 250 points', 'EXPRESS', 'gold'],
    damaged: ['DAMAGED PACKAGE', 'Drag it into the red Reject bin', 'DAMAGED', 'bad'],
    dup: ['DUPLICATE ORDER', 'Same ID twice: ship one, reject the copy', 'SAME ID?', 'lav'],
    mystery: ['MYSTERY BOX', 'Drop it into any lane for a surprise', 'MYSTERY!', 'gold']
  };
  const POWER_BANNER = {
    autosort: ['AUTO SORT!', 'Robots take over for 3 seconds'],
    slowmo: ['SLOW MOTION', 'Belts at half speed for 5 seconds'],
    double: ['DOUBLE POINTS', 'Every sort counts twice for 5 seconds'],
    reset: ['WAREHOUSE RESET', 'Backlog cleared. Fresh start'],
    bonus: ['BONUS +500', 'Someone left a gift card in the box']
  };
  const MISTAKE_TEXT = { wrongLane: 'WRONG LANE!', shippedDamaged: 'DAMAGED SHIPPED!', shippedDup: 'DUPLICATE SHIPPED!', rejectedValid: 'THAT ORDER WAS FINE!' };
  const MILESTONE_SUB = { 3: '×1.5 points', 5: '×2 points · backlog shrinking', 10: '×3 points', 15: '×4 points', 20: '×5 points', 30: 'Seriously impressive' };

  function legendBox(kind, cat) {
    return `<svg viewBox="-26 -28 52 54" aria-hidden="true">${ART.packageMarkup({ kind, cat, group: 1 }, 0)}</svg>`;
  }

  function TEMPLATE(uid) {
    return `
  <div class="ms-shell">
    <div class="ms-top">
      <div class="ms-brand">${ART.LOGO}<div>MEGA SALE <span>MADNESS</span></div></div>
      <div class="ms-tools">
        <button type="button" class="ms-icon-btn" data-act="sound" aria-pressed="false" aria-label="Turn sound on">${ICON.soundOff}</button>
        <button type="button" class="ms-icon-btn" data-act="expand" aria-pressed="false" aria-label="Expand game">${ICON.expand}</button>
        <button type="button" class="ms-icon-btn" data-act="pause" aria-label="Pause" hidden>${ICON.pause}</button>
      </div>
    </div>
    <div class="ms-body">
      <div class="ms-play">
        <div class="ms-hud">
          <div class="ms-hud-row">
            <div><span class="ms-label">Score</span><b class="ms-score-num">0</b></div>
            <div class="ms-hud-shipped"><span class="ms-label">Shipped</span><b class="ms-shipped-num">0</b></div>
            <div class="ms-hud-time"><span class="ms-label">Time</span><b class="ms-time-num">${CFG.duration / 1000}</b></div>
          </div>
          <div class="ms-hud-row2">
            <div class="ms-combo"><span class="ms-mult">×1</span><span class="ms-combo-txt">Combo <b class="ms-combo-n">0</b></span></div>
            <div class="ms-backlog" title="Packages that fell off the belt unprocessed. Fill it and the warehouse is overwhelmed.">
              <span class="ms-backlog-label">${ICON.box}Backlog</span>
              <span class="ms-meter">${'<i></i>'.repeat(CFG.capacity)}</span>
              <span class="ms-backlog-num">0/${CFG.capacity}</span>
            </div>
          </div>
          <div class="ms-chips"></div>
        </div>
        <div class="ms-stage-wrap"><div class="ms-stage">
          <svg class="ms-map" viewBox="0 0 400 600" role="img" aria-label="Warehouse with a conveyor belt, packages and four drop lanes: Electronics, Fashion, Home and Living, and Reject">
            <defs>
              <radialGradient id="${uid}-vig" cx="50%" cy="50%" r="72%"><stop offset="0.62" stop-color="#ff2244" stop-opacity="0"/><stop offset="1" stop-color="#ff2244" stop-opacity="0.45"/></radialGradient>
            </defs>
            <g class="ms-l-wh">${ART.warehouseMarkup(uid)}</g>
            <rect class="ms-tint" width="400" height="600"/>
            <g class="ms-l-lanes">${ART.lanesMarkup(uid)}</g>
            <g class="ms-l-pkgs"></g>
            <g class="ms-l-links"></g>
            <g class="ms-l-hint" opacity="0"><line class="ms-hint-line" stroke="#fff" stroke-width="2" stroke-dasharray="3 4" opacity="0.6"/><g class="ms-hint-hand"><circle r="11" fill="#fff" opacity="0.3"/><path d="M-1 -6C-1 -8 2 -8 2 -6V1L5 0.5C7 0.2 8 1.5 7.5 3.5L6 9H-2L-5 3C-6 1 -4 0 -3 1.5L-1 3.5Z" fill="#fff" stroke="#0c0e2f" stroke-width="1.2" stroke-linejoin="round"/></g></g>
            <g class="ms-l-wrench" visibility="hidden"><g transform="translate(${T.motor.x} ${T.motor.y})"><g class="ms-reboot"><circle r="25" fill="${COL.red}" stroke="#fff" stroke-width="3"/><g transform="scale(1.6)">${ICONS.wrench}</g></g>
              <text y="40" text-anchor="middle" font-size="9.5" font-weight="900" fill="#fff" stroke="#070924" stroke-width="3" paint-order="stroke">TAP TO FIX</text></g></g>
            <g class="ms-l-fly"></g>
            <g class="ms-l-fx"></g>
            <rect class="ms-vignette" width="400" height="600" fill="url(#${uid}-vig)" pointer-events="none"/>
          </svg>
          <div class="ms-overlay">
            <div class="ms-bigcount"></div>
            <div class="ms-milestone"></div>
            <div class="ms-banner"><b></b><span></span></div>
            <div class="ms-tip" aria-live="polite"></div>
          </div>
          <div class="ms-cover ms-countin-cover" hidden><div><div class="ms-countin">3</div><p class="ms-countin-tip">Drag each box into the lane with the same colour</p></div></div>
          <div class="ms-cover ms-pause-cover" hidden>
            <div class="ms-pause-box">
              <h2>Paused</h2>
              <p>The packages will wait. This once.</p>
              <button type="button" class="ms-btn ms-btn-primary" data-act="resume">Resume</button>
              <div class="ms-actions-row">
                <button type="button" class="ms-btn" data-act="restart">${ICON.restart}Restart</button>
                <button type="button" class="ms-btn" data-act="quit">${ICON.menu}Menu</button>
              </div>
            </div>
          </div>
        </div></div>
      </div>
      <div class="ms-screen" data-screen="welcome">
        <div class="ms-card ms-welcome">
          <h1 class="ms-logo">MEGA SALE <span>MADNESS</span></h1>
          <p class="ms-tag">Big deals. Bigger chaos.</p>
          <p class="ms-intro">It's mega-sale day. Orders are flooding in, the warehouse is filling up, and something is probably about to break. Can you keep up?</p>
          <div class="ms-demo">${ART.demoMarkup()}</div>
          <ol class="ms-steps">
            <li><b>1</b>Boxes arrive</li>
            <li><b>2</b>Drag to the matching lane</li>
            <li><b>3</b>Ship it. Chain combos</li>
          </ol>
          <div class="ms-legend"><span>${legendBox('express', 'elec')}Express · hurry</span><span>${legendBox('damaged', 'fash')}Damaged · reject</span><span>${legendBox('mystery', 'home')}Mystery · bonus</span></div>
          <button type="button" class="ms-btn ms-btn-primary" data-act="play">Play now</button>
          <p class="ms-best"></p>
          <p class="ms-fine">Tip: tap a box, then a lane, if you prefer. Sound is off until you turn it on.</p>
        </div>
      </div>
      <div class="ms-screen" data-screen="over" hidden></div>
    </div>
  </div>
  <div class="ms-modal" hidden role="dialog" aria-modal="true" aria-label="Score card">
    <div class="ms-modal-box">
      <img alt="Your Mega Sale Madness score card">
      <div class="ms-actions-row" style="grid-template-columns:1fr 1fr">
        <button type="button" class="ms-btn" data-act="download">${ICON.download}Save image</button>
        <button type="button" class="ms-btn" data-act="close-card">${ICON.close}Close</button>
      </div>
      <p></p>
    </div>
  </div>`;
  }

  function el(tag, attrs) {
    const n = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function mount(rootEl) {
    if (rootEl.__ms) return rootEl.__ms;
    const uid = 'ms' + (++uidN) + Math.floor(Math.random() * 1e4);
    rootEl.classList.add('ms-root');
    rootEl.innerHTML = TEMPLATE(uid);
    // On putik.ai the results screen's house button goes back to the Games page (the page sets this attribute).
    const GAMES_URL = rootEl.getAttribute('data-games-url') || '';
    // Tells the page a run started or ended (putik.ai turns this into a leaderboard entry). Harmless when nothing listens.
    const emitRun = detail => { try { rootEl.dispatchEvent(new CustomEvent('putik:run', { bubbles: true, composed: true, detail })); } catch (e) { /* old browsers */ } };
    const $ = s => rootEl.querySelector(s);
    const els = {
      screens: rootEl.querySelectorAll('[data-screen]'),
      pauseBtn: $('[data-act="pause"]'), soundBtn: $('[data-act="sound"]'), expandBtn: $('[data-act="expand"]'),
      best: $('.ms-best'),
      score: $('.ms-score-num'), shipped: $('.ms-shipped-num'), time: $('.ms-hud-time'), timeNum: $('.ms-time-num'),
      mult: $('.ms-mult'), comboN: $('.ms-combo-n'), combo: $('.ms-combo'),
      meter: $('.ms-meter'), meterBits: [...rootEl.querySelectorAll('.ms-meter i')], backlogNum: $('.ms-backlog-num'),
      chips: $('.ms-chips'),
      stage: $('.ms-stage'), map: $('.ms-map'),
      rollers: $('.ms-rollers'), cage: $('.ms-cage-stack'),
      lanes: [...rootEl.querySelectorAll('.ms-lane')],
      wrench: $('.ms-l-wrench'),
      bigcount: $('.ms-bigcount'), milestone: $('.ms-milestone'), banner: $('.ms-banner'), tip: $('.ms-tip'),
      countCover: $('.ms-countin-cover'), countNum: $('.ms-countin'), countTip: $('.ms-countin-tip'), pauseCover: $('.ms-pause-cover'),
      over: $('[data-screen="over"]'),
      hint: $('.ms-l-hint'), hintLine: $('.ms-hint-line'), hintHand: $('.ms-hint-hand'),
      modal: $('.ms-modal'), modalImg: $('.ms-modal img')
    };
    const svg = els.map;
    const L = { links: $('.ms-l-links'), pkgs: $('.ms-l-pkgs'), fly: $('.ms-l-fly'), fx: $('.ms-l-fx') };

    let store = Store.load();
    let game = null, screen = 'welcome', running = false, paused = false;
    let raf = 0, lastTs = 0, timers = [], visible = true, destroyed = false;
    let drag = null, sel = null, hoverLane = -1, result = null, cardUrl = '';
    let V = null, flyers = [];
    let bannerQueue = [], bannerBusy = false;
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

    const reduceMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!(reduceMq && reduceMq.matches);
    const applyReduce = () => rootEl.classList.toggle('ms-reduce', reduced());
    applyReduce();
    if (reduceMq && reduceMq.addEventListener) reduceMq.addEventListener('change', applyReduce);

    const pkgById = id => game && game.state.packages.find(p => p.id === id);

    /* ---------- screens ---------- */
    const ROOT_ATTRS = ['tier', 'phase', 'event', 'warn', 'broken', 'power'];
    function show(name) {
      screen = name;
      els.screens.forEach(s => { s.hidden = s.dataset.screen !== name; });
      els.pauseBtn.hidden = name !== 'game';
      if (name !== 'game') ROOT_ATTRS.forEach(k => rootEl.removeAttribute('data-' + k));
    }
    function renderWelcome() {
      els.best.innerHTML = store.best
        ? `${ICON.trophy.replace('<svg', '<svg width="17" height="17" style="vertical-align:-3px;margin-right:6px"')}Personal best <b>${fmt(store.best)}</b>`
        : 'No personal best yet. Today is the day.';
    }

    /* ---------- per-round view state ---------- */
    function newView() {
      return { pkgs: new Map(), disp: 0, score: -1, shipped: -1, sec: -1, combo: -1, backlog: -1, chipKey: '', hot: false,
        sorts: 0, introduced: {}, linkKey: '', powerKey: '', hintOn: false, lastBroken: false, lastOffline: -1 };
    }
    function resetView() {
      ['links', 'pkgs', 'fly', 'fx'].forEach(k => { L[k].innerHTML = ''; });
      flyers = [];
      els.cage.innerHTML = '';
      els.wrench.setAttribute('visibility', 'hidden');
      els.lanes.forEach(l => l.classList.remove('offline', 'hover', 'hit-ok', 'hit-bad'));
      rootEl.classList.remove('armed');
      els.hint.setAttribute('opacity', '0');
      els.milestone.className = 'ms-milestone';
      els.banner.className = 'ms-banner';
      els.bigcount.className = 'ms-bigcount';
      els.tip.textContent = '';
      els.chips.innerHTML = '';
      els.time.classList.remove('hot');
      els.score.textContent = '0'; els.shipped.textContent = '0'; els.timeNum.textContent = String(CFG.duration / 1000);
      els.mult.textContent = '×1'; els.comboN.textContent = '0';
      renderMeter(0);
      ROOT_ATTRS.forEach(k => rootEl.removeAttribute('data-' + k));
      bannerQueue = []; bannerBusy = false;
      drag = null; sel = null; hoverLane = -1;
      V = newView();
    }

    /* ---------- round lifecycle ---------- */
    function startRound() {
      clearTimers(); closeOverlays(); closeCard();
      emitRun({ phase: 'start', board: 'main' });
      running = false; paused = false;
      game = E.createGame(CFG, T);
      resetView();
      rootEl.dataset.phase = 'open';
      show('game');
      els.countTip.textContent = (store.plays || 0) < 3 ? 'Drag each box into the lane with the same colour' : 'Doors open in…';
      els.countCover.hidden = false;
      const seq = ['3', '2', '1', 'GO'];
      seq.forEach((n, i) => later(() => {
        els.countNum.textContent = n;
        restart(els.countNum, 'tick');
        Sfx.count(n === 'GO');
      }, i * 420));
      later(() => {
        els.countCover.hidden = true;
        running = true; lastTs = 0;
        if (document.hidden) setPaused(true);
        ensureLoop();
      }, seq.length * 420);
      ensureLoop();
    }
    function closeOverlays() { els.countCover.hidden = true; els.pauseCover.hidden = true; rootEl.classList.remove('is-paused'); }
    function setPaused(p) {
      if (!running || !game || game.state.over) return;
      paused = p;
      rootEl.classList.toggle('is-paused', p);
      els.pauseCover.hidden = !p;
      cancelDrag();
      lastTs = 0;
      if (p) { const b = els.pauseCover.querySelector('[data-act="resume"]'); b && b.focus({ preventScroll: true }); }
    }
    function finish() {
      running = false;
      cancelDrag();
      const r = game.results();
      emitRun({ phase: 'end', board: 'main', score: r.score, stats: { shipped: r.shipped } });
      const plays = store.plays || 0, prevBest = store.best || 0, last = store.last || null;
      const isBest = r.score > prevBest && r.score > 0;
      const msg = E.messageFor(CFG, r, { isBest, plays, last });
      store = Store.save({
        plays: plays + 1, best: Math.max(prevBest, r.score), last: { score: r.score, shipped: r.shipped },
        bestCombo: Math.max(store.bestCombo || 0, r.maxCombo), bestShipped: Math.max(store.bestShipped || 0, r.shipped)
      });
      result = Object.assign({}, r, { isBest, plays, prevBest, last, msg });
      if (r.endedEarly) Sfx.over(); else if (isBest && plays > 0) Sfx.best(); else Sfx.end();
      buzz(r.endedEarly ? [80, 60, 80] : [30, 60, 30]);
      later(() => { renderOver(result); show('over'); }, r.endedEarly ? 1300 : 700);
    }
    function quit() {
      clearTimers(); closeOverlays(); closeCard();
      running = false; paused = false; game = null;
      resetView();
      renderWelcome();
      show('welcome');
      const b = rootEl.querySelector('[data-act="play"]'); b && b.focus({ preventScroll: true });
    }

    /* ---------- loop ---------- */
    function loop(ts) {
      raf = 0;
      if (destroyed) return;
      const dt = lastTs ? Math.min(100, ts - lastTs) : 16;
      lastTs = ts;
      if (game && running && !paused) game.update(dt);
      if (game) { process(game.drain()); renderGame(dt); }
      stepFlyers(dt);
      if (game && running && game.state.over) finish();
      if (wantLoop() && (game || flyers.length)) raf = requestAnimationFrame(loop);
    }
    const wantLoop = () => visible && !document.hidden && !destroyed;
    function ensureLoop() { if (!raf && wantLoop()) { lastTs = 0; raf = requestAnimationFrame(loop); } }

    /* ---------- rendering ---------- */
    function renderGame(dt) {
      const s = game.state;
      els.rollers.setAttribute('stroke-dashoffset', f1(-(s.beltOffset % 14)));
      if (sel != null) { const p = pkgById(sel); if (!p || p.held) sel = null; }
      renderPkgs(s);
      renderLinks(s);
      renderIncident(s);
      renderHint(s);
      renderHud(s, dt);
      rootEl.classList.toggle('armed', !!(drag || sel != null));
      els.lanes.forEach((l, i) => l.classList.toggle('hover', drag != null && drag.moved && hoverLane === i));
      updateTip();
    }
    function makePkg(p) {
      const g = el('g', { class: 'ms-pkg in' });
      const dupIndex = p.group ? p.group % ART.DUP_COLORS.length : 0;
      g.innerHTML = `<g class="ms-pkg-in"><rect class="ms-pkg-ring" x="-29" y="-29" width="58" height="58" rx="10"/>${ART.packageMarkup(p, dupIndex)}</g>`;
      L.pkgs.appendChild(g);
      return { g, ring: g.querySelector('.ms-express-ring'), cls: '', x: 0, y: 0, born: performance.now(), ret: null, bounceUntil: 0, kind: p.kind };
    }
    function renderPkgs(s) {
      const now = performance.now();
      const seen = new Set();
      for (const p of s.packages) {
        seen.add(p.id);
        let v = V.pkgs.get(p.id);
        if (!v) { v = makePkg(p); V.pkgs.set(p.id, v); }
        let x, y;
        if (drag && drag.id === p.id) { x = drag.x; y = drag.y; }
        else {
          const b = T.point(p.s);
          x = b.x; y = b.y;
          if (v.ret) {
            const k = (now - v.ret.t) / 170;
            if (k >= 1) v.ret = null;
            else { const e = ease(k); x = v.ret.x + (x - v.ret.x) * e; y = v.ret.y + (y - v.ret.y) * e; }
          }
        }
        v.x = x; v.y = y;
        v.g.setAttribute('transform', `translate(${f1(x)} ${f1(y)})`);
        if (v.kind !== p.kind) {               // an express order that ran out of time
          v.g.querySelector('.ms-pkg-in').innerHTML = `<rect class="ms-pkg-ring" x="-29" y="-29" width="58" height="58" rx="10"/>${ART.packageMarkup(p, 0)}`;
          v.ring = null; v.kind = p.kind;
        }
        if (v.ring) v.ring.setAttribute('stroke-dashoffset', f1(EXPRESS_C * (1 - p.expressLeft / CFG.expressMs)));
        let cls = 'ms-pkg';
        if (drag && drag.id === p.id) cls += ' held';
        if (sel === p.id) cls += ' sel';
        if (now - v.born < 360) cls += ' in';
        if (p.mustReject) cls += ' flagged';
        if (p.kind === 'dup' && V.linked && V.linked.has(p.id)) cls += ' linked';
        if (p.kind === 'express' && p.expressLeft < 2000) cls += ' late';
        if (now < v.bounceUntil) cls += ' bounce';
        if (cls !== v.cls) { v.g.setAttribute('class', cls); v.cls = cls; }
      }
      for (const [id, v] of V.pkgs) if (!seen.has(id)) { v.g.remove(); V.pkgs.delete(id); }
      // keep the dragged or selected box on top
      const top = drag ? V.pkgs.get(drag.id) : sel != null ? V.pkgs.get(sel) : null;
      if (top && top.g !== L.pkgs.lastChild) L.pkgs.appendChild(top.g);
    }
    // matching duplicate IDs: a dashed link between the pair while both are on the belt
    function renderLinks(s) {
      const groups = {};
      for (const p of s.packages) if (p.kind === 'dup' && !p.mustReject) (groups[p.group] = groups[p.group] || []).push(p);
      const linked = new Set();
      let h = '', key = '';
      for (const g in groups) {
        const pair = groups[g];
        if (pair.length !== 2) continue;
        const a = V.pkgs.get(pair[0].id), b = V.pkgs.get(pair[1].id);
        if (!a || !b) continue;
        linked.add(pair[0].id); linked.add(pair[1].id);
        const c = ART.DUP_COLORS[pair[0].group % ART.DUP_COLORS.length];
        const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) - 62;
        h += `<path class="ms-dup-link" d="M${f1(a.x)} ${f1(a.y - 26)}Q${f1(mx)} ${f1(my)} ${f1(b.x)} ${f1(b.y - 26)}" stroke="${c}"/>` +
          `<circle cx="${f1(a.x)}" cy="${f1(a.y - 26)}" r="2.6" fill="${c}"/><circle cx="${f1(b.x)}" cy="${f1(b.y - 26)}" r="2.6" fill="${c}"/>` +
          `<g transform="translate(${f1(mx)} ${f1((a.y + b.y) / 2 - 46)})"><rect x="-19" y="-7.5" width="38" height="15" rx="7.5" fill="${c}"/><text text-anchor="middle" y="3.4" font-size="8.6" font-weight="900" fill="#0c0e2f">SAME ID</text></g>`;
        key += g + ':' + f1(a.x) + ',' + f1(b.x) + ';';
      }
      V.linked = linked;
      if (key !== V.linkKey) { L.links.innerHTML = h; V.linkKey = key; }
    }
    function renderIncident(s) {
      const broken = !!(s.incident && s.incident.kind === 'breakdown');
      if (broken !== V.lastBroken) {
        els.wrench.setAttribute('visibility', broken ? 'visible' : 'hidden');
        if (broken) rootEl.dataset.broken = ''; else rootEl.removeAttribute('data-broken');
        V.lastBroken = broken;
      }
      const off = s.incident && s.incident.kind === 'scanner' ? s.incident.lane : -1;
      if (off !== V.lastOffline) { els.lanes.forEach((l, i) => l.classList.toggle('offline', i === off)); V.lastOffline = off; }
    }
    function renderMeter(n) {
      els.meterBits.forEach((b, i) => b.classList.toggle('on', i < n));
      els.meter.classList.toggle('mid', n >= CFG.capacity * 0.4 && n < CFG.warnAt);
      els.meter.classList.toggle('high', n >= CFG.warnAt);
      els.backlogNum.textContent = `${n}/${CFG.capacity}`;
      // the cage fills with real boxes
      let h = '';
      for (let i = 0; i < n; i++) {
        const c = i % 3, r = Math.floor(i / 3);
        const x = T.cage.x + 4 + c * 17 + (r % 2) * 2, y = T.cage.y + T.cage.h - 13 - r * 8.6;
        h += `<rect x="${x}" y="${y}" width="15" height="11" rx="1.5" fill="${['#d8a568', '#c98f55', '#e2b071'][i % 3]}" stroke="#7a5330" stroke-width="0.6"/>`;
      }
      els.cage.innerHTML = h;
      if (n >= CFG.warnAt) rootEl.dataset.warn = ''; else rootEl.removeAttribute('data-warn');
    }
    function renderHud(s, dt) {
      V.disp += (s.score - V.disp) * Math.min(1, dt / 110);
      if (Math.abs(s.score - V.disp) < 1) V.disp = s.score;
      const sc = Math.round(V.disp);
      if (sc !== V.score) { els.score.textContent = fmt(sc); V.score = sc; }
      if (s.shipped !== V.shipped) { els.shipped.textContent = s.shipped; V.shipped = s.shipped; }
      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== V.sec) { els.timeNum.textContent = sec; V.sec = sec; }
      const hot = sec <= 10 && !s.over;
      if (hot !== V.hot) { els.time.classList.toggle('hot', hot); V.hot = hot; }
      if (s.combo !== V.combo) {
        V.combo = s.combo;
        els.comboN.textContent = s.combo;
        els.mult.textContent = '×' + s.mult;
        const tier = E.tierFor(CFG, s.combo);
        if (tier) rootEl.dataset.tier = tier; else rootEl.removeAttribute('data-tier');
      }
      if (s.backlog !== V.backlog) { renderMeter(s.backlog); V.backlog = s.backlog; }
      const powers = ['autosort', 'slowmo', 'double'].filter(k => s.power[k] > 0).join(' ');
      if (powers !== V.powerKey) { if (powers) rootEl.dataset.power = powers; else rootEl.removeAttribute('data-power'); V.powerKey = powers; }
      renderChips(s);
    }
    function chip(kind, icon, label, bar) {
      return `<span class="ms-chip ms-chip-${kind} in">${ICON[icon]}<span>${esc(label)}</span>${bar ? '<i></i>' : ''}</span>`;
    }
    function renderChips(s) {
      const list = [];
      if (s.power.autosort > 0) list.push(['autosort', 'robot', 'Auto sort', s.power.autosort / CFG.power.autosort.ms]);
      if (s.power.slowmo > 0) list.push(['slowmo', 'clock', 'Slow motion', s.power.slowmo / CFG.power.slowmo.ms]);
      if (s.power.double > 0) list.push(['double', 'star', '×2 points', s.power.double / CFG.power.double.ms]);
      if (s.incident) list.push(['incident', s.incident.kind === 'breakdown' ? 'wrench' : 'alert', s.incident.kind === 'breakdown' ? 'Belt down' : 'Lane offline', s.incident.left / s.incident.total]);
      if (s.event) list.push(['event', 'tag', EVENT_CHIP[s.event.kind], s.event.left / s.event.total]);
      if (s.phase) list.push(['phase', 'bolt', PHASE_CHIP[s.phase.name], null]);
      const key = list.map(c => c[0] + c[2]).join('|');
      if (key !== V.chipKey) { els.chips.innerHTML = list.map(c => chip(c[0], c[1], c[2], c[3] != null)).join(''); V.chipKey = key; }
      const bars = els.chips.querySelectorAll('i');
      let i = 0;
      for (const c of list) if (c[3] != null && bars[i]) bars[i++].style.width = `${clamp(c[3], 0, 1) * 100}%`;
    }

    /* ---------- first-round hint: a hand drags the front box to its lane ---------- */
    function renderHint(s) {
      const on = !reduced() && running && !paused && !drag && sel == null && V.sorts === 0 && (store.plays || 0) < 3;
      if (!on) { if (V.hintOn) { els.hint.setAttribute('opacity', '0'); V.hintOn = false; } return; }
      const p = s.packages.filter(q => q.state === 'belt' && q.s > 60).sort((a, b) => b.s - a.s)[0];
      if (!p) { els.hint.setAttribute('opacity', '0'); V.hintOn = false; return; }
      const v = V.pkgs.get(p.id);
      if (!v) return;
      const lane = game.correctLane(p), tx = T.lanes[lane].cx, ty = 478;
      const k = (performance.now() % 2000) / 2000;
      const m = k < 0.12 ? 0 : k > 0.72 ? 1 : (1 - Math.cos((k - 0.12) / 0.6 * Math.PI)) / 2;
      const x = v.x + (tx - v.x) * m, y = v.y + (ty - v.y) * m;
      els.hintHand.setAttribute('transform', `translate(${f1(x + 4)} ${f1(y + 8)})`);
      els.hintLine.setAttribute('x1', f1(v.x)); els.hintLine.setAttribute('y1', f1(v.y));
      els.hintLine.setAttribute('x2', f1(x)); els.hintLine.setAttribute('y2', f1(y));
      els.hint.setAttribute('opacity', k > 0.85 ? f1((1 - k) / 0.15) : '1');
      V.hintOn = true;
    }
    function updateTip() {
      let t = '';
      if (running && !paused && game) {
        if (sel != null) t = 'Now tap a lane';
        else if (!drag && V.sorts === 0 && (store.plays || 0) < 3) t = 'Drag each box into its matching lane';
      }
      if (t !== els.tip.textContent) els.tip.textContent = t;
    }

    /* ---------- flying packages (sorted boxes travelling into their chute) ---------- */
    function launch(id, lane, ok, fast) {
      const v = V.pkgs.get(id);
      if (!v) return;
      V.pkgs.delete(id);
      v.g.setAttribute('class', 'ms-pkg ms-fly');
      L.fly.appendChild(v.g);
      flyers.push({ g: v.g, x0: v.x, y0: v.y, x1: T.lanes[lane].cx, y1: 484, t: 0, dur: reduced() ? 1 : (fast ? 200 : 240), ok });
      ensureLoop();
    }
    function stepFlyers(dt) {
      if (!flyers.length) return;
      flyers = flyers.filter(f => {
        f.t += dt;
        const k = Math.min(1, f.t / f.dur);
        if (k < 1) {
          const e = ease(k);
          const x = f.x0 + (f.x1 - f.x0) * e, y = f.y0 + (f.y1 - f.y0) * e - Math.sin(k * Math.PI) * 18;
          f.g.setAttribute('transform', `translate(${f1(x)} ${f1(y)}) scale(${f1(1 - 0.25 * k)})`);
          return true;
        }
        // drop into the chute
        const k2 = Math.min(1, (f.t - f.dur) / 160);
        f.g.setAttribute('transform', `translate(${f.x1} ${f1(f.y1 + 10 * k2)}) scale(${f1(0.75 * (1 - k2))})`);
        if (k2 >= 1) { f.g.remove(); return false; }
        return true;
      });
    }

    /* ---------- feedback ---------- */
    function restart(n, cls) { n.classList.remove(cls); void n.getBoundingClientRect(); n.classList.add(cls); }
    function floater(x, y, text, cls, delay) {
      const big = /big/.test(cls || ''), small = /small/.test(cls || '');
      const hw = String(text).length * (small ? 3.6 : big ? 7 : 5.6) / 1 + 8;
      const t = el('text', { class: 'ms-float ' + (cls || ''), x: f1(clamp(x, hw, 400 - hw)), y: f1(clamp(y, 24, 590)) });
      t.textContent = text;
      if (delay) t.style.animationDelay = delay + 'ms';
      L.fx.appendChild(t);
      setTimeout(() => t.remove(), 1100 + (delay || 0));
    }
    function sparks(x, y, colors, n, spread) {
      if (reduced()) return;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, r = (spread || 26) * (0.6 + Math.random() * 0.6);
        const c = el(i % 3 ? 'circle' : 'rect', i % 3
          ? { class: 'ms-spark', cx: f1(x), cy: f1(y), r: f1(1.8 + Math.random() * 1.8), fill: colors[i % colors.length] }
          : { class: 'ms-spark', x: f1(x - 2), y: f1(y - 3), width: 4, height: 6, rx: 1, fill: colors[i % colors.length] });
        c.style.setProperty('--dx', f1(Math.cos(a) * r) + 'px');
        c.style.setProperty('--dy', f1(Math.sin(a) * r - 8) + 'px');
        L.fx.appendChild(c);
        setTimeout(() => c.remove(), 650);
      }
    }
    function laneFlash(lane, ok) {
      const l = els.lanes[lane];
      l.classList.remove('hit-ok', 'hit-bad'); void l.getBoundingClientRect(); l.classList.add(ok ? 'hit-ok' : 'hit-bad');
    }
    function shake() { if (!reduced()) restart(els.stage, 'shake'); }
    function banner(kind, title, sub) { bannerQueue.push({ kind, title, sub }); pumpBanner(); }
    function pumpBanner() {
      if (bannerBusy || !bannerQueue.length) return;
      while (bannerQueue.length > 2) bannerQueue.shift();
      const b = bannerQueue.shift();
      bannerBusy = true;
      els.banner.className = 'ms-banner ' + b.kind;
      els.banner.querySelector('b').textContent = b.title;
      els.banner.querySelector('span').textContent = b.sub || '';
      void els.banner.offsetWidth;
      els.banner.classList.add('on');
      later(() => { els.banner.classList.remove('on'); later(() => { bannerBusy = false; pumpBanner(); }, 340); }, 1800);
    }
    function milestone(text, sub) {
      els.milestone.innerHTML = `${esc(text)}<small>${esc(sub)}</small>`;
      restart(els.milestone, 'go');
      if (reduced()) later(() => els.milestone.classList.remove('go'), 1400);
    }
    const cageX = T.cage.x + T.cage.w / 2 + 8, cageY = T.cage.y - 12;

    function process(events) {
      if (!events.length) return;
      const s = game.state;
      for (const e of events) {
        switch (e.type) {
          case 'spawn': {
            const t = INTRO[e.kind];
            if (t) {
              later(() => floater(30, T.A_Y - 30, t[2], 'small ' + t[3]), 200);
              if (!V.introduced[e.kind] && (store.plays || 0) < 3) banner('info', t[0], t[1]);
              V.introduced[e.kind] = true;
            }
            break;
          }
          case 'sorted': {
            V.sorts++;
            const lx = T.lanes[e.lane].cx, ly = T.LANE_TOP - 8;
            launch(e.pkg, e.lane, e.ok, e.auto);
            if (e.ok) {
              laneFlash(e.lane, true);
              const cls = e.kind === 'express' ? 'gold big' : e.label === 'DUPLICATE DETECTED!' ? 'lav' : e.mult >= 3 || e.boosted ? 'gold' : 'good';
              floater(lx, ly, '+' + fmt(e.total), cls);
              const tag = e.label && e.label !== 'SHIPPED' ? e.label : (e.combo >= 10 && e.combo % 5 === 0 ? `${e.combo}× STREAK!` : '');
              if (tag) floater(lx, ly + 15, tag, 'small ' + (e.kind === 'express' ? 'gold' : 'info'), 80);
              const cols = e.kind === 'express' ? [COL.gold, '#fff', COL.orange] : [CFG.lanes[e.lane].color, '#fff', COL.gold];
              sparks(lx, 470, cols, e.combo >= 10 ? 16 : e.kind === 'express' ? 14 : 9, e.combo >= 10 ? 40 : 28);
              if (e.lane === 3) Sfx.reject(); else Sfx.sort(e.combo, e.kind);
              buzz(e.kind === 'express' ? [10, 30, 16] : 10);
              restart(els.score, 'bump');
              if (e.tierUp) restart(els.mult, 'bump');
            } else {
              later(() => laneFlash(e.lane, false), 200);
              if (e.lost > 0) floater(lx, ly, '−' + e.lost, 'bad');
              floater(lx, ly + 15, MISTAKE_TEXT[e.reason] || 'OOPS!', 'small bad', 80);
              if (e.brokenCombo >= 3) restart(els.combo, 'broke');
              restart(els.score, 'drop');
              shake();
              Sfx.mistake(); buzz([40, 30, 40]);
            }
            break;
          }
          case 'bounce': {
            const v = V.pkgs.get(e.pkg);
            if (v) v.bounceUntil = performance.now() + 380;
            floater(T.lanes[e.lane].cx, T.LANE_TOP - 8, 'OFFLINE! Tap to reboot', 'small bad');
            Sfx.bounce();
            break;
          }
          case 'mystery': {
            V.sorts++;
            const lx = T.lanes[e.lane].cx;
            launch(e.pkg, e.lane, true);
            laneFlash(e.lane, true);
            sparks(lx, 470, [COL.gold, '#fff', COL.purple, COL.mint], 20, 50);
            const b = POWER_BANNER[e.power];
            banner('power', b[0], b[1]);
            floater(lx, T.LANE_TOP - 8, b[0], 'gold big');
            if (e.power === 'reset') sparks(cageX, T.cage.y + 30, [COL.mint, '#fff'], 14, 34);
            Sfx.mystery(); buzz([15, 30, 15, 30]);
            break;
          }
          case 'mysteryLost': floater(cageX, cageY, 'Mystery box lost!', 'small lav'); break;
          case 'missed':
            floater(cageX, cageY, 'MISSED!', 'bad');
            if (e.brokenCombo >= 3) restart(els.combo, 'broke');
            restart(els.meter, 'bump');
            Sfx.missed(); buzz(25);
            break;
          case 'backlogUp': if (e.why === 'breakdown') { floater(cageX, cageY, '+1 backlog', 'small bad'); restart(els.meter, 'bump'); } break;
          case 'backlogDown': floater(cageX, cageY, '−1 backlog', 'small good'); break;
          case 'warn':
            banner('warn', 'WAREHOUSE NEARLY FULL', 'Clear the belt to recover');
            Sfx.warn(); buzz([60, 40, 60]);
            break;
          case 'milestone':
            milestone(e.text, MILESTONE_SUB[e.combo] || `×${e.mult} points`);
            Sfx.milestone(E.tierFor(CFG, e.combo));
            break;
          case 'expressLate': {
            const v = V.pkgs.get(e.pkg);
            if (v) floater(v.x, v.y - 30, 'Express expired', 'small info');
            break;
          }
          case 'dupFlag': {
            const v = V.pkgs.get(e.pkg);
            if (v) floater(v.x, v.y - 30, 'Copy! Reject it', 'small lav');
            break;
          }
          case 'phase': {
            rootEl.dataset.phase = e.name;
            const b = PHASE_BANNER[e.name];
            if (b) banner('phase', b[0], b[1]);
            break;
          }
          case 'eventStart': {
            const k = CFG.events.kinds[e.kind];
            rootEl.dataset.event = e.kind;
            banner('event', k.label, k.sub);
            if (!reduced()) for (let i = 0; i < 3; i++) later(() => sparks(80 + Math.random() * 240, 60 + Math.random() * 40, [COL.gold, COL.orange, COL.purple, COL.mint], 12, 46), i * 180);
            Sfx.event(); buzz(20);
            break;
          }
          case 'eventEnd': rootEl.removeAttribute('data-event'); break;
          case 'incidentStart': {
            const k = CFG.incidents.kinds[e.kind];
            banner('incident', k.label, k.sub);
            Sfx.incident(); buzz([30, 50, 30]);
            break;
          }
          case 'incidentEnd':
            if (e.byPlayer) {
              const x = e.kind === 'breakdown' ? T.motor.x - 20 : T.lanes[e.lane].cx, y = e.kind === 'breakdown' ? T.motor.y - 36 : T.LANE_TOP - 8;
              floater(x, y, `+${e.points} FIXED!`, 'good');
              sparks(e.kind === 'breakdown' ? T.motor.x : T.lanes[e.lane].cx, e.kind === 'breakdown' ? T.motor.y : 500, [COL.mint, '#fff'], 12, 34);
              Sfx.fixed(); buzz(15);
            } else banner('info', 'BACK ONLINE', 'Tech support fixed it. Eventually');
            break;
          case 'overwhelmed':
            banner('incident', 'WAREHOUSE OVERWHELMED', 'The backlog has reached the roof');
            shake();
            break;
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
      els.over.innerHTML = `
        <div class="ms-card">
          <p class="ms-over-top${R.endedEarly ? ' bad' : ''}">${R.endedEarly ? `The warehouse was overwhelmed after ${R.seconds}s. You scored` : 'Shift over. You scored'}</p>
          <div class="ms-final">0</div>
          ${R.isBest && R.plays > 0 ? '<div class="ms-best-badge">NEW PERSONAL BEST</div>' : ''}
          <div><span class="ms-rank">${ICON.medal}<span>${esc(R.rank)}</span></span></div>
          <p class="ms-msg">${esc(R.msg)}</p>
          <div class="ms-stats">
            <div class="ms-stat"><b>${R.shipped}</b><span>Orders shipped</span></div>
            <div class="ms-stat"><b>${R.express}</b><span>Express orders</span></div>
            <div class="ms-stat"><b>${R.rejected}</b><span>Correctly rejected</span></div>
            <div class="ms-stat"><b>${R.attempts ? Math.round(R.accuracy * 100) + '%' : '–'}</b><span>Sorting accuracy</span></div>
            <div class="ms-stat"><b>${R.maxCombo}</b><span>Highest combo</span></div>
            <div class="ms-stat"><b>${R.missed}</b><span>Missed packages</span></div>
          </div>
          <div class="ms-compare">
            <span>Personal best <b>${fmt(best)}</b></span>
            ${diff !== null ? `<span>vs last game <b class="${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : '−'}${fmt(Math.abs(diff))}</b></span>` : ''}
          </div>
          <div class="ms-actions">
            <button type="button" class="ms-btn ms-btn-primary" data-act="again">Play again</button>
            <div class="ms-actions-row">
              <button type="button" class="ms-btn" data-act="share">${ICON.share}Share</button>
              <button type="button" class="ms-btn" data-act="card">${ICON.card}Card</button>
              ${GAMES_URL ? `<button type="button" class="ms-btn" data-act="games">${ICON.menu}All games</button>` : `<button type="button" class="ms-btn" data-act="quit">${ICON.menu}Menu</button>`}
            </div>
            <p class="ms-status" aria-live="polite"></p>
          </div>
        </div>`;
      const fin = els.over.querySelector('.ms-final'), rank = els.over.querySelector('.ms-rank');
      const dur = reduced() ? 0 : 1100, t0 = performance.now();
      (function count(now) {
        if (!fin.isConnected) return;
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        fin.textContent = fmt(R.score * ease(k));
        if (k < 1) requestAnimationFrame(count); else rank.classList.add('go');
      })(t0);
      if (R.isBest && R.plays > 0 && !reduced()) { later(confetti, 1000); later(confetti, 1500); }
      const again = els.over.querySelector('[data-act="again"]');
      again && again.focus({ preventScroll: true });
    }
    function confetti() {
      const card = els.over.querySelector('.ms-card');
      if (!card) return;
      const colors = [COL.orange, COL.purple, COL.mint, COL.gold, '#fff', COL.red];
      for (let i = 0; i < 40; i++) {
        const c = document.createElement('span');
        c.className = 'ms-confetti';
        c.style.background = colors[i % colors.length];
        c.style.setProperty('--dx', `${(Math.random() - 0.5) * 460}px`);
        c.style.setProperty('--dy', `${100 + Math.random() * 300}px`);
        c.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`);
        c.style.animationDelay = `${Math.random() * 0.2}s`;
        card.appendChild(c);
        setTimeout(() => c.remove(), 1900);
      }
    }
    function shareText(R) {
      return `I shipped ${R.shipped} orders in ${R.seconds} seconds and became a ${R.rank} (${fmt(R.score)} points). Think you can survive 11.11? Play Mega Sale Madness at putik.ai`;
    }
    function status(text) { const n = els.over.querySelector('.ms-status'); if (n) n.textContent = text; }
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
      if (!shareSheet({ game: 'mega-sale-madness', results: R, extras: { best: Math.max(R.prevBest || 0, R.score), isBest: !!(R.isBest && R.plays > 0) } })) textShare();
    }
    async function textShare() {
      if (!result) return;
      const text = shareText(result);
      if (navigator.share) {
        try { await navigator.share({ title: 'Mega Sale Madness', text }); status('Shared. Good luck to them.'); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      status((await copyText(text)) ? 'Result copied. Paste it anywhere.' : text);
    }

    /* ---------- score card image ---------- */
    async function drawCard(R) {
      try { await Promise.all([document.fonts.load('800 120px Sora'), document.fonts.load('600 30px Inter')]); } catch (e) { /* system fonts */ }
      const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      const x = c.getContext('2d');
      const D = 'Sora, system-ui, sans-serif', F = 'Inter, system-ui, sans-serif';
      const g = x.createLinearGradient(0, 0, 0, 630); g.addColorStop(0, '#0d103f'); g.addColorStop(1, '#050723');
      x.fillStyle = g; x.fillRect(0, 0, 1200, 630);
      const glow = x.createRadialGradient(300, 0, 20, 300, 0, 700); glow.addColorStop(0, 'rgba(248,69,95,0.30)'); glow.addColorStop(1, 'rgba(248,69,95,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 1200, 630);
      // bunting
      const bc = [COL.orange, COL.purple, COL.mint, COL.gold];
      for (let i = 0; i < 30; i++) { const bx = 10 + i * 40, by = 14 + Math.sin(i / 29 * Math.PI) * 16; x.fillStyle = bc[i % 4]; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + 22, by); x.lineTo(bx + 11, by + 24); x.closePath(); x.fill(); }
      x.textBaseline = 'alphabetic';
      x.font = `800 48px ${D}`; x.fillStyle = '#ffffff'; x.fillText('MEGA SALE', 70, 128);
      { // MADNESS in the Lazada campaign gradient, as on the welcome screen
        const w = x.measureText('MADNESS').width, mg = x.createLinearGradient(70, 0, 70 + w, 0);
        mg.addColorStop(0, '#fe8d02'); mg.addColorStop(0.55, '#f8455f'); mg.addColorStop(1, '#ff00fc');
        x.fillStyle = mg; x.fillText('MADNESS', 70, 182);
      }
      x.font = `600 28px ${F}`; x.fillStyle = '#b9bde8'; x.fillText(`I shipped ${R.shipped} orders and scored`, 70, 262);
      x.font = `800 128px ${D}`; x.fillStyle = COL.gold; x.shadowColor = 'rgba(255,200,61,0.45)'; x.shadowBlur = 36;
      x.fillText(fmt(R.score), 62, 392); x.shadowBlur = 0;
      x.font = `800 32px ${D}`;
      const rw = x.measureText(R.rank).width + 56;
      x.fillStyle = '#161b5c'; x.strokeStyle = '#ffc3e3'; x.lineWidth = 2.5;
      x.beginPath(); x.roundRect(70, 430, rw, 62, 31); x.fill(); x.stroke();
      x.fillStyle = '#ffc3e3'; x.fillText(R.rank, 98, 472);
      x.font = `600 24px ${F}`; x.fillStyle = '#b9bde8';
      x.fillText(`${Math.round(R.accuracy * 100)}% accuracy  ·  best combo ${R.maxCombo}  ·  ${R.express} express`, 70, 560);
      // a stack of boxes
      const box = (bx, by, w, h, tape) => {
        x.fillStyle = '#b5793f'; x.fillRect(bx, by + h * 0.62, w, h * 0.38);
        x.fillStyle = '#e2b071'; x.fillRect(bx, by, w, h * 0.66);
        x.fillStyle = tape; x.fillRect(bx + w / 2 - w * 0.11, by, w * 0.22, h * 0.66);
      };
      box(850, 360, 150, 120, '#f3dcae'); box(1010, 380, 120, 100, COL.gold); box(900, 250, 130, 110, '#f3dcae'); box(940, 150, 100, 96, COL.gold);
      [[925, 300, COL.orange], [1070, 420, COL.purple], [990, 188, COL.mint]].forEach(([cx, cy, col]) => { x.fillStyle = col; x.beginPath(); x.arc(cx, cy, 20, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.stroke(); });
      x.font = `700 28px ${D}`; x.fillStyle = '#ffffff'; x.textAlign = 'right'; x.fillText('Play at putik.ai', 1130, 560);
      return c.toDataURL('image/png');
    }
    async function openCard() {
      status('Packing your score card…');
      try { cardUrl = await drawCard(result); } catch (e) { status('Could not draw the score card in this browser.'); return; }
      status('');
      els.modalImg.src = cardUrl;
      els.modal.querySelector('p').textContent = '';
      els.modal.hidden = false;
      const c = els.modal.querySelector('[data-act="close-card"]'); c && c.focus({ preventScroll: true });
    }
    function closeCard() { els.modal.hidden = true; }
    async function download() {
      const note = els.modal.querySelector('p');
      const name = 'mega-sale-madness-score.png';
      const host = root.claude && typeof root.claude.use === 'function' ? await root.claude.use('downloads').catch(() => null) : null;
      if (host) {
        const bin = atob(cardUrl.split(',')[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        try { await host.save({ filename: name, data: bytes }); note.textContent = 'Saved.'; }
        catch (e) { if (!e || e.code !== 'declined') note.textContent = 'Saving is not available here. Right-click or long-press the image instead.'; }
        return;
      }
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
      else if (act === 'card') openCard();
      else if (act === 'close-card') closeCard();
      else if (act === 'download') download();
    }
    rootEl.addEventListener('click', onClick);

    /* ---------- sorting input: drag a box into a lane, or tap a box then a lane ---------- */
    function svgPoint(e) {
      const m = svg.getScreenCTM();
      if (!m) return null;
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(m.inverse());
    }
    function nearestPkg(p) {
      let best = null, bd = HIT;
      for (const q of game.state.packages) {
        if (q.state !== 'belt') continue;
        const v = V.pkgs.get(q.id);
        if (!v) continue;
        const d = Math.hypot(v.x - p.x, v.y - p.y);
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    }
    function send(id, lane) {
      const v = V.pkgs.get(id);
      const from = v ? { x: v.x, y: v.y } : null;
      const r = game.sort(id, lane);
      if (r === 'offline' && v && from) v.ret = { x: from.x, y: from.y, t: performance.now() };
      process(game.drain());
      return r;
    }
    function cancelDrag() {
      if (drag && game) {
        game.hold(drag.id, false);
        const v = V.pkgs.get(drag.id);
        if (v) v.ret = { x: drag.x, y: drag.y, t: performance.now() };
      }
      drag = null; sel = null; hoverLane = -1;
      svg.classList.remove('grab');
      rootEl.classList.remove('armed');
    }
    function fixIncident() {
      const s = game.state;
      if (!s.incident) return false;
      const ok = s.incident.kind === 'breakdown' ? game.repair() : game.reboot(s.incident.lane);
      process(game.drain());
      return ok;
    }
    function onDown(e) {
      if (!game || !running || paused || game.state.over) return;
      if (e.button != null && e.button > 0) return;
      if (drag) return;                           // one box at a time
      const p = svgPoint(e);
      if (!p) return;
      e.preventDefault();
      const s = game.state;
      if (s.incident && s.incident.kind === 'breakdown' && Math.hypot(p.x - T.motor.x, p.y - T.motor.y) < 36) { fixIncident(); return; }
      const hit = nearestPkg(p);
      if (hit) {
        const v = V.pkgs.get(hit.id);
        game.hold(hit.id, true);
        drag = { id: hit.id, pid: e.pointerId, dx: v.x - p.x, dy: v.y - p.y, sx: p.x, sy: p.y, x: v.x, y: v.y, px: p.x, py: p.y, moved: false, wasSel: sel === hit.id };
        sel = null; hoverLane = -1;
        try { svg.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
        svg.classList.add('grab');
        Sfx.pick(); buzz(6);
        renderGame(0);
        return;
      }
      const lane = T.laneAt(p.x, p.y);
      if (lane >= 0) {
        if (s.incident && s.incident.kind === 'scanner' && s.incident.lane === lane) { fixIncident(); return; }
        if (sel != null) { const id = sel; sel = null; send(id, lane); }
        return;
      }
      sel = null;
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.pid) return;
      const p = svgPoint(e);
      if (!p) return;
      drag.px = p.x; drag.py = p.y;
      drag.x = clamp(p.x + drag.dx, 10, 390); drag.y = clamp(p.y + drag.dy, 10, 590);
      if (!drag.moved && Math.hypot(p.x - drag.sx, p.y - drag.sy) > 6) drag.moved = true;
      hoverLane = drag.moved ? T.laneAt(p.x, Math.max(p.y, drag.y)) : -1;
    }
    function onUp(e) {
      if (!drag || e.pointerId !== drag.pid) return;
      try { svg.releasePointerCapture(e.pointerId); } catch (err) { /* fine */ }
      svg.classList.remove('grab');
      const d = drag;
      drag = null; hoverLane = -1;
      if (!game) return;
      if (d.moved) {
        const lane = T.laneAt(d.px, Math.max(d.py, d.y));
        if (lane >= 0) { send(d.id, lane); }
        else {
          game.hold(d.id, false);
          const v = V.pkgs.get(d.id);
          if (v) v.ret = { x: d.x, y: d.y, t: performance.now() };
          Sfx.drop();
        }
      } else {
        game.hold(d.id, false);
        sel = d.wasSel ? null : d.id;
      }
      renderGame(0);
    }
    function onCancel(e) { if (drag && e.pointerId === drag.pid) cancelDrag(); }
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onCancel);
    svg.addEventListener('lostpointercapture', e => { if (drag && drag.pid === e.pointerId) onUp(e); });
    els.stage.addEventListener('contextmenu', e => e.preventDefault());
    els.stage.addEventListener('touchmove', e => { if (screen === 'game') e.preventDefault(); }, { passive: false });

    // Keyboard: 1–4 send the selected box (or the one closest to the end) to a lane; F fixes incidents
    function onKey(e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (!els.modal.hidden && e.key === 'Escape') { closeCard(); return; }
      const k = e.key.toLowerCase();
      if (screen === 'game' && running) {
        if (k === 'escape' || k === 'p') { e.preventDefault(); setPaused(!paused); return; }
        if (paused) { if (k === 'r') { e.preventDefault(); startRound(); } return; }
        if (e.metaKey || e.ctrlKey || e.altKey) return;
        const lane = ['1', '2', '3', '4'].indexOf(k);
        if (lane >= 0) {
          e.preventDefault();
          let id = sel;
          if (id == null) { const front = game.state.packages.filter(p => p.state === 'belt' && !p.held && p.s > 20).sort((a, b) => b.s - a.s)[0]; id = front && front.id; }
          if (id != null) { sel = null; send(id, lane); }
          return;
        }
        if (k === 'f') { e.preventDefault(); fixIncident(); }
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
      rootEl.classList.remove('ms-root', 'ms-reduce', 'is-expanded', 'is-paused', 'armed');
      delete rootEl.__ms;
    }

    renderWelcome();
    show('welcome');
    V = newView();
    const api = { start: startRound, quit, destroy, get state() { return game && game.state; } };
    rootEl.__ms = api;
    return api;
  }

  root.MegaSale = { mount };
  // Auto-mount: <div data-mega-sale></div>
  function auto() { document.querySelectorAll('[data-mega-sale]').forEach(n => { if (!n.__ms) mount(n); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})(window);
