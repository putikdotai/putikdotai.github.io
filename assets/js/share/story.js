/* putik.ai — Instagram Story result cards (1080 × 1920 PNG), drawn in the browser.
   One renderer for every game: PutikStory.render(canvas, gameId, card, coverImage).
   PutikStory.card(gameId, results, extras) turns a game's own results() into card fields,
   so a new game only needs a card() mapping and a layout. Colours follow the approved company
   families (games/themes/themes.json). No logos or company names: putik.ai branding only. */
(function (root) {
  'use strict';
  const W = 1080, H = 1920;
  // Instagram draws its header over the top ~250 px and the reply bar over the bottom ~250 px.
  // Text and numbers stay inside SAFE; the band at STICKER is left empty for the Link sticker.
  const SAFE = { top: 260, bottom: 1660 };
  const STICKER = { y: 1492, h: 168 };
  const BASE = 'https://putik.ai/games/';

  const fmt = n => Math.round(n).toLocaleString('en-US');
  const pct = x => Math.round(x * 100) + '%';
  const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');

  /* ---------------------------------------------------------------- game results -> card fields */
  const GAMES = {
    // Original putik.ai game (no company family): midnight glass, lavender, cyan, mint, amber.
    'context-switch-champion': {
      name: 'Context Switch Champion', fonts: ['700 100px Lexend', '600 100px Lexend', '500 40px Lexend', '600 40px Inter'],
      challenge: 'Think your brain can handle it?',
      card: (r, x) => {
        const overload = r.mode === 'overload';
        const lead = r.boss && r.boss.won ? 'Beat Everything Is Urgent' : x.modeName || 'Switch Rush';
        const sub = r.recoveries >= 2 ? 'and recovered ' + r.recoveries + ' interrupted tasks' : '';
        return { score: overload ? mmss(r.duration / 1000) : fmt(r.score), raw: overload ? Math.round(r.duration / 1000) : r.score, lead, sub, rank: r.title,
          best: x.best > 0 ? (overload ? mmss(x.best / 1000) : fmt(x.best)) : null, overload,
          metrics: [[r.accuracy != null ? r.accuracy + '%' : '–', 'accuracy'], [String(r.recoveries), r.recoveries === 1 ? 'task recovered' : 'tasks recovered'], [String(r.bestStreak), 'best streak']] };
      },
    },
    'payment-rush': {
      name: 'Payment Rush', fonts: ['800 100px Sora', '700 100px Sora', '600 40px Inter', '700 40px Inter'],
      challenge: 'Think you can beat my score?',
      // Classic runs score money processed; World Tour, boss battles and the Daily Challenge score points.
      card: (r, x) => {
        const metrics = [[fmt(r.payments), 'transactions'], [pct(r.accuracy), 'accuracy'], ['×' + r.maxCombo, 'highest combo']];
        if (x.points) return { score: fmt(r.score) + ' pts', raw: r.score, lead: x.modeName || 'Payment Rush', rank: x.rank || r.rank, best: x.best > 0 ? fmt(x.best) + ' pts' : null, metrics };
        return { score: '$' + fmt(r.gmv), raw: r.gmv, lead: 'I processed', sub: x.seconds ? 'in ' + x.seconds + ' seconds' + (x.modeName ? ' · ' + x.modeName : '') : '', rank: r.rank, best: x.best > 0 ? '$' + fmt(x.best) : null, metrics };
      },
    },
    'ride-rush': {
      name: 'Ride Rush', fonts: ['800 100px Sora', '700 100px Sora', '600 40px Inter', '700 40px Inter'],
      challenge: 'Can you keep the city moving?',
      card: (r, x) => ({ score: fmt(r.score), raw: r.score, lead: 'Shift over. I scored', rank: r.rank, best: x.best > 0 ? fmt(x.best) : null,
        metrics: [[fmt(r.rides), 'rides completed'], [pct(r.completion), 'dispatched on time'], ['×' + r.maxCombo, 'highest combo']] }),
    },
    'traffic-escape': {
      name: 'Traffic Escape', fonts: ['800 100px Sora', '700 100px Sora', '600 40px Inter', '700 40px Inter'],
      challenge: 'Can you beat the traffic?',
      card: (r, x) => ({ score: fmt(r.score), raw: r.score, lead: 'Trip score', rank: r.rank, best: x.best > 0 ? fmt(x.best) : null,
        metrics: [[fmt(r.rides), 'passenger rides'], ['$' + fmt(r.fare), 'fares earned'], [(Math.round(r.km * 10) / 10).toFixed(1) + ' km', 'travelled']] }),
    },
    'mega-sale-madness': {
      name: 'Mega Sale Madness', fonts: ['900 100px Sora', '800 100px Sora', '700 100px Sora', '600 40px Inter', '700 40px Inter'],
      challenge: 'Think you can survive 11.11?',
      card: (r, x) => ({ score: fmt(r.score), raw: r.score, lead: 'Final score', rank: r.rank, best: x.best > 0 ? fmt(x.best) : null,
        metrics: [[fmt(r.shipped), 'orders shipped'], [pct(r.accuracy), 'sorting accuracy'], ['×' + r.maxCombo, 'highest combo']] }),
    },
    'waiter-rush': {
      name: 'Waiter Rush', fonts: ['800 100px Sora', '700 100px Sora', '600 40px Inter', '700 40px Inter'],
      challenge: 'Can you survive the dinner rush?',
      card: (r, x) => ({ score: fmt(r.score), raw: r.score, lead: 'Shift over', rank: r.rank, best: x.best > 0 ? fmt(x.best) : null,
        metrics: [['$' + fmt(r.tips), 'Tips earned'], [fmt(r.diners), 'Diners served'], [mmss(r.seconds), 'Shift']] }),
    },
    'payment-passport': {
      name: 'Payment Passport', fonts: ['600 100px Fraunces', 'italic 500 60px Fraunces', '700 30px "JetBrains Mono"', '600 40px "Instrument Sans"', '600 40px Inter'],
      challenge: 'How well do you know the world of payments?',
      // A finished round, or the whole passport ("Share passport", where there is no round to show).
      card: (r, x) => x.passport
        ? { score: fmt(x.points), raw: x.points, lead: 'Passport points', rank: x.title, best: null,
            metrics: [[String(x.mastered), 'Countries mastered'], [String(x.stamps), 'Passport stamps'], [String(x.visited), 'Markets explored']] }
        : { score: fmt(r.score), raw: r.score, lead: x.modeName || 'Quick Checkout', rank: x.title, best: x.best > 0 ? fmt(x.best) : null,
            metrics: [[String(x.mastered), 'Countries mastered'], [String(x.stamps), 'Passport stamps'], [pct(r.answered ? r.correct / r.answered : 0), 'Trivia accuracy']] },
    },
  };

  function card(gameId, results, extras) {
    const g = GAMES[gameId], x = extras || {};
    const c = g.card(results, x);
    return Object.assign(c, { game: gameId, name: g.name, challenge: g.challenge, isBest: !!x.isBest, url: BASE + gameId + '/', shortUrl: 'putik.ai/games/' + gameId });
  }

  /* ---------------------------------------------------------------- drawing helpers */
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    if (c.roundRect) { c.roundRect(x, y, w, h, r); return; }
    r = Math.min(r, w / 2, h / 2);
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function fit(c, text, weightFamily, max, min, width) { // largest size from max down to min that fits width
    let s = max;
    for (; s > min; s -= 2) { c.font = weightFamily.replace('{s}', s); if (c.measureText(text).width <= width) break; }
    c.font = weightFamily.replace('{s}', s); return s;
  }
  function spaced(c, text, x, y, gap, align) { // letter-spaced label, drawn char by char
    const chars = [...text]; let w = chars.reduce((a, ch) => a + c.measureText(ch).width + gap, -gap);
    let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    const prev = c.textAlign; c.textAlign = 'left';
    for (const ch of chars) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + gap; }
    c.textAlign = prev; return w;
  }
  function cover(c, img, x, y, w, h, r, focusY) { // object-fit: cover inside a rounded box
    c.save(); rr(c, x, y, w, h, r); c.clip();
    if (img && img.naturalWidth) {
      const s = Math.max(w / img.naturalWidth, h / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
      c.drawImage(img, x + (w - iw) / 2, y + (h - ih) * (focusY == null ? 0.5 : focusY), iw, ih);
    } else { c.fillStyle = '#333'; c.fillRect(x, y, w, h); }
    c.restore();
  }
  function grad(c, x0, y0, x1, y1, stops) { const g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(s[1] != null ? s[1] : i / (stops.length - 1), s[0])); return g; }
  function mark(c, x, y, size, ink, accent, paper) { // the putik.ai mark: rounded square, curve, two dots
    const k = size / 32; c.save(); c.translate(x, y); c.scale(k, k);
    c.lineWidth = 2; c.strokeStyle = ink; c.fillStyle = paper; rr(c, 1, 1, 30, 30, 8); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(9, 22.5); c.bezierCurveTo(9, 15, 23, 17.5, 23, 10); c.strokeStyle = accent; c.lineWidth = 2.4; c.lineCap = 'round'; c.stroke();
    c.beginPath(); c.arc(9, 22.5, 3.2, 0, 7); c.fillStyle = paper; c.fill(); c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(23, 10, 3.2, 0, 7); c.fillStyle = accent; c.fill(); c.restore();
  }
  function brand(c, xRight, y, ink, accent, paper, mut) { // "putik.ai" with the mark, right-aligned on y (centre line)
    c.font = '600 32px Inter, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'right'; c.fillStyle = mut;
    const w = c.measureText('putik.ai').width; c.fillText('putik.ai', xRight, y);
    mark(c, xRight - w - 56, y - 22, 44, ink, accent, paper); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  }
  function pill(c, x, y, text, bg, fg, opts) { // returns its width
    opts = opts || {}; c.font = opts.font || '700 30px Inter, sans-serif';
    const pad = opts.pad || 26, h = opts.h || 62, w = c.measureText(text).width + pad * 2 + (opts.icon ? 34 : 0);
    rr(c, x, y, w, h, h / 2); c.fillStyle = bg; c.fill();
    if (opts.stroke) { c.lineWidth = 2.5; c.strokeStyle = opts.stroke; c.stroke(); }
    c.fillStyle = fg; c.textBaseline = 'middle';
    if (opts.icon) { c.font = '700 30px Inter, sans-serif'; c.fillText(opts.icon, x + pad - 2, y + h / 2 + 1); c.font = opts.font || '700 30px Inter, sans-serif'; }
    c.fillText(text, x + pad + (opts.icon ? 34 : 0), y + h / 2 + 1); c.textBaseline = 'alphabetic'; return w;
  }
  function dock(c, d, bg, fg, stroke) { // the game link, centred in the sticker band: a Link sticker placed here covers it neatly
    const text = 'Play at ' + d.shortUrl; c.font = '700 34px Inter, sans-serif';
    const w = Math.min(940, c.measureText(text).width + 132), h = 108, x = 540 - w / 2, y = STICKER.y + (STICKER.h - h) / 2;
    rr(c, x, y, w, h, h / 2); c.fillStyle = bg; c.fill(); if (stroke) { c.lineWidth = 3; c.strokeStyle = stroke; c.stroke(); }
    c.beginPath(); c.moveTo(x + 48, y + 36); c.lineTo(x + 48, y + 72); c.lineTo(x + 78, y + 54); c.closePath(); c.fillStyle = fg; c.fill();
    c.fillStyle = fg; c.textBaseline = 'middle'; c.fillText(text, x + 100, y + h / 2 + 2); c.textBaseline = 'alphabetic';
  }
  function outlineWord(c, text, x, y, color, width) { c.lineWidth = width || 3; c.strokeStyle = color; c.strokeText(text, x, y); }
  function seeded(seed) { let s = seed; return () => (s = s * 16807 % 2147483647) / 2147483647; }
  function bestLine(d, x, y, color, bestBg, bestFg, font) { // personal best: a badge when new, a quiet line otherwise
    if (d.isBest) return pill(c0, x, y, 'New personal best', bestBg, bestFg, { icon: '★' });
    if (!d.best) return 0;
    c0.font = font || '600 30px Inter, sans-serif'; c0.fillStyle = color; c0.textBaseline = 'middle';
    c0.fillText('Personal best ' + d.best, x, y + 31); c0.textBaseline = 'alphabetic'; return c0.measureText('Personal best ' + d.best).width;
  }
  let c0 = null; // the context being drawn, for small helpers

  /* ---------------------------------------------------------------- six layouts */
  const LAYOUTS = {
    // Original game: floating glass task windows on a midnight network of connected dots
    'context-switch-champion'(c, d, img) {
      const bg = c.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#161b52'); bg.addColorStop(0.5, '#090c24'); bg.addColorStop(1, '#06081a');
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      const glow = (x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); };
      glow(200, 300, 760, 'rgba(182,156,255,.30)'); glow(980, 1600, 700, 'rgba(127,220,255,.16)');
      const rnd = seeded(23); const pts = Array.from({ length: 36 }, (_, i) => [rnd() * W, i % 2 ? rnd() * 250 : 1680 + rnd() * 240]);
      c.lineWidth = 2;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const dd = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (dd < 230) { c.strokeStyle = 'rgba(182,156,255,' + (0.18 * (1 - dd / 230)) + ')'; c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[j][0], pts[j][1]); c.stroke(); } }
      pts.forEach(([x, y], i) => { c.fillStyle = i % 4 ? 'rgba(182,156,255,.5)' : 'rgba(127,220,255,.75)'; c.beginPath(); c.arc(x, y, i % 4 ? 4 : 6, 0, 7); c.fill(); });
      // the game's cover art in a glass window
      c.save(); c.translate(80, 280); c.rotate(-0.015);
      c.save(); c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 50; c.shadowOffsetY = 24; rr(c, 0, 0, 920, 420, 36); c.fillStyle = '#0d1236'; c.fill(); c.restore();
      cover(c, img, 0, 0, 920, 420, 36, 0.4);
      rr(c, 0, 0, 920, 420, 36); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.28)'; c.stroke();
      c.restore();
      c.textAlign = 'left'; c.font = '600 34px Lexend, Inter, sans-serif'; c.fillStyle = '#7fdcff'; c.fillText(d.lead, 80, 772);
      fit(c, 'Context Switch Champion', '700 {s}px Lexend, Inter, sans-serif', 60, 44, 920); c.fillStyle = '#eef0ff'; c.fillText('Context Switch Champion', 80, 840);
      // glass panel: title, score, three measured numbers
      rr(c, 70, 880, 940, 440, 40); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 2; c.stroke();
      c0 = c;
      const rw = pill(c, 110, 920, d.rank, '#b69cff', '#0b0d24', { font: '700 30px Lexend, Inter, sans-serif' });
      bestLine(d, 110 + rw + 18, 920, '#aab1d6', '#ffc46b', '#1a1200', '600 30px Lexend, Inter, sans-serif');
      c.font = '500 30px Lexend, Inter, sans-serif'; c.fillStyle = '#aab1d6'; c.fillText(d.overload ? 'Lasted in AI Overload' : 'Score', 110, 1036);
      fit(c, d.score, '700 {s}px Lexend, Inter, sans-serif', 140, 90, 560); c.fillStyle = grad(c, 110, 0, 700, 0, [['#eef0ff'], ['#b69cff']]); c.fillText(d.score, 106, 1160);
      const tw = (860 - 40) / 3, tones = ['#6ff0c0', '#7fdcff', '#ffc46b'];
      d.metrics.forEach((m, i) => {
        const x = 110 + i * (tw + 20), y = 1192;
        rr(c, x, y, tw, 106, 22); c.fillStyle = 'rgba(0,0,0,.3)'; c.fill();
        c.fillStyle = tones[i]; fit(c, m[0], '600 {s}px Lexend, Inter, sans-serif', 50, 34, tw - 40); c.fillText(m[0], x + 24, y + 56);
        c.fillStyle = '#aab1d6'; c.font = '500 24px Lexend, Inter, sans-serif'; c.fillText(m[1], x + 24, y + 90);
      });
      // a line built only from measured results, then the challenge
      let y2 = 1394;
      if (d.sub) { const line = 'I ' + d.sub.replace(/^and /, '') + '.'; fit(c, line, '500 {s}px Lexend, Inter, sans-serif', 36, 28, 920); c.fillStyle = '#eef0ff'; c.fillText(line, 80, y2); y2 += 58; }
      fit(c, d.challenge, '600 {s}px Lexend, Inter, sans-serif', 44, 32, 920); c.fillStyle = '#b69cff'; c.fillText(d.challenge, 80, d.sub ? y2 : 1420);
      dock(c, d, 'rgba(255,255,255,.1)', '#eef0ff', 'rgba(182,156,255,.7)');
    },
    // qlub family, energetic and digital: violet night, payment-tile metrics, neon purple score
    'payment-rush'(c, d, img) {
      c.fillStyle = '#0c0816'; c.fillRect(0, 0, W, H);
      const glow = c.createRadialGradient(540, 640, 40, 540, 640, 980); glow.addColorStop(0, 'rgba(125,0,212,.42)'); glow.addColorStop(1, 'rgba(125,0,212,0)');
      c.fillStyle = glow; c.fillRect(0, 0, W, H);
      const rnd = seeded(7), tones = ['#38f2b0', '#ffc84a', '#b07cff', '#ff6b5b'];
      for (let row = 0; row < 15; row++) for (let col = 0; col < 8; col++) { // the board, faint, reaching every edge
        const x = col * 142 - 30, y = row * 142 - 40, inBand = y > 230 && y < 1500;
        rr(c, x, y, 118, 118, 24); c.fillStyle = 'rgba(176,124,255,.05)'; c.fill();
        if (!inBand && rnd() < 0.16) { c.fillStyle = tones[Math.floor(rnd() * 4)]; c.globalAlpha = .22; c.fill(); c.globalAlpha = 1; }
      }
      c.textAlign = 'left'; c.font = '800 74px Sora, sans-serif'; c.fillStyle = '#f1eef8'; c.fillText('PAYMENT', 80, 322);
      const pw = c.measureText('PAYMENT ').width; outlineWord(c, 'RUSH', 80 + pw, 322, '#b07cff', 3);
      brand(c, 1000, 298, '#f1eef8', '#b07cff', '#0c0816', '#9990ac');
      c.save(); c.shadowColor = 'rgba(157,79,255,.55)'; c.shadowBlur = 60; rr(c, 80, 370, 920, 460, 38); c.fillStyle = '#1a102f'; c.fill(); c.restore();
      cover(c, img, 80, 370, 920, 460, 38, 0.45);
      rr(c, 80, 370, 920, 460, 38); c.lineWidth = 3; c.strokeStyle = grad(c, 80, 370, 1000, 830, [['#c9a6ff'], ['#7d00d4']]); c.stroke();
      c.font = '600 40px Inter, sans-serif'; c.fillStyle = '#b8adc8'; c.fillText(d.lead + (d.sub ? ' ' : ''), 80, 912);
      if (d.sub) { const lw = c.measureText(d.lead + ' ').width; c.fillStyle = '#9990ac'; c.fillText(d.sub, 80 + lw, 912); }
      fit(c, d.score, '800 {s}px Sora, sans-serif', 184, 110, 920);
      c.fillStyle = grad(c, 80, 940, 1000, 1080, [['#e4d2ff'], ['#b07cff', .55], ['#9d4fff']]); c.fillText(d.score, 76, 1080);
      c0 = c; let px = 80 + pill(c, 80, 1114, d.rank, 'rgba(176,124,255,.18)', '#eadcff', { stroke: 'rgba(176,124,255,.6)', icon: '◆' }) + 16;
      bestLine(d, px, 1114, '#9990ac', '#ffc84a', '#241400');
      const tw = (920 - 48) / 3, top = ['#38f2b0', '#ffc84a', '#b07cff'];
      d.metrics.forEach((m, i) => {
        const x = 80 + i * (tw + 24), y = 1214;
        rr(c, x, y, tw, 168, 28); c.fillStyle = '#1a102f'; c.fill();
        c.save(); rr(c, x, y, tw, 168, 28); c.clip(); c.fillStyle = top[i]; c.fillRect(x, y, tw, 7); c.restore();
        c.textAlign = 'center'; fit(c, m[0], '800 {s}px Sora, sans-serif', 66, 40, tw - 30); c.fillStyle = '#f1eef8'; c.fillText(m[0], x + tw / 2, y + 96);
        c.font = '600 27px Inter, sans-serif'; c.fillStyle = '#9990ac'; c.fillText(m[1], x + tw / 2, y + 140); c.textAlign = 'left';
      });
      fit(c, d.challenge, '700 {s}px Sora, sans-serif', 56, 36, 920); c.fillStyle = '#f1eef8'; c.fillText(d.challenge, 80, 1452);
      dock(c, d, grad(c, 200, 0, 880, 0, [['#9d4fff'], ['#7d00d4']]), '#ffffff');
    },

    // Snapp! family, a miniature city: cream map, tilted dispatch card, route-line metrics
    'ride-rush'(c, d, img) {
      c.fillStyle = '#f6efe3'; c.fillRect(0, 0, W, H);
      const rnd = seeded(11);
      for (let y = -60; y < H; y += 300) for (let x = -80; x < W; x += 300) { // city blocks with streets between
        rr(c, x + 24, y + 24, 252, 252, 26); c.fillStyle = '#efe4d0'; c.fill();
        if (rnd() < .5) { c.fillStyle = '#e4d6bd'; rr(c, x + 50, y + 50, 90, 70, 10); c.fill(); rr(c, x + 160, y + 160, 80, 90, 10); c.fill(); }
        for (let t = 0; t < 3; t++) if (rnd() < .6) { c.beginPath(); c.arc(x + 40 + rnd() * 220, y + 40 + rnd() * 220, 13, 0, 7); c.fillStyle = 'rgba(31,191,111,.28)'; c.fill(); }
      }
      c.strokeStyle = 'rgba(29,36,51,.06)'; c.lineWidth = 4; c.setLineDash([22, 22]);
      for (let y = 0; y < H; y += 300) { c.beginPath(); c.moveTo(0, y + 12); c.lineTo(W, y + 12); c.stroke(); }
      c.setLineDash([]);
      [[880, 140], [150, 1760], [960, 1820]].forEach(([x, y]) => { rr(c, x, y, 74, 44, 14); c.fillStyle = '#1fbf6f'; c.fill(); rr(c, x + 12, y + 9, 22, 26, 6); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); });
      c.font = '800 74px Sora, sans-serif'; c.fillStyle = '#1d2433'; c.fillText('RIDE', 80, 322);
      const rw = c.measureText('RIDE ').width; c.fillStyle = '#17a85e'; c.fillText('RUSH', 80 + rw, 322);
      brand(c, 1000, 298, '#1d2433', '#17773e', '#fffaf2', '#6e6a62');
      c.save(); c.translate(540, 605); c.rotate(-0.035);
      c.shadowColor = 'rgba(29,36,51,.22)'; c.shadowBlur = 40; c.shadowOffsetY = 18; rr(c, -460, -235, 920, 470, 30); c.fillStyle = '#fffaf2'; c.fill(); c.shadowColor = 'transparent';
      cover(c, img, -440, -215, 880, 400, 18, 0.5);
      c.font = '700 26px Inter, sans-serif'; c.fillStyle = '#17773e'; c.fillText('DISPATCH REPORT', -440, 220);
      c.textAlign = 'right'; c.fillStyle = '#6e6a62'; c.font = '600 26px Inter, sans-serif'; c.fillText('60-second rush hour', 440, 220); c.textAlign = 'left';
      c.restore();
      c.font = '600 40px Inter, sans-serif'; c.fillStyle = '#6e6a62'; c.fillText(d.lead, 80, 918);
      fit(c, d.score, '800 {s}px Sora, sans-serif', 184, 110, 920); c.fillStyle = '#1d2433'; c.fillText(d.score, 74, 1082);
      c0 = c; let px = 80 + pill(c, 80, 1112, d.rank, '#e9f6ee', '#17773e', { stroke: '#9ed7b5', icon: '●' }) + 16;
      bestLine(d, px, 1112, '#6e6a62', '#17773e', '#ffffff');
      const y0 = 1262, xs = [190, 540, 890];               // the route: three stops on one road
      c.lineCap = 'round'; c.strokeStyle = '#1d2433'; c.lineWidth = 30; c.beginPath(); c.moveTo(120, y0); c.lineTo(960, y0); c.stroke();
      c.strokeStyle = '#f6efe3'; c.lineWidth = 4; c.setLineDash([18, 16]); c.beginPath(); c.moveTo(140, y0); c.lineTo(940, y0); c.stroke(); c.setLineDash([]);
      d.metrics.forEach((m, i) => {
        c.beginPath(); c.arc(xs[i], y0, 30, 0, 7); c.fillStyle = '#1fbf6f'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#fffaf2'; c.stroke();
        c.textAlign = 'center'; fit(c, m[0], '800 {s}px Sora, sans-serif', 62, 40, 300); c.fillStyle = '#1d2433'; c.fillText(m[0], xs[i], y0 + 96);
        c.font = '600 27px Inter, sans-serif'; c.fillStyle = '#6e6a62'; c.fillText(m[1], xs[i], y0 + 136); c.textAlign = 'left';
      });
      fit(c, d.challenge, '700 {s}px Sora, sans-serif', 56, 36, 920); c.fillStyle = '#1d2433'; c.fillText(d.challenge, 80, 1456);
      dock(c, d, grad(c, 0, STICKER.y, 0, STICKER.y + 120, [['#21aa58'], ['#17773e']]), '#ffffff');
    },

    // Snapp! family, fast arcade driving: the night road and a fare meter
    'traffic-escape'(c, d, img) {
      c.fillStyle = '#0b1018'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#141c28'; c.fillRect(0, 0, 150, H); c.fillRect(930, 0, 150, H);
      const rnd = seeded(5);
      for (let y = 0; y < H; y += 170) { c.fillStyle = '#1b2433'; rr(c, 18, y + 14, 110, 140, 12); c.fill(); rr(c, 952, y + 14, 110, 140, 12); c.fill();
        for (let k = 0; k < 4; k++) if (rnd() < .4) { c.fillStyle = 'rgba(255,201,60,.35)'; c.fillRect(34 + (k % 2) * 46, y + 34 + Math.floor(k / 2) * 52, 30, 30); } }
      c.fillStyle = '#1c2130'; c.fillRect(150, 0, 780, H);
      c.strokeStyle = 'rgba(238,242,247,.32)'; c.lineWidth = 8; c.setLineDash([60, 54]);
      [410, 670].forEach(x => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }); c.setLineDash([]);
      const car = (x, y, col, up) => { rr(c, x, y, 92, 160, 22); c.fillStyle = col; c.fill(); rr(c, x + 14, y + (up ? 26 : 92), 64, 40, 8); c.fillStyle = 'rgba(11,16,24,.6)'; c.fill(); };
      car(232, 1700, '#22c46c', true); car(756, 60, '#ffc93c', false); car(496, 1760, '#8fd3ff', true);
      const hl = c.createRadialGradient(278, 1690, 10, 278, 1640, 260); hl.addColorStop(0, 'rgba(255,240,180,.35)'); hl.addColorStop(1, 'rgba(255,240,180,0)'); c.fillStyle = hl; c.fillRect(0, 1360, 600, 560);
      c.font = '800 70px Sora, sans-serif'; c.fillStyle = '#eef2f7'; c.fillText('TRAFFIC', 80, 322);
      const tw = c.measureText('TRAFFIC ').width; outlineWord(c, 'ESCAPE', 80 + tw, 322, '#22c46c', 3);
      brand(c, 1000, 298, '#eef2f7', '#22c46c', '#0b1018', '#93a0b4');
      cover(c, img, 80, 370, 920, 440, 32, 0.5);
      rr(c, 80, 370, 920, 440, 32); c.lineWidth = 4; c.strokeStyle = '#22c46c'; c.stroke();
      rr(c, 80, 860, 920, 292, 34); c.fillStyle = '#05080d'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(34,196,108,.55)'; c.stroke();
      c.font = '700 28px Inter, sans-serif'; c.fillStyle = '#22c46c'; spaced(c, 'TRIP SCORE', 122, 920, 6);
      fit(c, d.score, '800 {s}px Sora, sans-serif', 168, 100, 840); c.fillStyle = '#eef2f7'; c.fillText(d.score, 116, 1066);
      c0 = c; let px = 122 + pill(c, 122, 1078, d.rank, 'rgba(34,196,108,.16)', '#bff2d4', { stroke: 'rgba(34,196,108,.55)', h: 56, font: '700 28px Inter, sans-serif' }) + 14;
      if (d.isBest) pill(c, px, 1078, 'New personal best', '#ffc93c', '#241a00', { icon: '★', h: 56, font: '700 28px Inter, sans-serif' });
      else if (d.best) { c.font = '600 28px Inter, sans-serif'; c.fillStyle = '#93a0b4'; c.fillText('Personal best ' + d.best, px, 1116); }
      const mw = (920 - 40) / 3;
      d.metrics.forEach((m, i) => { const x = 80 + i * (mw + 20), y = 1196;
        rr(c, x, y, mw, 164, 26); c.fillStyle = '#141c28'; c.fill();
        c.textAlign = 'center'; fit(c, m[0], '800 {s}px Sora, sans-serif', 62, 38, mw - 28); c.fillStyle = '#22c46c'; c.fillText(m[0], x + mw / 2, y + 92);
        c.font = '600 27px Inter, sans-serif'; c.fillStyle = '#93a0b4'; c.fillText(m[1], x + mw / 2, y + 136); c.textAlign = 'left'; });
      fit(c, d.challenge, '700 {s}px Sora, sans-serif', 58, 36, 920); c.fillStyle = '#eef2f7'; c.fillText(d.challenge, 80, 1452);
      dock(c, d, '#22c46c', '#04170c');
    },

    // Lazada family, campaign night: navy, the 11.11 gradient, a price-tag score
    'mega-sale-madness'(c, d, img) {
      c.fillStyle = '#070924'; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = .13; c.translate(540, 960); c.rotate(-0.5);
      for (let i = -9; i < 10; i++) { c.fillStyle = grad(c, -1400, 0, 1400, 0, [['#fe8d02'], ['#f8455f', .55], ['#ff00fc']]); c.fillRect(-1600, i * 260, 3200, 70); }
      c.restore();
      const rnd = seeded(3), lanes = ['#ff8a3d', '#a879ff', '#3ddc9b', '#ff5470', '#ffc3e3'];
      for (let i = 0; i < 70; i++) { const y = rnd() < .5 ? rnd() * 240 : 1680 + rnd() * 240, x = rnd() * W;
        c.save(); c.translate(x, y); c.rotate(rnd() * 3); c.fillStyle = lanes[i % 5]; c.fillRect(-9, -4, 18 + rnd() * 12, 8); c.restore(); }
      c.save(); c.globalAlpha = .07; c.font = '900 360px Sora, sans-serif'; c.fillStyle = '#ffffff'; c.textAlign = 'right'; c.fillText('11.11', 1120, 1820); c.restore();
      c.font = '900 64px Sora, sans-serif'; c.fillStyle = '#ffffff'; c.fillText('MEGA SALE', 80, 322);
      const mw0 = c.measureText('MEGA SALE ').width; c.fillStyle = grad(c, 80 + mw0, 0, 80 + mw0 + c.measureText('MADNESS').width, 0, [['#fe8d02'], ['#f8455f', .55], ['#ff00fc']]); c.fillText('MADNESS', 80 + mw0, 322);
      brand(c, 1000, 298, '#ffffff', '#f8455f', '#070924', '#b9bde8');
      rr(c, 80, 370, 920, 450, 30); c.fillStyle = '#c9934f'; c.fill();                                 // the parcel
      cover(c, img, 96, 386, 888, 418, 20, 0.5);
      c.save(); c.translate(540, 386); c.rotate(-0.02); c.fillStyle = 'rgba(243,220,174,.92)'; c.fillRect(-90, -22, 180, 52); c.restore(); // tape
      c.save(); c.translate(940, 400); c.rotate(0.18); c.beginPath(); c.arc(0, 0, 70, 0, 7); c.fillStyle = grad(c, -70, 0, 70, 0, [['#fe8d02'], ['#ff00fc']]); c.fill();
      c.fillStyle = '#0f146d'; c.font = '900 40px Sora, sans-serif'; c.textAlign = 'center'; c.fillText('11.11', 0, 14); c.restore(); c.textAlign = 'left';
      // price tag: a hole on the left, the score in Lazada navy on the campaign gradient
      const ty = 866, th = 250; c.beginPath(); c.moveTo(150, ty); c.lineTo(1000, ty); c.lineTo(1000, ty + th); c.lineTo(150, ty + th); c.lineTo(80, ty + th / 2); c.closePath();
      c.fillStyle = grad(c, 80, 0, 1000, 0, [['#fe8d02'], ['#f8455f', .55], ['#ff00fc']]); c.fill();
      c.beginPath(); c.arc(140, ty + th / 2, 18, 0, 7); c.fillStyle = '#070924'; c.fill();
      c.font = '800 30px Inter, sans-serif'; c.fillStyle = '#0f146d'; c.fillText(d.lead, 190, ty + 64);
      fit(c, d.score, '900 {s}px Sora, sans-serif', 158, 96, 780); c.fillStyle = '#0f146d'; c.fillText(d.score, 184, ty + 210);
      c0 = c; let px = 80 + pill(c, 80, 1146, d.rank, 'rgba(255,195,227,.14)', '#ffc3e3', { stroke: 'rgba(255,195,227,.5)', icon: '✦' }) + 16;
      bestLine(d, px, 1146, '#b9bde8', '#ffc3e3', '#0f146d');
      const bw = (920 - 40) / 3, dots = ['#ff8a3d', '#3ddc9b', '#a879ff'];
      d.metrics.forEach((m, i) => { const x = 80 + i * (bw + 20), y = 1238;
        rr(c, x, y, bw, 158, 24); c.fillStyle = '#0d103f'; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(185,189,232,.16)'; c.stroke();
        c.beginPath(); c.arc(x + 34, y + 34, 10, 0, 7); c.fillStyle = dots[i]; c.fill();
        c.textAlign = 'center'; fit(c, m[0], '900 {s}px Sora, sans-serif', 60, 38, bw - 28); c.fillStyle = '#ffffff'; c.fillText(m[0], x + bw / 2, y + 96);
        c.font = '600 26px Inter, sans-serif'; c.fillStyle = '#b9bde8'; c.fillText(m[1], x + bw / 2, y + 134); c.textAlign = 'left'; });
      fit(c, d.challenge, '800 {s}px Sora, sans-serif', 56, 36, 920); c.fillStyle = '#ffffff'; c.fillText(d.challenge, 80, 1460);
      dock(c, d, grad(c, 200, 0, 880, 0, [['#fe8d02'], ['#f8455f', .55], ['#ff00fc']]), '#0f146d');
    },

    // qlub family, warm and cosy: aubergine room, string lights, the bill as the result
    'waiter-rush'(c, d, img) {
      c.fillStyle = '#32173f'; c.fillRect(0, 0, W, H);
      const fl = 1690; for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#b07a42' : '#c98a4b'; c.fillRect(0, fl + i * 26, W, 26); } // wood floor
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(0, fl, W, 10);
      c.strokeStyle = 'rgba(246,236,217,.35)'; c.lineWidth = 3; c.beginPath(); c.moveTo(-20, 120); c.quadraticCurveTo(540, 260, 1100, 110); c.stroke(); // string lights
      for (let i = 0; i <= 12; i++) { const t = i / 12, x = -20 + 1120 * t, y = (1 - t) * (1 - t) * 120 + 2 * (1 - t) * t * 260 + t * t * 110 + 8;
        const g = c.createRadialGradient(x, y, 2, x, y, 40); g.addColorStop(0, 'rgba(242,196,107,.95)'); g.addColorStop(.35, 'rgba(242,196,107,.35)'); g.addColorStop(1, 'rgba(242,196,107,0)');
        c.fillStyle = g; c.fillRect(x - 40, y - 40, 80, 80); }
      c.font = '800 74px Sora, sans-serif'; c.fillStyle = '#f6ecd9'; c.fillText('WAITER', 80, 336);
      const ww = c.measureText('WAITER ').width; c.fillStyle = '#d2b3e6'; c.fillText('RUSH', 80 + ww, 336);
      brand(c, 1000, 312, '#f6ecd9', '#d2b3e6', '#32173f', '#d2b3e6');
      cover(c, img, 80, 382, 920, 400, 32, 0.38);
      // the bill
      const bx = 130, by = 820, bw = 820, bh = 560;
      c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 40; c.shadowOffsetY = 16;
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + bw, by); c.lineTo(bx + bw, by + bh);
      for (let x = bx + bw; x > bx; x -= 41) { c.lineTo(x - 20.5, by + bh - 18); c.lineTo(x - 41, by + bh); } c.closePath();
      c.fillStyle = '#f6ecd9'; c.fill(); c.restore();
      c.font = '700 26px Inter, sans-serif'; c.fillStyle = '#6b6255'; spaced(c, 'TABLE FOR ONE · ' + d.lead.toUpperCase(), bx + 50, by + 66, 3);
      c.font = '600 36px Inter, sans-serif';
      d.metrics.forEach((m, i) => { const y = by + 140 + i * 68;
        c.fillStyle = '#2c2a26'; c.textAlign = 'left'; c.fillText(m[1], bx + 50, y);
        c.textAlign = 'right'; c.font = '700 38px Sora, sans-serif'; c.fillText(m[0], bx + bw - 50, y); c.font = '600 36px Inter, sans-serif';
        c.textAlign = 'left'; const lw = c.measureText(m[1]).width; c.font = '700 38px Sora, sans-serif'; const vw = c.measureText(m[0]).width; c.font = '600 36px Inter, sans-serif';
        c.fillStyle = 'rgba(44,42,38,.35)'; for (let x = bx + 70 + lw; x < bx + bw - 70 - vw; x += 16) c.fillRect(x, y - 8, 5, 5); });
      c.strokeStyle = 'rgba(44,42,38,.4)'; c.lineWidth = 3; c.setLineDash([12, 10]); c.beginPath(); c.moveTo(bx + 50, by + 352); c.lineTo(bx + bw - 50, by + 352); c.stroke(); c.setLineDash([]);
      c.font = '800 30px Inter, sans-serif'; c.fillStyle = '#6b6255'; spaced(c, 'TOTAL SCORE', bx + 50, by + 410, 4);
      c.textAlign = 'right'; fit(c, d.score, '800 {s}px Sora, sans-serif', 124, 80, 480); c.fillStyle = '#7d00d4'; c.fillText(d.score, bx + bw - 46, by + 470); c.textAlign = 'left';
      c0 = c; pill(c, bx + 50, by + 436, d.rank, '#7d00d4', '#ffffff', { h: 54, font: '700 26px Inter, sans-serif', pad: 22 });
      if (d.isBest) { c.save(); c.translate(bx + bw - 20, by + 8); c.rotate(-0.22); c.beginPath(); c.arc(0, 0, 84, 0, 7); c.lineWidth = 6; c.strokeStyle = '#c8623f'; c.stroke();
        c.beginPath(); c.arc(0, 0, 70, 0, 7); c.lineWidth = 2; c.stroke(); c.fillStyle = '#c8623f'; c.textAlign = 'center'; c.font = '800 30px Sora, sans-serif'; c.fillText('NEW', 0, -6); c.fillText('BEST', 0, 28); c.restore(); c.textAlign = 'left'; }
      else if (d.best) { c.font = '600 28px Inter, sans-serif'; c.fillStyle = '#6b6255'; c.textAlign = 'right'; c.fillText('Personal best ' + d.best, bx + bw - 50, by + 522); c.textAlign = 'left'; }
      fit(c, d.challenge, '700 {s}px Sora, sans-serif', 56, 34, 920); c.fillStyle = '#f6ecd9'; c.fillText(d.challenge, 80, 1462);
      dock(c, d, '#7d00d4', '#ffffff');
    },

    // qlub family, sophisticated and adventurous: a passport page with a stamp and gold foil
    'payment-passport'(c, d, img) {
      c.fillStyle = '#1c1534'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(220,194,135,.07)'; c.lineWidth = 2;
      for (let r = 60; r < 1500; r += 34) { c.beginPath(); c.arc(540, 130, r, 0, 7); c.stroke(); }          // guilloche rings
      c.strokeStyle = 'rgba(220,194,135,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(540, 130, 62, 0, 7); c.stroke(); // foil globe in the safe area
      c.beginPath(); c.ellipse(540, 130, 28, 62, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(478, 130); c.lineTo(602, 130); c.stroke();
      const px = 70, py = 280, pw = 940, ph = 1060;
      rr(c, px, py, pw, ph, 30); c.fillStyle = '#fbf7ec'; c.fill();
      rr(c, px + 16, py + 16, pw - 32, ph - 32, 20); c.lineWidth = 2; c.strokeStyle = 'rgba(184,150,74,.6)'; c.stroke();
      c.font = '700 26px "JetBrains Mono", monospace'; c.fillStyle = '#b8964a'; spaced(c, 'PAYMENT PASSPORT', px + 56, py + 82, 5);
      brand(c, px + pw - 56, py + 72, '#1c1534', '#6a00b8', '#fbf7ec', '#5a665f');
      cover(c, img, px + 56, py + 118, pw - 112, 380, 18, 0.5);
      c.font = 'italic 500 46px Fraunces, Georgia, serif'; c.fillStyle = '#1c1534'; c.fillText(d.lead, px + 56, py + 572);
      c.font = '700 24px "JetBrains Mono", monospace'; c.fillStyle = '#b8964a'; spaced(c, 'SCORE', px + 56, py + 624, 4);
      fit(c, d.score, '600 {s}px Fraunces, Georgia, serif', 150, 96, 560); c.fillStyle = '#6a00b8'; c.fillText(d.score, px + 50, py + 752);
      c.font = '700 24px "JetBrains Mono", monospace'; c.fillStyle = '#b8964a'; spaced(c, 'TITLE', px + 56, py + 808, 4);
      c.font = '600 44px "Instrument Sans", Inter, sans-serif'; c.fillStyle = '#1c1534'; c.fillText(d.rank, px + 56, py + 860);
      // the stamp
      c.save(); c.translate(px + pw - 190, py + 700); c.rotate(-0.2); c.strokeStyle = d.isBest ? '#c0603e' : '#6a00b8'; c.fillStyle = c.strokeStyle;
      c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 130, 0, 7); c.stroke(); c.lineWidth = 2; c.setLineDash([6, 8]); c.beginPath(); c.arc(0, 0, 112, 0, 7); c.stroke(); c.setLineDash([]);
      // New best, the previous best, or (no best to show, e.g. the whole passport) an entry stamp dated today.
      const entry = !d.isBest && !d.best, today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }).toUpperCase();
      c.textAlign = 'center'; c.font = '700 22px "JetBrains Mono", monospace'; spaced(c, d.isBest ? 'NEW PERSONAL' : entry ? 'ENTRY' : 'PERSONAL BEST', 0, -40, 3, 'center');
      c.font = '600 54px Fraunces, Georgia, serif'; c.fillText(d.isBest ? 'BEST' : entry ? today : d.best, 0, 22);
      c.font = '700 20px "JetBrains Mono", monospace'; spaced(c, 'PUTIK.AI', 0, 62, 4, 'center'); c.restore(); c.textAlign = 'left';
      c.strokeStyle = 'rgba(184,150,74,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(px + 56, py + 906); c.lineTo(px + pw - 56, py + 906); c.stroke();
      const cw = (pw - 112) / 3;
      d.metrics.forEach((m, i) => { const x = px + 56 + i * cw;
        c.font = '700 20px "JetBrains Mono", monospace'; c.fillStyle = '#b8964a'; spaced(c, m[1].toUpperCase(), x, py + 950, 2);
        c.font = '600 64px Fraunces, Georgia, serif'; c.fillStyle = '#1c1534'; c.fillText(m[0], x, py + 1020); });
      const lines = ['How well do you know', 'the world of payments?'];
      c.font = 'italic 500 52px Fraunces, Georgia, serif'; c.fillStyle = '#f4eedf'; c.fillText(lines[0], 80, 1410); c.fillText(lines[1], 80, 1470);
      dock(c, d, '#dcc287', '#1c1534');
    },
  };

  // The card fonts, loaded once on first use (each game page only loads the weights it needs).
  const FONTS = 'https://fonts.googleapis.com/css2?family=Lexend:wght@500;600;700&family=Inter:wght@600;700;800&family=Sora:wght@600;700;800;900&family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,500&family=Instrument+Sans:wght@600&family=JetBrains+Mono:wght@500;700&display=swap';
  let sheet = null;
  function fontSheet() {
    if (!sheet) sheet = new Promise(res => {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS;
      l.onload = res; l.onerror = res; setTimeout(res, 4000); document.head.appendChild(l);
    });
    return sheet;
  }
  async function ready(gameId) { // fonts must be loaded before drawing, or the PNG falls back to system fonts
    if (!document.fonts) return;
    await fontSheet();
    await Promise.all((GAMES[gameId].fonts || []).map(f => document.fonts.load(f).catch(() => null)));
  }
  async function render(canvas, gameId, d, img) {
    await ready(gameId);
    canvas.width = W; canvas.height = H;
    const c = canvas.getContext('2d'); c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    LAYOUTS[gameId](c, d, img);
    return canvas;
  }
  function overlay(c) { // review aid only, never exported: Instagram's header, reply bar and the sticker band
    c.save(); c.fillStyle = 'rgba(255,40,80,.18)'; c.fillRect(0, 0, W, SAFE.top); c.fillRect(0, SAFE.bottom, W, H - SAFE.bottom);
    c.setLineDash([16, 12]); c.strokeStyle = 'rgba(0,200,255,.9)'; c.lineWidth = 4; rr(c, 240, STICKER.y + 20, 600, STICKER.h - 40, 40); c.stroke(); c.setLineDash([]);
    c.fillStyle = 'rgba(0,200,255,.95)'; c.font = '700 30px Inter, sans-serif'; c.textAlign = 'center'; c.fillText('Space for the Link sticker', 540, STICKER.y + STICKER.h / 2 + 10);
    c.fillStyle = 'rgba(255,255,255,.9)'; c.fillText('Instagram header', 540, 140); c.fillText('Instagram reply bar', 540, 1800); c.restore();
  }
  function toBlob(canvas) { return new Promise((res, rej) => canvas.toBlob(b => b ? res(b) : rej(new Error('PNG export failed')), 'image/png')); }

  root.PutikStory = { W, H, SAFE, STICKER, GAMES, card, render, overlay, toBlob, ready };
})(window);
