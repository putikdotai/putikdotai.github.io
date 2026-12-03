/* Mega Sale Madness — art. The warehouse, packages, lanes, welcome demo and icons, all drawn
   as SVG in code (no image files and no emoji). Original artwork; no real brand is shown. */
(function (root) {
  'use strict';

  const T = root.MegaSaleTrack;
  const CFG = root.MegaSaleConfig;
  const f1 = n => Math.round(n * 10) / 10;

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

  const COL = {
    plum: '#1c0f2b', plum2: '#2a1840', floor: '#2b1a3f', tile: '#36224d', lav: '#c9b6ff', lav2: '#8d78b8',
    orange: '#ff8a3d', purple: '#a879ff', mint: '#3ddc9b', red: '#ff5470', gold: '#ffc83d',
    box: '#e2b071', boxDark: '#b5793f', boxLine: '#c48a4e'
  };
  const CAT_COLOR = { elec: COL.orange, fash: COL.purple, home: COL.mint };
  const DUP_COLORS = ['#3de0ff', '#ff6fd8', '#c6ff4d', '#ffd84d'];

  /* ---------- icons (white glyphs about 16 units wide, centred on 0,0) ---------- */
  const ICONS = {
    elec: '<path d="M-6 2.2V0.5a6 6 0 0 1 12 0v1.7" fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"/><rect x="-8" y="1" width="4.4" height="6.4" rx="1.6" fill="#fff"/><rect x="3.6" y="1" width="4.4" height="6.4" rx="1.6" fill="#fff"/>',
    fash: '<path d="M-3 -6.2L-7.6 -4.2L-9.2 0.4L-6.1 1.6V7.2H6.1V1.6L9.2 0.4L7.6 -4.2L3 -6.2Q0 -3.4 -3 -6.2Z" fill="#fff"/>',
    home: '<path d="M-7.6 0.2L0 -6.8L7.6 0.2V7.2H2.3V2.6H-2.3V7.2H-7.6Z" fill="#fff"/>',
    reject: '<path d="M-5.2 -5.2L5.2 5.2M5.2 -5.2L-5.2 5.2" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>',
    bolt: '<path d="M1.3 -6.5L-4.6 1.2H-0.4L-1.6 6.5L4.6 -1.4H0.4Z" fill="#fff"/>',
    question: '<path d="M-3.4 -3.2a3.6 3.6 0 1 1 5.4 3.1c-1.3 0.8 -2 1.4 -2 2.9" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="0" cy="6.2" r="1.5" fill="#fff"/>',
    wrench: '<path d="M4.5 -7.5a4.6 4.6 0 0 0 -5 6.3L-6.8 5a1.6 1.6 0 0 0 2.3 2.3L1.8 1a4.6 4.6 0 0 0 6.3 -5L5.4 -1.3L3 -1.8L2.5 -4.2Z" fill="#fff"/>',
    power: '<path d="M0 -7V0" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M-4.6 -4.4a6.4 6.4 0 1 0 9.2 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>'
  };
  const LANE_ICON = ['elec', 'fash', 'home', 'reject'];

  /* ---------- packages (46 units, centred on 0,0) ---------- */
  function badge(cat, r, fill) {
    return `<circle r="${r}" fill="${fill || CAT_COLOR[cat]}" stroke="#fff" stroke-width="1.8"/><g transform="scale(${f1(r / 11)})">${ICONS[cat]}</g>`;
  }
  function barcode(x, y) {
    let s = `<rect x="${x}" y="${y}" width="15" height="8.5" rx="1.2" fill="#fff8ec"/>`;
    [1.5, 3, 4, 6, 7.5, 8.5, 10.5, 12].forEach((dx, i) => { s += `<rect x="${f1(x + dx)}" y="${y + 1.6}" width="${i % 3 ? 0.7 : 1.1}" height="5.2" fill="#3a2a1a"/>`; });
    return s;
  }
  function packageMarkup(p, dupIndex) {
    const kind = p.kind;
    let s = `<rect class="ms-pkg-shadow" x="-20" y="-16" width="46" height="42" rx="6" fill="#0b0414" opacity="0.38"/>`;
    if (kind === 'mystery') {
      s += `<g class="ms-mystery-glow"><circle r="30" fill="${COL.gold}" opacity="0.18"/></g>`;
      s += `<rect x="-23" y="-6" width="46" height="29" rx="4" fill="#4b2a99"/><rect x="-23" y="-23" width="46" height="34" rx="4" fill="#7446e6"/>`;
      s += `<rect x="-4" y="-23" width="8" height="46" fill="${COL.gold}"/><rect x="-23" y="-9" width="46" height="7" fill="${COL.gold}" opacity="0.9"/>`;
      s += `<path d="M0 -23C-8 -33 -15 -24 -2 -22M0 -23C8 -33 15 -24 2 -22" fill="none" stroke="${COL.gold}" stroke-width="3" stroke-linecap="round"/>`;
      s += `<circle cx="0" cy="-6" r="10" fill="#2b1466" stroke="${COL.gold}" stroke-width="1.6"/>${ICONS.question.replace(/#fff/g, COL.gold).replace('<path', '<path transform="translate(0 -6) scale(0.85)"').replace('<circle cx="0" cy="6.2"', '<circle cx="0" cy="-0.7"')}`;
      s += `<g class="ms-sparkle"><path d="M-17 -27l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" fill="#fff"/><path d="M19 4l1 2.4 2.4 1 -2.4 1 -1 2.4 -1 -2.4 -2.4 -1 2.4 -1z" fill="#fff"/></g>`;
      return s;
    }
    if (kind === 'damaged') {
      s += `<path d="M-23 -5L-8 -3L-3 -7L6 -4L23 -6V20Q23 23 20 23H-20Q-23 23 -23 20Z" fill="#9c6c3e"/>`;
      s += `<path d="M-22 -21L-9 -23L-3 -16L5 -23L22 -20L23 -5L6 -3L-3 -7L-8 -3L-23 -5Z" fill="#c99c66"/>`;
      s += `<path d="M5 -23L-3 -16L4 -12L-2 -6" fill="none" stroke="#5a3818" stroke-width="1.4" stroke-linejoin="round"/>`;
      s += `<path d="M-23 -5L-14 -1L-18 6" fill="none" stroke="#5a3818" stroke-width="1.2"/>`;
      s += `<path d="M10 -21L22 -12L14 -9Z" fill="#7d5530"/>`;
      s += `<g opacity="0.75">${badge(p.cat, 8.5, '#8d7f73').replace('<circle', '<circle cx="-9" cy="-11"').replace('<g transform="', '<g transform="translate(-9 -11) ')}</g>`;
      s += `<rect x="-26" y="2" width="52" height="7" fill="${COL.red}" transform="rotate(-16)"/>`;
      s += `<path d="M-26 2h52" stroke="#fff" stroke-width="7" stroke-dasharray="4 6" transform="rotate(-16) translate(0 3.5)" opacity="0.9"/>`;
      s += `<g transform="translate(14 9)"><circle r="7.5" fill="${COL.red}" stroke="#fff" stroke-width="1.6"/><path d="M0 -3.6V1" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cy="3.6" r="1.2" fill="#fff"/></g>`;
      return s;
    }
    const express = kind === 'express';
    const tape = express ? COL.gold : '#f3dcae';
    s += `<rect x="-23" y="-6" width="46" height="29" rx="4" fill="${COL.boxDark}"/>`;
    s += `<rect x="-23" y="-23" width="46" height="34" rx="4" fill="${COL.box}"/>`;
    s += `<line x1="-23" y1="-6" x2="23" y2="-6" stroke="${COL.boxLine}" stroke-width="0.8"/>`;
    s += `<rect x="-5" y="-23" width="10" height="34" fill="${tape}" opacity="${express ? 1 : 0.85}"/>`;
    s += `<rect x="-23" y="9" width="46" height="2.4" fill="#000" opacity="0.08"/>`;
    s += barcode(5, 12.5);
    s += `<g transform="translate(0 -7)">${badge(p.cat, 11)}</g>`;
    if (kind === 'dup') {
      const c = DUP_COLORS[dupIndex % DUP_COLORS.length];
      s += `<g class="ms-dup-chip"><rect x="-21" y="12" width="22" height="9.5" rx="2.5" fill="${c}" stroke="#1c0f2b" stroke-width="0.8"/>` +
        `<text x="-10" y="19.6" text-anchor="middle" font-size="7.4" font-weight="800" fill="#1c0f2b">#${(p.group * 37) % 90 + 10}</text></g>`;
      s += `<g class="ms-dup-stamp" opacity="0"><rect x="-20" y="-15" width="40" height="17" rx="3" fill="none" stroke="${COL.red}" stroke-width="2.6" transform="rotate(-12)"/>` +
        `<text x="0" y="-2.3" text-anchor="middle" font-size="11" font-weight="900" fill="${COL.red}" transform="rotate(-12)" letter-spacing="1">DUP</text></g>`;
    }
    if (express) {
      const C = 2 * Math.PI * 9.5;
      s += `<g transform="translate(16 -17)"><circle r="9.5" fill="#3b2400"/><circle class="ms-express-ring" r="9.5" fill="none" stroke="${COL.gold}" stroke-width="2.6" stroke-dasharray="${f1(C)}" stroke-dashoffset="0" transform="rotate(-90)" stroke-linecap="round"/>` +
        `<circle r="6.6" fill="${COL.gold}"/><g transform="scale(0.78)">${ICONS.bolt.replace('#fff', '#3b2400')}</g></g>`;
    }
    return s;
  }

  /* ---------- warehouse ---------- */
  function tree(x, y, r) { return `<circle cx="${x}" cy="${y}" r="${r}" fill="#3d8f5f"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.3}" r="${r * 0.45}" fill="#fff" opacity="0.12"/>`; }
  function crate(x, y, w, h, c) {
    return `<rect x="${f1(x + 1.5)}" y="${f1(y + 2)}" width="${w}" height="${h}" rx="1.5" fill="#000" opacity="0.3"/><rect x="${f1(x)}" y="${f1(y)}" width="${w}" height="${h}" rx="1.5" fill="${c}"/>` +
      `<rect x="${f1(x + w / 2 - 1.5)}" y="${f1(y)}" width="3" height="${h}" fill="#fff" opacity="0.25"/>`;
  }
  function beltPath() {
    const r = T.R;
    return `M${T.START_X - 10} ${T.A_Y}H${T.TURN_X}A${r} ${r} 0 0 1 ${T.TURN_X} ${T.B_Y}H${T.END_X - 14}`;
  }
  function warehouseMarkup(uid) {
    const rnd = seeded(1111);
    let s = `<defs>
      <pattern id="${uid}-tiles" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="${COL.floor}"/><path d="M40 0H0V40" fill="none" stroke="${COL.tile}" stroke-width="1"/></pattern>
      <pattern id="${uid}-hazard" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="12" height="12" fill="#2a0f1c"/><rect width="6" height="12" fill="${COL.red}"/></pattern>
      <pattern id="${uid}-mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0L6 6M6 0L0 6" stroke="#8d78b8" stroke-width="0.6" opacity="0.6"/></pattern>
      <radialGradient id="${uid}-glow" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="#ff8a3d" stop-opacity="0.35"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>
      <linearGradient id="${uid}-chute" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05020a"/><stop offset="1" stop-color="#1c0f2b"/></linearGradient>
    </defs>`;
    // floor and back wall
    s += `<rect width="400" height="600" fill="url(#${uid}-tiles)"/>`;
    s += `<rect width="400" height="112" fill="${COL.plum}"/><rect y="0" width="400" height="112" fill="url(#${uid}-glow)"/>`;
    // shelving racks with stock
    for (let rack = 0; rack < 2; rack++) {
      const rx = rack ? 262 : 8, rw = 130;
      s += `<rect x="${rx}" y="38" width="${rw}" height="64" fill="#2a1840" stroke="#4a3466" stroke-width="1"/>`;
      for (let row = 0; row < 2; row++) {
        const y = 42 + row * 30;
        s += `<rect x="${rx}" y="${y + 24}" width="${rw}" height="3" fill="#ff8a3d" opacity="0.8"/>`;
        let x = rx + 4;
        while (x < rx + rw - 14) {
          const w = 10 + Math.floor(rnd() * 12), h = 12 + Math.floor(rnd() * 10);
          const c = rnd() < 0.7 ? ['#c98f55', '#d8a568', '#b97f47'][Math.floor(rnd() * 3)] : [COL.purple, COL.mint, COL.orange][Math.floor(rnd() * 3)];
          if (x + w > rx + rw - 3) break;
          s += crate(x, y + 24 - h, w, h, c);
          x += w + 3;
        }
      }
    }
    // campaign sign: neon "MEGA SALE"
    s += `<g class="ms-sign"><rect x="146" y="30" width="108" height="56" rx="10" fill="#12081d" stroke="#4a3466"/>`;
    s += `<text x="200" y="55" text-anchor="middle" font-size="19" font-weight="900" fill="none" stroke="${COL.orange}" stroke-width="1.3" letter-spacing="1.5">MEGA</text>`;
    s += `<text x="200" y="77" text-anchor="middle" font-size="19" font-weight="900" fill="${COL.orange}" letter-spacing="1.5" class="ms-neon">SALE</text></g>`;
    // bunting
    let b = '';
    for (let i = 0; i < 20; i++) {
      const x = 4 + i * 20.5, y = 8 + Math.sin(i / 19 * Math.PI) * 9;
      b += `<path d="M${f1(x)} ${f1(y)}l10 0l-5 11z" fill="${[COL.orange, COL.purple, COL.mint, COL.gold][i % 4]}"/>`;
    }
    s += `<path d="M0 8Q200 26 400 8" fill="none" stroke="#6b5590" stroke-width="1"/>${b}`;
    // status lights along the wall
    s += `<g class="ms-lights">`;
    for (let i = 0; i < 12; i++) s += `<circle class="ms-light" style="animation-delay:-${f1(i * 0.17)}s" cx="${f1(16 + i * 33.5)}" cy="106" r="3.2"/>`;
    s += `</g>`;
    s += `<rect y="111" width="400" height="3" fill="#4a3466"/>`;
    // inbound doorway with strip curtain
    s += `<rect x="0" y="134" width="22" height="88" fill="#12081d"/><rect x="18" y="130" width="6" height="96" rx="2" fill="#4a3466"/>`;
    for (let i = 0; i < 4; i++) s += `<rect x="${2 + i * 4.5}" y="136" width="3.6" height="84" fill="#9fd8ff" opacity="0.18"/>`;
    s += `<text x="12" y="128" text-anchor="middle" font-size="6.5" font-weight="800" fill="${COL.lav2}" letter-spacing="0.5">IN</text>`;
    // the U-shaped inner floor: packing stations, robot arm, floor decal
    s += `<text x="186" y="268" text-anchor="middle" font-size="30" font-weight="900" fill="#3a2552" letter-spacing="3">11.11</text>`;
    s += `<rect x="70" y="226" width="56" height="26" rx="3" fill="#4a3466"/><rect x="70" y="250" width="56" height="4" fill="#2a1840"/>` + crate(76, 230, 14, 12, '#d8a568') + crate(94, 233, 11, 9, '#c98f55') + `<rect x="109" y="231" width="12" height="9" rx="1" fill="#1c0f2b" stroke="${COL.mint}" stroke-width="0.8"/>`;
    s += `<rect x="232" y="276" width="50" height="20" rx="3" fill="#4a3466"/>` + crate(238, 279, 12, 11, '#d8a568') + crate(254, 281, 16, 9, '#b97f47');
    s += `<g transform="translate(250 236)"><circle r="11" fill="#4a3466" stroke="#6b5590"/><g class="ms-arm"><rect x="-3" y="-30" width="6" height="30" rx="3" fill="${COL.orange}"/><circle cy="-30" r="4.5" fill="#6b5590"/><g class="ms-arm2" transform="translate(0 -30)"><rect x="-2.5" y="-20" width="5" height="20" rx="2.5" fill="${COL.orange}"/><path d="M-5 -20h10l-2 -5h-6z" fill="#c9b6ff"/></g></g><circle r="4" fill="#c9b6ff"/></g>`;
    // backlog cage at the end of the line
    const c = T.cage;
    s += `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="4" fill="#12081d" stroke="#6b5590" stroke-width="1.5"/>`;
    s += `<g class="ms-cage-stack"></g>`;
    s += `<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="4" fill="url(#${uid}-mesh)" pointer-events="none"/>`;
    s += `<rect x="${c.x + 4}" y="${c.y + 3}" width="${c.w - 8}" height="10" rx="3" fill="#12081d" opacity="0.9"/><text x="${c.x + c.w / 2}" y="${c.y + 10.6}" text-anchor="middle" font-size="7" font-weight="800" fill="${COL.lav}" letter-spacing="0.6">BACKLOG</text>`;
    // the conveyor: rails, rubber, moving rollers
    const d = beltPath();
    s += `<path d="${d}" fill="none" stroke="#0b0414" stroke-width="${T.BELT_W + 14}" opacity="0.5" transform="translate(3 5)"/>`;
    s += `<path d="${d}" fill="none" stroke="#9a88bf" stroke-width="${T.BELT_W + 10}"/>`;
    s += `<path d="${d}" fill="none" stroke="#5b4a7a" stroke-width="${T.BELT_W + 4}"/>`;
    s += `<path d="${d}" fill="none" stroke="#1a1024" stroke-width="${T.BELT_W}"/>`;
    s += `<path class="ms-rollers" d="${d}" fill="none" stroke="#3b2b52" stroke-width="${T.BELT_W - 6}" stroke-dasharray="3 11"/>`;
    s += `<path class="ms-belt-glow" d="${d}" fill="none" stroke="${COL.lav}" stroke-width="${T.BELT_W + 10}" opacity="0"/>`;
    // the end roller and the slide into the backlog cage
    s += `<path d="M${T.END_X - 14} ${T.B_Y - 31}V${T.B_Y + 31}" stroke="#c9b6ff" stroke-width="4" stroke-linecap="round"/>`;
    s += `<path d="M${T.END_X - 18} ${T.B_Y + 20}L${c.x + 10} ${c.y + 8}" stroke="#6b5590" stroke-width="10" stroke-linecap="round" opacity="0.6"/>`;
    // scanner arch over the top belt
    s += `<g transform="translate(132 0)"><rect x="-4" y="134" width="8" height="88" rx="3" fill="#4a3466"/><rect x="-14" y="132" width="28" height="9" rx="3" fill="#6b5590"/>` +
      `<rect x="-3" y="141" width="6" height="74" fill="${COL.red}" opacity="0.18" class="ms-scan"/><circle cy="136.5" r="2.4" fill="${COL.mint}" class="ms-scan-led"/></g>`;
    // motor hub in the middle of the curve (the breakdown wrench appears here)
    s += `<g transform="translate(${T.motor.x} ${T.motor.y})"><circle r="24" fill="#2a1840" stroke="#6b5590" stroke-width="2"/><g class="ms-gear">` +
      Array.from({ length: 8 }, (_, i) => `<rect x="-3" y="-21" width="6" height="7" rx="1" fill="#8d78b8" transform="rotate(${i * 45})"/>`).join('') +
      `<circle r="14" fill="#8d78b8"/><circle r="5" fill="#2a1840"/></g></g>`;
    // "drop zone" guide arrows between the belt and the lanes
    for (let i = 0; i < 4; i++) {
      const x = 50 + i * 100;
      if (i === 0) continue;
      s += `<path class="ms-guide" style="animation-delay:-${i * 0.25}s" d="M${x - 7} 396l7 7l7 -7M${x - 7} 406l7 7l7 -7" fill="none" stroke="#6b5590" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    return s;
  }

  /* ---------- lanes ---------- */
  function lanesMarkup(uid) {
    let s = '';
    CFG.lanes.forEach((ln, i) => {
      const x0 = i * 100, cx = x0 + 50, reject = ln.id === 'reject';
      s += `<g class="ms-lane${reject ? ' reject' : ''}" data-lane="${i}" style="--lane:${ln.color}">`;
      s += `<rect class="ms-lane-zone" x="${x0 + 3}" y="${T.LANE_TOP}" width="94" height="${600 - T.LANE_TOP - 3}" rx="16" fill="${ln.color}" fill-opacity="0.1" stroke="${reject ? 'none' : ln.color}" stroke-opacity="0.5" stroke-width="1.5"/>`;
      if (reject) s += `<rect x="${x0 + 3}" y="${T.LANE_TOP}" width="94" height="${600 - T.LANE_TOP - 3}" rx="16" fill="none" stroke="url(#${uid}-hazard)" stroke-width="5"/>`;
      // chute mouth
      if (reject) {
        s += `<path d="M${x0 + 16} 452h68l-8 64h-52z" fill="#3a0f22" stroke="${ln.color}" stroke-width="2.5" stroke-linejoin="round"/>`;
        s += `<rect x="${x0 + 12}" y="446" width="76" height="10" rx="4" fill="#5a1a33" stroke="${ln.color}" stroke-width="2"/>`;
        s += `<path d="M${x0 + 34} 462v46M${x0 + 50} 462v46M${x0 + 66} 462v46" stroke="#000" stroke-opacity="0.3" stroke-width="3"/>`;
      } else {
        s += `<rect x="${x0 + 13}" y="450" width="74" height="62" rx="14" fill="url(#${uid}-chute)" stroke="${ln.color}" stroke-width="3"/>`;
        s += `<path d="M${x0 + 20} 500h60" stroke="${ln.color}" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="6 4" class="ms-chute-belt"/>`;
      }
      s += `<g transform="translate(${cx} 481)"><circle r="17" fill="${ln.color}" stroke="#fff" stroke-width="2.4"/><g transform="scale(1.45)">${ICONS[LANE_ICON[i]]}</g></g>`;
      s += `<text x="${cx}" y="533" text-anchor="middle" font-size="11.5" font-weight="800" fill="#fff" letter-spacing="0.2">${ln.label}</text>`;
      // loading dock with a roll-up door
      s += `<rect x="${x0 + 20}" y="545" width="60" height="44" rx="5" fill="#12081d" stroke="${reject ? '#5a1a33' : '#4a3466'}" stroke-width="1.5"/>`;
      for (let k = 0; k < 5; k++) s += `<rect x="${x0 + 24}" y="${549 + k * 7.6}" width="52" height="5" rx="1" fill="${reject ? '#3a0f22' : '#2a1840'}"/>`;
      s += `<circle class="ms-lane-led" cx="${x0 + 16}" cy="${T.LANE_TOP + 12}" r="3.4" fill="${ln.color}"/><circle class="ms-lane-led" cx="${x0 + 84}" cy="${T.LANE_TOP + 12}" r="3.4" fill="${ln.color}"/>`;
      s += `<rect class="ms-lane-flash" x="${x0 + 3}" y="${T.LANE_TOP}" width="94" height="${600 - T.LANE_TOP - 3}" rx="16" fill="${ln.color}" opacity="0"/>`;
      // offline overlay (scanner incident)
      s += `<g class="ms-lane-off" opacity="0"><rect x="${x0 + 3}" y="${T.LANE_TOP}" width="94" height="${600 - T.LANE_TOP - 3}" rx="16" fill="#0b0414" opacity="0.86"/>` +
        `<text x="${cx}" y="468" text-anchor="middle" font-size="10" font-weight="900" fill="${COL.red}" letter-spacing="1">OFFLINE</text>` +
        `<g class="ms-reboot" transform="translate(${cx} 506)"><circle r="23" fill="${COL.red}" stroke="#fff" stroke-width="2.5"/><g transform="scale(1.45)">${ICONS.power}</g></g>` +
        `<text x="${cx}" y="548" text-anchor="middle" font-size="9" font-weight="800" fill="#fff">TAP TO REBOOT</text></g>`;
      s += `</g>`;
    });
    return s;
  }

  /* ---------- welcome demo (CSS-animated loop, 6 s) ---------- */
  function demoMarkup() {
    const p = { kind: 'regular', cat: 'elec' };
    let s = `<svg viewBox="0 0 300 176" role="img" aria-label="Demo: a package arrives on the conveyor, gets dragged into the matching orange lane and ships for points.">`;
    s += `<rect width="300" height="176" fill="${COL.floor}"/><rect width="300" height="26" fill="${COL.plum}"/>`;
    for (let i = 0; i < 15; i++) s += `<path d="M${4 + i * 20} 4l10 0l-5 10z" fill="${[COL.orange, COL.purple, COL.mint, COL.gold][i % 4]}"/>`;
    s += `<path d="M-10 62H310" stroke="#9a88bf" stroke-width="56"/><path d="M-10 62H310" stroke="#1a1024" stroke-width="46"/>`;
    s += `<path class="d-rollers" d="M-10 62H310" stroke="#3b2b52" stroke-width="40" stroke-dasharray="3 11"/>`;
    const lanes = [['elec', COL.orange], ['fash', COL.purple], ['home', COL.mint]];
    lanes.forEach(([c, col], i) => {
      const cx = 60 + i * 90;
      s += `<g class="d-lane${i === 0 ? ' d-target' : ''}"><rect x="${cx - 40}" y="112" width="80" height="60" rx="12" fill="${col}" fill-opacity="0.12" stroke="${col}" stroke-opacity="0.6" stroke-width="1.5"/>` +
        `<rect x="${cx - 30}" y="118" width="60" height="44" rx="11" fill="#05020a" stroke="${col}" stroke-width="2.5"/>` +
        `<g transform="translate(${cx} 140)"><circle r="13" fill="${col}" stroke="#fff" stroke-width="2"/><g transform="scale(1.1)">${ICONS[c]}</g></g></g>`;
    });
    s += `<rect class="d-flash" x="20" y="112" width="80" height="60" rx="12" fill="${COL.orange}" opacity="0"/>`;
    s += `<g class="d-pkg"><g class="d-pkg-in">${packageMarkup(p, 0)}</g></g>`;
    s += `<text class="d-plus" x="60" y="104" text-anchor="middle" font-size="17" font-weight="900" fill="${COL.mint}" stroke="#1c0f2b" stroke-width="4" paint-order="stroke">+100</text>`;
    s += `<g class="d-combo"><rect x="196" y="88" width="88" height="20" rx="10" fill="${COL.gold}"/><text x="240" y="102" text-anchor="middle" font-size="10.5" font-weight="900" fill="#3b2400">COMBO ×1.5</text></g>`;
    s += `<g class="d-hand"><circle r="10" fill="#fff" opacity="0.35"/><path d="M-1 -6C-1 -8 2 -8 2 -6V1L5 0.5C7 0.2 8 1.5 7.5 3.5L6 9H-2L-5 3C-6 1 -4 0 -3 1.5L-1 3.5Z" fill="#fff" stroke="#1c0f2b" stroke-width="1.2" stroke-linejoin="round"/></g>`;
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
    card: `<svg viewBox="0 0 24 24" ${S}><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 15l5-4 4 3 3-2 6 4"/><circle cx="16" cy="9" r="1.5"/></svg>`,
    download: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M5 21h14"/></svg>`,
    close: `<svg viewBox="0 0 24 24" ${S}><path d="M6 6l12 12M18 6L6 18"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" ${S}><path d="M3 12l9-8 9 8M5 10v10h14V10"/></svg>`,
    restart: `<svg viewBox="0 0 24 24" ${S}><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" ${S}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>`,
    medal: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="15" r="6"/><path d="M8.5 10L6 3h4l2 5M15.5 10L18 3h-4l-2 5"/></svg>`,
    box: `<svg viewBox="0 0 24 24" ${S}><path d="M3 7.5L12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5L12 12l9-4.5M12 12v9"/></svg>`,
    bolt: `<svg viewBox="0 0 24 24" ${S}><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
    star: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/></svg>`,
    robot: `<svg viewBox="0 0 24 24" ${S}><rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4M9 13h.01M15 13h.01M9 16h6"/></svg>`,
    tag: `<svg viewBox="0 0 24 24" ${S}><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>`,
    alert: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>`,
    wrench: `<svg viewBox="0 0 24 24" ${S}><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/></svg>`
  };
  const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false"><rect width="32" height="32" rx="9" fill="${COL.plum2}"/>
    <path d="M7 12.5L16 8l9 4.5v9L16 26l-9-4.5z" fill="${COL.box}"/><path d="M7 12.5L16 17l9-4.5" fill="none" stroke="${COL.boxDark}" stroke-width="1.4"/><path d="M16 17v9" stroke="${COL.boxDark}" stroke-width="1.4"/>
    <path d="M11.5 10.2l9 4.5" stroke="#f3dcae" stroke-width="2.4"/><path d="M23 3.5l-4.6 6.3h3.2l-1 5 4.7-6.4h-3.2z" fill="${COL.gold}" stroke="${COL.plum2}" stroke-width="0.8"/></svg>`;

  root.MegaSaleArt = { COL, CAT_COLOR, DUP_COLORS, ICONS, ICON, LOGO, packageMarkup, warehouseMarkup, lanesMarkup, demoMarkup, badge, beltPath };
})(typeof window !== 'undefined' ? window : globalThis);
