// Original vector art: shapes, symbols and icons. No emoji, no third-party artwork.
import React from 'react';

export const FILL = { lav: '#b69cff', cyan: '#6fd6ff', mint: '#6ff0c0', amber: '#ffc46b' };
let pid = 0;

function shapePath(shape, s) {
  const h = s / 2;
  if (shape === 'circle') return <circle cx={h} cy={h} r={h * 0.82} />;
  if (shape === 'triangle') return <polygon points={`${h},${s * 0.1} ${s * 0.92},${s * 0.88} ${s * 0.08},${s * 0.88}`} />;
  if (shape === 'square') return <rect x={s * 0.14} y={s * 0.14} width={s * 0.72} height={s * 0.72} rx={s * 0.08} />;
  return <polygon points={`${h},${s * 0.06} ${s * 0.94},${h} ${h},${s * 0.94} ${s * 0.06},${h}`} />;
}

/** One Rule Roulette glyph: shape, colour (or pattern in colour-free mode). */
export function Glyph({ shape, fill, size = 34 }) {
  const id = 'p' + ++pid;
  const isPattern = !FILL[fill];
  const ink = isPattern ? '#eef0ff' : FILL[fill];
  let paint = ink, defs = null, stroke = 'none', sw = 0;
  if (isPattern) {
    if (fill === 'stripes') { defs = <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill={ink} /></pattern>; paint = `url(#${id})`; stroke = ink; sw = 2; }
    else if (fill === 'dots') { defs = <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3.5" r="1.8" fill={ink} /></pattern>; paint = `url(#${id})`; stroke = ink; sw = 2; }
    else if (fill === 'ring') { paint = 'none'; stroke = ink; sw = 3.2; }
  }
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      {defs && <defs>{defs}</defs>}
      <g fill={paint} stroke={stroke} strokeWidth={sw} strokeLinejoin="round">{shapePath(shape, size)}</g>
    </svg>
  );
}

/** A Rule Roulette card: 1–3 glyphs. */
export function Card({ card, big }) {
  const n = card.n; const size = big ? 46 : 30;
  return (
    <span className={'rr-card' + (big ? ' big' : '')}>
      {Array.from({ length: n }, (_, i) => <Glyph key={i} shape={card.shape} fill={card.fill} size={size} />)}
    </span>
  );
}

/** Memory Vault symbols: distinct outlines, one colour. */
export function Symbol({ name, size = 36 }) {
  const s = size, h = s / 2, P = { fill: 'none', stroke: 'currentColor', strokeWidth: 3, strokeLinejoin: 'round', strokeLinecap: 'round' };
  const pts = (arr) => arr.map(([x, y]) => `${x * s},${y * s}`).join(' ');
  let el;
  switch (name) {
    case 'circle': el = <circle cx={h} cy={h} r={s * 0.36} {...P} />; break;
    case 'triangle': el = <polygon points={pts([[0.5, 0.14], [0.88, 0.84], [0.12, 0.84]])} {...P} />; break;
    case 'square': el = <rect x={s * 0.17} y={s * 0.17} width={s * 0.66} height={s * 0.66} rx={s * 0.06} {...P} />; break;
    case 'diamond': el = <polygon points={pts([[0.5, 0.1], [0.9, 0.5], [0.5, 0.9], [0.1, 0.5]])} {...P} />; break;
    case 'star': el = <polygon points={pts([[0.5, 0.1], [0.61, 0.38], [0.9, 0.39], [0.67, 0.57], [0.75, 0.86], [0.5, 0.69], [0.25, 0.86], [0.33, 0.57], [0.1, 0.39], [0.39, 0.38]])} {...P} />; break;
    case 'plus': el = <path d={`M${h} ${s * 0.16}V${s * 0.84}M${s * 0.16} ${h}H${s * 0.84}`} {...P} strokeWidth={4} />; break;
    case 'hex': el = <polygon points={pts([[0.5, 0.1], [0.85, 0.3], [0.85, 0.7], [0.5, 0.9], [0.15, 0.7], [0.15, 0.3]])} {...P} />; break;
    default: el = <polygon points={pts([[0.56, 0.08], [0.24, 0.55], [0.48, 0.55], [0.42, 0.92], [0.76, 0.42], [0.52, 0.42]])} {...P} />;
  }
  return <svg width={s} height={s} viewBox={`0 0 ${s} ${s}`} aria-hidden="true">{el}</svg>;
}

/** Small line icons for rules, modules and controls. */
export function Icon({ name, size = 20 }) {
  const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' };
  const d = {
    parity: <><circle cx="8" cy="12" r="3.2" {...P} /><circle cx="16" cy="9" r="2.2" {...P} /><circle cx="16" cy="15" r="2.2" {...P} /></>,
    scale: <path d="M4 12h16M9 7l-5 5 5 5M15 7l5 5-5 5" {...P} />,
    plus: <path d="M12 5v14M5 12h14" {...P} />,
    up: <path d="M12 19V5M6 11l6-6 6 6" {...P} />,
    seq: <><circle cx="5" cy="12" r="1.6" {...P} /><circle cx="11" cy="12" r="1.6" {...P} /><path d="M16 12h4M18 10l2 2-2 2" {...P} /></>,
    shape: <><path d="M4 18l4-8 4 8z" {...P} /><circle cx="16.5" cy="10" r="3.5" {...P} /></>,
    drop: <path d="M12 3.5c3 4 5.5 7 5.5 10a5.5 5.5 0 0 1-11 0c0-3 2.5-6 5.5-10z" {...P} />,
    pattern: <><rect x="4" y="4" width="16" height="16" rx="3" {...P} /><path d="M4 12l8-8M8 20L20 8M14 20l6-6" {...P} /></>,
    count: <><circle cx="6" cy="12" r="2" {...P} /><circle cx="12" cy="12" r="2" {...P} /><circle cx="18" cy="12" r="2" {...P} /></>,
    read: <path d="M5 19L10.5 5h3L19 19M7.5 13h9" {...P} />,
    size: <path d="M3 18l3.5-10L10 18M4.3 15h4.4M13 18l4.5-13L22 18M14.6 13.5h5.8" {...P} />,
    check: <path d="M5 12.5l4.5 4.5L19 7" {...P} />,
    number: <path d="M9 4L7 20M17 4l-2 16M4 9h16M3 15h16" {...P} />,
    roulette: <><rect x="3" y="6" width="9" height="12" rx="2" {...P} /><rect x="12" y="4" width="9" height="12" rx="2" {...P} /></>,
    stroop: <><path d="M5 18L9 6h2l4 12M6.6 13h6.8" {...P} /><circle cx="18.5" cy="7" r="2.5" {...P} /></>,
    aiqc: <><rect x="4" y="6" width="16" height="12" rx="3" {...P} /><path d="M9 11v1M15 11v1M9.5 15h5M12 3v3" {...P} /></>,
    memory: <><rect x="5" y="10" width="14" height="10" rx="2.5" {...P} /><path d="M8 10V7.5a4 4 0 0 1 8 0V10M12 14v2" {...P} /></>,
    notify: <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" {...P} />,
    focus: <><circle cx="12" cy="12" r="8" {...P} /><circle cx="12" cy="12" r="3.5" {...P} /></>,
    pause: <path d="M9 6v12M15 6v12" {...P} strokeWidth="2.4" />,
    play: <path d="M8 5.5v13l10.5-6.5z" {...P} />,
    inbox: <path d="M4 13l2.5-7h11l2.5 7v5H4zM4 13h5l1 2h4l1-2h5" {...P} />,
    lock: <><rect x="6" y="11" width="12" height="9" rx="2" {...P} /><path d="M9 11V8.5a3 3 0 0 1 6 0V11" {...P} /></>,
    bolt: <path d="M13 3L6 13h5l-1 8 7-10h-5z" {...P} />,
    now: <path d="M13 3L6 13h5l-1 8 7-10h-5z" {...P} />,
    later: <><circle cx="12" cy="12" r="8" {...P} /><path d="M12 8v4.5l3 2" {...P} /></>,
    dismiss: <path d="M7 7l10 10M17 7L7 17" {...P} />,
    undo: <path d="M9 7L4 12l5 5M4 12h10a5 5 0 0 1 0 10h-2" {...P} />,
    share: <path d="M12 4v11M7.5 8.5L12 4l4.5 4.5M5 13v6h14v-6" {...P} />,
    home: <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" {...P} />,
    replay: <path d="M5 12a7 7 0 1 0 2-5M5 4v4h4" {...P} />,
    sound: <path d="M5 10v4h3l4 3.5v-11L8 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" {...P} />,
    mute: <path d="M5 10v4h3l4 3.5v-11L8 10zM16 10l5 5M21 10l-5 5" {...P} />,
    chart: <path d="M4 19h16M7 16V10M12 16V6M17 16v-4" {...P} />,
    book: <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5zM5 20.5A2.5 2.5 0 0 1 7.5 18H19v3H7.5" {...P} />,
    gear: <><circle cx="12" cy="12" r="3" {...P} /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8" {...P} /></>,
    info: <><circle cx="12" cy="12" r="8.5" {...P} /><path d="M12 11v5M12 8v.01" {...P} /></>,
    copy: <><rect x="8" y="8" width="11" height="12" rx="2" {...P} /><path d="M5 15V5a1 1 0 0 1 1-1h9" {...P} /></>,
    save: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19h14" {...P} />,
    close: <path d="M6 6l12 12M18 6L6 18" {...P} />,
    trophy: <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" {...P} />,
    gym: <path d="M3 10v4M6 8v8M18 8v8M21 10v4M6 12h12" {...P} />,
    calendar: <><rect x="4" y="5.5" width="16" height="14" rx="2.5" {...P} /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" {...P} /></>,
    infinite: <path d="M7.5 9c-4 0-4 6 0 6 3 0 6-6 9-6 4 0 4 6 0 6-3 0-6-6-9-6z" {...P} />,
    swords: <path d="M5 5l9 9M5 5h3.5M5 5v3.5M19 5l-9 9M19 5h-3.5M19 5v3.5M8 17l-3 3M16 17l3 3M7.5 14.5l2 2M16.5 14.5l-2 2" {...P} />,
    dot: <circle cx="12" cy="12" r="3" {...P} />,
  }[name] || <circle cx="12" cy="12" r="3" {...P} />;
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="icon">{d}</svg>;
}

/** The putik mark: two dots joined by a path. */
export function Mark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1.5" y="1.5" width="29" height="29" rx="8" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M9 22.5C9 15 23 17.5 23 10" fill="none" stroke="#b69cff" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="9" cy="22.5" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="23" cy="10" r="3.2" fill="#b69cff" />
    </svg>
  );
}
