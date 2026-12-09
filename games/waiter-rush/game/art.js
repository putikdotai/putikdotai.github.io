/* Waiter Rush — everything drawn on the canvas. Original vector art: no images, no emoji.
   Logical space is 400 x 640; the UI scales it to the stage. */
(function (root) {
  'use strict';

  const C = {
    cream: '#f6ecd9', cream2: '#efe0c4', caramel: '#c98a4b', caramelD: '#a86f37', terracotta: '#c8623f',
    sage: '#9bb08a', sageD: '#7a9269', forest: '#3d1a4e', forest2: '#2c1139', gold: '#f2c46b', ink: '#2c2a26',
    wood: '#d8b287', wood2: '#cfa679', woodD: '#b98d5f', wall: '#e9d7b8', tile: '#f3e8d4', steel: '#c9c3b8', red: '#d2523c', white: '#fffaf0'
  };
  // Chrome colours come from the game's CSS tokens (qlub family), set by the UI at mount.
  function useTokens(get) {
    const map = { forest: '--art-chrome', forest2: '--art-chrome2' };
    for (const k in map) { const v = get(map[k]); if (v) C[k] = v; }
  }
  const TABLE_COLORS = ['#c8623f', '#6f9a5c', '#d9a23a', '#4f86a8', '#9a5c8f', '#3f9488'];
  const SKIN = ['#f4d3b5', '#e8b98f', '#d19a6c', '#b27a4e', '#8d5a36', '#6b4226'];
  const HAIR = ['#2b1d16', '#4a2f1f', '#7a4b2a', '#c9923f', '#8f8a86', '#a33d2a', '#1d1d24'];
  const SHIRT = ['#c8623f', '#7a9269', '#4f86a8', '#d9a23a', '#9a5c8f', '#3f9488', '#e6dccb', '#5b6b7a'];

  const TAU = Math.PI * 2;
  function rr(x, y, w, h, r) { return [x, y, w, h, r]; }
  function round(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function circle(ctx, x, y, r, fill, stroke, lw) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
  }
  function ellipse(ctx, x, y, rx, ry, fill, stroke, lw) {
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1.5; ctx.stroke(); }
  }

  /* ---------- static room: drawn once to an offscreen canvas ---------- */
  let roomCache = null, roomScale = 0;
  function room(scale) {
    if (roomCache && roomScale === scale) return roomCache;
    const cv = (typeof OffscreenCanvas !== 'undefined') ? new OffscreenCanvas(400 * scale, 640 * scale) : Object.assign(document.createElement('canvas'), { width: 400 * scale, height: 640 * scale });
    const ctx = cv.getContext('2d');
    ctx.scale(scale, scale);
    // wooden floor
    ctx.fillStyle = C.wood; ctx.fillRect(0, 0, 400, 640);
    for (let y = 150, i = 0; y < 640; y += 22, i++) {
      ctx.fillStyle = i % 2 ? C.wood : C.wood2; ctx.fillRect(0, y, 400, 22);
      ctx.fillStyle = 'rgba(120,80,40,.18)'; ctx.fillRect(0, y, 400, 1);
      for (let x = (i * 57) % 110 - 20; x < 400; x += 110) ctx.fillRect(x, y, 1, 22);
    }
    // aisle runner
    const g = ctx.createLinearGradient(170, 0, 230, 0);
    g.addColorStop(0, '#b8573a'); g.addColorStop(0.5, '#c8623f'); g.addColorStop(1, '#b8573a');
    ctx.fillStyle = g; round(ctx, 176, 160, 48, 400, 6); ctx.fill();
    ctx.strokeStyle = 'rgba(246,236,217,.5)'; ctx.setLineDash([4, 5]); ctx.lineWidth = 1.2; round(ctx, 181, 165, 38, 390, 4); ctx.stroke(); ctx.setLineDash([]);
    // side walls with windows of soft golden light
    for (const x of [0, 392]) { ctx.fillStyle = C.cream2; ctx.fillRect(x, 150, 8, 470); }
    for (const y of [210, 330, 450]) {
      for (const [x, dir] of [[0, 1], [400, -1]]) {
        const lg = ctx.createRadialGradient(x, y, 4, x, y, 90);
        lg.addColorStop(0, 'rgba(255,214,130,.34)'); lg.addColorStop(1, 'rgba(255,214,130,0)');
        ctx.fillStyle = lg; ctx.fillRect(x - 90, y - 90, 180, 180);
        ctx.fillStyle = '#fbe6b2'; ctx.fillRect(dir > 0 ? 0 : 394, y - 26, 6, 52);
      }
    }
    // kitchen back wall with tiles
    ctx.fillStyle = C.forest; ctx.fillRect(0, 0, 400, 150);
    ctx.fillStyle = C.tile; ctx.fillRect(0, 56, 400, 56);
    ctx.strokeStyle = 'rgba(160,140,110,.35)'; ctx.lineWidth = 1;
    for (let y = 56; y <= 112; y += 14) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(400, y); ctx.stroke(); }
    for (let y = 56, r = 0; y < 112; y += 14, r++) for (let x = (r % 2) * 14; x < 400; x += 28) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 14); ctx.stroke(); }
    // stove
    ctx.fillStyle = '#3a3a3a'; round(ctx, 22, 90, 120, 16, 4); ctx.fill(); round(ctx, 258, 90, 120, 16, 4); ctx.fill();
    // pass counter
    ctx.fillStyle = C.caramelD; ctx.fillRect(0, 112, 400, 26);
    ctx.fillStyle = C.caramel; ctx.fillRect(0, 112, 400, 18);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, 112, 400, 2);
    ctx.fillStyle = C.forest2; ctx.fillRect(0, 138, 400, 12);
    // heat lamps
    for (let i = 0; i < 6; i++) {
      const x = 95 + i * 42;
      const lg = ctx.createRadialGradient(x, 120, 2, x, 120, 26);
      lg.addColorStop(0, 'rgba(255,190,90,.35)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = lg; ctx.fillRect(x - 26, 94, 52, 44);
    }
    // bottom: entrance, waiting bench
    ctx.fillStyle = C.cream2; ctx.fillRect(0, 620, 400, 20);
    ctx.fillStyle = C.forest; round(ctx, 14, 548, 52, 76, 6); ctx.fill();
    const dg = ctx.createLinearGradient(0, 556, 0, 620); dg.addColorStop(0, '#ffe2a6'); dg.addColorStop(1, '#f2c46b');
    ctx.fillStyle = dg; round(ctx, 20, 556, 40, 66, 4); ctx.fill();
    ctx.fillStyle = 'rgba(255,214,130,.25)'; ctx.beginPath(); ctx.moveTo(20, 620); ctx.lineTo(60, 620); ctx.lineTo(96, 640); ctx.lineTo(0, 640); ctx.fill();
    ctx.fillStyle = C.forest; ctx.font = '700 9px Inter, system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('WELCOME', 40, 544);
    ctx.fillStyle = C.caramelD; round(ctx, 140, 610, 170, 10, 4); ctx.fill();
    // plants
    for (const [x, y, s] of [[24, 170, 1], [376, 170, 1], [372, 580, 0.9]]) plant(ctx, x, y, s);
    roomCache = cv; roomScale = scale;
    return cv;
  }
  function plant(ctx, x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.fillStyle = C.terracotta; round(ctx, -10, 6, 20, 16, 3); ctx.fill();
    ctx.fillStyle = '#a9502f'; ctx.fillRect(-11, 4, 22, 5);
    for (const [a, l, c] of [[-2.2, 18, C.sageD], [-1.6, 22, C.sage], [-1.0, 18, C.sageD], [-2.7, 14, C.sage], [-0.5, 14, C.sage]]) {
      ctx.save(); ctx.rotate(a + Math.PI / 2); ellipse(ctx, 0, -l / 2, 5, l / 2, c); ctx.restore();
    }
    ctx.restore();
  }

  /* ---------- food ---------- */
  function dish(ctx, kind, x, y, s) {
    s = s || 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const drink = kind === 'coffee' || kind === 'juice' || kind === 'lemonade';
    if (!drink) { ellipse(ctx, 0, 3, 12, 5, 'rgba(0,0,0,.15)'); ellipse(ctx, 0, 1, 12, 5.5, C.white, '#d8cdb8', 1); }
    switch (kind) {
      case 'burger':
        ellipse(ctx, 0, -1, 8, 3, '#d99a4e'); ctx.fillStyle = '#7a3e1f'; ctx.fillRect(-8, -4, 16, 3);
        ctx.fillStyle = '#7fae55'; ctx.fillRect(-9, -5, 18, 1.6);
        ctx.beginPath(); ctx.ellipse(0, -6, 8, 5, 0, Math.PI, 0); ctx.fillStyle = '#e0a453'; ctx.fill();
        ctx.fillStyle = '#fff3d6'; for (const sx of [-3, 0, 3]) ctx.fillRect(sx, -9, 1, 1);
        break;
      case 'pizza':
        ellipse(ctx, 0, 0, 10, 4.5, '#e9b25d'); ellipse(ctx, 0, -0.4, 8.5, 3.6, '#d0533a');
        ellipse(ctx, 0, -0.4, 7.5, 3, '#f3d78e');
        for (const [px, py] of [[-4, -1], [3, 0], [0, 1.4], [4, -1.8]]) ellipse(ctx, px, py, 1.4, 0.8, '#b83a2a');
        break;
      case 'pasta':
        ellipse(ctx, 0, -1, 8, 4, '#f0cf7a');
        ctx.strokeStyle = '#dcb35a'; ctx.lineWidth = 0.8;
        for (let i = -6; i <= 6; i += 2.5) { ctx.beginPath(); ctx.arc(i, -1, 2.4, 0, Math.PI); ctx.stroke(); }
        ellipse(ctx, 0, -2.5, 4, 2, '#c8452f'); circle(ctx, 1, -3.6, 0.9, '#7fae55');
        break;
      case 'salad':
        for (const [px, py, c] of [[-4, -2, '#7fae55'], [3, -2, '#9bc46b'], [0, -4, '#6c9b47'], [-1, 0, '#9bc46b'], [4, 0, '#7fae55']]) ellipse(ctx, px, py, 3.6, 2.4, c);
        circle(ctx, -3, -3, 1.4, '#d8513a'); circle(ctx, 3, -1, 1.4, '#d8513a'); circle(ctx, 0, -1.5, 1, '#f3e2a0');
        break;
      case 'steak':
        ellipse(ctx, -1, -1, 7, 3.6, '#7a3a22'); ellipse(ctx, -1, -1.6, 6, 2.8, '#97492b');
        ctx.strokeStyle = '#5a2816'; ctx.lineWidth = 0.7; for (const sx of [-4, -1, 2]) { ctx.beginPath(); ctx.moveTo(sx, -3); ctx.lineTo(sx + 2, 0); ctx.stroke(); }
        ellipse(ctx, 7, 0, 2.5, 1.6, '#7fae55');
        break;
      case 'fries':
        ctx.fillStyle = '#d8513a'; round(ctx, -5, -6, 10, 9, 2); ctx.fill();
        ctx.fillStyle = '#f2c46b'; for (const fx of [-4, -2, 0, 2, 3.5]) ctx.fillRect(fx, -11 + (fx % 2), 1.6, 7);
        ctx.fillStyle = '#fff3d6'; ctx.fillRect(-5, -2, 10, 1);
        break;
      case 'cake':
        ctx.fillStyle = '#f6e3c6'; ctx.fillRect(-6, -7, 12, 7); ctx.fillStyle = '#e48aa0'; ctx.fillRect(-6, -8, 12, 2.4); ctx.fillRect(-6, -3.6, 12, 1.2);
        ctx.fillStyle = '#f2c46b'; ctx.fillRect(-0.6, -12, 1.2, 4); circle(ctx, 0, -12.6, 1.3, '#ff9b3d');
        break;
      case 'icecream':
        ctx.fillStyle = '#e6dccb'; round(ctx, -5, -3, 10, 4, 2); ctx.fill();
        circle(ctx, -2.5, -5, 3.4, '#f6d7e0'); circle(ctx, 2.5, -5, 3.4, '#fff3d6'); circle(ctx, 0, -8, 3.4, '#a46a4a'); circle(ctx, 0.5, -11.5, 1.2, '#c8452f');
        break;
      case 'coffee':
        ellipse(ctx, 0, 3, 8, 3, C.white, '#d8cdb8', 1);
        ctx.fillStyle = C.white; round(ctx, -5, -6, 10, 9, 2); ctx.fill(); ctx.strokeStyle = '#d8cdb8'; ctx.stroke();
        ellipse(ctx, 0, -6, 5, 1.6, '#6b3f22'); ctx.beginPath(); ctx.arc(6, -2, 2.4, -1.2, 1.2); ctx.strokeStyle = C.white; ctx.lineWidth = 1.6; ctx.stroke();
        break;
      case 'juice': case 'lemonade':
        ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.moveTo(-5, -10); ctx.lineTo(5, -10); ctx.lineTo(4, 4); ctx.lineTo(-4, 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = kind === 'juice' ? '#f09a35' : '#f3df6b'; ctx.beginPath(); ctx.moveTo(-4.4, -6); ctx.lineTo(4.4, -6); ctx.lineTo(3.6, 3.4); ctx.lineTo(-3.6, 3.4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#c8623f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(1, -6); ctx.lineTo(4, -13); ctx.stroke();
        if (kind === 'lemonade') circle(ctx, -4.5, -8, 2.2, '#f3df6b', '#d9b43a', 0.8);
        break;
    }
    ctx.restore();
  }
  function tag(ctx, tableId, x, y, s) {
    s = s || 1;
    const c = TABLE_COLORS[(tableId - 1) % 6];
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    circle(ctx, 0, 0, 6.5, c, C.white, 1.5);
    ctx.fillStyle = C.white; ctx.font = '800 8px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(tableId), 0, 0.5);
    ctx.restore();
  }

  /* ---------- icons for status bubbles ---------- */
  function icon(ctx, kind, x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = 1.6; ctx.strokeStyle = C.ink; ctx.fillStyle = C.ink; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (kind) {
      case 'order': // notepad and pencil
        ctx.fillStyle = C.white; round(ctx, -6, -7, 12, 14, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = C.terracotta; ctx.fillRect(-6, -8, 12, 3);
        ctx.beginPath(); for (const ly of [-1, 2, 5]) { ctx.moveTo(-3, ly); ctx.lineTo(3, ly); } ctx.stroke();
        break;
      case 'food': // cloche
        ctx.beginPath(); ctx.arc(0, 3, 8, Math.PI, 0); ctx.closePath(); ctx.fillStyle = C.steel; ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-10, 3.5); ctx.lineTo(10, 3.5); ctx.stroke(); circle(ctx, 0, -6, 1.6, C.ink);
        break;
      case 'water':
        ctx.fillStyle = '#cfe6f2'; ctx.beginPath(); ctx.moveTo(-5, -7); ctx.lineTo(5, -7); ctx.lineTo(4, 7); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#6fb3d6'; ctx.fillRect(-4, 0, 8, 6);
        break;
      case 'cutlery':
        ctx.beginPath(); ctx.moveTo(-4, -8); ctx.lineTo(-4, 8); ctx.moveTo(-6, -8); ctx.lineTo(-6, -3); ctx.moveTo(-2, -8); ctx.lineTo(-2, -3); ctx.moveTo(-6, -3); ctx.lineTo(-2, -3); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(4, -8); ctx.quadraticCurveTo(8, -4, 4, 0); ctx.lineTo(4, 8); ctx.stroke();
        break;
      case 'drink': dish(ctx, 'juice', 0, 2, 0.9); break;
      case 'dessert': dish(ctx, 'icecream', 0, 4, 0.9); break;
      case 'cake': dish(ctx, 'cake', 0, 5, 0.9); break;
      case 'bill': // receipt
        ctx.fillStyle = C.white; ctx.beginPath(); ctx.moveTo(-6, -8); ctx.lineTo(6, -8); ctx.lineTo(6, 8);
        for (let i = 0; i < 4; i++) { ctx.lineTo(6 - i * 3 - 1.5, 6); ctx.lineTo(6 - i * 3 - 3, 8); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); for (const ly of [-4, -1, 2]) { ctx.moveTo(-3, ly); ctx.lineTo(3, ly); } ctx.stroke();
        break;
      case 'split':
        ctx.translate(-3, 0); icon(ctx, 'bill', 0, 0); ctx.translate(6, 2); icon(ctx, 'bill', 0, 0);
        break;
      case 'qr': // phone with a QR pattern
        ctx.fillStyle = C.forest; round(ctx, -6, -9, 12, 18, 2.5); ctx.fill();
        ctx.fillStyle = C.white; ctx.fillRect(-4, -6, 8, 8);
        ctx.fillStyle = C.forest; for (const [qx, qy] of [[-4, -6], [1, -6], [-4, -1], [0, -2], [2, 0], [-1, 0]]) ctx.fillRect(qx, qy, 2.4, 2.4);
        circle(ctx, 0, 5.5, 1, C.white);
        break;
      case 'clean': // sparkle and cloth
        for (const [sx, sy, r] of [[-3, -2, 6], [5, -6, 3.4], [4, 5, 2.6]]) {
          ctx.beginPath(); ctx.moveTo(sx, sy - r); ctx.quadraticCurveTo(sx, sy, sx + r, sy); ctx.quadraticCurveTo(sx, sy, sx, sy + r); ctx.quadraticCurveTo(sx, sy, sx - r, sy); ctx.quadraticCurveTo(sx, sy, sx, sy - r);
          ctx.fillStyle = C.gold; ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
        }
        break;
      case 'menu':
        ctx.fillStyle = C.forest; round(ctx, -6, -8, 12, 16, 2); ctx.fill();
        ctx.strokeStyle = C.gold; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-3, -3); ctx.lineTo(3, -3); ctx.moveTo(-3, 0); ctx.lineTo(3, 0); ctx.moveTo(-3, 3); ctx.lineTo(1, 3); ctx.stroke();
        break;
    }
    ctx.restore();
  }

  // a speech bubble with a patience ring
  function bubble(ctx, x, y, kind, frac, opts) {
    opts = opts || {};
    const r = 15;
    ctx.save();
    if (opts.pulse) { const k = 1 + opts.pulse; ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y); }
    ctx.fillStyle = 'rgba(0,0,0,.18)'; circle(ctx, x, y + 2, r + 3, 'rgba(0,0,0,.16)');
    circle(ctx, x, y, r + 3, C.white);
    ctx.beginPath(); ctx.moveTo(x - 5, y + r); ctx.lineTo(x, y + r + 8); ctx.lineTo(x + 5, y + r); ctx.fillStyle = C.white; ctx.fill();
    if (frac != null) {
      const col = frac > 0.55 ? '#5f9a4c' : frac > 0.28 ? '#e0a12f' : C.red;
      ctx.beginPath(); ctx.arc(x, y, r + 0.5, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, frac));
      ctx.strokeStyle = col; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.stroke();
    }
    if (opts.ok) { ctx.beginPath(); ctx.arc(x, y, r + 0.5, 0, TAU); ctx.strokeStyle = 'rgba(95,154,76,.5)'; ctx.lineWidth = 3; ctx.stroke(); }
    icon(ctx, kind, x, y);
    if (opts.ready) { circle(ctx, x + 12, y - 12, 5, C.gold, C.white, 1.5); }
    ctx.restore();
  }

  /* ---------- people ---------- */
  function lookOf(seed) {
    return { skin: SKIN[seed % 6], hair: HAIR[(seed >> 3) % 7], style: (seed >> 6) % 4, shirt: SHIRT[(seed >> 2) % 8] };
  }
  // mood: 0 happy, 1 content, 2 worried, 3 cross, 4 eating, 5 delighted
  function face(ctx, x, y, r, look, mood, t, extra) {
    extra = extra || {};
    // hair behind
    if (look.style === 1) ellipse(ctx, x, y + 2, r + 2, r + 3, look.hair);
    circle(ctx, x, y, r, look.skin);
    // hair on top
    ctx.fillStyle = look.hair;
    ctx.beginPath();
    if (look.style === 0) { ctx.arc(x, y - 1, r, Math.PI * 1.05, Math.PI * 1.95); ctx.closePath(); ctx.fill(); }
    else if (look.style === 1) { ctx.arc(x, y - 1, r + 0.5, Math.PI, 0); ctx.closePath(); ctx.fill(); }
    else if (look.style === 2) { ctx.arc(x, y - 2, r, Math.PI * 1.1, Math.PI * 1.9); ctx.closePath(); ctx.fill(); circle(ctx, x, y - r - 1, r * 0.45, look.hair); }
    else { ctx.arc(x - 1, y - 1, r, Math.PI * 1.0, Math.PI * 1.75); ctx.closePath(); ctx.fill(); }
    // eyes
    const blink = Math.sin(t * 0.0021 + x) > 0.985;
    ctx.fillStyle = C.ink; ctx.strokeStyle = C.ink; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    const ey = y + 0.5, ex = r * 0.38;
    if (mood === 5 || mood === 0) {
      ctx.beginPath(); ctx.arc(x - ex, ey + 0.6, 1.4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + ex, ey + 0.6, 1.4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else if (blink) {
      ctx.beginPath(); ctx.moveTo(x - ex - 1.2, ey); ctx.lineTo(x - ex + 1.2, ey); ctx.moveTo(x + ex - 1.2, ey); ctx.lineTo(x + ex + 1.2, ey); ctx.stroke();
    } else { circle(ctx, x - ex, ey, 1.2, C.ink); circle(ctx, x + ex, ey, 1.2, C.ink); }
    if (mood === 3) { ctx.beginPath(); ctx.moveTo(x - ex - 2, ey - 3.2); ctx.lineTo(x - ex + 1.5, ey - 2); ctx.moveTo(x + ex + 2, ey - 3.2); ctx.lineTo(x + ex - 1.5, ey - 2); ctx.stroke(); }
    if (mood === 2) { ctx.beginPath(); ctx.moveTo(x - ex - 1.6, ey - 2.2); ctx.lineTo(x - ex + 1.4, ey - 3); ctx.moveTo(x + ex + 1.6, ey - 2.2); ctx.lineTo(x + ex - 1.4, ey - 3); ctx.stroke(); }
    // cheeks
    if (mood === 0 || mood === 5 || mood === 4) { circle(ctx, x - r * 0.6, y + 3, 1.6, 'rgba(230,110,90,.35)'); circle(ctx, x + r * 0.6, y + 3, 1.6, 'rgba(230,110,90,.35)'); }
    // mouth
    const my = y + r * 0.45;
    ctx.beginPath();
    if (mood === 5) { ctx.arc(x, my - 1, 2.6, 0, Math.PI); ctx.fillStyle = '#7a2e22'; ctx.fill(); }
    else if (mood === 0) { ctx.arc(x, my - 1, 2.2, 0.15, Math.PI - 0.15); ctx.stroke(); }
    else if (mood === 1) { ctx.moveTo(x - 1.8, my); ctx.lineTo(x + 1.8, my); ctx.stroke(); }
    else if (mood === 2) { ctx.moveTo(x - 2, my + 0.6); ctx.quadraticCurveTo(x, my - 1, x + 2, my + 0.6); ctx.stroke(); }
    else if (mood === 3) { ctx.arc(x, my + 2, 2.2, Math.PI + 0.3, -0.3); ctx.stroke(); }
    else if (mood === 4) { const o = Math.abs(Math.sin(t * 0.012 + x)) * 1.4 + 0.4; ellipse(ctx, x, my, 1.6, o, '#7a2e22'); }
    if (mood === 3 && Math.sin(t * 0.01 + x) > 0) { ctx.fillStyle = 'rgba(210,82,60,.7)'; ctx.font = '700 7px Inter, sans-serif'; ctx.fillText('#', x + r - 1, y - r + 1); }
    if (extra.hat) { // birthday hat
      ctx.fillStyle = extra.hat; ctx.beginPath(); ctx.moveTo(x - 4.5, y - r + 2); ctx.lineTo(x + 4.5, y - r + 2); ctx.lineTo(x + 1, y - r - 9); ctx.closePath(); ctx.fill();
      circle(ctx, x + 1, y - r - 9, 1.6, C.gold);
    }
    if (extra.shades) { ctx.fillStyle = C.ink; round(ctx, x - r * 0.75, ey - 1.8, r * 0.6, 3.2, 1.2); ctx.fill(); round(ctx, x + r * 0.15, ey - 1.8, r * 0.6, 3.2, 1.2); ctx.fill(); ctx.fillRect(x - 1, ey - 1, 2, 1); }
  }
  function diner(ctx, x, y, seed, mood, t, party, small, hold) {
    const look = lookOf(seed);
    const r = small ? 7.5 : 9.5;
    const bob = mood === 4 ? Math.sin(t * 0.008 + seed) * 0.6 : 0;
    // shoulders
    ctx.fillStyle = look.shirt;
    ctx.beginPath(); ctx.ellipse(x, y + r + 6, r + 3, r * 0.8, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - r - 3, y + r + 6, (r + 3) * 2, 6);
    if (party.type === 'business' && !small) { ctx.fillStyle = C.forest; ctx.beginPath(); ctx.moveTo(x - 1.4, y + r + 1); ctx.lineTo(x + 1.4, y + r + 1); ctx.lineTo(x + 1.8, y + r + 9); ctx.lineTo(x, y + r + 11); ctx.lineTo(x - 1.8, y + r + 9); ctx.closePath(); ctx.fill(); }
    if (party.type === 'vip' && !small) { circle(ctx, x - r + 1, y + r + 5, 2.4, C.gold, C.caramelD, 1); }
    const extra = {};
    if (party.type === 'birthday') extra.hat = SHIRT[(seed >> 4) % 6];
    if (party.type === 'vip' && seed % 2) extra.shades = true;
    face(ctx, x, y + bob, r, look, mood, t, extra);
    if (hold === 'qr') { // phone in hand
      ctx.fillStyle = C.forest; round(ctx, x + r - 2, y + 4, 6, 9, 1.5); ctx.fill();
      ctx.fillStyle = Math.sin(t * 0.02) > 0 ? '#9be08a' : C.white; ctx.fillRect(x + r - 1, y + 5.5, 4, 4);
    }
  }

  function waiter(ctx, w, t, opts) {
    opts = opts || {};
    const x = w.x, y = w.y;
    const walk = w.moving && !opts.still ? Math.sin(t * 0.022) : 0;
    ctx.save();
    ellipse(ctx, x, y + 16, 12, 4, 'rgba(0,0,0,.18)');
    // legs
    ctx.strokeStyle = '#2c2a26'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 3, y + 6); ctx.lineTo(x - 3 + walk * 2.4, y + 15); ctx.moveTo(x + 3, y + 6); ctx.lineTo(x + 3 - walk * 2.4, y + 15); ctx.stroke();
    // body: white shirt, forest waistcoat, cream apron
    ctx.fillStyle = C.white; round(ctx, -0 + x - 9, y - 12, 18, 20, 7); ctx.fill();
    ctx.fillStyle = C.forest; ctx.beginPath(); ctx.moveTo(x - 9, y - 6); ctx.lineTo(x - 2, y - 12); ctx.lineTo(x - 2, y + 4); ctx.lineTo(x - 9, y + 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + 9, y - 6); ctx.lineTo(x + 2, y - 12); ctx.lineTo(x + 2, y + 4); ctx.lineTo(x + 9, y + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.cream; round(ctx, x - 8, y, 16, 10, 2); ctx.fill();
    ctx.fillStyle = C.terracotta; ctx.fillRect(x - 9, y - 1, 18, 2);
    // bow tie
    ctx.fillStyle = C.terracotta; ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x - 3.5, y - 13); ctx.lineTo(x - 3.5, y - 9); ctx.closePath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + 3.5, y - 13); ctx.lineTo(x + 3.5, y - 9); ctx.closePath(); ctx.fill();
    // head
    const look = { skin: '#e8b98f', hair: '#3a2418', style: 0 };
    face(ctx, x, y - 22, 9.5, look, opts.mood == null ? 0 : opts.mood, t);
    // arm and tray
    const carry = w.carry || [];
    ctx.strokeStyle = C.white; ctx.lineWidth = 3.6;
    if (carry.length || opts.tray) {
      // the tray is held out to the side so the face stays visible
      const two = carry.length > 1, tx = x + (two ? 24 : 19);
      ctx.beginPath(); ctx.moveTo(x + 8, y - 6); ctx.lineTo(x + 15, y - 6); ctx.stroke();
      ellipse(ctx, tx, y - 6, two ? 15 : 10, 3, '#b8b2a6');
      carry.forEach((d, i) => {
        const dx = two ? tx - 7 + i * 14 : tx;
        dish(ctx, d.kind, dx, y - 10, 0.75);
        tag(ctx, d.table, dx, y - 23, 0.8);
      });
    } else {
      ctx.beginPath(); ctx.moveTo(x + 8, y - 8); ctx.lineTo(x + 11, y + 2); ctx.stroke();
      // notepad on the hip
      ctx.fillStyle = C.white; ctx.fillRect(x - 13, y - 2, 4, 6);
    }
    if (opts.action) { // action progress ring
      ctx.beginPath(); ctx.arc(x, y - 22, 14, -Math.PI / 2, -Math.PI / 2 + TAU * opts.action);
      ctx.strokeStyle = C.gold; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.stroke();
    }
    if (opts.glow) { const lg = ctx.createRadialGradient(x, y - 4, 4, x, y - 4, 30); lg.addColorStop(0, 'rgba(242,196,107,.5)'); lg.addColorStop(1, 'rgba(242,196,107,0)'); ctx.fillStyle = lg; ctx.fillRect(x - 30, y - 34, 60, 60); }
    ctx.restore();
  }

  function chef(ctx, x, y, t, busy) {
    const stir = busy ? Math.sin(t * 0.012 + x) * 3 : 0;
    ctx.fillStyle = C.white; round(ctx, x - 11, y + 6, 22, 18, 8); ctx.fill();
    face(ctx, x, y, 9, { skin: x < 200 ? '#d19a6c' : '#f4d3b5', hair: '#2b1d16', style: 3 }, busy ? 4 : 0, t);
    // toque
    ctx.fillStyle = C.white; round(ctx, x - 7, y - 18, 14, 10, 3); ctx.fill();
    circle(ctx, x - 5, y - 18, 5, C.white); circle(ctx, x + 5, y - 18, 5, C.white); circle(ctx, x, y - 21, 6, C.white);
    ctx.strokeStyle = '#8a7a66'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x + 9, y + 12); ctx.lineTo(x + 16 + stir, y + 2); ctx.stroke();
  }

  /* ---------- tables ---------- */
  const SEATS = {
    2: [[-15, -24], [15, -24]],
    4: [[-12, -28], [12, -28], [-37, -6], [37, -6]]
  };
  function moodFor(t) {
    if (!t.party) return 0;
    if (t.grumpy) return 3;
    if (t.state === 'eating') return t.request ? fracMood(t.request.patience / t.request.max) : 4;
    if (t.state === 'qrpay') return 0;
    if (t.state === 'seating' || t.state === 'seated') return 1;
    if (t.state === 'leaving') return 5;
    if (t.patienceMax) return fracMood(t.patience / t.patienceMax);
    return 1;
  }
  function fracMood(f) { return f > 0.6 ? 0 : f > 0.32 ? 1 : f > 0.14 ? 2 : 3; }

  function table(ctx, T, cfgT, t, ui) {
    const { x, y } = T;
    const big = T.seats > 2;
    const r = big ? 31 : 24;
    const seats = SEATS[T.seats];
    const fade = T.state === 'leaving' ? Math.max(0, T.timer / 1.2) : 1;
    // chairs
    ctx.save();
    if (!T.open) ctx.globalAlpha = 0.45;
    for (const [sx, sy] of seats) {
      ctx.fillStyle = C.caramelD; round(ctx, x + sx - 9, y + sy - 4, 18, 18, 5); ctx.fill();
      ctx.fillStyle = C.caramel; round(ctx, x + sx - 8, y + sy - 3, 16, 12, 4); ctx.fill();
    }
    // diners
    if (T.party) {
      ctx.globalAlpha = fade;
      const p = T.party, mood = moodFor(T);
      for (let i = 0; i < Math.min(p.size, seats.length); i++) {
        const [sx, sy] = seats[i];
        const lift = T.state === 'seating' ? (1 - Math.max(0, T.timer) / 1.1) : 1;
        const kid = p.type === 'family' && i >= 2;
        diner(ctx, x + sx, y + sy - 8 + (1 - lift) * 14 + (T.state === 'leaving' ? (1 - fade) * 10 : 0), p.look[i], mood, t, p, kid, T.state === 'qrpay' && i === 0 ? 'qr' : null);
      }
      ctx.globalAlpha = 1;
    }
    // table top: rounded wood with a cream cloth
    ellipse(ctx, x, y + 8, r + 2, r * 0.5 + 2, 'rgba(0,0,0,.16)');
    ctx.fillStyle = C.woodD; ctx.beginPath(); ctx.ellipse(x, y + 4, r, r * 0.55, 0, 0, Math.PI); ctx.fill(); ctx.fillRect(x - r, y, r * 2, 4);
    ellipse(ctx, x, y, r, r * 0.55, C.cream, C.cream2, 1.5);
    ellipse(ctx, x, y, r * 0.7, r * 0.38, null, 'rgba(201,138,75,.35)', 1);
    if (T.flash > 0) ellipse(ctx, x, y, r + 3, r * 0.55 + 3, null, `rgba(210,82,60,${Math.min(1, T.flash)})`, 3);
    // what's on the table
    const tc = TABLE_COLORS[(T.id - 1) % 6];
    if (T.state === 'eating' || (T.state === 'food' && T.party.served)) {
      const n = T.state === 'eating' ? T.party.dishes.length : T.party.served;
      for (let i = 0; i < n; i++) dish(ctx, T.party.dishes[i], x + (n > 1 ? (i ? 9 : -9) : 0), y - 1, 0.8);
    } else if (T.state === 'dirty') {
      ellipse(ctx, x - 8, y, 8, 3.5, C.white, '#d8cdb8', 1); ellipse(ctx, x - 8, y, 4, 1.6, 'rgba(150,90,50,.35)');
      ellipse(ctx, x + 9, y + 1, 7, 3, C.white, '#d8cdb8', 1);
      for (const [cx, cy] of [[2, -5], [-2, 4], [14, -4]]) circle(ctx, x + cx, y + cy, 1, 'rgba(150,90,50,.5)');
    } else if (T.state === 'bill' || T.state === 'qrpay') {
      ctx.fillStyle = C.forest; round(ctx, x - 6, y - 3, 12, 7, 1.5); ctx.fill();
    } else if (T.open) {
      // place settings and a candle
      circle(ctx, x, y - 1, 2.2, C.gold); const fl = 1 + Math.sin(t * 0.015 + x) * 0.15;
      ellipse(ctx, x, y - 4.5, 1.2 * fl, 2.2 * fl, '#ffb347');
    }
    // table number marker
    ctx.save(); ctx.translate(x, y + r * 0.55 + 7);
    circle(ctx, 0, 0, 7, T.open ? tc : '#9a8e7c', C.white, 1.6);
    ctx.fillStyle = C.white; ctx.font = '800 8.5px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(T.id), 0, 0.5);
    ctx.restore();
    if (!T.open) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = C.forest; round(ctx, x - 26, y - 8, 52, 15, 7); ctx.fill();
      ctx.fillStyle = C.cream; ctx.font = '700 8px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('OPENS ' + Math.max(0, Math.ceil(cfgT.opensAt - ui.sec)) + 's', x, y);
    }
    ctx.restore();
    // party label for special guests
    if (T.party && T.party.type !== 'regular' && (T.state === 'seating' || T.state === 'seated' || T.state === 'order') && ui.labels) {
      const L = ui.labels[T.party.type];
      ctx.font = '700 8px Inter, system-ui, sans-serif';
      const w = ctx.measureText(L).width + 10, ly = y + r * 0.55 + 7, lx = x < 200 ? x - 10 - w : x + 10;
      ctx.fillStyle = 'rgba(36,57,47,.9)'; round(ctx, lx, ly - 6, w, 12, 6); ctx.fill();
      ctx.fillStyle = C.gold; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(L, lx + w / 2, ly + 0.5);
    }
  }

  function tableBubble(ctx, T, t, ui) {
    if (!T.open) return;
    const bx = T.x, by = T.y - (T.seats > 2 ? 62 : 58);
    const pulse = f => (f < 0.28 && !ui.reduced ? Math.abs(Math.sin(t * 0.012)) * 0.08 : 0);
    switch (T.state) {
      case 'seated': bubble(ctx, bx, by, 'menu', null); break;
      case 'order': { const f = T.patience / T.patienceMax; bubble(ctx, bx, by, 'order', f, { pulse: pulse(f) }); break; }
      case 'food': { const f = T.patience / T.patienceMax; bubble(ctx, bx, by, 'food', f, { pulse: pulse(f), ready: ui.readyFor[T.party.id] }); break; }
      case 'eating': if (T.request) { const f = T.request.patience / T.request.max; const k = T.request.kind === 'dessert' ? (T.request.item === 'cake' ? 'cake' : 'dessert') : T.request.kind; bubble(ctx, bx, by, k, f, { pulse: pulse(f), ready: T.request.ticket && ui.readyIds[T.request.ticket] }); } break;
      case 'bill': { const f = T.patience / T.patienceMax; bubble(ctx, bx, by, ui.isSplit(T) ? 'split' : 'bill', f, { pulse: pulse(f) }); break; }
      case 'qrpay': bubble(ctx, bx, by, 'qr', 1 - T.timer / ui.qrSec, { ok: true }); break;
      case 'dirty': bubble(ctx, bx, by, 'clean', null, { pulse: ui.reduced ? 0 : Math.abs(Math.sin(t * 0.004)) * 0.05 }); break;
    }
  }

  /* ---------- the kitchen ---------- */
  const SLOT_X = i => 95 + i * 42;
  const COOK_X = [52, 112, 288, 348];
  function kitchen(ctx, K, t, ui) {
    const cooking = K.tickets.filter(k => k.started);
    const waiting = K.tickets.length - cooking.length;
    chef(ctx, 170, 74, t, cooking.length > 0);
    chef(ctx, 230, 74, t, cooking.length > 1);
    // pans on the stove with progress
    cooking.slice(0, 4).forEach((k, i) => {
      const x = COOK_X[i], y = 92;
      ellipse(ctx, x, y + 4, 14, 4, '#2a2a2a');
      ellipse(ctx, x, y + 2, 12, 4, '#555');
      dish(ctx, k.kind, x, y - 4, 0.7);
      const f = 1 - Math.max(0, k.left) / k.total;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; round(ctx, x - 13, y - 22, 26, 4, 2); ctx.fill();
      ctx.fillStyle = f > 0.85 ? '#9be08a' : C.gold; round(ctx, x - 13, y - 22, 26 * f, 4, 2); ctx.fill();
      tag(ctx, k.table, x + 15, y - 12, 0.7);
      if (!ui.reduced) for (let s = 0; s < 2; s++) { const ph = (t * 0.001 + s * 0.5 + i * 0.3) % 1; circle(ctx, x - 4 + s * 8, y - 8 - ph * 16, 2.5 * (1 - ph) + 0.5, `rgba(255,255,255,${0.35 * (1 - ph)})`); }
    });
    if (waiting > 0) {
      ctx.fillStyle = 'rgba(36,57,47,.92)'; round(ctx, 177, 92, 46, 14, 7); ctx.fill();
      ctx.fillStyle = C.gold; ctx.font = '700 8px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(waiting + ' QUEUED', 200, 99.5);
    }
    // dishes on the pass
    K.counter.forEach((d, i) => {
      const x = SLOT_X(i), y = 120;
      if (ui.hot && ui.hot === d.id) circle(ctx, x, y, 16, 'rgba(242,196,107,.45)');
      dish(ctx, d.kind, x, y, 1);
      tag(ctx, d.table, x + 10, y + 9, 0.9);
    });
    if (K.counter.length >= 6) {
      ctx.fillStyle = C.red; ctx.font = '700 8px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('PASS FULL', 200, 146);
    }
  }

  /* ---------- the door queue ---------- */
  function queue(ctx, Q, t) {
    Q.forEach((p, i) => {
      const cx = 160 + i * 46, cy = 596;
      const n = Math.min(p.size, 4);
      const mood = fracMood(p.doorPatience / p.doorMax);
      for (let k = n - 1; k >= 0; k--) {
        const ox = (k - (n - 1) / 2) * 9, oy = (k % 2) * 3;
        diner(ctx, cx + ox, cy - 8 + oy, p.look[k], mood, t, p, true);
      }
      // patience ring
      const f = p.doorPatience / p.doorMax;
      ctx.beginPath(); ctx.arc(cx, cy - 30, 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.max(0, f));
      ctx.strokeStyle = f > 0.55 ? '#5f9a4c' : f > 0.28 ? '#e0a12f' : C.red; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = C.ink; ctx.font = '800 7px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(p.size), cx, cy - 29.5);
    });
  }

  /* ---------- queue badges and path preview ---------- */
  function badge(ctx, x, y, n, active) {
    circle(ctx, x, y, 9, active ? C.gold : C.forest, C.white, 2);
    ctx.fillStyle = active ? C.forest : C.gold; ctx.font = '800 10px Inter, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(n), x, y + 0.5);
  }
  function path(ctx, pts, t) {
    if (pts.length < 2) return;
    ctx.save();
    ctx.setLineDash([3, 6]); ctx.lineDashOffset = -t * 0.03;
    ctx.strokeStyle = 'rgba(36,57,47,.45)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1] + 14); for (const p of pts.slice(1)) ctx.lineTo(p[0], p[1] + 14); ctx.stroke();
    ctx.restore();
  }

  /* ---------- particles and floating text ---------- */
  function floaters(ctx, list, now) {
    for (const f of list) {
      const a = (now - f.t0) / f.life;
      if (a < 0 || a > 1) continue;
      const y = f.y - a * (f.rise || 26);
      ctx.save();
      ctx.globalAlpha = a > 0.7 ? (1 - a) / 0.3 : 1;
      const s = f.big ? 1 + Math.max(0, 0.25 - a) * 1.2 : 1;
      ctx.translate(f.x, y); ctx.scale(s, s);
      ctx.font = `800 ${f.size || 12}px Sora, Inter, system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3.5; ctx.strokeStyle = f.outline || 'rgba(36,57,47,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color || C.gold; ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
  }
  function particles(ctx, list, now) {
    for (const p of list) {
      const a = (now - p.t0) / p.life;
      if (a < 0 || a > 1) continue;
      const x = p.x + p.vx * a * p.life / 1000, y = p.y + p.vy * a * p.life / 1000 + 120 * Math.pow(a * p.life / 1000, 2) * (p.g || 0);
      ctx.globalAlpha = 1 - a;
      if (p.kind === 'coin') { circle(ctx, x, y, 3.4, C.gold, C.caramelD, 1); }
      else if (p.kind === 'spark') { ctx.fillStyle = p.color || C.white; ctx.save(); ctx.translate(x, y); ctx.rotate(a * 3); ctx.fillRect(-2.5, -0.6, 5, 1.2); ctx.fillRect(-0.6, -2.5, 1.2, 5); ctx.restore(); }
      else { ctx.fillStyle = p.color; ctx.fillRect(x - 2, y - 1.5, 4, 3); }
      ctx.globalAlpha = 1;
    }
  }

  /* ---------- the whole frame ---------- */
  function frame(ctx, S, cfg, t, ui) {
    ctx.drawImage(room(ui.dpr), 0, 0, 400, 640);
    // pendant lights glow above each open table
    for (const T of S.tables) {
      if (!T.open) continue;
      const lg = ctx.createRadialGradient(T.x, T.y - 10, 4, T.x, T.y - 10, 70);
      lg.addColorStop(0, 'rgba(255,214,140,.32)'); lg.addColorStop(1, 'rgba(255,214,140,0)');
      ctx.fillStyle = lg; ctx.fillRect(T.x - 70, T.y - 80, 140, 140);
    }
    kitchen(ctx, S.kitchen, t, ui);
    const waiterBehind = [];
    for (const T of S.tables) table(ctx, T, cfg.tables[T.id - 1], t, ui);
    queue(ctx, S.queue, t);
    if (ui.path) path(ctx, ui.path, t);
    const W = S.waiter, C0 = W.cur;
    waiter(ctx, W, t, { action: C0 && C0.stage === 'act' ? 1 - C0.left / C0.total : 0, glow: ui.speedy, tray: ui.tray && !W.carry.length ? false : false });
    for (const T of S.tables) tableBubble(ctx, T, t, ui);
    // highlight the tables a carried dish belongs to
    for (const d of W.carry) { const T = S.tables[d.table - 1]; if (T && T.party && T.party.id === d.party) { ctx.save(); ctx.setLineDash([4, 4]); ctx.lineDashOffset = -t * 0.02; ellipse(ctx, T.x, T.y, (T.seats > 2 ? 31 : 24) + 6, (T.seats > 2 ? 17 : 13) + 6, null, TABLE_COLORS[(T.id - 1) % 6], 2.4); ctx.restore(); } }
    particles(ctx, ui.particles, t);
    floaters(ctx, ui.floaters, t);
    (ui.badges || []).forEach(b => badge(ctx, b.x, b.y, b.n, b.active));
  }

  root.WaiterRushArt = { useTokens, frame, dish, icon, tag, diner, waiter, lookOf, TABLE_COLORS, C, SLOT_X, room, bubble };
})(typeof window !== 'undefined' ? window : globalThis);
