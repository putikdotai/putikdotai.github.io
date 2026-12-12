/* Payment Passport: interface. Renders screens into a host element and wires input.
   Public entry: PaymentPassport.mount(element). */
(function (root) {
  const PP = root.PP;
  const doc = root.document;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduced = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- icons (original line icons) ---------- */
  const I = {
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    passport: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3.2"/><path d="M8.8 10h6.4M12 6.8c-1 .9-1.4 2-1.4 3.2s.4 2.3 1.4 3.2c1-.9 1.4-2 1.4-3.2s-.4-2.3-1.4-3.2M9 17h6"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6v12M15 6v12"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    cross: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    fifty: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18"/><path d="M15 9h3M15 12h3M15 15h3" opacity=".6"/></svg>',
    ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M9.5 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.3M12 14.6v.1"/></svg>',
    skip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5 6l7 6-7 6zM13 6l7 6-7 6z"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5M19 6l1.5-1.5"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/></svg>',
    plane: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M2.5 13.5l7-1.5L14 4.5c.6-1 2.3-.7 2.2.5l-1 7.5 5.3 1.4c.9.3.9 1.6 0 1.9l-5.3 1.4 1 3.8-2.4.5-2.6-4.7-6.9-1z"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
    local: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c.8-3.6 3.6-6 7-6s6.2 2.4 7 6"/></svg>',
    medal: '<svg viewBox="0 0 40 40"><path d="M13 3h6l3 9h-6z" fill="#c0603e"/><path d="M27 3h-6l-3 9h6z" fill="#6a00b8"/><circle cx="20" cy="25" r="11" fill="#b8964a"/><circle cx="20" cy="25" r="7.5" fill="none" stroke="#fbf7ec" stroke-width="1.6"/><path d="M20 20.5l1.4 2.9 3.1.4-2.3 2.2.6 3.1-2.8-1.5-2.8 1.5.6-3.1-2.3-2.2 3.1-.4z" fill="#fbf7ec"/></svg>'
  };
  const BRAND = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="7" y="3" width="26" height="34" rx="4" fill="#241b41" stroke="#dcc287" stroke-width="1.5"/><circle cx="20" cy="17" r="6.5" fill="none" stroke="#dcc287" stroke-width="1.5"/><path d="M13.5 17h13M20 10.5c-2 1.8-2.8 4-2.8 6.5s.8 4.7 2.8 6.5c2-1.8 2.8-4 2.8-6.5s-.8-4.7-2.8-6.5" fill="none" stroke="#dcc287" stroke-width="1.2"/><path d="M13 29h14" stroke="#dcc287" stroke-width="1.5" stroke-linecap="round"/></svg>';

  /* ---------- stamps ---------- */
  const TIER_INK = { bronze: '#8a5a2b', silver: '#55656f', gold: '#957322' };
  const MOTIF = {
    tower: '<path d="M0-17L3.2 6 6.5 15h-13L-3.2 6z"/><path d="M-4.6 0h9.2M-2.8-8h5.6" stroke-width="1.6"/>',
    palm: '<path d="M1 16C1 7 -1 1 0-6" fill="none" stroke-width="2.6"/><path d="M0-6c-5-3-10-2-13 1M0-6c5-3 10-2 13 1M0-6c-3-5-8-7-12-6M0-6c3-5 8-7 12-6M0-6c0-4-1-8-3-10" fill="none" stroke-width="2"/>',
    dome: '<path d="M-13 15V5A13 13 0 0 1 13 5v10z"/><path d="M0-8v-7M-16 15h32" stroke-width="2"/>',
    wave: '<path d="M-16-4c4-4 8-4 11 0s7 4 11 0 8-4 10 0M-16 4c4-4 8-4 11 0s7 4 11 0 8-4 10 0M-16 12c4-4 8-4 11 0s7 4 11 0 8-4 10 0" fill="none" stroke-width="2.4"/>',
    pyramid: '<path d="M-16 14L0-14 16 14z"/><path d="M0-14L4 14" stroke-width="1.6" opacity=".55"/>',
    arch: '<path d="M-14 15V-2a14 14 0 0 1 28 0v17h-6V-1a8 8 0 0 0-16 0v16z"/>',
    skyline: '<path d="M-16 15V2h6V-6h5V-14h6v9h5v-4h6v24z"/>',
    pagoda: '<path d="M-14-4L0-14 14-4zM-11 4L0-4 11 4zM-8 12L0 4 8 12z"/><path d="M-6 15h12" stroke-width="2"/>',
    sun: '<circle r="8"/><path d="M0-16v4M0 12v4M-16 0h4M12 0h4M-11-11l3 3M8 8l3 3M-11 11l3-3M8-8l3-3" stroke-width="2.2"/>',
    bridge: '<path d="M-15 15V-10h6v25M9 15V-10h6v25" /><path d="M-9-2h18M-16 6h32" stroke-width="2.2"/>',
    mountain: '<path d="M-17 15L-6-8 0 2 6-12 17 15z"/>'
  };
  let uid = 0;
  function tilt(code) { return ((PP.hash(code) % 15) - 7); }

  /* Stamp SVG. tier: bronze | silver | gold | null (empty slot). */
  function stamp(c, tier, opts = {}) {
    const id = 'st' + (++uid);
    const ink = tier ? TIER_INK[tier] : '#b4a98f';
    const accent = tier ? c.accent : '#c9bfa6';
    const dash = tier ? '' : ' stroke-dasharray="5 4"';
    const name = esc(c.short.toUpperCase());
    const sub = tier ? esc(c.currency + ' · ' + tier.toUpperCase()) : esc(opts.label || c.currency);
    const date = esc(opts.date || '');
    const filt = tier ? ' filter="url(#pp-ink)"' : '';
    let frame = '';
    let text = '';
    if (c.stamp === 'circle') {
      frame = `<circle cx="60" cy="60" r="54" fill="none" stroke-width="3.2"${dash}/><circle cx="60" cy="60" r="45" fill="none" stroke-width="1.4"${dash}/>`;
      text = `<path id="${id}" d="M22 60a38 38 0 0 1 76 0" fill="none" stroke="none"/><text font-size="11.5" font-weight="700" letter-spacing="1.6" text-anchor="middle"><textPath href="#${id}" startOffset="50%">${name}</textPath></text>
        <path id="${id}b" d="M22 60a38 38 0 0 0 76 0" fill="none" stroke="none"/><text font-size="8.5" font-weight="700" text-anchor="middle" letter-spacing=".9" dominant-baseline="hanging"><textPath href="#${id}b" startOffset="50%">${sub}</textPath></text>`;
    } else if (c.stamp === 'oval') {
      frame = `<ellipse cx="60" cy="60" rx="56" ry="44" fill="none" stroke-width="3.2"${dash}/><ellipse cx="60" cy="60" rx="48" ry="36" fill="none" stroke-width="1.4"${dash}/>`;
      text = `<text x="60" y="38" font-size="10.5" font-weight="700" text-anchor="middle" letter-spacing="1.2">${name}</text><text x="60" y="90" font-size="8.5" font-weight="700" text-anchor="middle" letter-spacing=".8">${sub}</text>`;
    } else if (c.stamp === 'hex') {
      frame = `<path d="M60 5l48 27.5v55L60 115 12 87.5v-55z" fill="none" stroke-width="3.2"${dash}/><path d="M60 14l40 23v46L60 106 20 83V37z" fill="none" stroke-width="1.4"${dash}/>`;
      text = `<text x="60" y="38" font-size="10.5" font-weight="700" text-anchor="middle" letter-spacing="1.2">${name}</text><text x="60" y="92" font-size="8.5" font-weight="700" text-anchor="middle" letter-spacing=".8">${sub}</text>`;
    } else {
      frame = `<rect x="8" y="14" width="104" height="92" rx="10" fill="none" stroke-width="3.2"${dash}/><rect x="15" y="21" width="90" height="78" rx="6" fill="none" stroke-width="1.4"${dash}/>`;
      text = `<text x="60" y="38" font-size="10.5" font-weight="700" text-anchor="middle" letter-spacing="1.2">${name}</text><text x="60" y="92" font-size="8.5" font-weight="700" text-anchor="middle" letter-spacing=".8">${sub}</text>`;
    }
    const rot = opts.rot != null ? opts.rot : tilt(c.code);
    const label = opts.aria || (tier ? `${c.name}: ${tier} stamp` : `${c.name}: no stamp yet`);
    return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(label)}" class="${opts.cls || ''}" style="--rot:${rot}deg;transform:rotate(${rot}deg)">
      <g${filt} stroke="${ink}" fill="${ink}" font-family="var(--mono, monospace)">${frame}<g stroke="none">${text}</g>
      <g transform="translate(60 ${c.stamp === 'circle' ? 58 : 63}) scale(${c.stamp === 'circle' ? 0.95 : 0.9})" fill="${accent}" stroke="${accent}" stroke-width="0">${MOTIF[c.motif] || MOTIF.sun}</g>
      ${date ? `<text x="60" y="${c.stamp === 'circle' ? 81 : 80}" font-size="8" text-anchor="middle" stroke="none" font-weight="600">${date}</text>` : ''}</g></svg>`;
  }

  /* ---------- route map ---------- */
  const MAP = { w: 1000, h: 520, lon0: -100, lon1: 165, lat0: 62, lat1: -42 };
  function proj(c) {
    const x = ((c.lon - MAP.lon0) / (MAP.lon1 - MAP.lon0)) * MAP.w + (c.nx || 0);
    const y = ((MAP.lat0 - c.lat) / (MAP.lat0 - MAP.lat1)) * MAP.h + (c.ny || 0);
    return [x, y];
  }
  function mapSVG(opts = {}) {
    const d = PP.Store.data;
    const open = PP.unlocked(COV);
    const g = [];
    for (let lon = -90; lon <= 165; lon += 15) {
      const x = ((lon - MAP.lon0) / (MAP.lon1 - MAP.lon0)) * MAP.w;
      g.push(`<path d="M${x.toFixed(1)} 0V${MAP.h}"/>`);
    }
    for (let lat = 45; lat >= -45; lat -= 15) {
      const y = ((MAP.lat0 - lat) / (MAP.lat0 - MAP.lat1)) * MAP.h;
      g.push(`<path d="M0 ${y.toFixed(1)}H${MAP.w}"${lat === 0 ? ' stroke-dasharray="2 5" stroke-width="1.6"' : ''}/>`);
    }
    const legs = [];
    const route = COV.playable;
    for (let i = 0; i < route.length - 1; i++) {
      const [x1, y1] = proj(route[i]);
      const [x2, y2] = proj(route[i + 1]);
      const mx = (x1 + x2) / 2;
      const my = Math.min(y1, y2) - Math.min(140, Math.abs(x2 - x1) * 0.35 + 30);
      const done = (d.countries[route[i + 1].code] || {}).best;
      legs.push(`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${done ? '#6a00b8' : '#b8964a'}" stroke-width="${done ? 2.4 : 2}" ${done ? '' : `class="${opts.animate && !reduced() ? 'route-anim' : ''}" stroke-dasharray="6 7"`} stroke-linecap="round"/>`);
    }
    const pins = PP.COUNTRIES.map((c) => {
      const [x, y] = proj(c);
      const p = d.countries[c.code] || {};
      const playable = COV.route.includes(c.code);
      const isOpen = open.has(c.code);
      const sel = opts.selected === c.code;
      const dim = opts.region && opts.region !== c.region;
      const tier = p.best;
      let body;
      if (!playable) body = `<circle r="6" fill="#fbf7ec" stroke="#a49a83" stroke-width="2" stroke-dasharray="2.5 2"/>`;
      else if (tier) body = `<circle class="pin-ring" r="10" fill="${TIER_INK[tier]}" stroke="#fbf7ec" stroke-width="2.5"/><path d="M-4 0l3 3 5-6" fill="none" stroke="#fbf7ec" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
      else if (isOpen) body = `${reduced() ? '' : `<circle class="pulse" r="10" fill="${c.accent}" opacity=".45"/>`}<circle class="pin-ring" r="10" fill="#fbf7ec" stroke="${c.accent}" stroke-width="3.5"/><circle r="4.5" fill="${c.accent}"/>`;
      else body = `<circle class="pin-ring" r="8" fill="#e9e1cc" stroke="#7d7461" stroke-width="2"/><path d="M-2.8-.5v-1.6a2.8 2.8 0 0 1 5.6 0v1.6M-3.8-.5h7.6v5h-7.6z" fill="none" stroke="#7d7461" stroke-width="1.3"/>`;
      const showLabel = sel || (playable && !opts.compact);
      const status = tier ? tier + ' stamp' : !playable ? 'route being charted' : isOpen ? 'open' : 'locked';
      return `<g class="pin" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" tabindex="0" role="button" data-action="pick" data-code="${c.code}" aria-label="${esc(c.name + ', ' + status)}" opacity="${dim ? 0.35 : 1}">
        <g transform="scale(1.45)">${sel ? `<circle r="16" fill="none" stroke="#c0603e" stroke-width="2.5"/>` : ''}${body}</g>
        ${showLabel ? `<text y="${c.lat < -20 ? 36 : -22}" text-anchor="middle" font-family="var(--mono, monospace)" font-weight="700" font-size="17" fill="#4a0083" style="paint-order:stroke;stroke:#fbf7ec;stroke-width:4px">${c.iata}</text>` : ''}
        <circle r="24" fill="transparent"/></g>`;
    }).join('');
    const labels = [['Americas', 150, 250], ['Europe', 400, 120], ['Middle East & Africa', 470, 290], ['Asia-Pacific', 860, 330]]
      .map(([t, x, y]) => `<text x="${x}" y="${y}" font-family="var(--display, serif)" font-style="italic" font-size="22" fill="#6a00b8" opacity=".38" text-anchor="middle">${esc(t)}</text>`).join('');
    return `<svg viewBox="0 0 ${MAP.w} ${MAP.h}" role="group" aria-label="Route map of payment markets">
      <rect width="${MAP.w}" height="${MAP.h}" rx="10" fill="#f6efdc"/>
      <g stroke="#6a00b8" stroke-opacity=".12" stroke-width="1">${g.join('')}</g>
      <rect x="1" y="1" width="${MAP.w - 2}" height="${MAP.h - 2}" rx="10" fill="none" stroke="#6a00b8" stroke-opacity=".25"/>
      ${labels}${legs.join('')}${pins}
      <g transform="translate(${MAP.w - 64} ${MAP.h - 64})" opacity=".55"><circle r="26" fill="none" stroke="#6a00b8" stroke-width="1.2"/><path d="M0-30L5 0 0 30-5 0z" fill="#6a00b8"/><path d="M-30 0L0 4 30 0 0-4z" fill="#6a00b8" opacity=".5"/><text y="-34" text-anchor="middle" font-size="11" font-family="var(--mono, monospace)" fill="#6a00b8">N</text></g>
    </svg>`;
  }

  /* ---------- state ---------- */
  let ROOT = null, MAIN = null, OV = null, TOASTS = null, EMBED = false, HOST = null;
  // On putik.ai, Quick Checkout, Payment Expert and the Daily Challenge go to the site's global
  // leaderboard; the page marks the host with data-global-leaderboard and the local boards step aside.
  let GLOBAL = false;
  function emitRun(detail) {
    if (!HOST || !['quick', 'expert', 'daily'].includes(detail.board)) return;
    try { HOST.dispatchEvent(new root.CustomEvent('putik:run', { bubbles: true, composed: true, detail })); } catch (e) { /* old browsers */ }
  }
  /* On its own page the game scrolls itself to the top on each screen. Inside putik.ai the site's
     loader does that (scrollIntoViewOn), keeping the game clear of the sticky header. */
  function toTop() { if (EMBED) return; try { ROOT.scrollIntoView({ block: 'start' }); } catch (e) { /* ignore */ } }
  let BANKCHECK = null, POOL = [], COV = null;
  const S = { screen: 'home', session: null, out: null, fx: null, selected: null, region: null, reveal: null, locked: false, hint: false, paused: false, qStart: 0, pausedMs: 0, pauseAt: 0, raf: 0, last: 0, match: { sel: null, map: {} }, order: [], introMode: null, flash: null, lbSaved: false, showAll: false, lastTick: null };

  function playableNext() {
    const d = PP.Store.data;
    const open = PP.unlocked(COV);
    const route = COV.playable.filter((c) => open.has(c.code));
    return route.find((c) => !(d.countries[c.code] || {}).best) || route.find((c) => (d.countries[c.code] || {}).best !== 'gold') || route[0];
  }

  /* ---------- shell ---------- */
  function header() {
    const on = PP.Audio.enabled;
    return `<div class="wrap"><header class="bar">
      <button class="brand" data-action="home" aria-label="Payment Passport home">${BRAND}<b>Payment Passport</b></button>
      <nav class="nav" aria-label="Game">
        <button class="chipbtn" data-action="passport">${I.passport}<span class="txt">Passport</span></button>
        <button class="chipbtn" data-action="about">${I.info}<span class="txt">About &amp; sources</span></button>
        <button class="chipbtn" data-action="sound" aria-pressed="${on}" aria-label="Sound ${on ? 'on' : 'off'}">${on ? I.sound : I.mute}<span class="txt">${on ? 'Sound on' : 'Sound off'}</span></button>
      </nav></header></div>`;
  }
  function defs() {
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
      <filter id="pp-ink" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="7" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="1.3" result="d"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1.5 0 0 0 1.75" result="m"/>
      <feComposite in="d" in2="m" operator="in"/></filter></defs></svg>`;
  }

  function render() {
    stopLoop();
    const fn = SCREENS[S.screen] || SCREENS.home;
    ROOT.querySelector('.pp-head').innerHTML = header();
    MAIN.innerHTML = fn();
    MAIN.setAttribute('data-screen', S.screen);
    afterRender();
  }
  function go(screen) {
    S.screen = screen;
    render();
    toTop();
  }

  /* ---------- home ---------- */
  function homeScreen() {
    const d = PP.Store.data;
    const pass = PP.passport(COV);
    const next = playableNext();
    const done = d.countries[next.code] && d.countries[next.code].best;
    const today = PP.utcDate();
    const played = d.daily.history.find((h) => h.date === today);
    const earned = COV.playable.filter((c) => (d.countries[c.code] || {}).best).slice(-3);
    const floats = earned.length ? earned : [next];
    const spots = [[4, 6, -8], [78, 66, 7], [30, 64, -3]];
    const floatHtml = floats.map((c, i) => `<div class="stamp-float" style="left:${spots[i][0]}%;top:${spots[i][1]}%">${stamp(c, (d.countries[c.code] || {}).best || null, { rot: spots[i][2], label: 'NEXT STOP', date: (d.countries[c.code] || {}).stampDate || '' })}</div>`).join('');
    const word = (w, delay) => `<span class="flap flap-lg" aria-hidden="true">${[...w].map((ch, i) => `<span style="animation-delay:${delay + i * 45}ms">${ch}</span>`).join('')}</span>`;
    return `
    <section class="hero">
      <div>
        ${EMBED ? '<h2 class="sr">Play Payment Passport</h2>' : '<h1 class="sr">Payment Passport</h1>'}
        <div style="display:grid;gap:6px">${word('PAYMENT', 0)}${word('PASSPORT', 300)}</div>
        <p class="tagline">One world. A thousand ways to pay.</p>
        <p class="intro">From Pix in Brazil to PayNow in Singapore, discover how the world pays. How many passport stamps can you collect?</p>
        <div class="cta-row">
          <button class="btn btn-gold" data-action="start-tour" data-code="${next.code}">${I.plane}${done ? 'Fly again: ' : pass.visited ? 'Continue: ' : 'Start in '}${esc(next.short)}</button>
          <button class="btn btn-ghost" data-action="tour">Open route map</button>
        </div>
        <div class="progress-strip" aria-label="Your progress">
          <div><b>${pass.stamps}<small style="font-size:14px;opacity:.7">/${COV.playable.length}</small></b><span>Stamps</span></div>
          <div><b>${pass.pct}%</b><span>Passport complete</span></div>
          <div><b>${fmt(d.bests.quick)}</b><span>Quick Checkout best</span></div>
          <div><b style="font-family:var(--display);font-size:20px">${esc(pass.title)}</b><span>Explorer title</span></div>
        </div>
      </div>
      <div class="paper mapcard">${mapSVG({ animate: true, compact: false })}${floatHtml}</div>
    </section>
    <section class="modes" aria-label="Game modes">
      ${ticket('tour', 'WT', 'World Tour', 'Ten questions per country, 15 seconds each. Earn bronze, silver or gold and unlock the next stop.', `<span>${pass.stamps} of ${COV.playable.length} stamped</span><span>${pass.gold} gold</span>`, 'Choose a destination')}
      ${ticket('quick', 'QC', 'Quick Checkout', 'Sixty seconds, 10 per question at most. Build combos, earn time, keep the queue moving.', `<span>Best ${fmt(d.bests.quick)}</span><span>60s</span>`, 'Start the clock')}
      ${ticket('daily', 'DC', 'Daily Challenge', 'Ten questions, 15 seconds each, the same for everyone today.', `<span>${played ? 'Played today: ' + fmt(played.score) : 'Not played yet'}</span><span>Streak ${d.daily.streak}</span>`, played ? 'See today’s result' : 'Play today’s ten')}
      ${ticket('expert', 'PX', 'Payment Expert', 'For payments people: acquiring, interchange, tokens, 3-D Secure, settlement.', `<span>Best ${fmt(d.bests.expert)}</span><span>20s each</span>`, 'Prove it')}
    </section>`;
  }
  function ticket(mode, code, title, desc, stat, cta) {
    const action = mode === 'tour' ? 'tour' : 'intro';
    return `<button class="paper ticket" data-action="${action}" data-mode="${mode}">
      <span class="code">${code}-${String(PP.BANK.version).padStart(2, '0')}</span><span class="tk-title">${title}</span><span class="tk-desc">${desc}</span>
      <span class="perf" aria-hidden="true"></span><span class="stat">${stat}</span>
      <span class="btn btn-ink go" aria-hidden="true">${cta}</span></button>`;
  }

  /* ---------- world tour map ---------- */
  function tourScreen() {
    const d = PP.Store.data;
    const sel = PP.countryByCode(S.selected) || playableNext();
    S.selected = sel.code;
    const regions = [{ id: null, name: 'All regions' }].concat(PP.REGIONS);
    const list = PP.COUNTRIES.filter((c) => !S.region || c.region === S.region)
      .sort((a, b) => (COV.route.indexOf(a.code) + 1 || 99) - (COV.route.indexOf(b.code) + 1 || 99));
    const pass = PP.passport(COV);
    return `
    <button class="back" data-action="home">${I.back}Home</button>
    <div class="head"><div><h1>World Tour</h1><p>Ten questions per market, 15 seconds each: 6 right for bronze, 8 for silver, all 10 for gold. A bronze unlocks the next stop. No time to search, so trust your instincts.</p></div>
      <div class="progress-strip" style="margin:0;border:0;padding:0">${pass.regions.filter((r) => r.total).map((r) => `<div><b>${r.stamped}/${r.total}</b><span>${esc(r.name)}</span></div>`).join('')}</div></div>
    <div class="tour">
      <div class="paper tourmap" style="padding:12px">
        <div class="tabs" role="tablist" aria-label="Regions">${regions.map((r) => `<button role="tab" aria-selected="${S.region === r.id}" data-action="region" data-region="${r.id || ''}">${esc(r.name)}</button>`).join('')}</div>
        ${mapSVG({ selected: sel.code, region: S.region })}
      </div>
      <div style="display:grid;gap:14px">
        ${detailCard(sel)}
        <div class="paper" style="padding:12px"><div class="dest-list" aria-label="Destinations">${list.filter((c) => COV.route.includes(c.code)).map((c) => destRow(c, d)).join('') || '<p class="muted" style="padding:6px">No playable stops here yet.</p>'}</div>
          ${list.some((c) => !COV.route.includes(c.code)) ? `<details class="charting"${S.selected && !COV.route.includes(S.selected) ? ' open' : ''}><summary>Routes being charted (${list.filter((c) => !COV.route.includes(c.code)).length})</summary><div class="dest-list">${list.filter((c) => !COV.route.includes(c.code)).map((c) => destRow(c, d)).join('')}</div></details>` : ''}</div>
      </div>
    </div>`;
  }
  function status(c) {
    const p = PP.Store.data.countries[c.code] || {};
    if (!COV.route.includes(c.code)) return { k: 'chart', t: 'Route being charted' };
    if (p.best) return { k: p.best, t: cap(p.best) + ' stamp' };
    if (PP.unlocked(COV).has(c.code)) return { k: 'open', t: 'Open' };
    return { k: 'lock', t: 'Locked' };
  }
  function destRow(c, d) {
    const st = status(c);
    const n = COV.by[c.code].published;
    return `<button class="dest" data-action="pick" data-code="${c.code}" aria-current="${S.selected === c.code}">
      <span class="iata">${c.iata}</span><span><b>${esc(c.name)}</b><small>${esc(c.currency)} · ${COV.route.includes(c.code) ? n + ' verified questions' : n + ' of ' + PP.CONFIG.minCountryQuestions + ' verified so far'}</small></span>
      <span class="badge badge-${st.k}">${esc(st.t)}</span></button>`;
  }
  function detailCard(c) {
    const p = PP.Store.data.countries[c.code] || {};
    const st = status(c);
    const idx = COV.route.indexOf(c.code);
    const prev = idx > 0 ? COV.playable[idx - 1] : null;
    let action;
    if (st.k === 'chart') action = `<p class="muted">Not enough verified questions yet: ${COV.by[c.code].published} of ${PP.CONFIG.minCountryQuestions}. Its questions still appear in Quick Checkout and the Daily Challenge.</p>`;
    else if (st.k === 'lock') action = `<p class="muted">Earn at least a bronze stamp in ${esc(prev ? prev.name : 'the previous stop')} to unlock this destination.</p>`;
    else action = `<p class="muted" style="font-size:14px">15 seconds per question, 30 for puzzles. Pausing or leaving the tab mid-question counts as a miss.</p><button class="btn btn-gold" data-action="start-tour" data-code="${c.code}">${I.plane}${p.attempts ? 'Play again' : 'Start challenge'}</button>`;
    return `<div class="paper detail">
      <div style="display:flex;justify-content:space-between;gap:12px;align-items:start">
        <div><span class="flap flap-sm" aria-hidden="true">${[...c.iata].map((ch) => `<span>${ch}</span>`).join('')}</span><h2 style="margin-top:8px">${esc(c.name)}</h2><p class="muted">${esc(c.city)} · ${esc(PP.REGIONS.find((r) => r.id === c.region).name)}</p></div>
        <div style="width:96px;flex:none">${stamp(c, p.best || null, { date: p.stampDate || '' })}</div>
      </div>
      <div class="facts"><div><b>${esc(c.currency)}</b><span>Currency</span></div><div><b>${p.bestCorrect != null ? p.bestCorrect + '/10' : '–'}</b><span>Best result</span></div><div><b>${p.bestScore ? fmt(p.bestScore) : '–'}</b><span>Best score</span></div></div>
      ${action}</div>`;
  }

  /* ---------- intro screens (quick, daily, expert) ---------- */
  function introScreen() {
    const mode = S.introMode;
    const d = PP.Store.data;
    const m = PP.MODES[mode];
    const board = boardFor(mode);
    let side = '', main = '';
    if (mode === 'daily') {
      const today = PP.utcDate();
      const ds = PP.dailySet(POOL, today, PP.BANK.version);
      const played = d.daily.history.find((h) => h.date === today);
      const days = [];
      for (let i = 6; i >= 0; i--) {
        const dt = new Date(Date.parse(today + 'T00:00:00Z') - i * 86400000).toISOString().slice(0, 10);
        const h = d.daily.history.find((x) => x.date === dt);
        days.push(`<div><i class="${h ? '' : 'none'}" style="height:${h ? Math.max(8, (h.correct / 10) * 56) : 4}px" title="${dt}"></i>${dt.slice(8)}</div>`);
      }
      main = `<span class="label">Today’s challenge · ${today} (UTC)</span><h2 style="font-size:34px;color:var(--ink)">${esc(ds.template.name)}</h2>
        <p>Ten questions, picked from question bank v${PP.BANK.version} using today’s date. Everyone gets the same questions, in the same order, with the same timers and lifelines.</p>
        <ul class="rules"><li>${m.perQ} seconds per question, ${m.perQLong} for puzzles.</li><li>Lifelines: one 50:50, one Ask the Local, one Extra time (+${m.extraTime}s).</li><li>${esc(PP.lifelineRule('daily'))}</li><li>Your first attempt counts toward your streak and best. Replays are practice.</li></ul>
        <div class="cta-row"><button class="btn btn-gold" data-action="start" data-mode="daily">${played ? 'Practice replay' : 'Start today’s challenge'}</button></div>`;
      side = `<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><span class="label">Next challenge in</span><div class="count" id="pp-count">${countdown()}</div></div><div><span class="label">Streak</span><div class="count">${d.daily.streak}</div></div><div><span class="label">Personal best</span><div class="count">${fmt(d.bests.daily)}</div></div></div>
        ${played ? `<p><b>Today:</b> ${fmt(played.score)} points, ${played.correct}/10 correct.</p>` : ''}
        <span class="label">Last 7 days (correct answers)</span><div class="history">${days.join('')}</div>${lbTable(board, mode)}`;
    } else if (mode === 'quick') {
      main = `<span class="label">Arcade mode</span><h2 style="font-size:34px;color:var(--ink)">Quick Checkout</h2>
        <p>Sixty seconds on the clock. Questions come from every market and topic, starting easy and getting harder as you go.</p>
        <ul class="rules"><li>Correct answers score points and build your combo: 1.5× at 3, 2× at 5, 3× at 10.</li><li>Every 5 in a row adds ${m.milestoneBonus} seconds. A wrong answer costs ${m.wrongPenalty} seconds and resets the combo.</li><li>Lifelines: one 50:50, two Skips, one Extra time (+${m.extraTime}s).</li><li>Each question also has its own ${m.perQ}-second limit. Pausing or leaving the tab mid-question counts as a miss.</li><li>Explanations wait until the end, so the clock never stalls.</li></ul>
        <div class="cta-row"><button class="btn btn-gold" data-action="start" data-mode="quick">${I.clock}Start the clock</button></div>`;
      side = `<div><span class="label">Personal best</span><div class="count">${fmt(d.bests.quick)}</div></div>${lbTable(board, mode)}`;
    } else {
      main = `<span class="label">For payments professionals</span><h2 style="font-size:34px;color:var(--ink)">Payment Expert</h2>
        <p>Ten specialist and expert questions on acquiring and issuing, interchange, tokenisation, 3-D Secure, disputes, settlement, currencies and national payment infrastructure.</p>
        <ul class="rules"><li>${m.perQ} seconds per question, ${m.perQLong} for puzzles, with a speed bonus of up to 50 points.</li><li>Specialist questions are worth 300 points, expert ones 500, before combos.</li><li>${esc(PP.lifelineRule('expert'))}</li></ul>
        <div class="cta-row"><button class="btn btn-gold" data-action="start" data-mode="expert">Start Payment Expert</button></div>`;
      side = `<div><span class="label">Personal best</span><div class="count">${fmt(d.bests.expert)}</div></div>${lbTable(board, mode)}`;
    }
    return `<button class="back" data-action="home">${I.back}Home</button>
      <div class="intro-grid" style="margin-top:8px"><div class="paper">${main}</div><div class="paper">${side}</div></div>`;
  }
  function countdown() {
    const ms = PP.msToNextUtcDay();
    const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  function boardFor(mode, out) {
    if (mode === 'daily') return PP.Leaderboard.boardId('daily', (out && out.date) || PP.utcDate());
    if (mode === 'tour') return PP.Leaderboard.boardId('country', out && out.country);
    return PP.Leaderboard.boardId(mode);
  }
  function lbTable(board, mode) {
    if (GLOBAL) return `<div class="lb"><span class="label">Leaderboard</span><p class="muted" style="margin:6px 0 0">Scores go to the public putik.ai leaderboard under the game.</p></div>`;
    const rows = PP.Leaderboard.top(board);
    return `<div class="lb"><span class="label">Local leaderboard · ${esc(PP.Leaderboard.label)}${mode === 'daily' ? ' · today' : ''}</span>
      ${rows.length ? `<table><thead><tr><th>#</th><th>Name</th><th class="n">Correct</th><th class="n">Score</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td class="n">${r.correct}</td><td class="n">${fmt(r.score)}</td></tr>`).join('')}</tbody></table>` : `<p class="muted" style="font-size:14px">No saved scores on this device yet. A global leaderboard needs a server; until then, scores stay here.</p>`}</div>`;
  }

  /* ---------- play ---------- */
  function playScreen() {
    const s = S.session;
    const inst = PP.current(s);
    if (!inst) return '';
    const q = inst.q;
    const c = PP.countryByCode(q.m);
    const where = s.mode === 'tour' ? PP.countryByCode(s.country) : c;
    const total = s.mode === 'quick' ? null : s.queue.length;
    const pips = total ? `<div class="pips" aria-hidden="true">${s.queue.map((x, i) => {
      const r = s.results.find((rr) => rr.id === x.id && !rr.skipped);
      return `<i class="${r ? (r.correct ? 'ok' : 'no') : i === s.index ? 'now' : ''}"></i>`;
    }).join('')}</div>` : '';
    const label = s.mode === 'tour' ? where.name : s.mode === 'quick' ? 'Quick Checkout' : s.mode === 'daily' ? 'Daily · ' + s.templateName : 'Payment Expert';
    const mult = PP.multiplierFor(s.streak);
    const hud = `<div class="hud">
      <div class="where"><span class="dot" style="background:${where ? where.accent : 'var(--gold)'}"></span>${esc(label)}${pips}</div>
      <div class="scorebox">
        ${s.mode === 'quick' ? `<span class="bigclock${s.clock <= 10 ? ' low' : ''}" id="pp-clock" role="timer" aria-label="Time left">${Math.ceil(s.clock)}</span>` : ''}
        <span class="combo${mult > 1 ? ' hot' : ''}" title="Combo">${s.streak} streak${mult > 1 ? ' · ' + mult + '×' : ''}</span>
        <span class="pts" aria-label="Score">${fmt(s.score)}</span>
        ${s.cfg.timed ? `<button class="iconbtn" data-action="pause" aria-label="Pause">${I.pause}</button>` : `<button class="iconbtn" data-action="quit-tour" aria-label="Leave challenge">${I.cross}</button>`}
      </div></div>`;
    const qn = s.mode === 'quick' ? `Question ${s.answered + 1}` : `Question ${s.index + 1} of ${total}`;
    const timer = inst.limit ? `<div class="timer" id="pp-timer" role="timer" aria-label="Time left for this question"><i></i></div>` : '';
    let body = '';
    if (q.f === 'match') body = matchBody(inst);
    else if (q.f === 'order') body = orderBody(inst);
    else body = choiceBody(inst);
    const lifes = !S.reveal && !S.flash ? lifelineRow(s) : '';
    const hint = S.hint && q.hint ? `<div class="hint" role="note">${I.local}<p><b>Ask the Local:</b> ${esc(q.hint)}</p></div>` : '';
    const reveal = S.reveal ? revealBlock(S.reveal) : '';
    const flash = S.flash ? `<span class="floatpts${S.flash.correct ? '' : ' no'}" aria-hidden="true">${S.flash.correct ? '+' + S.flash.points : (S.flash.clockDelta ? S.flash.clockDelta + 's' : '–')}</span>` : '';
    return `<div class="play">${hud}
      <article class="paper card" aria-labelledby="pp-q">${timer}${flash}
        <div class="qmeta"><span><span class="fmt">${esc(PP.FORMAT_LABEL[q.f])}</span> · ${esc(PP.DIFFICULTY[q.d].name)}${c && s.mode !== 'tour' ? ' · ' + esc(c.short) : ''}</span><span>${qn}${inst.limit && !inst.done ? ` \u00b7 <b class="secs" id="pp-secs">${Math.ceil(inst.limit)}s</b>` : ''}</span></div>
        <h2 class="qtext" id="pp-q" tabindex="-1">${esc(q.q)}</h2>
        ${body}${hint}${lifes}${reveal}
        <p class="sr" aria-live="polite" id="pp-live">${S.reveal ? (S.reveal.correct ? 'Correct.' : 'Not quite.') + ' ' + esc(answerText(S.reveal)) : ''}</p>
      </article></div>`;
  }
  function choiceBody(inst) {
    const q = inst.q;
    const done = inst.done;
    const rec = S.reveal || S.flash;
    const long = inst.opts.some((o) => o.length > 34) || q.f === 'tf';
    const keys = q.f === 'tf' ? ['T', 'F'] : ['A', 'B', 'C', 'D'];
    return `<div class="opts${long && q.f !== 'tf' ? ' one' : ''}" role="group" aria-label="Answers">${inst.opts.map((o, i) => {
      const gone = inst.removed && inst.removed.includes(o);
      let cls = '', mark = '';
      if (done && rec) {
        if (o === q.a) { cls = 'right'; mark = `<span class="mark">${I.check}${rec.response === o ? 'Your answer' : 'Correct'}</span>`; }
        else if (rec.response === o) { cls = 'wrong'; mark = `<span class="mark">${I.cross}Your answer</span>`; }
        else cls = 'dim';
      }
      return `<button class="opt ${cls}${gone ? ' gone' : ''}" data-action="answer" data-i="${i}" ${done || gone ? 'disabled' : ''} aria-label="${esc(keys[i] + ': ' + o + (gone ? ' (removed by 50:50)' : ''))}"><span class="key">${keys[i]}</span><span>${esc(o)}</span>${mark}</button>`;
    }).join('')}</div>`;
  }
  const PAIR_COLORS = ['#6a00b8', '#c0603e', '#2f8a3e', '#7a3f8f', '#b07a2a', '#2a6f8f'];
  function matchBody(inst) {
    const q = inst.q;
    const m = S.match.map;
    const done = inst.done;
    const rev = S.reveal;
    const truth = Object.fromEntries(q.pairs);
    const pairIdx = (l) => inst.left.indexOf(l);
    const left = inst.left.map((l, i) => {
      const r = m[l];
      let cls = r ? 'paired' : '';
      if (S.match.sel === l) cls = 'sel';
      let extra = '';
      if (done && rev) { cls = truth[l] === r ? 'right' : 'wrong'; if (truth[l] !== r) extra = `<small>Correct: ${esc(truth[l])}</small>`; }
      const tag = r ? `<span class="tag" style="background:${PAIR_COLORS[i % PAIR_COLORS.length]}">${i + 1}</span>` : '';
      return `<button class="mi ${cls}" data-action="mleft" data-i="${i}" ${done ? 'disabled' : ''} aria-pressed="${S.match.sel === l}"><span>${esc(l)}${extra}</span>${tag}</button>`;
    }).join('');
    const used = Object.entries(m);
    const right = inst.right.map((r, j) => {
      const owner = used.find(([, v]) => v === r);
      const i = owner ? pairIdx(owner[0]) : -1;
      const tag = owner ? `<span class="tag" style="background:${PAIR_COLORS[i % PAIR_COLORS.length]}">${i + 1}</span>` : '';
      return `<button class="mi ${owner ? 'paired' : ''}" data-action="mright" data-i="${j}" ${done ? 'disabled' : ''}><span>${esc(r)}</span>${tag}</button>`;
    }).join('');
    const ready = Object.keys(m).length === inst.left.length;
    return `<div class="match"><div class="col"><span>Tap an item…</span>${left}</div><div class="col"><span>…then its match</span>${right}</div></div>
      ${done ? '' : `<div class="nextrow" style="margin-top:12px"><button class="btn btn-ghost" data-action="mclear" style="color:var(--ink)" ${Object.keys(m).length ? '' : 'disabled'}>Clear</button><button class="btn btn-ink" data-action="msubmit" ${ready ? '' : 'disabled'}>Check matches</button></div>`}`;
  }
  function orderBody(inst) {
    const q = inst.q;
    const done = inst.done;
    const sel = S.order;
    const slots = q.items.map((_, i) => {
      const it = sel[i];
      let cls = it ? 'filled' : '';
      let note = '';
      if (done && S.reveal) { cls = it === q.items[i] ? 'right' : 'wrong'; if (it !== q.items[i]) note = ` <small class="muted">(should be: ${esc(q.items[i])})</small>`; }
      return `<div class="slot ${cls}"><b>${i + 1}</b>${it ? (done ? `<span>${esc(it)}${note}</span>` : `<button data-action="oremove" data-i="${i}" aria-label="Remove ${esc(it)} from position ${i + 1}">${esc(it)}</button>`) : '<span>Tap an item below</span>'}</div>`;
    }).join('');
    const pool = done ? '' : `<div class="opts one">${inst.items.filter((x) => !sel.includes(x)).map((it) => `<button class="opt" data-action="opick" data-v="${esc(it)}"><span class="key">+</span><span>${esc(it)}</span></button>`).join('')}</div>`;
    return `<div class="order-slots">${slots}</div>${pool}
      ${done ? '' : `<div class="nextrow" style="margin-top:12px"><button class="btn btn-ghost" data-action="oclear" style="color:var(--ink)" ${sel.length ? '' : 'disabled'}>Clear</button><button class="btn btn-ink" data-action="osubmit" ${sel.length === q.items.length ? '' : 'disabled'}>Check order</button></div>`}`;
  }
  function lifelineRow(s) {
    const kinds = Object.keys(s.cfg.lifelines);
    const icon = { fifty: I.fifty, ask: I.ask, skip: I.skip, extra: I.clock };
    return `<div class="lifelines" aria-label="Lifelines">${kinds.map((k) => `<button class="life" data-action="life" data-k="${k}" ${PP.canUse(s, k) ? '' : 'disabled'} title="${esc(PP.LIFELINES[k].desc)}">${icon[k]}${esc(PP.LIFELINES[k].name)}<b>${s.lifelines[k]}</b></button>`).join('')}</div>
      <p class="liferule">${esc(PP.lifelineRule(s.mode))}</p>`;
  }
  const RIGHT = ['Cleared customs.', 'Payment approved.', 'Settled instantly.', 'Stamped and approved.', 'Authorised.'];
  const WRONG = ['Not quite.', 'Declined, but no fee.', 'A small detour.', 'Missed connection.'];
  function answerText(rec) {
    const q = rec.q;
    if (q.f === 'match') return 'Correct pairs: ' + q.pairs.map((p) => p[0] + ' with ' + p[1]).join(', ') + '.';
    if (q.f === 'order') return 'Correct order: ' + q.items.join(', then ') + '.';
    return 'The answer is ' + q.a + '.';
  }
  function srcLinks(q) {
    const seen = new Set();
    return (q.src || []).map((k) => PP.SOURCES[k]).filter(Boolean).map((x) => {
      const label = seen.has(x.org) ? x.title : x.org;
      seen.add(x.org);
      return `<a href="${esc(x.url)}" target="_blank" rel="noopener" title="${esc(x.title)}">${esc(label)}</a>`;
    }).join('');
  }
  function revealBlock(rec) {
    const q = rec.q;
    const s = S.session;
    const ok = rec.correct;
    const pick = (arr) => arr[PP.hash(q.id + s.index) % arr.length];
    const partial = !ok && rec.fraction > 0 ? ` You matched ${Math.round(rec.fraction * q.pairs.length)} of ${q.pairs.length}.` : '';
    const plus = rec.points ? `+${fmt(rec.points)}${rec.mult > 1 ? ' (' + rec.mult + '× combo)' : ''}` : rec.timedOut ? 'Time’s up' : '+0';
    const src = (q.src || []).map((k) => PP.SOURCES[k]).filter(Boolean);
    const isLast = s.index >= s.queue.length - 1;
    return `<div class="reveal">
      <div class="verdict ${ok ? 'ok' : 'no'}"><span class="vstamp">${ok ? I.check + 'APPROVED' : I.cross + (rec.forfeit ? 'PAUSED' : rec.timedOut ? 'TIMED OUT' : 'DECLINED')}</span><strong>${esc(ok ? pick(RIGHT) : pick(WRONG))}</strong><span class="plus">${esc(plus)}</span></div>
      ${!ok && q.f !== 'match' && q.f !== 'order' ? `<p class="explain"><b>${esc(answerText(rec))}</b>${esc(partial)}</p>` : partial ? `<p class="explain">${esc(partial.trim())}</p>` : ''}
      <p class="explain">${esc(q.exp)}</p>
      ${q.fact ? `<p class="dyk">${I.bulb}<span><b>Did you know?</b> ${esc(q.fact)}</span></p>` : ''}
      ${src.length ? `<p class="srcs"><span>Source${src.length > 1 ? 's' : ''}:</span>${src.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.org)}</a>`).join('')}<span>· checked ${esc(q.verified)}</span></p>` : ''}
      <div class="nextrow"><button class="btn btn-gold" data-action="next" id="pp-next">${isLast ? 'See results' : 'Next question'}<kbd class="sr"> (Enter)</kbd></button></div></div>`;
  }

  /* ---------- results ---------- */
  const QUIPS = {
    top: ['Congratulations. You speak fluent payments.', 'You are now the person everyone asks about payment methods.'],
    good: ['Your payment knowledge has officially cleared customs.', 'Somewhere, a payment gateway is impressed.', 'Your fintech interview just got easier.'],
    mid: ['Your passport is approved. Your interchange knowledge needs work.', 'Boarding pass printed. A few answers are still in transit.'],
    low: ['Every great traveller starts with a few missed connections.', 'Customs would like a quick word. Try again?']
  };
  function quip(out) {
    if (out.mode === 'tour' && out.stamp === 'gold') return 'You’ve got more stamps than a settlement report.';
    const a = out.accuracy;
    const set = a >= 0.9 ? QUIPS.top : a >= 0.7 ? QUIPS.good : a >= 0.5 ? QUIPS.mid : QUIPS.low;
    return set[out.score % set.length];
  }
  function roundTitle(a) { return a >= 0.9 ? 'Payment Legend' : a >= 0.7 ? 'Payment Specialist' : a >= 0.5 ? 'Fintech Explorer' : 'Payment Tourist'; }

  function resultsScreen() {
    const out = S.out, fx = S.fx;
    const d = PP.Store.data;
    let zone = '';
    if (out.mode === 'tour') {
      const c = PP.countryByCode(out.country);
      const p = d.countries[c.code] || {};
      if (out.stamp) {
        zone = `<div class="bigstamp${fx.stampUpgrade && !reduced() ? ' drop' : ''}">${stamp(c, out.stamp, { date: p.stampDate || PP.utcDate() })}</div>
          <h2>${cap(out.stamp)} stamp: ${esc(c.name)}</h2><p class="muted">${out.correct} of 10 correct${fx.stampUpgrade && fx.prevStamp ? ' · upgraded from ' + fx.prevStamp : !fx.stampUpgrade && p.best && p.best !== out.stamp ? ' · your ' + p.best + ' stamp stays' : ''}</p>`;
      } else {
        zone = `<div class="bigstamp">${stamp(c, null, { label: '6 FOR BRONZE' })}</div><h2>No stamp this time</h2><p class="muted">${out.correct} of 10 correct. Six correct earns bronze${p.best ? '; your ' + p.best + ' stamp is safe' : ''}.</p>`;
      }
      if (fx.unlockedCountry) zone += `<p class="ribbon">${I.plane}Next destination unlocked: ${esc(fx.unlockedCountry.name)}</p>`;
    } else if (out.mode === 'quick') {
      zone = `<span class="flap flap-lg" aria-hidden="true">${[...String(out.correct).padStart(2, '0')].map((ch) => `<span>${ch}</span>`).join('')}</span><h2>${out.correct} correct in 60 seconds</h2><p class="muted">${out.answered} answered · longest streak ${out.bestStreak}</p>`;
    } else if (out.mode === 'daily') {
      zone = `<span class="label">${esc(out.date)} (UTC)</span><h2>${esc(out.template)}</h2><p class="muted">${fx.practice ? 'Practice replay: today’s first score stands.' : 'Same ten questions for everyone today.'}</p><p class="count">Streak ${d.daily.streak}</p>`;
    } else {
      zone = `<span class="flap flap-lg" aria-hidden="true">${[...`${out.correct}/10`].map((ch) => `<span${ch === '/' ? ' class="gap"' : ''}>${ch === '/' ? '/' : ch}</span>`).join('')}</span><h2>Payment Expert</h2><p class="muted">${out.correct >= 8 ? 'A genuine specialist.' : out.correct >= 5 ? 'Solid, with a few edge cases to revisit.' : 'The deep end of payments. Review and retry.'}</p>`;
    }
    const next = out.mode === 'tour' ? nextAfter(out.country) : null;
    const canSubmit = out.mode !== 'tour' && !fx.practice && !S.lbSaved && out.score > 0;
    const board = boardFor(out.mode, out);
    const wrong = out.results.filter((r) => !r.correct);
    const reviewList = (S.showAll || out.mode === 'quick' ? out.results : wrong);
    return `
    <div class="head"><div><h1>${out.mode === 'tour' ? 'Challenge complete' : 'Round complete'}</h1></div>
      <button class="back" data-action="home">${I.back}Home</button></div>
    <div class="results">
      <div class="paper stampzone">${zone}</div>
      <div class="paper stats">
        <div style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap"><div><span class="label">Final score</span><div class="score">${fmt(out.score)}</div></div>
          ${fx.newBest ? `<span class="ribbon">${I.check}New personal best</span>` : ''}</div>
        <div class="grid4"><div><b>${out.correct}/${out.total}</b><span>Correct</span></div><div><b>${Math.round(out.accuracy * 100)}%</b><span>Accuracy</span></div><div><b>${out.bestStreak}</b><span>Best streak</span></div><div><b>${out.avgTime.toFixed(1)}s</b><span>Avg answer time</span></div></div>
        ${out.perfect ? `<p><b>Perfect challenge bonus:</b> +${fmt(PP.SCORING.perfectBonus)}</p>` : ''}
        <div><span class="label">Performance title</span><p style="font-family:var(--display);font-size:24px;color:var(--ink)">${roundTitle(out.accuracy)}</p><p class="quip">${esc(quip(out))}</p></div>
        ${fx.achievements.length ? `<div class="achs"><span class="label">New achievements</span>${fx.achievements.map((a) => `<div class="ach">${I.medal}<span><b>${esc(a.name)}</b><span>${esc(a.desc)}</span></span></div>`).join('')}</div>` : ''}
        <div class="actions">
          <button class="btn btn-gold" data-action="retry">${I.replay}Retry</button>
          ${next ? `<button class="btn btn-ink" data-action="start-tour" data-code="${next.code}">${I.plane}Next: ${esc(next.short)}</button>` : ''}
          <button class="btn btn-ink" data-action="passport">${I.passport}Passport</button>
          <button class="btn btn-terra" data-action="share" data-kind="round">${I.share}Share</button>
        </div>
        ${out.mode !== 'tour' && GLOBAL ? `<p class="muted" style="font-size:14px">${fx.practice ? 'Practice replays don’t go to the leaderboard.' : 'This round goes to the putik.ai leaderboard under the game.'}</p>` : ''}
        ${out.mode !== 'tour' && !GLOBAL ? `<div class="lb">${canSubmit ? `<form class="lbform" data-form="lb"><label class="sr" for="pp-nick">Nickname</label><input id="pp-nick" name="nick" maxlength="18" placeholder="Nickname" value="${esc(d.nickname)}" autocomplete="nickname"><button class="btn btn-ink" type="submit">Save score</button></form>` : ''}${lbTable(board, out.mode)}</div>` : ''}
      </div>
    </div>
    <section class="paper review" id="pp-review" aria-labelledby="pp-rv-h">
      <div style="display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap"><h2 id="pp-rv-h">${out.mode === 'quick' ? 'Review every answer' : S.showAll ? 'All answers' : wrong.length ? 'Review what you missed' : 'Nothing to review: a clean sheet'}</h2>
        ${out.mode !== 'quick' ? `<button class="btn btn-ghost" style="color:var(--ink)" data-action="showall">${S.showAll ? 'Show missed only' : 'Show all answers'}</button>` : ''}</div>
      ${reviewList.map(reviewItem).join('')}
    </section>`;
  }
  function nextAfter(code) {
    const open = PP.unlocked(COV);
    const i = COV.route.indexOf(code);
    for (let k = i + 1; k < COV.route.length; k++) if (open.has(COV.route[k])) return COV.playable[k];
    return null;
  }
  function reviewItem(r) {
    const q = r.q;
    let yours = r.skipped ? 'Skipped' : r.timedOut ? 'Time ran out' : '';
    if (!yours) {
      if (q.f === 'match') yours = Object.entries(r.response || {}).map(([l, v]) => `${l} → ${v}`).join('; ');
      else if (q.f === 'order') yours = (r.response || []).join(' → ');
      else yours = r.response;
    }
    const right = q.f === 'match' ? q.pairs.map((p) => p.join(' → ')).join('; ') : q.f === 'order' ? q.items.join(' → ') : q.a;
    const src = (q.src || []).map((k) => PP.SOURCES[k]).filter(Boolean);
    return `<div class="rv"><p class="rq">${esc(q.q)}</p>
      <p class="ra"><span class="${r.correct ? 'ok' : 'no'}">${r.correct ? 'Correct' : 'Your answer'}: ${esc(yours)}</span>${r.correct ? '' : `<span class="ok">Answer: ${esc(right)}</span>`}</p>
      <p class="explain" style="font-size:15px">${esc(q.exp)}</p>
      ${src.length ? `<p class="srcs">${srcLinks(q)}</p>` : ''}</div>`;
  }

  /* ---------- passport ---------- */
  function passportScreen() {
    const d = PP.Store.data;
    const pass = PP.passport(COV);
    const mrz1 = ('P<PPT<' + pass.title.toUpperCase().replace(/[^A-Z]+/g, '<') + '<<').padEnd(44, '<').slice(0, 44);
    const mrz2 = (`ST${String(pass.stamps).padStart(2, '0')}G${pass.gold}S${pass.silver}B${pass.bronze}<<V${String(pass.visited).padStart(2, '0')}<<BANK${PP.BANK.version}<<${String(pass.pct).padStart(3, '0')}PCT`).padEnd(44, '<').slice(0, 44);
    const regions = PP.REGIONS.map((r) => {
      const cs = PP.COUNTRIES.filter((c) => c.region === r.id);
      return `<p class="region-h">${esc(r.name)}</p><div class="stamps">${cs.map((c) => {
        const p = d.countries[c.code] || {};
        const st = status(c);
        const sub = p.best ? `${cap(p.best)} · ${p.stampDate || ''}` : st.k === 'chart' ? `${COV.by[c.code].published}/${PP.CONFIG.minCountryQuestions} verified` : st.k === 'open' ? 'Open: ready to visit' : 'Locked';
        return `<button class="slotstamp" data-action="pick-go" data-code="${c.code}" aria-label="${esc(c.name + ': ' + sub)}">${stamp(c, p.best || null, { label: st.k === 'chart' ? 'CHARTING' : st.k === 'lock' ? 'LOCKED' : 'NOT YET', date: p.stampDate || '' })}<small>${esc(c.short)} · ${esc(sub)}</small></button>`;
      }).join('')}</div>`;
    }).join('');
    return `<button class="back" data-action="home">${I.back}Home</button>
    <div class="head"><div><h1>Your payment passport</h1><p>Stamps never downgrade: a weaker attempt keeps your best. Tap a stamp to fly there.</p></div>
      <button class="btn btn-terra" data-action="share" data-kind="passport">${I.share}Share passport</button></div>
    <div class="book">
      <div class="page">
        <span class="label">Passport · Passeport · Pasaporte</span>
        <div class="idrow"><svg viewBox="0 0 86 104" aria-hidden="true"><rect x="1" y="1" width="84" height="102" rx="6" fill="#e9dfc6" stroke="#6a00b8" stroke-opacity=".3"/><circle cx="43" cy="40" r="17" fill="#6a00b8" opacity=".8"/><path d="M14 98c3-20 15-30 29-30s26 10 29 30" fill="#6a00b8" opacity=".8"/><circle cx="43" cy="40" r="25" fill="none" stroke="#b8964a" stroke-width="1.2" stroke-dasharray="3 3"/></svg>
          <dl><dt>Holder</dt><dd>Global payment explorer</dd><dt>Title</dt><dd>${esc(pass.title)}</dd><dt>Issued</dt><dd>${esc(Object.values(d.countries).map((x) => x.firstStamp).filter(Boolean).sort()[0] || PP.utcDate())}</dd><dt>Valid for</dt><dd>${COV.playable.length} markets, more being charted</dd></dl></div>
        <div class="grid4"><div><b>${pass.visited}</b><span>Visited</span></div><div><b>${pass.mastered}</b><span>Mastered</span></div><div><b>${pass.stamps}</b><span>Stamps</span></div><div><b>${pass.pct}%</b><span>Complete</span></div></div>
        <div class="grid4"><div><b style="color:var(--goldstamp)">${pass.gold}</b><span>Gold</span></div><div><b style="color:var(--silver)">${pass.silver}</b><span>Silver</span></div><div><b style="color:var(--bronze)">${pass.bronze}</b><span>Bronze</span></div><div><b>${Object.keys(d.achievements).length}</b><span>Achievements</span></div></div>
        ${pass.regions.filter((r) => r.total).map((r) => `<div class="rbar"><div><span>${esc(r.name)}</span><span>${r.stamped}/${r.total}</span></div><div class="track"><i style="width:${(r.stamped / r.total) * 100}%"></i></div></div>`).join('')}
        <div><span class="label">Achievements</span><div class="achgrid">${PP.ACHIEVEMENTS.map((a) => `<span class="achchip${d.achievements[a.id] ? ' got' : ''}" title="${esc(a.desc)}">${I.medal}<span><b>${esc(a.name)}</b><small>${d.achievements[a.id] ? 'Earned ' + esc(d.achievements[a.id]) : esc(a.desc)}</small></span></span>`).join('')}</div></div>
        <p class="mrz" aria-label="Machine readable zone, decorative">${esc(mrz1)}<br>${esc(mrz2)}</p>
      </div>
      <div class="page">${regions}</div>
    </div>`;
  }

  /* ---------- about ---------- */
  function aboutScreen() {
    const rows = PP.COUNTRIES.map((c) => ({ c, n: COV.by[c.code] })).sort((a, b) => b.n.published - a.n.published);
    const usedKeys = [...new Set(POOL.flatMap((q) => q.src))];
    const srcs = usedKeys.map((k) => PP.SOURCES[k]).sort((a, b) => a.org.localeCompare(b.org));
    return `<button class="back" data-action="home">${I.back}Home</button>
    <div class="head"><div><h1>About Payment Passport</h1><p>A trivia adventure about how the world pays. Question bank v${PP.BANK.version}, facts checked ${esc(PP.BANK.updated)}.</p></div></div>
    <div class="about">
      <div class="paper"><h2>How to play</h2><ul>
        <li><b>World Tour:</b> ten questions per market, 15 seconds each (30 for puzzles). 6 correct earns bronze, 8 silver, 10 gold. Bronze unlocks the next stop; a weaker attempt never removes a stamp.</li>
        <li><b>Quick Checkout:</b> 60 seconds, mixed questions, rising difficulty. +3s every five in a row, −3s for a miss.</li>
        <li><b>Daily Challenge:</b> the same ten questions for everyone each UTC day, 15 seconds each, chosen from the date and the bank version.</li>
        <li><b>Payment Expert:</b> specialist and expert questions only, 20 seconds each.</li><li><b>No time to search:</b> every question runs on a short clock. Pausing or leaving the tab during a question counts it as a miss, and the question text can\u2019t be selected for copying.</li>
        <li><b>Scoring:</b> 100 / 200 / 300 / 500 points by difficulty, up to 50 for speed, combos of 1.5× at 3, 2× at 5 and 3× at 10. A perfect country adds 1,000. Matching puzzles earn partial points.</li>
        <li><b>Keys:</b> 1–4 or A–D to answer, T/F for true or false, Enter for next, Esc to pause.</li></ul>
        <h2>Fair play and leaderboards</h2>
        ${GLOBAL ? `<p>Quick Checkout, Payment Expert and the Daily Challenge have public leaderboards under the game. Add a nickname to join them; skip it and your scores stay on this device. Only your first Daily Challenge of each UTC day counts. World Tour stamps stay on this device.</p>
        <p class="muted">Every score is checked on the server against the round’s time and scoring limits, and unusually high new records are reviewed before they appear. The answers still ship with the page, so treat the boards as friendly competition.</p>` : `<p>Leaderboards are stored on this device only. There is no global ranking yet, and no score here is anyone else’s. Boards only compare rounds played under identical rules and the same question bank version.</p>
        <p class="muted">In a browser game the answers ship with the page, so a determined player could find them. A real global leaderboard would need answers checked on a server.</p>`}
        <h2>The fine print</h2>
        <p>Inspired by Putik Dhiraramanti’s work leading payment products across international markets at qlub. The game uses public information only and no qlub data, and mentioning a payment method doesn’t mean any company supports it. Brand names are factual references; the stamps, map and artwork are original.</p>
        <div class="cta-row" style="margin-top:4px"><button class="btn btn-ghost" style="color:var(--bad)" data-action="reset">Reset my progress</button></div>
      </div>
      <div class="paper"><h2>Question coverage</h2>
        <p>${POOL.length} published questions, all checked against the sources below. ${BANKCHECK.drafts.length} drafts are waiting for verification and never appear in play.${BANKCHECK.errors.length ? ' ' + BANKCHECK.errors.length + ' questions failed validation and were removed.' : ''} A market becomes a World Tour stop at ${PP.CONFIG.minCountryQuestions} verified questions.</p>
        <div class="scroll"><table class="covtable"><thead><tr><th>Market</th><th>Tour</th><th class="n">Verified</th><th class="n">Drafts</th></tr></thead><tbody>
        ${rows.map(({ c, n }) => `<tr><td>${esc(c.name)}</td><td>${COV.route.includes(c.code) ? 'Playable' : 'Charting'}</td><td class="n">${n.published}</td><td class="n">${n.drafts}</td></tr>`).join('')}
        <tr><td>General and expert</td><td>All modes</td><td class="n">${COV.by.global.published}</td><td class="n">${COV.by.global.drafts}</td></tr></tbody></table></div>
        <h2>Sources</h2><div class="srclist">${srcs.map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener"><b>${esc(x.org)}</b>: ${esc(x.title)}</a>`).join('')}</div>
      </div>
    </div>`;
  }

  const SCREENS = { home: homeScreen, tour: tourScreen, intro: introScreen, play: playScreen, results: resultsScreen, passport: passportScreen, about: aboutScreen };

  /* ---------- after render: focus, timers ---------- */
  function afterRender() {
    if (S.screen === 'play') {
      if (S.reveal) { const n = MAIN.querySelector('#pp-next'); if (n) n.focus({ preventScroll: true }); }
      else if (!S.flash && S.focusQ) { const h = MAIN.querySelector('#pp-q'); if (h) h.focus({ preventScroll: true }); S.focusQ = false; }
      if (S.session.cfg.timed && !S.reveal) startLoop();
      updateTimer();
    }
    if (S.screen === 'intro' && S.introMode === 'daily') {
      S.countTimer = root.setInterval(() => { const el = MAIN.querySelector('#pp-count'); if (el) el.textContent = countdown(); else root.clearInterval(S.countTimer); }, 1000);
    }
  }

  /* ---------- timing ---------- */
  function qElapsed() {
    const now = root.performance.now();
    const pausedNow = S.paused ? now - S.pauseAt : 0;
    return Math.max(0, (now - S.qStart - S.pausedMs - pausedNow) / 1000);
  }
  function startLoop() {
    stopLoop();
    S.last = root.performance.now();
    const tick = (t) => {
      const s = S.session;
      if (S.screen !== 'play' || !s || s.ended) return;
      const dt = Math.min(0.25, (t - S.last) / 1000);
      S.last = t;
      if (!S.paused && !S.locked) {
        if (s.mode === 'quick') {
          s.clock -= dt;
          if (s.clock <= 0) { s.clock = 0; updateTimer(); endRound(); return; }
        }
        const inst = PP.current(s);
        if (inst && inst.limit && inst.limit - qElapsed() <= 0) { timeout(); return; }
        updateTimer();
      }
      S.raf = root.requestAnimationFrame(tick);
    };
    S.raf = root.requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (S.raf) root.cancelAnimationFrame(S.raf);
    S.raf = 0;
    if (S.countTimer) { root.clearInterval(S.countTimer); S.countTimer = 0; }
  }
  function updateTimer() {
    const s = S.session;
    if (!s || S.screen !== 'play') return;
    let left = null;
    if (s.mode === 'quick') {
      const el = MAIN.querySelector('#pp-clock');
      if (el) { el.textContent = Math.ceil(s.clock); el.classList.toggle('low', s.clock <= 10); }
      left = s.clock;
    }
    {
      const inst = PP.current(s);
      const bar = MAIN.querySelector('#pp-timer');
      if (bar && inst && inst.limit) {
        left = Math.max(0, inst.limit - qElapsed());
        bar.firstElementChild.style.transform = `scaleX(${(left / inst.limit).toFixed(4)})`;
        bar.classList.toggle('low', left <= 5);
        bar.setAttribute('aria-valuetext', Math.ceil(left) + ' seconds');
        const num = MAIN.querySelector('#pp-secs');
        if (num) { num.textContent = Math.ceil(left) + 's'; num.classList.toggle('low', left <= 5); }
      }
    }
    if (left != null && left <= 5 && left > 0 && !S.locked) {
      const sec = Math.ceil(left);
      if (S.lastTick !== sec) { S.lastTick = sec; PP.Audio.play('tick'); }
    }
  }

  /* ---------- round flow ---------- */
  function startRound(mode, code) {
    const opts = { mode, pool: POOL, bankVersion: PP.BANK.version, seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0 };
    if (mode === 'tour') opts.country = code;
    if (mode === 'daily') opts.date = PP.utcDate();
    S.session = PP.createSession(opts);
    S.lastRound = { mode, code };
    emitRun({ phase: 'start', board: mode });
    S.reveal = null; S.flash = null; S.locked = false; S.hint = false; S.paused = false; S.pendingAdvance = false; S.lbSaved = false; S.showAll = false;
    resetPuzzle();
    beginQuestion();
    S.screen = 'play';
    render();
    PP.Audio.play('chime');
    toTop();
  }
  function resetPuzzle() { S.match = { sel: null, map: {} }; S.order = []; }
  function beginQuestion() { S.qStart = root.performance.now(); S.pausedMs = 0; S.lastTick = null; S.focusQ = true; }

  function submit(response) {
    if (S.locked || S.paused) return;
    const s = S.session;
    S.locked = true;
    const rec = PP.submit(s, response, qElapsed(), false);
    if (!rec) { S.locked = false; return; }
    afterAnswer(rec);
  }
  function timeout() {
    if (S.locked) return;
    S.locked = true;
    const inst = PP.current(S.session);
    const rec = PP.submit(S.session, null, inst.limit, true);
    afterAnswer(rec);
  }
  function afterAnswer(rec) {
    const s = S.session;
    PP.Audio.play(rec.correct ? 'correct' : 'wrong');
    if (rec.correct && [3, 5, 10].includes(s.streak)) root.setTimeout(() => PP.Audio.play('combo'), 160);
    if (s.mode === 'quick') {
      S.flash = rec;
      render();
      root.setTimeout(() => { S.flash = null; advance(); }, rec.correct ? 420 : 900);
    } else {
      S.reveal = rec;
      render();
    }
  }
  function advance() {
    const s = S.session;
    if (!s || s.ended || S.screen !== 'play') return;
    if (S.paused) { S.pendingAdvance = true; return; }
    S.reveal = null; S.hint = false; S.locked = false;
    resetPuzzle();
    const nx = PP.next(s);
    if (!nx || s.ended) { endRound(); return; }
    beginQuestion();
    render();
  }
  function endRound() {
    const s = S.session;
    stopLoop();
    S.locked = true;
    const out = PP.finish(s);
    const fx = PP.record(out, COV);
    S.out = out; S.fx = fx;
    if (!fx.practice) emitRun({ phase: 'end', board: out.mode, score: out.score, stats: { correct: out.correct, answered: out.answered } });
    S.screen = 'results';
    render();
    toTop();
    if (out.mode === 'tour' && fx.stampUpgrade) root.setTimeout(() => PP.Audio.play('stamp'), reduced() ? 0 : 700);
    else if (fx.newBest) PP.Audio.play('record');
    fx.achievements.forEach((a, i) => root.setTimeout(() => toast(a), 900 + i * 700));
    if (fx.achievements.length) root.setTimeout(() => PP.Audio.play('achievement'), 900);
  }
  function pause() {
    const s = S.session;
    if (!s || !s.cfg.timed || S.paused || S.screen !== 'play' || s.ended) return;
    const inst = PP.current(s);
    let forfeited = false;
    if (inst && !inst.done && !S.locked && !S.reveal) {
      // An open question can't be paused: it counts as a miss, so nobody can stop the clock to look it up.
      S.locked = true;
      const rec = PP.submit(s, null, qElapsed(), true);
      rec.forfeit = true;
      forfeited = true;
      PP.Audio.play('wrong');
      if (s.mode === 'quick') S.pendingAdvance = true;
      else { S.reveal = rec; render(); }
    }
    S.paused = true;
    S.pauseAt = root.performance.now();
    stopLoop();
    overlay(`<div class="paper modal" role="dialog" aria-modal="true" aria-labelledby="pp-pz"><h2 id="pp-pz">Paused</h2><p>${forfeited ? 'The open question counted as a miss, so answers can\u2019t be looked up mid-question.' : 'You\u2019re between questions, so nothing was lost.'}</p>
      <div class="actions"><button class="btn btn-gold" data-action="resume">Resume</button><button class="btn btn-ink" data-action="restart">Restart</button><button class="btn btn-ghost" style="color:var(--ink)" data-action="quit">Quit to home</button></div></div>`, true);
  }
  function resume() {
    if (!S.paused) return;
    S.pausedMs += root.performance.now() - S.pauseAt;
    S.paused = false;
    S.last = root.performance.now();
    closeOverlay();
    if (S.pendingAdvance) { S.pendingAdvance = false; S.flash = null; advance(); return; }
    if (S.screen === 'play' && S.session && !S.reveal) startLoop();
  }

  /* ---------- overlays, toasts, share ---------- */
  function overlay(html, solid) {
    OV.innerHTML = `<div class="overlay${solid ? ' solid' : ''}" data-action="ov-bg">${html}</div>`;
    const f = OV.querySelector('button, a, input');
    if (f) f.focus();
  }
  function closeOverlay() { OV.innerHTML = ''; }
  function toast(a) {
    const el = doc.createElement('div');
    el.className = 'paper toast';
    el.innerHTML = `${I.medal}<div><b>Achievement: ${esc(a.name)}</b><span>${esc(a.desc)}</span></div>`;
    TOASTS.appendChild(el);
    root.setTimeout(() => el.remove(), 4800);
  }
  function shareText(kind) {
    const url = PP.CONFIG.shareUrl;
    const tail = '\nHow well do you know the world of payments?\n' + url;
    const pass = PP.passport(COV);
    if (kind === 'passport' || !S.out) return `I explored ${pass.visited} payment market${pass.visited === 1 ? '' : 's'}, earned ${pass.gold} gold passport stamp${pass.gold === 1 ? '' : 's'} and became a ${pass.title} on Payment Passport.` + tail;
    const o = S.out;
    if (o.mode === 'tour') {
      const c = PP.countryByCode(o.country);
      return (o.stamp ? `I earned a ${o.stamp} stamp in ${c.name} on Payment Passport (${o.correct}/10).` : `I took on ${c.name} in Payment Passport and got ${o.correct}/10.`) + tail;
    }
    if (o.mode === 'daily') return `Daily Payment Challenge ${o.date}: ${o.correct}/10 correct, ${fmt(o.score)} points.` + tail;
    if (o.mode === 'expert') return `Payment Expert: ${o.correct}/10 on acquiring, tokens, 3-D Secure and settlement, ${fmt(o.score)} points.` + tail;
    return `Quick Checkout: ${o.correct} correct in 60 seconds, ${fmt(o.score)} points.` + tail;
  }
  // On putik.ai the site's share sheet makes an Instagram Story image; elsewhere the text panel below is used.
  function shareSheet(kind) {
    if (!HOST || !HOST.hasAttribute('data-share-sheet')) return false;
    const pass = PP.passport(COV), o = S.out, fx = S.fx || {};
    const base = { title: pass.title, mastered: pass.mastered, stamps: pass.stamps };
    let detail;
    if (kind === 'passport' || !o) detail = { game: 'payment-passport', results: {}, extras: Object.assign(base, { passport: true, points: pass.points, visited: pass.visited }) };
    else {
      const c = o.mode === 'tour' ? PP.countryByCode(o.country) : null;
      const modeName = c ? c.name + (o.stamp ? ' · ' + cap(o.stamp) + ' stamp' : '') : (PP.MODES[o.mode] || {}).name || 'Quick Checkout';
      detail = { game: 'payment-passport', results: o, extras: Object.assign(base, { title: roundTitle(o.accuracy), modeName, best: Math.max(fx.prevBest || 0, o.score), isBest: !!fx.newBest }) };
    }
    detail.fallback = () => openShare(kind);
    try { HOST.dispatchEvent(new root.CustomEvent('putik:share', { bubbles: true, composed: true, detail })); return true; } catch (e) { return false; }
  }
  function openShare(kind) {
    const text = shareText(kind);
    const pass = PP.passport(COV);
    const lines = text.split('\n');
    overlay(`<div class="paper modal" role="dialog" aria-modal="true" aria-labelledby="pp-sh"><h2 id="pp-sh">Share your passport</h2>
      <div style="background:var(--cover);color:var(--ivory);border-radius:14px;padding:18px;display:grid;gap:10px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px">${BRAND.replace('<svg', '<svg style="width:40px;height:40px"')}<span style="font-family:var(--mono);font-size:12px;opacity:.8">${esc(pass.title.toUpperCase())}</span></div>
        <p style="font-family:var(--display);font-size:22px;line-height:1.2">${esc(lines[0])}</p>
        <p style="color:var(--gold-2);font-style:italic">${esc(lines[1])}</p><p style="font-family:var(--mono);font-size:13px;opacity:.85">${esc(lines[2])}</p></div>
      <p class="muted" style="font-size:14px">No personal details are included. The link points to the game’s planned page on putik.ai.</p>
      <div class="actions">${root.navigator && root.navigator.share ? `<button class="btn btn-gold" data-action="native-share">${I.share}Share</button>` : ''}<button class="btn btn-ink" data-action="copy-share">${I.copy}Copy text</button><button class="btn btn-ghost" style="color:var(--ink)" data-action="close">Close</button></div>
      <p class="sr" aria-live="polite" id="pp-copied"></p><textarea class="sr" id="pp-share-text" aria-hidden="true">${esc(text)}</textarea></div>`);
    S.shareTextNow = text;
  }
  function copy(text, done) {
    const fallback = () => {
      const ta = OV.querySelector('#pp-share-text');
      if (ta) { ta.classList.remove('sr'); ta.style.cssText = 'width:100%;min-height:110px;font:14px var(--sans);border-radius:10px;padding:8px'; ta.removeAttribute('aria-hidden'); ta.select(); }
      done(false);
    };
    try {
      root.navigator.clipboard.writeText(text).then(() => done(true), fallback);
    } catch (e) { fallback(); }
  }

  /* ---------- input ---------- */
  function onClick(e) {
    const t = e.target.closest('[data-action]');
    if (!t || !ROOT.contains(t)) return;
    const a = t.dataset.action;
    if (a === 'ov-bg') { if (e.target === t && !S.paused) closeOverlay(); return; }
    const s = S.session;
    switch (a) {
      case 'home': S.session = null; go('home'); break;
      case 'tour': go('tour'); break;
      case 'passport': go('passport'); break;
      case 'about': go('about'); break;
      case 'intro': S.introMode = t.dataset.mode; go('intro'); break;
      case 'start': startRound(t.dataset.mode); break;
      case 'start-tour': startRound('tour', t.dataset.code); break;
      case 'retry': if (S.lastRound) startRound(S.lastRound.mode, S.lastRound.code); break;
      case 'pick': S.selected = t.dataset.code; if (S.screen !== 'tour') go('tour'); else render(); break;
      case 'pick-go': S.selected = t.dataset.code; go('tour'); break;
      case 'region': S.region = t.dataset.region || null; render(); break;
      case 'sound': {
        PP.Audio.setEnabled(!PP.Audio.enabled);
        PP.Store.data.sound = PP.Audio.enabled; PP.Store.save();
        ROOT.querySelector('.pp-head').innerHTML = header();
        PP.Audio.play('tap');
        break;
      }
      case 'answer': { const inst = PP.current(s); if (inst && inst.opts) submit(inst.opts[+t.dataset.i]); break; }
      case 'mleft': { const inst = PP.current(s); const l = inst.left[+t.dataset.i]; if (S.match.map[l] && S.match.sel !== l) { delete S.match.map[l]; S.match.sel = l; } else S.match.sel = S.match.sel === l ? null : l; PP.Audio.play('tap'); render(); break; }
      case 'mright': {
        const inst = PP.current(s); const r = inst.right[+t.dataset.i];
        if (!S.match.sel) { const owner = Object.keys(S.match.map).find((k) => S.match.map[k] === r); if (owner) { delete S.match.map[owner]; render(); } break; }
        for (const k of Object.keys(S.match.map)) if (S.match.map[k] === r) delete S.match.map[k];
        S.match.map[S.match.sel] = r;
        S.match.sel = null;
        PP.Audio.play('tap'); render(); break;
      }
      case 'mclear': resetPuzzle(); render(); break;
      case 'msubmit': submit(Object.assign({}, S.match.map)); break;
      case 'opick': { const v = t.dataset.v; if (!S.order.includes(v)) S.order.push(v); PP.Audio.play('tap'); render(); break; }
      case 'oremove': S.order.splice(+t.dataset.i, 1); render(); break;
      case 'oclear': S.order = []; render(); break;
      case 'osubmit': submit(S.order.slice()); break;
      case 'life': {
        const k = t.dataset.k;
        const r = PP.useLifeline(s, k);
        if (!r) break;
        PP.Audio.play('tap');
        if (k === 'ask') S.hint = true;
        if (k === 'skip') { S.locked = false; resetPuzzle(); const nx = PP.next(s); if (!nx || s.ended) { endRound(); break; } beginQuestion(); }
        render();
        break;
      }
      case 'next': advance(); break;
      case 'pause': pause(); break;
      case 'resume': resume(); break;
      case 'restart': closeOverlay(); S.paused = false; S.pendingAdvance = false; if (S.lastRound) startRound(S.lastRound.mode, S.lastRound.code); break;
      case 'quit': closeOverlay(); S.paused = false; S.pendingAdvance = false; S.session = null; go('home'); break;
      case 'quit-tour':
        overlay(`<div class="paper modal" role="dialog" aria-modal="true" aria-labelledby="pp-qt"><h2 id="pp-qt">Leave this challenge?</h2><p>Your answers in this round won’t count. Stamps you’ve already earned are safe.</p><div class="actions"><button class="btn btn-gold" data-action="close">Keep playing</button><button class="btn btn-ghost" style="color:var(--ink)" data-action="quit">Leave</button></div></div>`);
        break;
      case 'close': closeOverlay(); break;
      case 'share': if (!shareSheet(t.dataset.kind)) openShare(t.dataset.kind); break;
      case 'native-share': root.navigator.share({ title: 'Payment Passport', text: S.shareTextNow }).catch(() => {}); break;
      case 'copy-share': copy(S.shareTextNow, (ok) => { const el = OV.querySelector('#pp-copied'); if (el) el.textContent = ok ? 'Copied.' : 'Select the text below to copy it.'; t.innerHTML = ok ? I.check + 'Copied' : I.copy + 'Copy text'; }); break;
      case 'showall': S.showAll = !S.showAll; render(); break;
      case 'reset':
        overlay(`<div class="paper modal" role="dialog" aria-modal="true" aria-labelledby="pp-rs"><h2 id="pp-rs">Reset all progress?</h2><p>This clears stamps, bests, streaks, achievements and local leaderboards for Payment Passport on this device. Your other games are not affected.</p><div class="actions"><button class="btn btn-ghost" style="color:var(--bad)" data-action="reset-yes">Yes, reset</button><button class="btn btn-gold" data-action="close">Cancel</button></div></div>`);
        break;
      case 'reset-yes': PP.Store.reset(); closeOverlay(); go('home'); break;
    }
  }
  function onSubmit(e) {
    const f = e.target.closest('[data-form="lb"]');
    if (!f) return;
    e.preventDefault();
    const name = (f.nick.value || '').trim().replace(/\s+/g, ' ').slice(0, 18) || 'Explorer';
    PP.Store.data.nickname = name;
    PP.Leaderboard.submit(boardFor(S.out.mode, S.out), { name, score: S.out.score, correct: S.out.correct });
    S.lbSaved = true;
    render();
  }
  function onKey(e) {
    if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('g.pin')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
    if (OV.innerHTML) { if (e.key === 'Escape') { if (S.paused) resume(); else closeOverlay(); } return; }
    if (S.screen !== 'play' || !S.session) return;
    const s = S.session;
    const inst = PP.current(s);
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (s.cfg.timed) { e.preventDefault(); pause(); } return; }
    if (S.reveal && e.key === 'Enter') { e.preventDefault(); advance(); return; }
    if (!inst || inst.done || !inst.opts) return;
    const k = e.key.toLowerCase();
    let idx = -1;
    if (inst.q.f === 'tf') idx = k === 't' || k === '1' ? 0 : k === 'f' || k === '2' ? 1 : -1;
    else idx = ['1', '2', '3', '4'].indexOf(k) >= 0 ? ['1', '2', '3', '4'].indexOf(k) : ['a', 'b', 'c', 'd'].indexOf(k);
    if (idx >= 0 && idx < inst.opts.length && !(inst.removed && inst.removed.includes(inst.opts[idx]))) { e.preventDefault(); submit(inst.opts[idx]); }
  }
  function onVisibility() { if (doc.hidden) pause(); }

  /* ---------- mount ---------- */
  function mount(host) {
    PP.Store.load();
    PP.Audio.setEnabled(false);
    if (PP.Store.data.sound) PP.Audio.enabled = true; // context starts on the first click
    BANKCHECK = PP.validateBank(PP.BANK, PP.SOURCES, PP.COUNTRIES);
    if (BANKCHECK.errors.length && root.console) root.console.warn('Payment Passport: questions removed by validation', BANKCHECK.errors);
    POOL = BANKCHECK.published;
    COV = PP.coverage(POOL, BANKCHECK.drafts);
    HOST = host;
    GLOBAL = !!(host.hasAttribute && host.hasAttribute('data-global-leaderboard'));
    EMBED = typeof root.ShadowRoot !== 'undefined' && host.getRootNode && host.getRootNode() instanceof root.ShadowRoot;
    host.innerHTML = `<div class="pp${EMBED ? ' pp-embed' : ''}">${defs()}<div class="pp-head"></div><main class="wrap" id="pp-main"></main><div class="toasts" aria-live="polite"></div><div id="pp-ov"></div></div>`;
    ROOT = host.querySelector('.pp');
    MAIN = ROOT.querySelector('#pp-main');
    OV = ROOT.querySelector('#pp-ov');
    TOASTS = ROOT.querySelector('.toasts');
    ROOT.addEventListener('click', onClick);
    ROOT.addEventListener('submit', onSubmit);
    doc.addEventListener('keydown', onKey);
    doc.addEventListener('visibilitychange', onVisibility);
    const first = () => { if (PP.Audio.enabled) PP.Audio.setEnabled(true); };
    ROOT.addEventListener('pointerdown', first, { once: true });
    render();
    return { destroy() { stopLoop(); doc.removeEventListener('keydown', onKey); doc.removeEventListener('visibilitychange', onVisibility); host.innerHTML = ''; } };
  }

  root.PaymentPassport = { mount, version: '0.1.0' };
})(window);
