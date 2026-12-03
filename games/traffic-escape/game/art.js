/* Traffic Escape — artwork. Everything is drawn procedurally on a canvas, top-down, in logical
   units (the road is 216 wide, the screen 640 tall). Vehicles face up the screen. */
(function (root) {
  'use strict';

  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16);
    let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (k < 0) { r *= 1 + k; g *= 1 + k; b *= 1 + k; } else { r += (255 - r) * k; g += (255 - g) * k; b += (255 - b) * k; }
    return `rgb(${r | 0},${g | 0},${b | 0})`;
  };
  const mix = (a, b, k) => {
    const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16);
    const f = (sh) => (((A >> sh) & 255) * (1 - k) + ((B >> sh) & 255) * k) | 0;
    return '#' + ((1 << 24) + (f(16) << 16) + (f(8) << 8) + f(0)).toString(16).slice(1);
  };

  /* ---------- palettes ---------- */
  const THEMES = {
    downtown:    { ground: '#3e4656', walk: '#a4adbc', curb: '#d5dae3', road: '#3a3f4a', line: '#eef1f6', edge: '#eef1f6', block: ['#8d9bb5', '#b3a3c7', '#c7a88d', '#8fb0ad', '#a5afc2', '#cdb088', '#7f8fb0'], roof: '#c3cad7', accent: '#38f2b0' },
    residential: { ground: '#78b765', walk: '#e2dccd', curb: '#f2efe6', road: '#474c57', line: '#f4f4ee', edge: '#f4f4ee', block: ['#e9a07a', '#e7c77d', '#b9d18c', '#f0ece2', '#c98c6d'], roof: '#b05b45', accent: '#ffc93c' },
    highway:     { ground: '#a9b77d', walk: '#8b9267', curb: '#c9ccb8', road: '#3d424c', line: '#f2f2ea', edge: '#ffd34d', block: ['#7c8a5a', '#93a06a'], roof: '#6b7550', accent: '#ffd34d' },
    airport:     { ground: '#b9c0ca', walk: '#d7dce3', curb: '#eef1f5', road: '#3f4551', line: '#ffffff', edge: '#ffd34d', block: ['#dfe5ee', '#c9d2df', '#aeb9c9'], roof: '#eef2f7', accent: '#3db8ff' }
  };
  const NIGHT = { ground: '#151a29', walk: '#2a3144', curb: '#3c4560', road: '#1c2130', line: '#9aa4bd', edge: '#9aa4bd' };

  const TRAFFIC = ['#e05a47', '#4f8bd6', '#f1f2f4', '#3a3f47', '#e8b13a', '#7b61c9', '#4fb3a5', '#c4c9d2'];

  /* ---------- the player's cars (cosmetic) ---------- */
  const CARS = [
    { id: 'compact',   name: 'City Compact',     body: '#2fe0a0', trim: '#0d3b2d', len: 54, w: 30, glass: 'pano', unlock: 'Ready from day one' },
    { id: 'taxi',      name: 'Classic Taxi',     body: '#ffc93c', trim: '#2b2205', len: 56, w: 30, glass: 'std', sign: 'TAXI', checker: true, unlock: 'Complete 5 rides in one run' },
    { id: 'executive', name: 'Executive Sedan',  body: '#1f2b47', trim: '#c9d3e6', len: 60, w: 30, glass: 'long', chrome: true, unlock: 'Earn $1,000 in total fares' },
    { id: 'electric',  name: 'Electric City Car', body: '#eef3f6', trim: '#38f2b0', len: 50, w: 29, glass: 'pano', stripe: '#38f2b0', unlock: '3 perfect rides in one run' },
    { id: 'suv',       name: 'Premium SUV',      body: '#2f5d50', trim: '#cfd8d3', len: 60, w: 33, glass: 'std', rails: true, unlock: 'An airport ride without a scratch' },
    { id: 'retro',     name: 'Retro Sports Car', body: '#e8453c', trim: '#fff4e8', len: 58, w: 30, glass: 'short', stripe: '#fff4e8', unlock: 'Score 25,000 in one run' },
    { id: 'golden',    name: 'Golden Taxi',      body: '#f4c542', trim: '#7a5a07', len: 56, w: 30, glass: 'std', sign: 'GOLD', gold: true, unlock: 'Complete 15 rides in one run' }
  ];

  // A car facing up, centred on (0,0)
  function car(c, o) {
    const w = o.w, L = o.len, body = o.body, t = o.t || 0;
    // shadow
    c.fillStyle = 'rgba(0,0,0,0.28)';
    rr(c, -w / 2 + 3, -L / 2 + 5, w, L, 8); c.fill();
    // wheels peeking out
    c.fillStyle = '#15171c';
    for (const sy of [-L * 0.3, L * 0.3]) for (const sx of [-w / 2 - 1.5, w / 2 - 2.5]) { rr(c, sx, sy - 5, 4, 10, 2); c.fill(); }
    // body
    const g = c.createLinearGradient(-w / 2, 0, w / 2, 0);
    g.addColorStop(0, shade(body, -0.18)); g.addColorStop(0.45, shade(body, 0.08)); g.addColorStop(1, shade(body, -0.22));
    c.fillStyle = g; rr(c, -w / 2, -L / 2, w, L, 9); c.fill();
    c.strokeStyle = shade(body, -0.35); c.lineWidth = 1; c.stroke();
    if (o.checker) { c.fillStyle = '#20232a'; for (let i = 0; i < 6; i++) if (i % 2 === 0) c.fillRect(-w / 2 + 0.5, -L * 0.06 + i * 2.2 - 6, 2.2, 2.2), c.fillRect(w / 2 - 2.7, -L * 0.06 + i * 2.2 - 6, 2.2, 2.2); }
    if (o.stripe) { c.fillStyle = o.stripe; c.fillRect(-3.5, -L / 2 + 2, 2.5, L - 4); c.fillRect(1, -L / 2 + 2, 2.5, L - 4); }
    // glass: windscreen, roof, rear window
    const glass = o.night ? '#0b1020' : '#1b2533';
    const gl = o.glass || 'std';
    const ws = gl === 'short' ? [-L * 0.06, L * 0.14] : gl === 'long' ? [-L * 0.2, L * 0.17] : gl === 'pano' ? [-L * 0.16, L * 0.3] : [-L * 0.16, L * 0.16];
    c.fillStyle = glass;
    c.beginPath(); c.moveTo(-w / 2 + 4, ws[0]); c.lineTo(w / 2 - 4, ws[0]); c.lineTo(w / 2 - 6, ws[0] - 8); c.lineTo(-w / 2 + 6, ws[0] - 8); c.closePath(); c.fill();
    c.fillStyle = gl === 'pano' ? glass : shade(body, 0.12);
    rr(c, -w / 2 + 4, ws[0], w - 8, ws[1] - ws[0], 3); c.fill();
    c.fillStyle = glass;
    c.beginPath(); c.moveTo(-w / 2 + 4, ws[1]); c.lineTo(w / 2 - 4, ws[1]); c.lineTo(w / 2 - 6, ws[1] + 6); c.lineTo(-w / 2 + 6, ws[1] + 6); c.closePath(); c.fill();
    // glass sheen
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.beginPath(); c.moveTo(-w / 2 + 6, ws[0] - 7); c.lineTo(-2, ws[0] - 7); c.lineTo(-6, ws[0]); c.lineTo(-w / 2 + 4, ws[0]); c.closePath(); c.fill();
    if (o.rails) { c.fillStyle = o.trim; c.fillRect(-w / 2 + 3, ws[0] + 2, 1.5, ws[1] - ws[0] - 4); c.fillRect(w / 2 - 4.5, ws[0] + 2, 1.5, ws[1] - ws[0] - 4); }
    if (o.sign) {
      c.fillStyle = o.gold ? '#fff3c4' : '#fffbe6'; rr(c, -8, -3, 16, 7, 2); c.fill();
      c.fillStyle = o.gold ? '#7a5a07' : '#2b2205'; c.font = '700 4.6px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.sign, 0, 0.6);
    }
    // mirrors
    c.fillStyle = shade(body, -0.25);
    c.fillRect(-w / 2 - 2.5, ws[0] - 4, 3, 3); c.fillRect(w / 2 - 0.5, ws[0] - 4, 3, 3);
    // lights: headlights at the top, tail lights at the bottom
    c.fillStyle = o.night ? '#fffbe0' : '#f6f2da';
    rr(c, -w / 2 + 2.5, -L / 2 + 1.5, 6, 3, 1.5); c.fill(); rr(c, w / 2 - 8.5, -L / 2 + 1.5, 6, 3, 1.5); c.fill();
    c.fillStyle = o.brake ? '#ff3b30' : '#c9302a';
    rr(c, -w / 2 + 2.5, L / 2 - 4, 6, 2.6, 1.3); c.fill(); rr(c, w / 2 - 8.5, L / 2 - 4, 6, 2.6, 1.3); c.fill();
    // indicators
    if (o.blink && Math.floor(t / 220) % 2 === 0) {
      c.fillStyle = '#ffb020';
      const sx = o.blink < 0 ? -w / 2 - 1 : w / 2 - 3;
      rr(c, sx, -L / 2 + 1, 4, 5, 1.5); c.fill(); rr(c, sx, L / 2 - 6, 4, 5, 1.5); c.fill();
      c.fillStyle = 'rgba(255,176,32,0.35)';
      c.beginPath(); c.arc(sx + 2, -L / 2 + 3, 7, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(sx + 2, L / 2 - 3, 7, 0, Math.PI * 2); c.fill();
    }
    if (o.gold) {
      c.fillStyle = 'rgba(255,255,255,0.6)';
      const k = (t / 900) % 1;
      c.save(); rr(c, -w / 2, -L / 2, w, L, 9); c.clip();
      c.fillRect(-w, -L / 2 + k * L * 1.6 - L * 0.3, w * 2, 3);
      c.restore();
    }
  }

  function vehicle(c, o, t, night) {
    const k = o.kind;
    if (k === 'car' || k === 'taxi' || k === 'van') {
      const body = k === 'taxi' ? '#ffc93c' : TRAFFIC[o.tint % TRAFFIC.length];
      if (k === 'van') return van(c, o, body, t, night);
      return car(c, { w: o.w, len: o.len, body, t, night, sign: k === 'taxi' ? 'TAXI' : null, checker: k === 'taxi', blink: o.blink, glass: o.tint % 3 === 0 ? 'long' : 'std' });
    }
    if (k === 'truck') return truck(c, o, t, night);
    if (k === 'bus') return bus(c, o, t, night);
    if (k === 'slow') return cart(c, o, t, night);
    if (k === 'works') return works(c, o, t);
    if (k === 'cones') return cones(c, o, t);
  }
  function van(c, o, body, t, night) {
    const w = o.w, L = o.len;
    c.fillStyle = 'rgba(0,0,0,0.28)'; rr(c, -w / 2 + 3, -L / 2 + 5, w, L, 6); c.fill();
    c.fillStyle = shade(body, -0.1); rr(c, -w / 2, -L / 2, w, L, 6); c.fill();
    c.fillStyle = shade(body, 0.1); rr(c, -w / 2 + 3, -L / 2 + 14, w - 6, L - 18, 3); c.fill();
    c.strokeStyle = shade(body, -0.25); c.lineWidth = 1;
    for (let y = -L / 2 + 20; y < L / 2 - 6; y += 7) { c.beginPath(); c.moveTo(-w / 2 + 5, y); c.lineTo(w / 2 - 5, y); c.stroke(); }
    c.fillStyle = night ? '#0b1020' : '#1b2533'; rr(c, -w / 2 + 3, -L / 2 + 4, w - 6, 9, 2); c.fill();
    c.fillStyle = '#f6f2da'; c.fillRect(-w / 2 + 2, -L / 2 + 0.5, 5, 2.5); c.fillRect(w / 2 - 7, -L / 2 + 0.5, 5, 2.5);
    c.fillStyle = '#c9302a'; c.fillRect(-w / 2 + 2, L / 2 - 3, 5, 2.5); c.fillRect(w / 2 - 7, L / 2 - 3, 5, 2.5);
    if (o.blink && Math.floor(t / 220) % 2 === 0) {
      c.fillStyle = '#ffb020'; const sx = o.blink < 0 ? -w / 2 - 1 : w / 2 - 3;
      c.fillRect(sx, -L / 2 + 1, 4, 5); c.fillRect(sx, L / 2 - 6, 4, 5);
      c.fillStyle = 'rgba(255,176,32,0.35)'; c.beginPath(); c.arc(sx + 2, -L / 2 + 3, 7, 0, 7); c.fill();
    }
  }
  function truck(c, o, t, night) {
    const w = o.w, L = o.len, cab = 26;
    const body = ['#d9dee6', '#3d6fb6', '#c74e3d', '#e8a93a'][o.tint % 4];
    c.fillStyle = 'rgba(0,0,0,0.3)'; rr(c, -w / 2 + 4, -L / 2 + 6, w, L, 5); c.fill();
    // cab at the front (top)
    c.fillStyle = '#e9ecf1'; rr(c, -w / 2 + 1, -L / 2, w - 2, cab, 6); c.fill();
    c.fillStyle = night ? '#0b1020' : '#1b2533'; rr(c, -w / 2 + 4, -L / 2 + 3, w - 8, 8, 2); c.fill();
    // trailer
    c.fillStyle = body; rr(c, -w / 2, -L / 2 + cab + 2, w, L - cab - 2, 3); c.fill();
    c.fillStyle = shade(body, -0.15);
    for (let y = -L / 2 + cab + 8; y < L / 2 - 4; y += 9) c.fillRect(-w / 2 + 2, y, w - 4, 2);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-w / 2 + 2, -L / 2 + cab + 4, 3, L - cab - 8);
    c.fillStyle = '#f6f2da'; c.fillRect(-w / 2 + 3, -L / 2 + 0.5, 6, 2.5); c.fillRect(w / 2 - 9, -L / 2 + 0.5, 6, 2.5);
    c.fillStyle = '#c9302a'; c.fillRect(-w / 2 + 2, L / 2 - 3, 6, 2.5); c.fillRect(w / 2 - 8, L / 2 - 3, 6, 2.5);
  }
  function bus(c, o, t, night) {
    const w = o.w, L = o.len;
    const body = ['#2f8fdc', '#ef7d34', '#25a47a'][o.tint % 3];
    c.fillStyle = 'rgba(0,0,0,0.3)'; rr(c, -w / 2 + 4, -L / 2 + 6, w, L, 7); c.fill();
    c.fillStyle = body; rr(c, -w / 2, -L / 2, w, L, 7); c.fill();
    c.fillStyle = shade(body, 0.25); rr(c, -w / 2 + 4, -L / 2 + 12, w - 8, L - 20, 3); c.fill();
    c.fillStyle = '#e8ecf2';
    for (let y = -L / 2 + 18; y < L / 2 - 14; y += 16) { rr(c, -6, y, 12, 9, 2); c.fill(); }
    c.fillStyle = night ? '#ffe9a6' : '#1b2533';
    rr(c, -w / 2 + 3, -L / 2 + 3, w - 6, 7, 2); c.fill();
    c.fillStyle = '#c9302a'; c.fillRect(-w / 2 + 3, L / 2 - 3, 6, 2.5); c.fillRect(w / 2 - 9, L / 2 - 3, 6, 2.5);
  }
  function cart(c, o, t) {
    const w = o.w, L = o.len;
    c.fillStyle = 'rgba(0,0,0,0.28)'; rr(c, -w / 2 + 3, -L / 2 + 5, w, L, 6); c.fill();
    c.fillStyle = '#f2f2f2'; rr(c, -w / 2, -L / 2 + 12, w, L - 12, 4); c.fill();
    c.fillStyle = '#ff9f1c'; rr(c, -w / 2 + 2, -L / 2, w - 4, 14, 6); c.fill();
    c.fillStyle = '#1b2533'; rr(c, -w / 2 + 5, -L / 2 + 3, w - 10, 5, 2); c.fill();
    c.fillStyle = '#ff9f1c';
    for (let y = -L / 2 + 18; y < L / 2 - 4; y += 8) c.fillRect(-w / 2 + 2, y, w - 4, 3);
    // rotating beacon
    const on = Math.floor(t / 260) % 2 === 0;
    c.fillStyle = on ? '#ffd166' : '#b9741a'; c.beginPath(); c.arc(0, -L / 2 + 10, 3.2, 0, 7); c.fill();
    if (on) { c.fillStyle = 'rgba(255,190,60,0.32)'; c.beginPath(); c.arc(0, -L / 2 + 10, 13, 0, 7); c.fill(); }
    c.fillStyle = '#20232a'; c.font = '800 6px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SLOW', 0, L / 2 - 8);
  }
  function cone(c, x, y, s) {
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(x + 2, y + 3, 6 * s, 0, 7); c.fill();
    c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(x, y, 6 * s, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 3.8 * s, 0, 7); c.fill();
    c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(x, y, 2 * s, 0, 7); c.fill();
  }
  function cones(c, o) { cone(c, -16, 0, 1); cone(c, 0, -3, 1); cone(c, 16, 0, 1); }
  function works(c, o, t) {
    const w = o.w, L = o.len;
    c.fillStyle = 'rgba(0,0,0,0.28)'; rr(c, -w / 2 + 3, -L / 2 + 5, w, L, 3); c.fill();
    c.save(); rr(c, -w / 2, -L / 2, w, 14, 3); c.clip();
    c.fillStyle = '#fff'; c.fillRect(-w / 2, -L / 2, w, 14);
    c.fillStyle = '#ef4b3a';
    for (let x = -w / 2 - 14; x < w / 2; x += 12) { c.beginPath(); c.moveTo(x, -L / 2 + 14); c.lineTo(x + 6, -L / 2 + 14); c.lineTo(x + 14, -L / 2); c.lineTo(x + 8, -L / 2); c.closePath(); c.fill(); }
    c.restore();
    c.fillStyle = '#4a4f59'; c.fillRect(-w / 2 + 3, -L / 2 + 14, 3, L - 14); c.fillRect(w / 2 - 6, -L / 2 + 14, 3, L - 14);
    cone(c, -w / 2 + 6, L / 2 - 4, 0.9); cone(c, w / 2 - 6, L / 2 - 4, 0.9);
    // flashing lamps
    if (Math.floor(t / 300) % 2 === 0) { c.fillStyle = '#ffd166'; c.beginPath(); c.arc(-w / 2 + 4, -L / 2 + 2, 3, 0, 7); c.arc(w / 2 - 4, -L / 2 + 2, 3, 0, 7); c.fill(); }
  }
  // Arrow board that announces a lane closure (drawn above the barrier)
  function closureSign(c, dir, t) {
    c.fillStyle = 'rgba(0,0,0,0.3)'; rr(c, -19, -15, 40, 26, 4); c.fill();
    c.fillStyle = '#16181d'; rr(c, -21, -18, 42, 26, 4); c.fill();
    const on = Math.floor(t / 280) % 2 === 0;
    c.fillStyle = on ? '#ffb020' : '#4a3a12';
    c.save(); c.scale(dir, 1);
    c.beginPath(); c.moveTo(-12, -7); c.lineTo(6, -7); c.lineTo(6, -12); c.lineTo(15, -5); c.lineTo(6, 2); c.lineTo(6, -3); c.lineTo(-12, -3); c.closePath(); c.fill();
    c.restore();
  }

  /* ---------- pickups ---------- */
  function coin(c, t, glow) {
    const sx = Math.abs(Math.cos(t / 260));
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.beginPath(); c.ellipse(2, 4, 9, 4, 0, 0, 7); c.fill();
    if (glow) { c.fillStyle = 'rgba(255,214,90,0.28)'; c.beginPath(); c.arc(0, 0, 16, 0, 7); c.fill(); }
    c.save(); c.scale(Math.max(0.25, sx), 1);
    c.fillStyle = '#d99a12'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill();
    c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(0, -0.8, 8.6, 0, 7); c.fill();
    c.fillStyle = '#c4860a'; c.font = '800 11px Sora, Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 0, 0);
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(-3 * sx, -4, 1.8, 0, 7); c.fill();
  }
  const POWER = {
    turbo:  { col: '#ff6b5b', label: 'Turbo' },
    time:   { col: '#3db8ff', label: '+6 s' },
    repair: { col: '#38f2b0', label: 'Repair' },
    magnet: { col: '#a98bff', label: 'Magnet' },
    shield: { col: '#8fd3ff', label: 'Shield' },
    clear:  { col: '#ffc93c', label: 'Clear road' }
  };
  function powerIcon(c, k, s) {
    c.save(); c.scale(s, s);
    c.strokeStyle = '#fff'; c.fillStyle = '#fff'; c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round';
    if (k === 'turbo') { c.beginPath(); c.moveTo(-5, 6); c.lineTo(0, -6); c.lineTo(5, 6); c.moveTo(-5, 1); c.lineTo(0, -11); c.lineTo(5, 1); c.stroke(); }
    else if (k === 'time') { c.beginPath(); c.arc(0, 1, 7, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, -2); c.lineTo(0, 1.5); c.lineTo(3, 3); c.stroke(); c.fillRect(-2.5, -9.5, 5, 2); }
    else if (k === 'repair') { c.beginPath(); c.moveTo(-7, 0); c.lineTo(7, 0); c.moveTo(0, -7); c.lineTo(0, 7); c.lineWidth = 3.4; c.stroke(); }
    else if (k === 'magnet') { c.lineWidth = 3.2; c.beginPath(); c.arc(0, 0, 6, Math.PI, 0); c.lineTo(6, 6); c.moveTo(-6, 0); c.lineTo(-6, 6); c.stroke(); }
    else if (k === 'shield') { c.beginPath(); c.moveTo(0, -8); c.lineTo(7, -5); c.lineTo(6, 2); c.quadraticCurveTo(4, 7, 0, 9); c.quadraticCurveTo(-4, 7, -6, 2); c.lineTo(-7, -5); c.closePath(); c.stroke(); }
    else if (k === 'clear') { c.beginPath(); c.moveTo(-7, -7); c.lineTo(-3, 7); c.moveTo(7, -7); c.lineTo(3, 7); c.moveTo(0, -6); c.lineTo(0, -3); c.moveTo(0, 1); c.lineTo(0, 4); c.stroke(); }
    c.restore();
  }
  function power(c, k, t) {
    const P = POWER[k];
    const pulse = 1 + Math.sin(t / 200) * 0.06;
    c.fillStyle = 'rgba(0,0,0,0.25)'; rr(c, -12, -9, 28, 28, 8); c.fill();
    c.fillStyle = P.col + '55'; c.beginPath(); c.arc(0, 0, 22 * pulse, 0, 7); c.fill();
    c.save(); c.scale(pulse, pulse);
    c.fillStyle = shade(P.col, -0.25); rr(c, -14, -13, 28, 28, 8); c.fill();
    c.fillStyle = P.col; rr(c, -14, -15, 28, 28, 8); c.fill();
    powerIcon(c, k, 1);
    c.restore();
  }

  /* ---------- roadside scenery ---------- */
  // Each prop is drawn in its own box: (0,0) top-left, width w (away from the road), height h.
  // `side` is -1 (left of the road) or 1 (right); props face the road.
  function prop(c, p, night, t) {
    const T = THEMES[p.theme] || THEMES.downtown;
    const w = p.w, h = p.h;
    const facing = p.side; // road is at x = (side < 0 ? w : 0)
    const roadX = facing < 0 ? w : 0;
    const win = night ? '#ffd98a' : 'rgba(255,255,255,0.45)';
    switch (p.kind) {
      case 'office': {
        const col = night ? shade(p.col, -0.55) : p.col;
        const bw = w - 8, bh = h - 8;
        // cast shadow, then a darker wall band on the road side to suggest height
        c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(8, 10, bw, bh);
        c.fillStyle = shade(col, -0.28); rr(c, 2, 4, bw, bh, 3); c.fill();
        c.fillStyle = col; rr(c, 2, 2, bw, bh - 4, 3); c.fill();
        // parapet
        c.strokeStyle = night ? shade(p.col, -0.35) : shade(p.col, 0.3); c.lineWidth = 2;
        rr(c, 5, 5, bw - 6, bh - 10, 2); c.stroke();
        const ix = 9, iy = 9, iw = bw - 14, ih = bh - 18;
        if (p.style === 0 && iw > 30) {            // solar panels
          c.fillStyle = night ? '#1b2440' : '#2f4f86';
          for (let y = iy + 2; y < iy + ih - 10; y += 12) for (let x = ix + 2; x < ix + iw - 12; x += 14) c.fillRect(x, y, 12, 10);
          c.strokeStyle = night ? '#2a3554' : '#6f8fc8'; c.lineWidth = 0.6;
          for (let y = iy + 2; y < iy + ih - 10; y += 12) for (let x = ix + 2; x < ix + iw - 12; x += 14) { c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + 6, y + 10); c.stroke(); }
        } else if (p.style === 1 && iw > 30) {     // rooftop garden
          c.fillStyle = night ? '#18301f' : '#7fbf6a'; rr(c, ix + 2, iy + 2, iw - 4, Math.min(ih - 4, 46), 4); c.fill();
          for (let k = 0; k < 3; k++) { c.fillStyle = night ? '#1f4031' : '#3f8f4c'; c.beginPath(); c.arc(ix + 10 + k * (iw - 20) / 2, iy + 14 + (k % 2) * 14, 6, 0, 7); c.fill(); }
          c.fillStyle = night ? '#2a3144' : '#e6e9ef'; c.fillRect(ix + 4, iy + ih - 14, 12, 9);
        } else if (p.style === 2 && iw > 40) {     // helipad
          c.strokeStyle = night ? '#ffd98a' : '#fff'; c.lineWidth = 2;
          const hx = ix + iw / 2, hy = iy + ih / 2; c.beginPath(); c.arc(hx, hy, Math.min(14, iw / 2 - 4), 0, 7); c.stroke();
          c.font = '800 12px Sora, sans-serif'; c.fillStyle = c.strokeStyle; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', hx, hy + 1);
        } else {                                   // plant: units and a water tank
          for (let i = 0; i < p.units; i++) {
            const x = ix + 2 + (i * 15) % Math.max(16, iw - 14), y = iy + 2 + Math.floor(i * 15 / Math.max(16, iw - 14)) * 14;
            c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 2, y + 2, 11, 8);
            c.fillStyle = night ? '#2a3144' : '#e6e9ef'; c.fillRect(x, y, 11, 8);
            c.fillStyle = night ? '#1b2130' : '#b7bfcb'; c.beginPath(); c.arc(x + 5.5, y + 4, 2.6, 0, 7); c.fill();
          }
          const tx = ix + iw - 12, ty = iy + ih - 12;
          c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(tx + 2, ty + 3, 8, 0, 7); c.fill();
          c.fillStyle = night ? '#3a4058' : '#c98f5c'; c.beginPath(); c.arc(tx, ty, 8, 0, 7); c.fill();
          c.strokeStyle = night ? '#2a2f44' : '#a5703f'; c.lineWidth = 1; c.beginPath(); c.arc(tx, ty, 5, 0, 7); c.stroke();
        }
        // lit windows along the road-facing edge at night
        if (night) { c.fillStyle = win; for (let y = 8; y < h - 12; y += 7) if ((y * 7 + p.seed) % 3) c.fillRect(roadX ? w - 10 : 3, y, 3, 3); }
        break;
      }
      case 'shop': {
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(5, 6, w - 6, h - 6);
        c.fillStyle = night ? shade(p.col, -0.5) : p.col; rr(c, 2, 2, w - 6, h - 6, 2); c.fill();
        // awning toward the road
        const ax = facing < 0 ? w - 14 : 0;
        for (let y = 4; y < h - 6; y += 8) { c.fillStyle = (y / 8) % 2 < 1 ? p.awn : '#fff'; c.fillRect(ax, y, 12, 8); }
        if (night) { c.fillStyle = 'rgba(255,217,138,0.35)'; c.fillRect(facing < 0 ? w - 2 : -6, 6, 8, h - 14); }
        c.fillStyle = night ? '#2a3144' : shade(p.col, 0.25); c.fillRect(facing < 0 ? 6 : 16, 8, w - 26, 6);
        break;
      }
      case 'house': {
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(8, 9, w - 14, h - 12);
        const wall = night ? shade(p.col, -0.55) : p.col;
        // pitched roof seen from above: two faces and a ridge
        const x0 = 4, y0 = 4, ww = w - 14, hh = h - 14;
        c.fillStyle = night ? '#3a2630' : p.roof; c.fillRect(x0, y0, ww / 2, hh);
        c.fillStyle = night ? '#2c1d25' : shade(p.roof, -0.18); c.fillRect(x0 + ww / 2, y0, ww / 2, hh);
        c.strokeStyle = night ? '#4b3340' : shade(p.roof, 0.25); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x0 + ww / 2, y0); c.lineTo(x0 + ww / 2, y0 + hh); c.stroke();
        c.fillStyle = wall; c.fillRect(x0 + 4, y0 + hh, 8, 3);
        if (night) { c.fillStyle = win; c.fillRect(x0 + 6, y0 + hh - 6, 4, 4); }
        // chimney
        c.fillStyle = night ? '#2a2f3c' : '#8c8f99'; c.fillRect(x0 + ww * 0.7, y0 + 5, 5, 5);
        break;
      }
      case 'tree': case 'trees': {
        const n = p.kind === 'trees' ? p.n : 1;
        for (let i = 0; i < n; i++) {
          const cx = (p.xs ? p.xs[i] : w / 2), cy = (p.ys ? p.ys[i] : h / 2), r = p.r * (p.rs ? p.rs[i] : 1);
          c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(cx + 3, cy + 4, r, 0, 7); c.fill();
          c.fillStyle = night ? '#173226' : p.col; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
          c.fillStyle = night ? '#1f4031' : shade(p.col, 0.18); c.beginPath(); c.arc(cx - r * 0.25, cy - r * 0.25, r * 0.6, 0, 7); c.fill();
        }
        break;
      }
      case 'park': {
        c.fillStyle = night ? '#16281f' : '#6fbf5e'; rr(c, 2, 2, w - 4, h - 4, 6); c.fill();
        c.strokeStyle = night ? '#2a3144' : '#e9e2cf'; c.lineWidth = 3; c.beginPath(); c.moveTo(4, h * 0.3); c.quadraticCurveTo(w / 2, h * 0.7, w - 4, h * 0.45); c.stroke();
        for (const [x, y, r] of p.trees) {
          c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.arc(x + 2, y + 3, r, 0, 7); c.fill();
          c.fillStyle = night ? '#1f4031' : '#3f9a4a'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
        }
        if (p.pond) { c.fillStyle = night ? '#1b2c4a' : '#69b7e6'; c.beginPath(); c.ellipse(w * 0.55, h * 0.62, w * 0.18, h * 0.1, 0, 0, 7); c.fill(); }
        break;
      }
      case 'pool': {
        c.fillStyle = night ? '#1a2a22' : '#86c873'; c.fillRect(0, 0, w, h);
        c.fillStyle = night ? '#2a3144' : '#f1ece0'; rr(c, 6, 8, w - 14, h - 16, 6); c.fill();
        c.fillStyle = night ? '#1e5d8a' : '#56c7f0'; rr(c, 10, 12, w - 22, h - 24, 5); c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.5)'; c.lineWidth = 1; c.beginPath(); c.moveTo(14, h / 2); c.quadraticCurveTo(w / 2, h / 2 - 4, w - 16, h / 2); c.stroke();
        break;
      }
      case 'billboard': {
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(8, h / 2 - 6, w - 14, 18);
        c.fillStyle = '#4a4f59'; c.fillRect(w / 2 - 2, h / 2, 4, 14);
        c.fillStyle = night ? '#2a3144' : '#fff'; rr(c, 4, h / 2 - 10, w - 12, 18, 3); c.fill();
        c.fillStyle = p.col; c.fillRect(8, h / 2 - 6, (w - 20) * 0.45, 10);
        if (night) { c.fillStyle = 'rgba(255,255,255,0.1)'; c.fillRect(4, h / 2 - 10, w - 12, 18); }
        break;
      }
      case 'field': {
        c.fillStyle = night ? '#18261b' : p.col; rr(c, 2, 2, w - 4, h - 4, 4); c.fill();
        c.strokeStyle = night ? '#203325' : shade(p.col, -0.15); c.lineWidth = 3;
        c.save(); rr(c, 2, 2, w - 4, h - 4, 4); c.clip();
        if (p.rot) for (let x = 6; x < w; x += 9) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        else for (let y = 6; y < h; y += 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
        c.restore();
        break;
      }
      case 'lamp': {
        const lx = facing < 0 ? w - 6 : 6;
        c.fillStyle = '#5b616d'; c.beginPath(); c.arc(lx, h / 2, 3, 0, 7); c.fill();
        c.fillStyle = night ? '#ffe2a0' : '#9aa1ad'; c.fillRect(lx - (facing < 0 ? 10 : -2), h / 2 - 1, 8, 2);
        break;
      }
      case 'terminal': {
        c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(6, 8, w - 8, h - 8);
        c.fillStyle = night ? '#232b3d' : '#e3e8ef'; rr(c, 2, 2, w - 8, h - 8, 10); c.fill();
        c.fillStyle = night ? '#ffd98a' : '#7fc4ee';
        for (let y = 10; y < h - 14; y += 10) c.fillRect(facing < 0 ? w - 14 : 6, y, 6, 6);
        c.strokeStyle = night ? '#35405a' : '#c9d2df'; c.lineWidth = 2;
        for (let x = 14; x < w - 16; x += 14) { c.beginPath(); c.moveTo(x, 6); c.lineTo(x, h - 12); c.stroke(); }
        break;
      }
      case 'plane': {
        c.save(); c.translate(w / 2, h / 2); c.rotate(p.rot || 0); const s = Math.min(w, h) / 70; c.scale(s, s);
        c.fillStyle = 'rgba(0,0,0,0.22)'; c.save(); c.translate(4, 6); planeShape(c); c.restore();
        c.fillStyle = night ? '#3a4560' : '#f4f6fa'; planeShape(c);
        c.fillStyle = p.col; c.fillRect(-3, 22, 6, 10);
        c.restore();
        break;
      }
      case 'tower': {
        c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.arc(w / 2 + 5, h / 2 + 7, 15, 0, 7); c.fill();
        c.fillStyle = night ? '#2a3144' : '#d6dce6'; c.beginPath(); c.arc(w / 2, h / 2, 15, 0, 7); c.fill();
        c.fillStyle = night ? '#ffd98a' : '#5fb2e6'; c.beginPath(); c.arc(w / 2, h / 2, 10, 0, 7); c.fill();
        c.fillStyle = night ? '#232b3d' : '#eef2f7'; c.beginPath(); c.arc(w / 2, h / 2, 6, 0, 7); c.fill();
        if (Math.floor(t / 600) % 2 === 0) { c.fillStyle = '#ff5b4a'; c.beginPath(); c.arc(w / 2, h / 2, 2, 0, 7); c.fill(); }
        break;
      }
      case 'grass': {
        for (const [x, y, r] of p.bushes) { c.fillStyle = night ? '#1b3324' : '#6e8f4e'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
        break;
      }
      case 'rail': {
        const rx = facing < 0 ? w - 4 : 2;
        c.fillStyle = night ? '#4a5266' : '#c9ced6'; c.fillRect(rx, 0, 3, h);
        c.fillStyle = night ? '#2a3144' : '#8c929c'; for (let y = 4; y < h; y += 16) c.fillRect(rx - 1, y, 5, 3);
        break;
      }
      case 'landmark': landmark(c, p, night, t); break;
    }
  }
  function planeShape(c) {
    c.beginPath();
    c.moveTo(0, -34); c.quadraticCurveTo(4, -30, 4, -20); c.lineTo(4, -6); c.lineTo(32, 6); c.lineTo(32, 11); c.lineTo(4, 5); c.lineTo(3, 24);
    c.lineTo(11, 30); c.lineTo(11, 33); c.lineTo(0, 30); c.lineTo(-11, 33); c.lineTo(-11, 30); c.lineTo(-3, 24); c.lineTo(-4, 5);
    c.lineTo(-32, 11); c.lineTo(-32, 6); c.lineTo(-4, -6); c.lineTo(-4, -20); c.quadraticCurveTo(-4, -30, 0, -34); c.closePath(); c.fill();
  }
  // Destination landmark: a building with a big sign and a glowing pin
  const LANDMARK_COL = { cafe: '#e9785c', office: '#5c7bd6', airport: '#3db8ff', hotel: '#a98bff', park: '#3fae5a', station: '#ef8f3a', home: '#e9a07a', museum: '#d6b25c', market: '#e0574f', shop: '#ef6fa0' };
  function landmark(c, p, night, t) {
    const w = p.w, h = p.h, col = LANDMARK_COL[p.dest] || '#38f2b0';
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(8, 10, w - 10, h - 10);
    c.fillStyle = night ? shade(col, -0.55) : col; rr(c, 3, 3, w - 10, h - 10, 8); c.fill();
    c.fillStyle = night ? shade(col, -0.35) : shade(col, 0.3); rr(c, 9, 9, w - 22, h - 22, 5); c.fill();
    // glowing pin
    const bob = Math.sin(t / 240) * 3;
    const px = w / 2 - 2, py = h / 2 + bob;
    c.fillStyle = 'rgba(56,242,176,0.28)'; c.beginPath(); c.arc(px, py + 4, 22 + Math.sin(t / 200) * 3, 0, 7); c.fill();
    c.fillStyle = '#38f2b0';
    c.beginPath(); c.arc(px, py - 4, 10, Math.PI, 0); c.quadraticCurveTo(px + 10, py + 4, px, py + 14); c.quadraticCurveTo(px - 10, py + 4, px - 10, py - 4); c.fill();
    c.fillStyle = '#0b1a14'; c.beginPath(); c.arc(px, py - 4, 4, 0, 7); c.fill();
  }

  // Overhead gantry sign across the highway
  function gantry(c, x0, x1, text, night) {
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x0 + 6, 8, x1 - x0, 8);
    c.fillStyle = night ? '#4a5266' : '#9aa1ad'; c.fillRect(x0, 0, x1 - x0, 5);
    const sw = Math.min(150, (x1 - x0) * 0.6), sx = (x0 + x1) / 2 - sw / 2;
    c.fillStyle = '#1e7a4f'; rr(c, sx, -12, sw, 22, 3); c.fill();
    c.strokeStyle = '#e8f5ee'; c.lineWidth = 1.2; rr(c, sx + 2, -10, sw - 4, 18, 2); c.stroke();
    c.fillStyle = '#fff'; c.font = '700 9px Inter, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, sx + sw / 2, -1);
  }

  root.TrafficEscapeArt = { rr, shade, mix, THEMES, NIGHT, CARS, car, vehicle, coin, power, powerIcon, POWER, prop, closureSign, gantry, LANDMARK_COL };
})(typeof window !== 'undefined' ? window : globalThis);
