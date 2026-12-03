/* Ride Rush — art. Builds the SVG for the miniature city, the welcome demo and the icons.
   Everything is drawn in code (no image files), so the game stays one small, self-contained page.
   The city is fictional; its skyline borrows the feel of a high-plateau capital in West Asia:
   mountains to the north, a needle tower, a monumental gate, bazaar domes, warm sand tones. */
(function (root) {
  'use strict';

  const C = root.RideRushCity;
  const f1 = n => Math.round(n * 10) / 10;

  // Small seeded random so the city looks the same every time
  function seeded(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const TYPE_COLOR = { std: '#1b2a59', vip: '#f2b53a', urgent: '#ef4b3f', long: '#7b5cff' };

  /* ---------- small glyphs, drawn around (0,0) in map units ---------- */
  const GLYPH = {
    person: '<circle cx="0" cy="-2.6" r="2.3"/><path d="M-4 4.6Q-4 0.4 0 0.4Q4 0.4 4 4.6Z"/>',
    crown: '<path d="M-3.6 2.2V-1.8L-1.8 0L0 -2.9L1.8 0L3.6 -1.8V2.2Z"/>',
    bolt: '<path d="M0.9 -3.8L-2.8 0.7H-0.2L-1 3.8L2.8 -0.9H0.2Z"/>',
    plane: '<path d="M0 -3.9C0.6 -3.9 0.8 -3.2 0.8 -2.4V-0.9L3.8 0.9V1.8L0.8 0.9V2.6L1.9 3.4V4L0 3.5L-1.9 4V3.4L-0.8 2.6V0.9L-3.8 1.8V0.9L-0.8 -0.9V-2.4C-0.8 -3.2 -0.6 -3.9 0 -3.9Z"/>'
  };
  function typeBadge(type, r) {
    r = r || 5;
    if (type === 'std') return '';
    const k = r / 5;
    const g = type === 'vip' ? GLYPH.crown : type === 'urgent' ? GLYPH.bolt : GLYPH.plane;
    const fill = type === 'vip' ? '#6b4300' : '#fff';
    return `<circle r="${r}" fill="${TYPE_COLOR[type]}" stroke="#fff" stroke-width="1.2"/>` +
      `<g fill="${fill}" transform="scale(${k})">${g}</g>`;
  }

  /* ---------- cars ---------- */
  function carShape(bodyClass, extraFill) {
    const fill = extraFill ? ` fill="${extraFill}"` : '';
    return `<rect x="-8" y="-4" width="18" height="11" rx="3.5" fill="#000" opacity="0.18"/>` +
      `<rect class="${bodyClass}"${fill} x="-9.5" y="-5.5" width="19" height="11" rx="3.6" stroke="#fff" stroke-width="1.3"/>` +
      `<rect x="-5.2" y="-3.9" width="7.4" height="7.8" rx="1.8" fill="#000" opacity="0.16"/>` +
      `<rect x="2.4" y="-4" width="2.8" height="8" rx="1.1" fill="#d9ecff" opacity="0.95"/>` +
      `<rect x="-7.8" y="-3.4" width="1.7" height="6.8" rx="0.7" fill="#d9ecff" opacity="0.75"/>` +
      `<circle cx="9" cy="-3.3" r="1" fill="#fff6c2"/><circle cx="9" cy="3.3" r="1" fill="#fff6c2"/>`;
  }

  /* ---------- buildings in a light oblique view (top face + darker south face) ---------- */
  function bldg(x, ty, w, d, h, top, front, opts) {
    opts = opts || {};
    let s = `<rect x="${f1(x + 2.5)}" y="${f1(ty + 2.5)}" width="${f1(w)}" height="${f1(d + h)}" rx="1.5" fill="#5a4320" opacity="0.13"/>`;
    s += `<rect x="${f1(x)}" y="${f1(ty + d)}" width="${f1(w)}" height="${f1(h)}" fill="${front}"/>`;
    s += `<rect x="${f1(x)}" y="${f1(ty)}" width="${f1(w)}" height="${f1(d)}" rx="1.2" fill="${top}"/>`;
    if (opts.windows && h >= 5) {
      const rows = Math.max(1, Math.floor((h - 2) / 3.2));
      for (let r = 0; r < rows; r++) {
        const yy = ty + d + 1.6 + r * 3.2;
        for (let xx = x + 2; xx < x + w - 2.5; xx += 3.4)
          s += `<rect x="${f1(xx)}" y="${f1(yy)}" width="1.8" height="1.6" fill="${opts.windows}" opacity="0.85"/>`;
      }
    }
    if (opts.tank) s += `<circle cx="${f1(x + w * 0.72)}" cy="${f1(ty + d * 0.4)}" r="1.6" fill="#cfd6dc" stroke="#9aa5ad" stroke-width="0.5"/>`;
    return s;
  }
  function tree(x, y, r, col) {
    return `<circle cx="${f1(x + 1.6)}" cy="${f1(y + 1.8)}" r="${f1(r)}" fill="#3d4a20" opacity="0.18"/>` +
      `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${col || '#6fae5a'}"/>` +
      `<circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r * 0.3)}" r="${f1(r * 0.45)}" fill="#fff" opacity="0.16"/>`;
  }

  /* ---------- the districts ---------- */
  function drawBlock(b, rnd) {
    const x0 = b.x0 + 12, y0 = b.y0 + 12, w = b.x1 - b.x0 - 24, h = b.y1 - b.y0 - 24;
    const cx = x0 + w / 2, cy = y0 + h / 2;
    const base = { homes: '#eadcc2', tower: '#e8dfcb', offices: '#e3ddd0', bazaar: '#e8d4b3', shops: '#ecdcc4',
      food: '#eedcc0', park: '#b7d597', gate: '#eee5d2', stadium: '#dfe2d4', nightlife: '#e4d6d2' }[b.type];
    let s = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" rx="6" fill="${base}"/>`;
    switch (b.type) {
      case 'homes': {
        const cols = w > 60 ? 3 : 2, rows = 3;
        const cw = (w - 6) / cols, rh = (h - 6) / rows;
        const tops = ['#f3e8d3', '#e7cfa6', '#efd9b8', '#dcbf95', '#f6eee0'];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
          if (rnd() < 0.14) { s += tree(x0 + 3 + c * cw + cw / 2, y0 + 3 + r * rh + rh / 2, 5); continue; }
          const bw = cw - 3 - rnd() * 3, bd = rh - 9 - rnd() * 3, bh = 3 + rnd() * 3;
          s += bldg(x0 + 3 + c * cw + 1, y0 + 3 + r * rh + 1, bw, bd, bh, tops[Math.floor(rnd() * tops.length)], '#c9ab80', { tank: rnd() < 0.5 });
        }
        break;
      }
      case 'offices': {
        const n = w > 50 ? 2 : 1;
        const bw = (w - 8 - (n - 1) * 5) / n;
        for (let i = 0; i < n; i++) {
          const bh = 10 + rnd() * 6;
          s += bldg(x0 + 4 + i * (bw + 5), y0 + 4, bw, 16 + rnd() * 6, bh, '#c5d5e6', '#8197b3', { windows: '#e7f1ff' });
        }
        s += bldg(x0 + 4, y0 + h - 22, w - 8, 9, 7, '#d3dce6', '#97a8bd', { windows: '#f0f6ff' });
        break;
      }
      case 'tower': {
        // plaza, then a slim needle tower with a pod near the top and a long shadow
        s += `<circle cx="${cx}" cy="${cy + 14}" r="17" fill="#d9ceb6"/><circle cx="${cx}" cy="${cy + 14}" r="12" fill="#a8cf8f"/>`;
        s += tree(x0 + 8, y0 + 8, 4.5) + tree(x0 + w - 8, y0 + 9, 4) + tree(x0 + 9, y0 + h - 8, 4.5) + tree(x0 + w - 9, y0 + h - 7, 5);
        const bx = cx, by = cy + 16;
        s += `<path d="M${bx} ${by}L${bx + 30} ${by + 10}L${bx + 30} ${by + 13}L${bx - 1} ${by + 3}Z" fill="#5a4320" opacity="0.15"/>`;
        s += `<path d="M${bx - 6} ${by}L${bx - 2.2} ${by - 38}H${bx + 2.2}L${bx + 6} ${by}Z" fill="#cfd5db" stroke="#9ba5ae" stroke-width="0.6"/>`;
        s += `<path d="M${bx} ${by}L${bx - 2.2} ${by - 38}" stroke="#eef2f5" stroke-width="1.2"/>`;
        s += `<ellipse cx="${bx}" cy="${by - 40}" rx="7.5" ry="4" fill="#e8ecef" stroke="#8d98a3" stroke-width="0.7"/>`;
        s += `<rect x="${bx - 7.5}" y="${by - 41}" width="15" height="2.4" fill="#1fb5b0"/>`;
        s += `<path d="M${bx} ${by - 44}V${by - 56}" stroke="#8d98a3" stroke-width="1.2"/><circle cx="${bx}" cy="${by - 56}" r="1.2" fill="#ef4b3f"/>`;
        break;
      }
      case 'bazaar': {
        s += bldg(x0 + 3, y0 + 3, w - 6, 16, 4, '#d9a76a', '#b47c45');
        s += bldg(x0 + 3, y0 + 29, w - 6, 16, 4, '#d6a265', '#b07843');
        for (let i = 0; i < 5; i++) {
          const dx = x0 + 9 + i * ((w - 18) / 4);
          s += `<circle cx="${f1(dx)}" cy="${y0 + 11}" r="4" fill="#e8c08a" stroke="#b47c45" stroke-width="0.5"/><circle cx="${f1(dx - 1.2)}" cy="${y0 + 9.8}" r="1.3" fill="#fff" opacity="0.4"/>`;
          s += `<circle cx="${f1(dx)}" cy="${y0 + 37}" r="4" fill="#e3b880" stroke="#b07843" stroke-width="0.5"/><circle cx="${f1(dx - 1.2)}" cy="${y0 + 35.8}" r="1.3" fill="#fff" opacity="0.4"/>`;
        }
        s += `<circle cx="${cx}" cy="${y0 + h - 9}" r="8" fill="#2bb3ad" stroke="#17837e" stroke-width="0.8"/><path d="M${cx - 8} ${y0 + h - 9}h16" stroke="#17837e" stroke-width="0.6"/><circle cx="${cx - 2.6}" cy="${y0 + h - 12}" r="2.4" fill="#fff" opacity="0.35"/>`;
        break;
      }
      case 'shops': {
        const awn = ['#ef4b3f', '#2f6bff', '#1fbf6f', '#f29a16'];
        for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
          const bx = x0 + 4 + c * ((w - 8) / 2), by = y0 + 4 + r * ((h - 8) / 2);
          const bw = (w - 8) / 2 - 4, bd = (h - 8) / 2 - 12;
          s += bldg(bx, by, bw, bd, 5, '#f1e4cc', '#d6bd95');
          s += `<line x1="${f1(bx)}" y1="${f1(by + bd + 6)}" x2="${f1(bx + bw)}" y2="${f1(by + bd + 6)}" stroke="#fff" stroke-width="3"/>`;
          s += `<line x1="${f1(bx)}" y1="${f1(by + bd + 6)}" x2="${f1(bx + bw)}" y2="${f1(by + bd + 6)}" stroke="${awn[r * 2 + c]}" stroke-width="3" stroke-dasharray="2.5 2.5"/>`;
        }
        break;
      }
      case 'food': {
        s += bldg(x0 + 3, y0 + 3, w - 6, 14, 5, '#f3e2c4', '#d8b98c');
        s += `<line x1="${x0 + 3}" y1="${y0 + 21}" x2="${x0 + w - 3}" y2="${y0 + 21}" stroke="#fff" stroke-width="3"/><line x1="${x0 + 3}" y1="${y0 + 21}" x2="${x0 + w - 3}" y2="${y0 + 21}" stroke="#f28c38" stroke-width="3" stroke-dasharray="3 3"/>`;
        const um = ['#f28c38', '#ef4b3f', '#1fb5b0', '#f2b53a'];
        let k = 0;
        for (let yy = y0 + 32; yy < y0 + h - 5; yy += 13) for (let xx = x0 + 9; xx < x0 + w - 5; xx += 14) {
          s += `<circle cx="${xx + 1.2}" cy="${yy + 1.4}" r="4.6" fill="#5a4320" opacity="0.14"/><circle cx="${xx}" cy="${yy}" r="4.6" fill="${um[k++ % um.length]}" stroke="#fff" stroke-width="1"/><circle cx="${xx}" cy="${yy}" r="0.9" fill="#fff"/>`;
        }
        break;
      }
      case 'park': {
        s += `<path d="M${x0} ${y0 + 30}C${x0 + 30} ${y0 + 40} ${x0 + 40} ${y0 + 10} ${x0 + w} ${y0 + 22}" fill="none" stroke="#ecdfc3" stroke-width="4"/>`;
        s += `<path d="M${cx - 6} ${y0}C${cx - 16} ${y0 + 60} ${cx + 20} ${y0 + 90} ${cx + 4} ${y0 + h}" fill="none" stroke="#ecdfc3" stroke-width="4"/>`;
        s += `<ellipse cx="${cx + 4}" cy="${y0 + 98}" rx="21" ry="13" fill="#7fd0d6" stroke="#5bb9c2" stroke-width="1.2"/><ellipse cx="${cx - 2}" cy="${y0 + 94}" rx="8" ry="3" fill="#fff" opacity="0.35"/>`;
        const greens = ['#6fae5a', '#5c9a4c', '#7dbb63', '#4f8c43'];
        const spots = [[10, 10], [24, 8], [50, 12], [12, 48], [40, 52], [56, 44], [8, 70], [54, 70], [20, 128], [44, 132], [58, 116], [10, 104], [30, 146], [56, 146], [8, 140], [36, 72]];
        spots.forEach(([dx, dy]) => { if (dx < w && dy < h) s += tree(x0 + dx, y0 + dy, 4 + rnd() * 2.5, greens[Math.floor(rnd() * 4)]); });
        break;
      }
      case 'gate': {
        // stone plaza, lawns, and the monument: a tall arch that narrows to a crown, turquoise inlay
        s += `<rect x="${x0 + 4}" y="${y0 + 4}" width="${w - 8}" height="${h - 8}" rx="5" fill="#a9cf8f"/>`;
        s += `<ellipse cx="${cx}" cy="${cy + 4}" rx="${w / 2 - 5}" ry="${h / 2 - 8}" fill="#f3ecdf" stroke="#d9cdb6" stroke-width="0.8"/>`;
        for (let a = 0; a < 12; a++) {
          const ang = a / 12 * Math.PI * 2;
          s += `<line x1="${cx}" y1="${cy + 4}" x2="${f1(cx + Math.cos(ang) * (w / 2 - 6))}" y2="${f1(cy + 4 + Math.sin(ang) * (h / 2 - 9))}" stroke="#e4d9c4" stroke-width="0.7"/>`;
        }
        const bx = cx, by = cy + 16;
        s += `<path d="M${bx - 12} ${by}L${bx + 24} ${by + 9}L${bx + 30} ${by + 6}L${bx + 6} ${by - 2}Z" fill="#5a4320" opacity="0.14"/>`;
        s += `<path d="M${bx - 15} ${by}H${bx - 8}Q${bx - 8} ${by - 12} ${bx} ${by - 18}Q${bx + 8} ${by - 12} ${bx + 8} ${by}H${bx + 15}L${bx + 6} ${by - 33}V${by - 37}H${bx - 6}V${by - 33}Z" fill="#f6f1e7" stroke="#b9ab92" stroke-width="0.8" stroke-linejoin="round"/>`;
        s += `<path d="M${bx + 8} ${by}H${bx + 15}L${bx + 6} ${by - 33}V${by - 37}" fill="#e3d9c6"/>`;
        s += `<path d="M${bx - 5} ${by - 0.5}Q${bx - 5} ${by - 10} ${bx} ${by - 14}Q${bx + 5} ${by - 10} ${bx + 5} ${by - 0.5}" fill="none" stroke="#1fb5b0" stroke-width="1.3"/>`;
        s += `<rect x="${bx - 6}" y="${by - 31}" width="12" height="2.2" fill="#1fb5b0"/><rect x="${bx - 6}" y="${by - 37}" width="12" height="1.6" fill="#17837e"/>`;
        break;
      }
      case 'stadium': {
        s += `<ellipse class="rr-stadium-glow" cx="${cx}" cy="${cy}" rx="${w / 2 + 2}" ry="${h / 2 + 2}" fill="none" stroke="#ff5fa2" stroke-width="4"/>`;
        s += `<ellipse cx="${cx + 2}" cy="${cy + 3}" rx="${w / 2 - 2}" ry="${h / 2 - 2}" fill="#5a4320" opacity="0.14"/>`;
        s += `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 2}" ry="${h / 2 - 2}" fill="#d5d9e0" stroke="#a9b0bb" stroke-width="1"/>`;
        s += `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 6}" ry="${h / 2 - 6}" fill="none" stroke="#ef4b3f" stroke-width="2" stroke-dasharray="2 1.5" opacity="0.6"/>`;
        s += `<ellipse cx="${cx}" cy="${cy}" rx="${w / 2 - 10}" ry="${h / 2 - 11}" fill="#7cc06b"/>`;
        s += `<line x1="${cx - 12}" y1="${cy}" x2="${cx + 12}" y2="${cy}" stroke="#fff" stroke-width="0.8" opacity="0.8"/><circle cx="${cx}" cy="${cy}" r="4" fill="none" stroke="#fff" stroke-width="0.8" opacity="0.8"/>`;
        s += `<g class="rr-stadium-glow"><circle cx="${cx}" cy="${cy}" r="5" fill="#ffd166"/><path d="M${cx} ${cy}L${cx - 18} ${cy - 30}L${cx - 8} ${cy - 30}Z M${cx} ${cy}L${cx + 18} ${cy - 30}L${cx + 8} ${cy - 30}Z" fill="#ffd166" opacity="0.5"/></g>`;
        break;
      }
      case 'nightlife': {
        s += bldg(x0 + 3, y0 + 3, w / 2 - 5, 18, 8, '#8a6b8f', '#5e4466', { windows: '#ffd166' });
        s += bldg(x0 + w / 2 + 2, y0 + 3, w / 2 - 5, 14, 11, '#7a5d86', '#4f3a5c', { windows: '#5ef0ff' });
        s += bldg(x0 + 3, y0 + 36, w - 6, 13, 7, '#94749a', '#674b70', { windows: '#ff8fc4' });
        const neon = ['#ff5fa2', '#ffd166', '#5ef0ff'];
        for (let i = 0; i < 9; i++) {
          s += `<circle class="rr-twinkle" style="animation-delay:-${f1(rnd() * 2.4)}s" cx="${f1(x0 + 4 + rnd() * (w - 8))}" cy="${f1(y0 + h - 8 + rnd() * 5)}" r="1.4" fill="${neon[i % 3]}"/>`;
        }
        break;
      }
    }
    return s;
  }

  function mountains() {
    const back = [[0, 52], [0, 30], [30, 14], [60, 26], [95, 6], [130, 24], [165, 10], [205, 28], [240, 4], [280, 22], [320, 8], [360, 26], [400, 12], [400, 52]];
    const front = [[0, 52], [0, 40], [40, 25], [75, 38], [115, 21], [150, 40], [190, 27], [230, 42], [265, 25], [305, 40], [345, 23], [380, 38], [400, 31], [400, 52]];
    const pts = a => a.map(p => p.join(',')).join(' ');
    let s = `<rect x="0" y="0" width="400" height="60" fill="#e6dccb"/>`;
    s += `<polygon points="${pts(back)}" fill="#c9c0b3"/>`;
    // snow caps on the tallest back peaks
    for (let i = 2; i < back.length - 2; i++) {
      const p = back[i], l = back[i - 1], r = back[i + 1];
      if (p[1] > 16) continue;
      const lerp = (a, b, k) => [f1(a[0] + (b[0] - a[0]) * k), f1(a[1] + (b[1] - a[1]) * k)];
      const L = lerp(p, l, 0.34), R = lerp(p, r, 0.34), m1 = lerp(p, l, 0.18), m2 = lerp(p, r, 0.2);
      s += `<polygon points="${p.join(',')} ${R.join(',')} ${m2[0]},${f1(m2[1] + 2.5)} ${p[0]},${p[1] + 5} ${m1[0]},${f1(m1[1] + 2)} ${L.join(',')}" fill="#fbf8f2"/>`;
    }
    s += `<polygon points="${pts(front)}" fill="#ad9f8c"/>`;
    s += `<polygon points="${pts(front.map(([x, y]) => [x, Math.min(52, y + 9)]))}" fill="#bfb09a" opacity="0.7"/>`;
    s += `<rect x="0" y="50" width="400" height="10" fill="#e6dccb" opacity="0.7"/>`;
    return s;
  }

  function regionsArt(rnd) {
    let s = '';
    // south homes
    for (let r = 0; r < 2; r++) for (let x = 6; x < 200; x += 21) {
      if (Math.abs(x + 8 - 130) < 16) continue;
      if (rnd() < 0.18) { s += tree(x + 8, 458 + r * 30, 5); continue; }
      s += bldg(x, 450 + r * 31, 15, 12, 4, ['#f3e8d3', '#e7cfa6', '#efd9b8'][Math.floor(rnd() * 3)], '#c9ab80', { tank: rnd() < 0.4 });
    }
    // airport
    s += `<rect x="214" y="446" width="186" height="74" fill="#d8dad6"/>`;
    s += `<rect x="222" y="491" width="176" height="16" fill="#8d939b"/>`;
    s += `<line x1="228" y1="499" x2="394" y2="499" stroke="#fff" stroke-width="1.4" stroke-dasharray="7 6"/>`;
    s += `<rect class="rr-airport-glow" x="222" y="491" width="176" height="16" fill="none" stroke="#ffd166" stroke-width="2" stroke-dasharray="2 4"/>`;
    s += bldg(316, 452, 74, 10, 6, '#e8ecf0', '#aab4bf', { windows: '#dff0ff' });
    s += `<path d="M316 453Q353 446 390 453" fill="none" stroke="#1fb5b0" stroke-width="1.6"/>`;
    s += bldg(230, 454, 8, 6, 12, '#e8ecf0', '#aab4bf', { windows: '#dff0ff' });
    s += `<circle cx="234" cy="455" r="5" fill="#bfe3f2" stroke="#8aa0b0" stroke-width="0.7"/>`;
    s += `<g transform="translate(352 478) rotate(-90) scale(0.72)" opacity="0.95">${planeShape('#f4f6f8')}</g>`;
    // west and east strips: rows of trees
    for (let y = 62; y < 440; y += 17) {
      if (C.Y.some(yy => Math.abs(yy - y) < 11)) continue;
      s += tree(14 + rnd() * 4, y, 5 + rnd() * 1.5, rnd() < 0.5 ? '#6fae5a' : '#5c9a4c');
      s += tree(391 + rnd() * 3, y + 4, 4.5, '#6fae5a');
    }
    return s;
  }
  function planeShape(fill) {
    return `<path d="M0 -13C1.6 -13 2.2 -11 2.2 -9V-3L13 3V6L2.2 2.6V8.6L5.6 11V13L0 11.6L-5.6 13V11L-2.2 8.6V2.6L-13 6V3L-2.2 -3V-9C-2.2 -11 -1.6 -13 0 -13Z" fill="${fill}" stroke="#7d8790" stroke-width="0.7"/>`;
  }

  function roads() {
    const N = C.nodes;
    const lines = C.edges.map(e => [N[e.u].x, N[e.u].y, N[e.v].x, N[e.v].y]);
    // decorative roads that lead out of the map
    const stubs = [[40, 78, 0, 78], [40, 254, 0, 254], [370, 166, 400, 166], [370, 342, 400, 342],
      [130, 430, 130, 520], [300, 430, 300, 466], [370, 430, 400, 430], [130, 78, 130, 58], [300, 78, 300, 58]];
    const all = lines.concat(stubs);
    const L = (a, attrs) => `<line x1="${a[0]}" y1="${a[1]}" x2="${a[2]}" y2="${a[3]}" ${attrs}/>`;
    let s = '<g stroke-linecap="square">';
    s += all.map(a => L(a, 'stroke="#f4ecdd" stroke-width="25"')).join('');
    s += all.map(a => L(a, 'stroke="#d9cdb6" stroke-width="18.5"')).join('');
    s += all.map(a => L(a, 'stroke="#5b616e" stroke-width="16"')).join('');
    s += all.map(a => {
      const len = Math.hypot(a[2] - a[0], a[3] - a[1]);
      const k = 10 / len;
      const b = [a[0] + (a[2] - a[0]) * k, a[1] + (a[3] - a[1]) * k, a[2] - (a[2] - a[0]) * k, a[3] - (a[3] - a[1]) * k];
      return L(b, 'stroke="#fff" stroke-opacity="0.5" stroke-width="1" stroke-dasharray="5 5"');
    }).join('');
    s += '</g>';
    // intersections and a few zebra crossings
    s += N.map(n => `<rect x="${n.x - 8}" y="${n.y - 8}" width="16" height="16" fill="#5b616e"/>`).join('');
    ['B2', 'C3', 'D4', 'B4', 'D2'].forEach(id => {
      const n = N.find(q => q.id === id);
      for (let i = -6; i <= 6; i += 3) {
        s += `<rect x="${n.x + i - 0.8}" y="${n.y - 14}" width="1.6" height="5" fill="#fff" opacity="0.6"/>`;
        s += `<rect x="${n.x + i - 0.8}" y="${n.y + 9}" width="1.6" height="5" fill="#fff" opacity="0.6"/>`;
      }
    });
    return s;
  }

  // The full static city. `uid` keeps ids unique when several games share a page.
  function cityMarkup(uid) {
    const rnd = seeded(1402);
    let s = `<defs>
      <pattern id="${uid}-rain" width="20" height="40" patternUnits="userSpaceOnUse">
        <line x1="15" y1="2" x2="12" y2="13" stroke="#eef6ff" stroke-width="1.1" stroke-linecap="round" opacity="0.8"/>
        <line x1="6" y1="22" x2="3" y2="33" stroke="#eef6ff" stroke-width="1.1" stroke-linecap="round" opacity="0.6"/>
      </pattern>
    </defs>`;
    s += `<rect width="400" height="520" fill="#efe4cf"/>`;
    s += mountains();
    s += regionsArt(rnd);
    s += roads();
    C.blocks.forEach(b => { s += drawBlock(b, rnd); });
    return s;
  }
  function weatherMarkup(uid) {
    return `<g class="rr-clouds" opacity="0.07" fill="#4a3920">
        <g class="rr-cloud"><ellipse cx="0" cy="140" rx="70" ry="30"/><ellipse cx="40" cy="128" rx="46" ry="24"/></g>
        <g class="rr-cloud c2"><ellipse cx="0" cy="330" rx="80" ry="34"/><ellipse cx="-44" cy="342" rx="40" ry="20"/></g>
        <g class="rr-cloud c3"><ellipse cx="0" cy="250" rx="60" ry="26"/></g>
      </g>`;
  }
  function rainMarkup(uid) {
    return `<g class="rr-rain"><rect width="400" height="520" fill="#24364f" opacity="0.18"/>
      <rect class="rr-rain-drops" x="-20" y="-60" width="440" height="640" fill="url(#${uid}-rain)"/></g>`;
  }

  /* ---------- welcome demo (CSS-animated; see styles.css) ---------- */
  function demoMarkup() {
    const rnd = seeded(77);
    let s = `<svg viewBox="0 0 300 140" role="img" aria-label="Demo: drag a green car onto a waiting passenger. The car picks them up and drives them to their flag, and you score points.">`;
    s += `<rect width="300" height="140" fill="#efe4cf"/>`;
    s += `<rect x="8" y="8" width="192" height="66" rx="6" fill="#eadcc2"/>`;
    for (let i = 0; i < 6; i++) s += bldg(14 + i * 31, 14 + (i % 2) * 6, 24, 18, 4 + rnd() * 3, ['#f3e8d3', '#e7cfa6', '#efd9b8'][i % 3], '#c9ab80', { tank: i % 2 === 0 });
    s += tree(30, 60, 5) + tree(92, 62, 5.5) + tree(160, 58, 5);
    s += `<rect x="228" y="8" width="64" height="66" rx="6" fill="#e3ddd0"/>` + bldg(234, 30, 26, 18, 12, '#c5d5e6', '#8197b3', { windows: '#e7f1ff' }) + bldg(264, 38, 22, 14, 10, '#c5d5e6', '#8197b3', { windows: '#e7f1ff' });
    s += `<rect x="8" y="106" width="284" height="30" rx="6" fill="#ecdcc4"/>`;
    s += bldg(186, 112, 40, 9, 5, '#f1e4cc', '#d6bd95') + bldg(236, 112, 50, 9, 5, '#f1e4cc', '#d6bd95') + tree(20, 124, 5) + tree(60, 126, 5);
    s += `<g stroke-linecap="square"><line x1="0" y1="92" x2="300" y2="92" stroke="#d9cdb6" stroke-width="18.5"/><line x1="214" y1="0" x2="214" y2="92" stroke="#d9cdb6" stroke-width="18.5"/>`;
    s += `<line x1="0" y1="92" x2="300" y2="92" stroke="#5b616e" stroke-width="16"/><line x1="214" y1="0" x2="214" y2="92" stroke="#5b616e" stroke-width="16"/></g>`;
    s += `<line x1="0" y1="92" x2="204" y2="92" stroke="#fff" stroke-opacity="0.5" stroke-dasharray="5 5"/><line x1="214" y1="0" x2="214" y2="82" stroke="#fff" stroke-opacity="0.5" stroke-dasharray="5 5"/>`;
    // the route line the player draws
    s += `<line class="d-line" pathLength="1" x1="52" y1="92" x2="150" y2="111" stroke="#1d2433" stroke-width="2" stroke-linecap="round" opacity="0.7"/>`;
    // destination flag
    s += `<g class="d-flag"><g transform="translate(232 50)"><ellipse cx="0" cy="0" rx="5" ry="2" fill="#000" opacity="0.18"/><path d="M0 0V-18" stroke="#1d2433" stroke-width="1.4"/><path d="M0 -18L11 -14L0 -10Z" fill="#1b2a59"/></g></g>`;
    // passenger
    s += `<g transform="translate(150 111)"><g class="d-pax">
      <circle r="11" fill="none" stroke="rgba(0,0,0,0.12)" stroke-width="3"/>
      <circle class="d-ring" r="11" fill="none" stroke="#1fbf6f" stroke-width="3" stroke-linecap="round" stroke-dasharray="69.1" transform="rotate(-90)"/>
      <circle r="8" fill="#fff" stroke="#1d2433" stroke-opacity="0.15"/><g fill="#1d2433">${GLYPH.person}</g></g></g>`;
    s += `<g class="d-eta"><rect x="138" y="122" width="24" height="13" rx="6" fill="#0f7a45"/><text x="150" y="131.5" text-anchor="middle" font-size="8.5" font-weight="800" fill="#fff" font-family="Sora, sans-serif">3s</text></g>`;
    // car
    s += `<g class="d-car"><circle class="d-ping d-car-green" r="13" fill="none" stroke="#1fbf6f" stroke-width="2"/><g class="d-car-green">${carShape('', '#1fbf6f')}</g><g class="d-car-navy">${carShape('', '#1b2a59')}</g></g>`;
    // score and combo
    s += `<text class="d-plus" x="250" y="40" text-anchor="middle" font-size="15" font-weight="800" fill="#0f7a45" stroke="#fff" stroke-width="3.5" paint-order="stroke" font-family="Sora, sans-serif">+150</text>`;
    s += `<g class="d-combo"><rect x="96" y="22" width="76" height="20" rx="8" fill="#dfe8ff"/><text x="134" y="35.5" text-anchor="middle" font-size="9.5" font-weight="800" fill="#1d47c4" font-family="Sora, sans-serif">COMBO ×1.5</text></g>`;
    // the finger
    s += `<g class="d-hand"><circle r="9" fill="#fff" opacity="0.55"/><path d="M-1 -6C-1 -8 2 -8 2 -6V1L5 0.5C7 0.2 8 1.5 7.5 3.5L6 9H-2L-5 3C-6 1 -4 0 -3 1.5L-1 3.5Z" fill="#fff" stroke="#1d2433" stroke-width="1.2" stroke-linejoin="round"/></g>`;
    s += `</svg>`;
    return s;
  }

  /* ---------- UI icons (24 grid, stroked) ---------- */
  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
  const ICON = {
    soundOn: `<svg viewBox="0 0 24 24" ${S}><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>`,
    soundOff: `<svg viewBox="0 0 24 24" ${S}><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>`,
    expand: `<svg viewBox="0 0 24 24" ${S}><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>`,
    collapse: `<svg viewBox="0 0 24 24" ${S}><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg>`,
    pause: `<svg viewBox="0 0 24 24" ${S}><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`,
    share: `<svg viewBox="0 0 24 24" ${S}><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" ${S}><path d="M3 12l9-8 9 8M5 10v10h14V10"/></svg>`,
    restart: `<svg viewBox="0 0 24 24" ${S}><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" ${S}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>`,
    medal: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="15" r="6"/><path d="M8.5 10L6 3h4l2 5M15.5 10L18 3h-4l-2 5"/></svg>`,
    sun: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
    flame: `<svg viewBox="0 0 24 24" ${S}><path d="M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-5 5-5 8-1-1-2-2-2-4-2 2-2 5-2 8 0 4 3 7 7 7z"/></svg>`,
    bolt: `<svg viewBox="0 0 24 24" ${S}><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>`,
    star: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>`,
    heart: `<svg viewBox="0 0 24 24" ${S}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>`,
    rain: `<svg viewBox="0 0 24 24" ${S}><path d="M7 15a5 5 0 1 1 1.6-9.7A6 6 0 0 1 20 9a4 4 0 0 1-2 7.5H7z"/><path d="M8 19l-1 2M12 19l-1 2M16 19l-1 2"/></svg>`,
    music: `<svg viewBox="0 0 24 24" ${S}><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>`,
    plane: `<svg viewBox="0 0 24 24" ${S}><path d="M10 15l-4 5H4l2-6-4-1 1-2 5 1 5-6c1-1.5 3.5-3 5-2 1 1.5-.5 4-2 5l-6 5 1 5-2 1z"/></svg>`,
    cone: `<svg viewBox="0 0 24 24" ${S}><path d="M10 3h4l5 17H5zM8 11h8M6.5 16h11"/></svg>`,
    car: `<svg viewBox="0 0 24 24" ${S}><path d="M5 16V11l2-5h10l2 5v5M3 16h18v3H3zM7 19v1M17 19v1M5 11h14"/></svg>`
  };
  const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="9" fill="#1d2433"/>
    <path d="M5 22H27" stroke="#5b616e" stroke-width="7"/><path d="M6 22H26" stroke="#fff" stroke-opacity="0.5" stroke-dasharray="2.5 2.5"/>
    <g transform="translate(13 22)">${carShape('', '#1fbf6f')}</g>
    <path d="M23 4.5a4.5 4.5 0 0 0-4.5 4.5c0 3.4 4.5 7.5 4.5 7.5s4.5-4.1 4.5-7.5A4.5 4.5 0 0 0 23 4.5z" fill="#f2b53a"/><circle cx="23" cy="9" r="1.7" fill="#1d2433"/></svg>`;
  function legendIcon(type) {
    return `<svg viewBox="-9 -9 18 18" aria-hidden="true">${type === 'std'
      ? `<circle r="8" fill="#fff" stroke="#1d2433" stroke-opacity="0.2"/><g fill="#1d2433">${GLYPH.person}</g>`
      : typeBadge(type, 8)}</svg>`;
  }

  root.RideRushArt = { cityMarkup, weatherMarkup, rainMarkup, demoMarkup, carShape, planeShape, typeBadge, legendIcon, GLYPH, TYPE_COLOR, ICON, LOGO };
})(typeof window !== 'undefined' ? window : globalThis);
