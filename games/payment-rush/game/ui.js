/* Payment Rush — presentation layer.
   Builds the DOM once, renders engine state every frame, turns engine events into
   feedback (floating amounts, sparks, banners, sound). Mount anywhere with:
     PaymentRush.mount(document.querySelector('#payment-rush'))

   2.0: a mode hub (Classic, World Tour, Daily Challenge, Boss Battles) and achievements
   sit around the original game. Classic Normal runs exactly the original code path. */
(function (root) {
  'use strict';
  const CFG = root.PaymentRushConfig;
  const E = root.PaymentRushEngine;
  const M = root.PaymentRushModes;
  const P = root.PaymentRushProgress;
  const { Sfx, buzz } = root.PaymentRushAudio;

  const fmt = n => '$' + Math.round(Math.max(0, n)).toLocaleString('en-US');
  const num = n => Math.round(Math.max(0, n)).toLocaleString('en-US');
  const KEYS = { q: 0, w: 1, e: 2, a: 3, s: 4, d: 5, z: 6, x: 7, c: 8, 7: 0, 8: 1, 9: 2, 4: 3, 5: 4, 6: 5, 1: 6, 2: 7, 3: 8 };
  const GW_KEYS = { j: 0, k: 1, l: 2 };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- storage (graceful when localStorage is unavailable) ---------- */
  const Store = (() => {
    const KEY = 'paymentRush.v1';
    let mem = { best: 0, last: null, plays: 0 };
    return {
      load() { try { const v = JSON.parse(root.localStorage.getItem(KEY)); if (v && typeof v === 'object') mem = Object.assign(mem, v); } catch (e) { /* private mode */ } return mem; },
      save(d) { mem = Object.assign({}, mem, d); try { root.localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* keep in memory */ } return mem; }
    };
  })();

  /* ---------- icons (custom SVG, currentColor) ---------- */
  const S = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  const ICON = {
    logo: `<svg viewBox="0 0 28 28" aria-hidden="true"><rect x="3" y="2" width="22" height="24" rx="5" fill="#1a102f" style="stroke:var(--pr-brand)" stroke-width="1.6"/><rect x="7" y="6" width="14" height="7" rx="2" style="fill:var(--pr-brand)"/><circle cx="9.5" cy="18" r="1.6" fill="#ffc84a"/><circle cx="14" cy="18" r="1.6" fill="#f1eef8"/><circle cx="18.5" cy="18" r="1.6" fill="#ff6b5b"/><rect x="8" y="21.5" width="12" height="1.6" rx=".8" fill="#9990ac"/></svg>`,
    pay: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9.2"/><path d="M7.6 12.4l3 3 5.8-6.4" stroke-width="2.4"/></svg>`,
    fraud: `<svg viewBox="0 0 24 24" ${S}><path d="M12 3.2L22 20.5H2z" stroke-width="2.1"/><path d="M12 9.5v5" stroke-width="2.4"/><circle cx="12" cy="17.4" r=".6" fill="currentColor" stroke-width="1.6"/></svg>`,
    declined: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9"/><path d="M5.8 18.2L18.2 5.8"/></svg>`,
    vip: `<svg viewBox="0 0 24 24" ${S}><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor" fill-opacity=".25"/><path d="M5 19h14"/></svg>`,
    double: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9.2"/><path d="M7.5 9.2c.4-1.4 3.6-1.6 3.6.4 0 1.6-3.6 3.2-3.6 5.2h3.8M13.4 9.6l3.6 4.8M17 9.6l-3.6 4.8"/></svg>`,
    slow: `<svg viewBox="0 0 24 24" ${S}><path d="M6 3h12M6 21h12M7 3c0 5 10 5 10 9s-10 4-10 9M17 3c0 5-10 5-10 9s10 4 10 9"/></svg>`,
    shield: `<svg viewBox="0 0 24 24" ${S}><path d="M12 2.8l8 3v6c0 4.8-3.4 8-8 9.4C7.4 19.8 4 16.6 4 11.8v-6z" fill="currentColor" fill-opacity=".2"/><path d="M8.5 12l2.4 2.4L15.6 9.6"/></svg>`,
    time: `<svg viewBox="0 0 24 24" ${S}><circle cx="11" cy="13" r="8"/><path d="M11 9v4l2.5 2M9 2.5h4M19.5 3.5v5M17 6h5"/></svg>`,
    soundOff: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`,
    soundOn: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.6 6.4a7.6 7.6 0 0 1 0 11.2"/></svg>`,
    expand: `<svg viewBox="0 0 24 24" ${S}><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`,
    collapse: `<svg viewBox="0 0 24 24" ${S}><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>`,
    pause: `<svg viewBox="0 0 24 24" ${S}><path d="M9 5v14M15 5v14" stroke-width="2.6"/></svg>`,
    share: `<svg viewBox="0 0 24 24" ${S}><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`,
    card: `<svg viewBox="0 0 24 24" ${S}><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 15l5-4.5 4 3.5 3-2.5 6 5"/><circle cx="16" cy="9" r="1.4"/></svg>`,
    menu: `<svg viewBox="0 0 24 24" ${S}><path d="M10 6L4 12l6 6M4 12h16"/></svg>`,
    trophy: `<svg viewBox="0 0 24 24" ${S}><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4.5c0 3 1.5 4.5 3.7 4.8M16 6h3.5c0 3-1.5 4.5-3.7 4.8M12 13v4M8.5 20h7M10 17h4"/></svg>`,
    medal: `<svg viewBox="0 0 24 24" ${S}><path d="M8 2.8l2.6 5.6M16 2.8l-2.6 5.6"/><circle cx="12" cy="14.5" r="6" fill="currentColor" fill-opacity=".22"/><path d="M12 11.6l.9 1.9 2 .2-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.2z" fill="currentColor" stroke-width="1"/></svg>`,
    // 2.0
    hv: `<svg viewBox="0 0 24 24" ${S}><path d="M6 4h12l3.5 5L12 20.5 2.5 9z" fill="currentColor" fill-opacity=".22"/><path d="M2.5 9h19M9 4l3 16.5L15 4"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" ${S}><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" fill="currentColor" fill-opacity=".18"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7M12 14.5v2.5"/></svg>`,
    rec: `<svg viewBox="0 0 24 24" ${S}><path d="M6 3h9l4 4v14H6z"/><path d="M9 11h7M9 15h7M9 7h3"/></svg>`,
    back: `<svg viewBox="0 0 24 24" ${S}><path d="M14.5 5.5L8 12l6.5 6.5"/></svg>`,
    star: `<svg viewBox="0 0 24 24"><path d="M12 2.6l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5L2.5 9.4l6.6-.8z" fill="currentColor"/></svg>`,
    lockSm: `<svg viewBox="0 0 24 24" ${S}><rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path d="M8.5 11V8a3.5 3.5 0 0 1 7 0v3"/></svg>`,
    check: `<svg viewBox="0 0 24 24" ${S}><path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="2.6"/></svg>`,
    flame: `<svg viewBox="0 0 24 24" ${S}><path d="M12 21c-4 0-6.5-2.6-6.5-6.2 0-3.4 2.5-5.3 3.6-8.3 2.6 1.6 3 3.7 3 5.3 1-.8 1.6-2 1.7-3.5 2.4 1.9 3.7 4.2 3.7 6.6C17.5 18.5 15.6 21 12 21z" fill="currentColor" fill-opacity=".25"/></svg>`,
    play: `<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>`,
    badge: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="9.5" r="6.5" fill="currentColor" fill-opacity=".2"/><path d="M8.5 15l-2 6.5L12 19l5.5 2.5-2-6.5"/></svg>`
  };
  // Achievement glyphs
  const ACH_ICON = {
    coin: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="8.5" fill="currentColor" fill-opacity=".2"/><path d="M14.5 9.2c-.5-1-1.5-1.4-2.5-1.4-1.6 0-2.6.8-2.6 2s1 1.7 2.6 2 2.7.8 2.7 2.1-1.1 2.1-2.7 2.1c-1.1 0-2.1-.5-2.6-1.5M12 6.3v1.5M12 16v1.6"/></svg>`,
    check: ICON.check, crown: ICON.vip, shield: ICON.shield,
    globe: `<svg viewBox="0 0 24 24" ${S}><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/></svg>`,
    trophy: ICON.trophy,
    plug: `<svg viewBox="0 0 24 24" ${S}><path d="M9 3v5M15 3v5M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0zM12 17v4"/></svg>`,
    tag: `<svg viewBox="0 0 24 24" ${S}><path d="M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5z" fill="currentColor" fill-opacity=".2"/><circle cx="8" cy="8.5" r="1.5"/></svg>`,
    calendar: `<svg viewBox="0 0 24 24" ${S}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4M8.5 14.5l2.2 2.2 4.8-4.8"/></svg>`,
    star: ICON.star
  };

  const METHOD_LABEL = { card: 'CARD', wallet: 'WALLET', paynow: 'PAYNOW', pix: 'PIX', qr: 'QR', contactless: 'TAP' };
  const TILE_SYM = { AED: 'Dh', SAR: 'SR', SGD: 'S$', AUD: 'A$', GBP: '£', JPY: '¥', BRL: 'R$' };
  // Register symbols: told apart by shape, not colour
  const QR_SHAPES = [
    ['Triangle', '<path d="M12 4.5l8 14H4z"/>'],
    ['Circle', '<circle cx="12" cy="12" r="7.5"/>'],
    ['Square', '<rect x="5" y="5" width="14" height="14" rx="1.5"/>'],
    ['Star', '<path d="M12 3.5l2.6 5.6 6 .6-4.5 4.1 1.3 6-5.4-3.1-5.4 3.1 1.3-6-4.5-4.1 6-.6z"/>']
  ];
  const qrGlyph = n => `<svg viewBox="0 0 24 24" aria-label="${QR_SHAPES[n][0]}"><g fill="currentColor">${QR_SHAPES[n][1]}</g></svg>`;
  const qrFrame = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5" fill="none" stroke="currentColor" stroke-width="2"/><g transform="translate(5.4 5.4) scale(.55)" fill="currentColor">${QR_SHAPES[n][1]}</g></svg>`;

  function tileInner(t, money) {
    money = money || fmt;
    if (t.type === 'rec') return recInner(t);
    let ico, tag, amt;
    if (t.type === 'pay') { ico = ICON.pay; tag = 'Payment'; amt = money(t.value); }
    else if (t.type === 'vip') { ico = ICON.vip; tag = 'VIP'; amt = money(t.value); }
    else if (t.type === 'fraud') { ico = ICON.fraud; tag = 'Fraud'; amt = money(t.value); }
    else if (t.type === 'declined') { ico = ICON.declined; tag = 'Declined'; amt = money(t.value); }
    else if (t.type === 'hv') { ico = ICON.hv; tag = 'High value'; amt = money(t.value); }
    else if (t.type === 'auth') { ico = ICON.lock; tag = '3D Secure'; amt = money(t.value); }
    else if (t.type === 'sus') { ico = ICON.pay; tag = 'Payment'; amt = money(t.value); }
    else { ico = ICON[t.kind]; tag = 'Power-up'; amt = esc(CFG.power.short[t.kind]); }
    let tagCls = '', strip = '', extra = '';
    if (t.method) { tag = METHOD_LABEL[t.method] || t.method; tagCls = ' m'; }
    if (t.local) { tag = 'LOCAL'; tagCls = ' m local'; }
    if (t.qr != null) { ico = qrFrame(t.qr); tag = 'QR'; tagCls = ' m'; }
    if (t.type === 'sus') strip = `<div class="pr-strip flag"><b aria-hidden="true">!</b>${esc(t.flag)}</div>`;
    if (t.auth) {
      const st = t.auth.stage;
      strip = `<div class="pr-strip auth s-${st}">${st === 'start' ? 'TAP TO VERIFY' : st === 'wait' ? 'VERIFYING…' : 'READY · TAP'}</div>`;
    }
    if (t.state === 'proc') extra = '<div class="pr-proc">Processing</div>';
    if (tag.length > 7 && (tagCls || t.type === 'hv' || t.type === 'auth')) tagCls += ' sm'; // never on classic tiles
    const amtCls = typeof amt === 'string' && amt.length > 6 && money !== fmt ? ' long' : '';
    return strip + `<div class="pr-tile-top"><span class="pr-ico">${ico}</span><span class="pr-tag${tagCls}">${tag}</span></div>` +
           `<div class="pr-amt${amtCls}">${amt}</div><div class="pr-life"><i></i></div>` + extra;
  }
  function recInner(t) {
    const f = v => v.toFixed(2);
    return `<div class="pr-rec"><div class="pr-rec-ref"><span class="pr-ico">${ICON.rec}</span>${esc(t.ref)}${t.dup ? '<b class="dup">×2</b>' : ''}</div>` +
      `<div class="pr-rec-row"><span>Ledger</span><b>${f(t.ledger)}</b></div>` +
      `<div class="pr-rec-row${t.bank == null ? ' gap' : ''}"><span>Bank</span><b>${t.bank == null ? '—' : f(t.bank)}</b></div></div><div class="pr-life"><i></i></div>`;
  }
  function tileClass(t) {
    let c = `pr-tile t-${t.type}${t.kind ? ' k-' + t.kind : ''}`;
    if (t.state === 'proc') c += ' proc';
    else if (t.state !== 'live') c += ' out ' + t.how;
    if (t.auth) c += ' a-' + t.auth.stage;
    if (t.type === 'sus' || t.auth) c += ' has-strip';
    return c;
  }
  const mini = (type, value, kind) => `<div class="pr-mini" aria-hidden="true"><div class="pr-tile t-${type}${kind ? ' k-' + kind : ''}">${tileInner({ type, value, kind })}</div></div>`;
  const miniT = (t, cls) => `<div class="pr-mini${cls ? ' ' + cls : ''}" aria-hidden="true"><div class="${tileClass(Object.assign({ state: 'live' }, t))}">${tileInner(Object.assign({ state: 'live' }, t))}</div></div>`;

  const POWER_TEXT = {
    double: ['2× MONEY', 'Every payment counts double for 5 s'],
    slow:   ['SLOW-MO', 'Payments stay on screen longer for 5 s'],
    shield: ['FRAUD SHIELD', 'Your next mistake is forgiven'],
    time:   ['+3 SECONDS', 'Extra time on the clock']
  };

  /* ---------- original art: modes, cities, bosses ---------- */
  const ART = {
    classic: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="11" fill="#130c24" stroke="rgba(255,255,255,.12)"/>${[0, 1, 2].map(r => [0, 1, 2].map(c => { const col = ['#38f2b0', '#221839', '#ffc84a', '#221839', '#38f2b0', '#ff6b5b', '#a98bff', '#221839', '#38f2b0'][r * 3 + c]; return `<rect x="${7 + c * 12}" y="${7 + r * 12}" width="10" height="10" rx="3" fill="${col}"/>`; }).join('')).join('')}</svg>`,
    tour: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="11" fill="#130c24" stroke="rgba(255,255,255,.12)"/><circle cx="24" cy="26" r="13" fill="none" stroke="#3db8ff" stroke-width="2"/><path d="M11 26h26M24 13c5 4 5 22 0 26M24 13c-5 4-5 22 0 26" fill="none" stroke="#3db8ff" stroke-width="1.5" opacity=".7"/><path d="M8 16c8-9 24-10 32-2" fill="none" stroke="#ffc84a" stroke-width="1.8" stroke-dasharray="3 3"/><path d="M40 14l-5-.6 2.6-3.6z" fill="#ffc84a"/></svg>`,
    daily: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="11" fill="#130c24" stroke="rgba(255,255,255,.12)"/><rect x="10" y="12" width="28" height="26" rx="5" fill="#221839" stroke="#38f2b0" stroke-width="2"/><path d="M10 19h28" stroke="#38f2b0" stroke-width="2"/><path d="M17 9v6M31 9v6" stroke="#38f2b0" stroke-width="2.4" stroke-linecap="round"/><path d="M24 23l1.8 3.7 4 .5-3 2.8.8 4-3.6-2-3.6 2 .8-4-3-2.8 4-.5z" fill="#ffc84a"/></svg>`,
    boss: `<svg viewBox="0 0 48 48" aria-hidden="true"><rect x="2" y="2" width="44" height="44" rx="11" fill="#130c24" stroke="rgba(255,255,255,.12)"/><path d="M12 14l4 4M36 14l-4 4" stroke="#ff6b5b" stroke-width="2.4" stroke-linecap="round"/><rect x="13" y="16" width="22" height="24" rx="5" fill="#3d1514" stroke="#ff6b5b" stroke-width="2"/><path d="M17 24l5 2M31 24l-5 2" stroke="#ff6b5b" stroke-width="2.4" stroke-linecap="round"/><path d="M18 33l3-2 3 2 3-2 3 2" fill="none" stroke="#ffc84a" stroke-width="2" stroke-linejoin="round"/></svg>`
  };
  const SKY = {
    dubai: '<path d="M58 6l3 12v40h-6V18z"/><rect x="18" y="34" width="9" height="24"/><rect x="29" y="28" width="8" height="30"/><rect x="40" y="38" width="10" height="20"/><rect x="66" y="30" width="9" height="28"/><rect x="78" y="22" width="7" height="36"/><path d="M88 58V34q6-10 12 0v24z"/><rect x="104" y="40" width="10" height="18"/>',
    singapore: '<rect x="34" y="22" width="9" height="36"/><rect x="48" y="22" width="9" height="36"/><rect x="62" y="22" width="9" height="36"/><path d="M28 20h50l-4 4H30z"/><circle cx="96" cy="36" r="14" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M96 22v28M82 36h28M86 26l20 20M106 26L86 46" stroke="currentColor" stroke-width="1"/><rect x="10" y="40" width="14" height="18"/>',
    london: '<rect x="22" y="18" width="10" height="40"/><path d="M22 18l5-12 5 12z"/><circle cx="27" cy="26" r="3" fill="#130c24"/><circle cx="76" cy="34" r="17" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M76 17v34M59 34h34M64 22l24 24M88 22L64 46" stroke="currentColor" stroke-width="1"/><path d="M70 58l6-24 6 24z"/><rect x="38" y="38" width="14" height="20"/><rect x="100" y="42" width="14" height="16"/>',
    tokyo: '<path d="M20 58l34-34 34 34z" opacity=".35"/><path d="M60 4l3 10 6 44h-6l-3-30-3 30h-6l6-44z"/><path d="M54 36h12M52 46h16" stroke="currentColor" stroke-width="2"/><rect x="12" y="38" width="12" height="20"/><rect x="80" y="30" width="10" height="28"/><rect x="94" y="40" width="16" height="18"/><rect x="28" y="44" width="10" height="14"/>',
    sydney: '<path d="M14 58h62v-4H14z"/><path d="M22 54q6-22 14 0zM34 54q7-28 16 0zM48 54q6-20 14 0z"/><path d="M78 58q16-34 34 0" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M78 50h34" stroke="currentColor" stroke-width="1.6"/><rect x="66" y="34" width="8" height="24"/>',
    riyadh: '<path d="M54 58V16q7-14 14 0v42z"/><path d="M56 22q5 8 10 0v-2h-10z" fill="#130c24"/><path d="M82 58V28l4-16 4 16v30z"/><circle cx="86" cy="26" r="4"/><rect x="18" y="40" width="12" height="18"/><rect x="34" y="34" width="10" height="24"/><rect x="96" y="40" width="14" height="18"/>',
    saopaulo: '<path d="M4 58q30-26 60-6t60-4v10z" opacity=".35"/><rect x="14" y="30" width="8" height="28"/><rect x="24" y="22" width="9" height="36"/><rect x="35" y="34" width="7" height="24"/><rect x="44" y="18" width="10" height="40"/><rect x="56" y="28" width="8" height="30"/><path d="M76 58V30h2v28zM104 58V30h2v28z"/><path d="M77 30l-8 28M77 30l14 28M105 30l-14 28M105 30l8 28" stroke="currentColor" stroke-width="1"/>'
  };
  const skyline = (c, cls) => `<svg class="${cls || 'pr-sky'}" viewBox="0 0 120 60" aria-hidden="true" style="color:${c.accent}"><rect x="0" y="0" width="120" height="60" rx="8" fill="#130c24"/><circle cx="100" cy="14" r="6" fill="${c.accent}" opacity=".35"/><g fill="currentColor">${SKY[c.id]}</g><rect x="0" y="57" width="120" height="3" fill="currentColor" opacity=".5"/></svg>`;
  const BOSS_ART = {
    meltdown: '<rect x="12" y="18" width="12" height="30" rx="3"/><rect x="26" y="18" width="12" height="30" rx="3"/><rect x="40" y="18" width="12" height="30" rx="3"/><path d="M34 6l-8 14h7l-5 12 11-16h-7l4-10z" fill="#ffc84a"/><circle cx="18" cy="26" r="2" fill="#130c24"/><circle cx="32" cy="40" r="2" fill="#130c24"/><circle cx="46" cy="30" r="2" fill="#130c24"/>',
    blackfriday: '<path d="M14 22h36l-3 30H17z"/><path d="M24 22v-4a8 8 0 0 1 16 0v4" fill="none" stroke="currentColor" stroke-width="3"/><path d="M23 32l6 3M41 32l-6 3" stroke="#130c24" stroke-width="3" stroke-linecap="round"/><path d="M25 44q7-5 14 0" fill="none" stroke="#130c24" stroke-width="3" stroke-linecap="round"/>',
    fraud: '<path d="M8 26q24-14 48 0-2 12-12 12-6 0-8-6h-8q-2 6-8 6-10 0-12-12z"/><circle cx="21" cy="28" r="4" fill="#130c24"/><circle cx="43" cy="28" r="4" fill="#130c24"/><path d="M24 48q8 4 16 0" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
    threeds: '<rect x="12" y="28" width="40" height="28" rx="6"/><path d="M20 28v-6a12 12 0 0 1 24 0v6" fill="none" stroke="currentColor" stroke-width="4"/><path d="M22 38l6 2M42 38l-6 2" stroke="#130c24" stroke-width="3" stroke-linecap="round"/><path d="M26 48h12" stroke="#130c24" stroke-width="3" stroke-linecap="round"/>',
    recon: '<rect x="8" y="12" width="22" height="36" rx="3"/><rect x="34" y="16" width="22" height="36" rx="3"/><path d="M13 22h12M13 28h12M13 34h8M39 26h12M39 32h12M39 38h8" stroke="#130c24" stroke-width="2.4"/><path d="M27 54l10-10M27 44l10 10" stroke="#ff6b5b" stroke-width="3.4" stroke-linecap="round"/>',
    final: '<circle cx="32" cy="36" r="20"/><path d="M32 22v14l9 6" stroke="#130c24" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M18 14l6 6M46 14l-6 6M32 8v6" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>'
  };
  const bossArt = b => `<svg class="pr-boss-art" viewBox="0 0 64 64" aria-hidden="true" style="color:${b.accent}"><rect x="1" y="1" width="62" height="62" rx="14" fill="#130c24" stroke="rgba(255,255,255,.12)"/><g fill="currentColor">${BOSS_ART[b.id]}</g></svg>`;
  const dots = (n, max) => `<span class="pr-dots" role="img" aria-label="Difficulty ${n} of ${max || 5}">${Array.from({ length: max || 5 }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const starsHtml = (n, cls) => `<span class="pr-stars ${cls || ''}" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}">${ICON.star}</i>`).join('')}</span>`;

  const TEMPLATE = () => `
  <div class="pr-shell">
    <header class="pr-top">
      <div class="pr-brand">${ICON.logo}<span>PAYMENT RUSH</span><em class="pr-mode-chip" hidden></em></div>
      <div class="pr-controls">
        <button type="button" class="pr-icon-btn" data-act="pause" aria-label="Pause" hidden>${ICON.pause}</button>
        <button type="button" class="pr-icon-btn" data-act="sound" aria-pressed="false" aria-label="Turn sound on">${ICON.soundOff}</button>
        <button type="button" class="pr-icon-btn" data-act="expand" aria-pressed="false" aria-label="Expand game">${ICON.expand}</button>
      </div>
    </header>

    <section class="pr-panel" data-screen="welcome">
      <div class="pr-hero">
        <div>
          <h1 class="pr-title">PAYMENT<span>RUSH</span></h1>
          <p class="pr-tagline">Make every tap count.</p>
        </div>
        <div class="pr-preview" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <div class="pr-modes" role="list"></div>
      <div class="pr-best pr-hub-foot">
        <button type="button" class="pr-btn pr-ach-btn" data-act="nav" data-to="achievements">${ICON.badge}<span>Achievements</span><b class="pr-ach-count"></b></button>
        <span class="pr-keys">Keyboard: <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> / <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> / <kbd>Z</kbd> <kbd>X</kbd> <kbd>C</kbd></span>
      </div>
    </section>

    <section class="pr-panel" data-screen="classic" hidden>
      <div class="pr-head"><button type="button" class="pr-icon-btn" data-act="nav" data-to="welcome" aria-label="Back to modes">${ICON.back}</button><div><h2>Classic</h2><p>The original 45-second rush</p></div></div>
      <p class="pr-intro">You have 45 seconds. Collect payments, dodge fraud and see how much money you can process.</p>
      <ul class="pr-howto">
        <li>${mini('pay', 120)}<span>Tap <b>green</b></span></li>
        <li>${mini('fraud', 4999)}<span>Avoid <b>red</b></span></li>
        <li>${mini('vip', 750)}<span>Catch <b>gold</b></span></li>
      </ul>
      <div class="pr-list pr-diffs"></div>
    </section>

    <section class="pr-panel" data-screen="tour" hidden>
      <div class="pr-head"><button type="button" class="pr-icon-btn" data-act="nav" data-to="welcome" aria-label="Back to modes">${ICON.back}</button><div><h2>World Tour</h2><p>Seven cities, seven twists</p></div></div>
      <div class="pr-totals"></div>
      <div class="pr-list pr-cities"></div>
    </section>

    <section class="pr-panel" data-screen="bosses" hidden>
      <div class="pr-head"><button type="button" class="pr-icon-btn" data-act="nav" data-to="welcome" aria-label="Back to modes">${ICON.back}</button><div><h2>Boss Battles</h2><p>Beat each boss to face the next</p></div></div>
      <div class="pr-totals"></div>
      <div class="pr-list pr-bosslist"></div>
    </section>

    <section class="pr-panel" data-screen="daily" hidden>
      <div class="pr-head"><button type="button" class="pr-icon-btn" data-act="nav" data-to="welcome" aria-label="Back to modes">${ICON.back}</button><div><h2>Daily Challenge</h2><p>One challenge a day, the same for everyone</p></div></div>
      <div class="pr-daily"></div>
    </section>

    <section class="pr-panel" data-screen="achievements" hidden>
      <div class="pr-head"><button type="button" class="pr-icon-btn" data-act="nav" data-to="welcome" aria-label="Back to modes">${ICON.back}</button><div><h2>Achievements</h2><p class="pr-ach-sub"></p></div></div>
      <div class="pr-achs"></div>
    </section>

    <section class="pr-panel pr-brief" data-screen="brief" hidden></section>

    <section data-screen="game" hidden>
      <div class="pr-hud">
        <div><span class="pr-label pr-gmv-label">Money processed</span><span class="pr-gmv-num">$0</span><span class="pr-sub" hidden></span></div>
        <div class="pr-time"><span class="pr-label">Seconds</span><span class="pr-time-num">45</span></div>
      </div>
      <div class="pr-timebar" style="margin-top:8px"><i></i></div>
      <div class="pr-goal" hidden></div>
      <div class="pr-combo-row" style="margin-top:12px">
        <div class="pr-mult">×1</div>
        <div class="pr-combo-info">
          <div class="pr-combo-line"><span><b class="pr-combo-n">0</b> in a row</span><span class="pr-combo-next"></span></div>
          <div class="pr-combo-bar"><i></i></div>
        </div>
      </div>
      <div class="pr-mech" hidden></div>
      <div class="pr-powers" style="margin:10px 0 14px"></div>
      <div class="pr-stage">
        <div class="pr-board-wrap">
          <div class="pr-bigcount" aria-hidden="true"></div>
          <div class="pr-board" aria-label="Transactions">
            ${Array.from({ length: 9 }, (_, i) => `<div class="pr-slot" data-cell="${i}"></div>`).join('')}
          </div>
          <div class="pr-milestone" aria-hidden="true"></div>
          <div class="pr-banner" role="status"><b></b><span></span></div>
          <div class="pr-cover pr-countin-cover" hidden><div class="pr-countin">3</div></div>
          <div class="pr-cover pr-pause-cover" hidden>
            <div>
              <h2>Paused</h2>
              <p>The clock has stopped. Take a breath.</p>
              <div class="pr-stack">
                <button type="button" class="pr-btn pr-btn-primary" data-act="resume">Resume</button>
                <button type="button" class="pr-btn" data-act="restart">Restart</button>
                <button type="button" class="pr-btn" data-act="quit">Back to start</button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div class="pr-gw" role="group" aria-label="Payment gateways" hidden></div>
    </section>

    <section class="pr-panel pr-over" data-screen="over" hidden></section>

    <p class="pr-foot">An experiment in fun, payments and technology. Built for putik.ai.</p>
  </div>
  <div class="pr-toasts" aria-live="polite"></div>
  <div class="pr-modal" hidden>
    <div class="pr-modal-card" role="dialog" aria-modal="true" aria-label="Score card">
      <img alt="Your Payment Rush score card">
      <p>Right-click or long-press the image to save it.</p>
      <div class="pr-actions-row" style="grid-template-columns:1fr 1fr">
        <button type="button" class="pr-btn" data-act="download">${ICON.card}Download</button>
        <button type="button" class="pr-btn pr-btn-primary" style="min-height:48px;font-size:16px" data-act="close-card">Close</button>
      </div>
    </div>
  </div>`;

  /* ---------- per-mode demo frames shown before a session ---------- */
  const T = (type, value, more) => Object.assign({ type, value }, more || {});
  function demoFrames(sess) {
    const F = (sess.rules && sess.rules.features) || {};
    const fr = [];
    const id = sess.id;
    const sus = () => fr.push({ tiles: [T('pay', 84), T('sus', 140, { flag: 'Geo mismatch' }), T('pay', 62)], tap: 0, skip: 1, note: 'A red flag on a payment is fraud in disguise. Let it expire for a bonus.' });
    const auth = () => {
      fr.push({ tiles: [T('auth', 180, { auth: { stage: 'start' } })], tap: 0, note: '3D Secure: tap once to start the bank check…' });
      fr.push({ tiles: [T('auth', 180, { auth: { stage: 'wait' } })], tap: -1, note: '…wait while it verifies (tapping now does nothing)…' });
      fr.push({ tiles: [T('auth', 180, { auth: { stage: 'confirm' } })], tap: 0, note: '…then tap again on READY before the window closes.' });
    };
    const cap = () => fr.push({ tiles: [T('pay', 90, { state: 'proc' }), T('hv', 1200, { state: 'proc' }), T('pay', 45, { state: 'proc' })], tap: -1, sign: capSign(3, 3), note: 'The processor has three lanes. When all are busy, taps wait. No penalty, just lost time.' });
    const hv = () => fr.push({ tiles: [T('pay', 60), T('hv', 1800), T('pay', 40)], tap: 1, note: 'High-value payments are worth much more but leave fast. Grab them first.' });
    if (sess.mode === 'classic') { sus(); auth(); cap(); hv(); return fr; }
    if (F.methods && F.methods.rotateMs < 1e8) {
      const [a, b] = F.methods.start || F.methods.list.slice(0, 2);
      const other = F.methods.list.find(m => m !== a && m !== b);
      fr.push({ tiles: [T('pay', 70, { method: a }), T('pay', 55, { method: other }), T('pay', 90, { method: b })], tap: 0, skip: 1, sign: methodSign([a, b]), note: `Only take what the sign accepts. ${METHOD_LABEL[other]} isn't on it right now, so let it go.` });
      fr.push({ tiles: [T('pay', 70, { method: a }), T('pay', 55, { method: other }), T('pay', 90, { method: b })], tap: 2, skip: 1, sign: methodSign([a, b]), note: 'The sign changes every few seconds. It flashes before it does.' });
    }
    if (F.qr) {
      fr.push({ tiles: [T('pay', 70, { qr: 0 }), T('pay', 55, { qr: 1 }), T('pay', 40)], tap: 0, skip: 1, sign: qrSign(0), note: 'QR payments must match the symbol on your register.' });
      fr.push({ tiles: [T('pay', 70, { qr: 2 }), T('pay', 55, { qr: 1 }), T('pay', 40)], tap: 1, skip: 0, sign: qrSign(1), note: 'Every few QR payments the register changes symbol. Plain payments are always fine.' });
    }
    if (F.gateways) {
      const G = F.gateways.list;
      if (G.some(g => g.local)) {
        fr.push({ tiles: [T('pay', 70, { local: true }), T('pay', 55), T('vip', 400)], tap: 0, sign: gwSign(G, ['up', 'up', 'up'], 0), note: 'LOCAL debit cards only go through the Local switch. Others can use any gateway.' });
        fr.push({ tiles: [T('pay', 70, { local: true }), T('pay', 55), T('vip', 400)], tap: 1, skip: 0, sign: gwSign(G, ['down', 'up', 'up'], 1), note: 'When Local is down, switch to another gateway and leave LOCAL cards alone.' });
      } else {
        fr.push({ tiles: [T('pay', 70), T('pay', 55), T('pay', 120)], tap: -1, sign: gwSign(G, ['down', 'up', 'slow'], 0), note: 'A gateway is DOWN. Routing payments into it hurts.' });
        fr.push({ tiles: [T('pay', 70), T('pay', 55), T('pay', 120)], tap: 0, sign: gwSign(G, ['down', 'up', 'slow'], 1), note: 'Switch to one that is UP (tap it, or press J K L). SLOW works at half value.' });
      }
    }
    if (F.recon) {
      fr.push({ tiles: [T('rec', 0, { ref: 'TX4821', ledger: 245.1, bank: 254.1 }), T('rec', 0, { ref: 'TX1307', ledger: 88.5, bank: 88.5 }), T('rec', 0, { ref: 'TX5560', ledger: 410, bank: null })], tap: 0, skip: 1, note: 'Ledger and bank disagree? Flag it. Here the digits are swapped.' });
      fr.push({ tiles: [T('rec', 0, { ref: 'TX4821', ledger: 245.1, bank: 254.1 }), T('rec', 0, { ref: 'TX1307', ledger: 88.5, bank: 88.5 }), T('rec', 0, { ref: 'TX5560', ledger: 410, bank: null })], tap: 2, skip: 1, note: 'Bank side missing (—) or a record shown ×2? Flag those too. Matching records: leave them.' });
    }
    if (F.authShare || (sess.rules && sess.rules.objective && sess.rules.objective.kind === 'auth')) auth();
    if (F.capacity) cap();
    if (F.backlog) fr.push({ tiles: [T('pay', 70), T('pay', 55, { state: 'out', how: 'expired' }), T('pay', 90)], tap: 0, sign: backlogSign(3, F.backlog.max), note: 'Missed payments pile into the backlog. Successful ones slowly clear it. Fill it and it is over.' });
    if (F.health) fr.push({ tiles: [T('fraud', 4999), T('pay', 70), T('declined', 30)], tap: 1, skip: 0, sign: healthSign(F.health.max, F.health.max), note: F.health.max === 1 ? 'One wrong tap ends the run. Missing a payment does not.' : 'Mistakes cost health. Run out and the boss wins.' });
    const p = sess.cfg.phases[2].weights;
    if (p.sus || (sess.rules && sess.rules.events && sess.rules.events.includes('fraudAttack') && sess.mode === 'boss')) sus();
    if (p.hv && !F.capacity) hv();
    if (id === 'dubai') fr.push({ tiles: [T('vip', 650), T('pay', 70, { method: 'wallet' }), T('pay', 120, { method: 'card' })], tap: 0, note: 'Premium shoppers: more VIPs and a little more time on every payment.' });
    if (id === 'london') fr.push({ tiles: [T('pay', 18, { method: 'contactless' }), T('pay', 42, { method: 'card' }), T('pay', 25, { method: 'contactless' })], tap: 0, note: 'Contactless is quick, and so is everyone else: payments expire faster.' });
    if (sess.rules && sess.rules.pointsMult) fr.push({ tiles: [T('pay', 70), T('fraud', 2499), T('pay', 55)], tap: 0, skip: 1, note: 'Every payment scores double. Every mistake costs triple.' });
    if (id === 'express') fr.push({ tiles: [T('pay', 70), T('pay', 55), T('pay', 40)], tap: 0, note: 'Thirty seconds and faster spawns. Build the combo early.' });
    if (!fr.length) fr.push({ tiles: [T('pay', 120), T('fraud', 4999), T('vip', 750)], tap: 0, skip: 1, note: 'Tap payments, avoid fraud, catch VIPs.' });
    return fr;
  }
  function methodSign(set, soon) { return `<div class="pr-sign${soon ? ' soon' : ''}"><span class="pr-sign-k">Accepting</span>${set.map(m => `<b>${METHOD_LABEL[m]}</b>`).join('')}${soon ? '<em>changing</em>' : ''}</div>`; }
  function qrSign(n) { return `<div class="pr-sign qr"><span class="pr-sign-k">Register</span><b class="pr-qr-target">${qrGlyph(n)}</b><span class="pr-sign-n">${QR_SHAPES[n][0]}</span></div>`; }
  function capSign(busy, max) { return `<div class="pr-sign cap"><span class="pr-sign-k">Lanes</span><span class="pr-pips">${Array.from({ length: max }, (_, i) => `<i class="${i < busy ? 'on' : ''}"></i>`).join('')}</span><span class="pr-sign-n">${busy >= max ? 'Busy' : (max - busy) + ' free'}</span></div>`; }
  function backlogSign(n, max) { return `<div class="pr-sign backlog"><span class="pr-sign-k">Backlog</span><span class="pr-pips red">${Array.from({ length: max }, (_, i) => `<i class="${i < Math.round(n) ? 'on' : ''}"></i>`).join('')}</span></div>`; }
  function healthSign(h, max) { return `<div class="pr-sign health"><span class="pr-sign-k">Health</span><span class="pr-hbar"><i style="width:${h / max * 100}%"></i></span><span class="pr-sign-n">${h}</span></div>`; }
  function gwSign(list, st, route) {
    return `<div class="pr-gw-demo">${list.map((g, i) => `<span class="pr-gw-btn s-${st[i]}${i === route ? ' on' : ''}"><b>${esc(g.name)}</b><i>${st[i].toUpperCase()}</i></span>`).join('')}</div>`;
  }

  function mount(rootEl) {
    rootEl.classList.add('pr-root');
    rootEl.innerHTML = TEMPLATE();
    // On putik.ai the results screen's house button goes back to the Games page (the page sets this attribute).
    const GAMES_URL = rootEl.getAttribute('data-games-url') || '';
    const $ = s => rootEl.querySelector(s);
    const els = {
      screens: rootEl.querySelectorAll('[data-screen]'),
      pauseBtn: $('[data-act="pause"]'), soundBtn: $('[data-act="sound"]'), expandBtn: $('[data-act="expand"]'),
      modeChip: $('.pr-mode-chip'),
      gmv: $('.pr-gmv-num'), gmvLabel: $('.pr-gmv-label'), sub: $('.pr-sub'), time: $('.pr-time'), timeNum: $('.pr-time-num'), timebar: $('.pr-timebar i'),
      mult: $('.pr-mult'), comboN: $('.pr-combo-n'), comboNext: $('.pr-combo-next'), comboBar: $('.pr-combo-bar i'), comboInfo: $('.pr-combo-info'),
      powers: $('.pr-powers'), wrap: $('.pr-board-wrap'), board: $('.pr-board'), slots: [...rootEl.querySelectorAll('.pr-slot')],
      milestone: $('.pr-milestone'), banner: $('.pr-banner'), bigcount: $('.pr-bigcount'),
      countCover: $('.pr-countin-cover'), countNum: $('.pr-countin'), pauseCover: $('.pr-pause-cover'),
      over: $('[data-screen="over"]'), modal: $('.pr-modal'), modalImg: $('.pr-modal img'),
      goal: $('.pr-goal'), mech: $('.pr-mech'), gw: $('.pr-gw'), toasts: $('.pr-toasts'),
      modes: $('.pr-modes'), achCount: $('.pr-ach-count'), brief: $('[data-screen="brief"]')
    };

    let store = Store.load();
    P.load();
    let game = null, screen = 'welcome', running = false, paused = false;
    let raf = 0, lastTs = 0, timers = [];
    let rendered = new Array(9).fill(null);
    let dispGmv = 0, shownGmv = -1, shownSec = -1, shownMult = 1, shownCombo = -1, powerKey = '';
    let bannerQueue = [], bannerUntil = 0, result = null, cardUrl = '';
    let mechKey = '', goalKey = '', gwKey = '';
    let demoTimer = 0, clockTimer = 0, lastFailWhy = null;
    const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
    const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

    // The session being played. Classic Normal = the original game, untouched.
    let sess = { mode: 'classic', id: 'normal', cfg: CFG, rules: null, meta: M.CLASSIC.normal };
    let money = fmt, volFmt = fmt;
    const isNormal = () => !sess.rules;
    const arcade = () => !!(sess.rules && sess.rules.score === 'arcade');

    const reduceMq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => !!(reduceMq && reduceMq.matches);
    const applyReduce = () => rootEl.classList.toggle('pr-reduce', reduced());
    applyReduce();
    if (reduceMq && reduceMq.addEventListener) reduceMq.addEventListener('change', applyReduce);

    function show(name) {
      screen = name;
      els.screens.forEach(s => { s.hidden = s.dataset.screen !== name; });
      els.pauseBtn.hidden = name !== 'game';
      if (name !== 'game') { rootEl.removeAttribute('data-tier'); rootEl.removeAttribute('data-phase'); rootEl.removeAttribute('data-double'); rootEl.removeAttribute('data-slow'); }
      if (name !== 'brief') stopDemo();
      const chipOn = name === 'game' || name === 'over' || name === 'brief';
      els.modeChip.hidden = !(chipOn && !isNormal());
      clearInterval(clockTimer); clockTimer = 0;
      if (name === 'daily' || name === 'welcome') clockTimer = setInterval(tickClock, 1000);
    }

    function setSession(mode, id) {
      const r = M.resolve(mode, id);
      sess = { mode, id, cfg: r.cfg, rules: r.rules, meta: r.meta, date: r.rules && r.rules.date };
      const fx = sess.rules && sess.rules.fx;
      if (fx) {
        const ts = TILE_SYM[fx.cur] || fx.sym;
        money = v => { const n = Math.round(Math.max(0, v) * fx.rate); return ts + (n >= 100000 ? Math.round(n / 1000).toLocaleString('en-US') + 'k' : n.toLocaleString('en-US')); };
        volFmt = v => fx.sym + (fx.sym.length > 1 ? ' ' : '') + num(v);
      } else { money = fmt; volFmt = fmt; }
      els.modeChip.textContent = chipText();
      els.modeChip.style.setProperty('--accent', (sess.meta && sess.meta.accent) || '');
    }
    function chipText() {
      if (sess.mode === 'classic') return sess.meta.name;
      if (sess.mode === 'tour') return sess.meta.name;
      if (sess.mode === 'boss') return 'Boss';
      return 'Daily';
    }

    /* ---------- hub ---------- */
    function untilReset() {
      const now = Date.now();
      const next = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate() + 1);
      const s = Math.max(0, Math.floor((next - now) / 1000));
      const p = n => String(n).padStart(2, '0');
      return { s, text: `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`, short: `${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m` };
    }
    let shownDate = M.utcDate();
    function tickClock() {
      const u = untilReset();
      rootEl.querySelectorAll('[data-countdown]').forEach(el => { el.textContent = el.dataset.countdown === 'short' ? u.short : u.text; });
      const d = M.utcDate();
      if (d !== shownDate) { shownDate = d; if (screen === 'daily') renderDaily(); if (screen === 'welcome') renderWelcome(); }
    }

    function renderWelcome() {
      const d = P.load();
      const ts = P.tourSummary(), bs = P.bossSummary();
      const today = M.utcDate(), daily = M.dailyFor(today);
      const h = d.daily.history[today];
      const streak = P.streakNow(today);
      const card = (key, art, name, desc, lvl, meta, cta) => `
        <article class="pr-mode m-${key}" role="listitem">
          <div class="pr-mode-art">${art}</div>
          <div class="pr-mode-body">
            <h3>${name} <span class="pr-lvl">${lvl}</span></h3>
            <p>${desc}</p>
            <div class="pr-mode-meta">${meta}</div>
          </div>
          <button type="button" class="pr-btn pr-go" data-act="nav" data-to="${key === 'boss' ? 'bosses' : key}" aria-label="${cta} ${name}">${ICON.play}<span>${cta}</span></button>
        </article>`;
      els.modes.innerHTML =
        card('classic', ART.classic, 'Classic', 'The original 45-second rush, in Normal, Hard and Expert.', dots(2) + '<small>1–4</small>',
          store.best ? `${ICON.trophy}Best <b>${fmt(store.best)}</b>` : 'No personal best yet. Set the bar.', 'Play') +
        card('tour', ART.tour, 'World Tour', 'Seven cities, each with its own twist. Earn stars to fly on.', dots(3) + '<small>1–5</small>',
          `<span class="pr-star1">${ICON.star}</span><span><b>${ts.stars}</b>/${ts.max} stars · ${ts.unlocked}/${ts.total} cities</span>`, 'Play') +
        card('daily', ART.daily, 'Daily Challenge', `Today: <b>${esc(daily.name)}</b>. The same run for everyone.`, dots(daily.level),
          `${h ? `Today's best <b>${num(h.best)}</b> · ` : ''}${streak ? `${ICON.flame}<b>${streak}</b>-day streak · ` : ''}New in <span data-countdown="short">${untilReset().short}</span>`, 'Play') +
        card('boss', ART.boss, 'Boss Battles', 'Six bosses, each with its own rules. Beat one to face the next.', dots(4) + '<small>2–5</small>',
          `<span><b>${bs.won}</b>/${bs.total} defeated</span>`, 'Play');
      const got = Object.keys(d.achievements).length;
      els.achCount.textContent = `${got}/${M.ACHIEVEMENTS.length}`;
    }

    function renderClassic() {
      const d = P.load();
      const rows = ['normal', 'hard', 'expert'].map(k => {
        const m = M.CLASSIC[k];
        const best = k === 'normal' ? store.best : d.classic[k].best;
        return `<article class="pr-row">
          <div class="pr-row-body"><h3>${m.name} ${dots(m.level, 3)}</h3><p>${esc(m.blurb)}</p>
          <div class="pr-mode-meta">${best ? `${ICON.trophy}Best <b>${fmt(best)}</b>` : 'No best yet'}</div></div>
          <button type="button" class="pr-btn ${k === 'normal' ? 'pr-btn-primary' : 'pr-go'}" data-act="pick" data-mode="classic" data-id="${k}">${k === 'normal' ? 'Play now' : 'Play'}</button>
        </article>`;
      });
      rootEl.querySelector('.pr-diffs').innerHTML = rows.join('');
    }

    function renderTour() {
      const d = P.load(), ts = P.tourSummary();
      rootEl.querySelector('[data-screen="tour"] .pr-totals').innerHTML = `
        <div><b>${ts.unlocked}/${ts.total}</b><span>Cities unlocked</span></div>
        <div><b>${ts.stars}/${ts.max}</b><span>Stars</span></div>
        <div><b>${ts.pct}%</b><span>Complete</span></div>
        <div class="pr-totbar"><i style="width:${ts.pct}%"></i></div>`;
      const fresh = [];
      rootEl.querySelector('.pr-cities').innerHTML = M.CITIES.map((c, i) => {
        const open = P.cityUnlocked(i), rec = d.tour[c.id] || {};
        const isNew = open && !d.seen.cities.includes(c.id);
        if (isNew) fresh.push(c.id);
        return `<article class="pr-row pr-city${open ? '' : ' locked'}${isNew ? ' just-unlocked' : ''}" style="--accent:${c.accent}">
          ${skyline(c)}
          <div class="pr-row-body">
            <h3>${esc(c.name)} ${dots(c.level)}</h3>
            <p class="pr-city-sub">${esc(c.country)} · ${esc(c.cur)} · ${c.themes.map(esc).join(', ')}</p>
            <div class="pr-mode-meta">${open ? `${starsHtml(rec.stars || 0)}${rec.best ? ` Best <b>${num(rec.best)}</b>` : ' Not played yet'}` : `${ICON.lockSm} Earn 1 star in ${esc(M.CITIES[i - 1].name)} to unlock`}</div>
          </div>
          <button type="button" class="pr-btn pr-go" data-act="pick" data-mode="tour" data-id="${c.id}" ${open ? '' : 'disabled aria-disabled="true"'} aria-label="${open ? 'Play ' + esc(c.name) : esc(c.name) + ' is locked'}">${open ? ICON.play : ICON.lockSm}</button>
        </article>`;
      }).join('');
      fresh.forEach(id => { P.markSeen('cities', id); if (id !== 'dubai') later(() => Sfx.unlock(), 300); });
    }

    function renderBosses() {
      const d = P.load(), bs = P.bossSummary();
      rootEl.querySelector('[data-screen="bosses"] .pr-totals').innerHTML = `
        <div><b>${bs.won}/${bs.total}</b><span>Bosses defeated</span></div>
        <div class="pr-totbar"><i style="width:${bs.won / bs.total * 100}%"></i></div>`;
      const fresh = [];
      rootEl.querySelector('.pr-bosslist').innerHTML = M.BOSSES.map((b, i) => {
        const open = P.bossUnlocked(i), rec = d.bosses[b.id] || {};
        const isNew = open && !d.seen.bosses.includes(b.id);
        if (isNew) fresh.push(b.id);
        const status = !open ? `${ICON.lockSm} Defeat ${esc(M.BOSSES[i - 1].name)} to unlock`
          : rec.won ? `<span class="pr-won">${ICON.check}Defeated</span>${rec.fastest != null ? ` in ${rec.fastest}s` : ''} · Best <b>${num(rec.best)}</b>`
          : rec.plays ? `Not beaten yet · ${rec.plays} ${rec.plays === 1 ? 'try' : 'tries'}` : 'Not fought yet';
        return `<article class="pr-row pr-bossrow${open ? '' : ' locked'}${isNew ? ' just-unlocked' : ''}" style="--accent:${b.accent}">
          ${bossArt(b)}
          <div class="pr-row-body">
            <h3>${esc(b.name)} ${dots(b.level)}</h3>
            <p>${esc(b.goalText)}</p>
            <div class="pr-mode-meta">${status}</div>
          </div>
          <button type="button" class="pr-btn pr-go" data-act="pick" data-mode="boss" data-id="${b.id}" ${open ? '' : 'disabled aria-disabled="true"'} aria-label="${open ? 'Fight ' + esc(b.name) : esc(b.name) + ' is locked'}">${open ? ICON.play : ICON.lockSm}</button>
        </article>`;
      }).join('');
      fresh.forEach(id => { P.markSeen('bosses', id); if (id !== 'meltdown') later(() => Sfx.unlock(), 300); });
    }

    function renderDaily() {
      const d = P.load();
      const today = M.utcDate(), t = M.dailyFor(today);
      const h = d.daily.history[today];
      const streak = P.streakNow(today);
      const r = M.resolve('daily', null, { date: today });
      const secs = Math.round(r.cfg.duration / 1000);
      const days = [];
      for (let k = 6; k >= 0; k--) {
        const dt = M.utcDate(Date.parse(today + 'T00:00:00Z') - k * 864e5);
        const e = d.daily.history[dt];
        days.push(`<li class="${e ? 'done' : ''}${k === 0 ? ' today' : ''}"><span>${new Date(dt + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}</span><b>${e ? num(e.best) : '—'}</b></li>`);
      }
      rootEl.querySelector('.pr-daily').innerHTML = `
        <article class="pr-daily-card">
          <div class="pr-daily-top"><span class="pr-date">${new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })} · UTC</span>${dots(t.level)}</div>
          <h3>${esc(t.name)}</h3>
          <p class="pr-rule">${esc(t.rule)}</p>
          <dl class="pr-facts">
            <div><dt>Duration</dt><dd>${secs} seconds</dd></div>
            <div><dt>Scoring</dt><dd>Arcade points</dd></div>
            <div><dt>Attempts</dt><dd>Unlimited</dd></div>
          </dl>
          <p class="pr-note">Everyone gets the same transactions, events and power-ups today, in the same order. Your best attempt counts. Scores stay on this device.</p>
          <button type="button" class="pr-btn pr-btn-primary" data-act="pick" data-mode="daily" data-id="${t.id}" style="width:100%">${h ? 'Play again' : 'Play today\'s challenge'}</button>
        </article>
        <div class="pr-daily-stats">
          <div><b>${h ? num(h.best) : '—'}</b><span>Today's best</span></div>
          <div><b>${streak}</b><span>Day streak</span></div>
          <div><b data-countdown="long">${untilReset().text}</b><span>Until reset (00:00 UTC)</span></div>
        </div>
        <ol class="pr-history" aria-label="Last 7 days">${days.join('')}</ol>`;
    }

    function renderAchievements() {
      const d = P.load();
      const got = Object.keys(d.achievements).length;
      rootEl.querySelector('.pr-ach-sub').textContent = `${got} of ${M.ACHIEVEMENTS.length} unlocked`;
      rootEl.querySelector('.pr-achs').innerHTML = M.ACHIEVEMENTS.map(a => {
        const at = d.achievements[a.id];
        return `<article class="pr-ach${at ? ' on' : ''}"><span class="pr-ach-ico">${ACH_ICON[a.icon]}</span><div><h3>${esc(a.name)}</h3><p>${esc(a.desc)}</p>${at ? `<small>Unlocked ${new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</small>` : '<small>Locked</small>'}</div></article>`;
      }).join('');
    }

    function nav(to) {
      stopLoop(); clearTimers(); closeCard();
      if (to === 'welcome') renderWelcome();
      else if (to === 'classic') renderClassic();
      else if (to === 'tour') renderTour();
      else if (to === 'bosses') renderBosses();
      else if (to === 'daily') renderDaily();
      else if (to === 'achievements') renderAchievements();
      show(to);
      const f = els.screens && rootEl.querySelector(`[data-screen="${to}"] .pr-btn-primary, [data-screen="${to}"] .pr-go:not([disabled])`);
      if (f && to !== 'welcome') f.focus({ preventScroll: true });
    }
    function backTarget() {
      if (sess.mode === 'classic') return 'classic';
      if (sess.mode === 'tour') return 'tour';
      if (sess.mode === 'boss') return 'bosses';
      return 'daily';
    }

    /* ---------- briefing + demo ---------- */
    function pick(mode, id) {
      setSession(mode, id);
      if (isNormal()) { startRound(); return; }
      renderBrief();
      show('brief');
      const b = els.brief.querySelector('[data-act="play"]'); b && b.focus({ preventScroll: true });
    }
    function renderBrief() {
      const m = sess.meta, r = sess.rules, d = P.load();
      let tag = '', title = m.name, intro = '', goal = '', best = '';
      if (sess.mode === 'classic') {
        tag = 'Classic'; intro = m.blurb; goal = `45 seconds · money processed · separate personal best`;
        best = d.classic[sess.id].best ? `Best ${fmt(d.classic[sess.id].best)}` : '';
      } else if (sess.mode === 'tour') {
        tag = `World Tour · City ${m.index + 1} of ${M.CITIES.length}`;
        intro = m.intro + ' ' + m.twist;
        goal = `<span class="pr-goal-stars">${m.stars.map((s, i) => `<span>${starsHtml(i + 1)} ${num(s)}</span>`).join('')}</span>`;
        const rec = d.tour[m.id] || {};
        best = rec.best ? `Best ${num(rec.best)} · ${rec.stars || 0}/3 stars` : '';
      } else if (sess.mode === 'boss') {
        tag = `Boss ${m.index + 1} of ${M.BOSSES.length}`;
        intro = m.intro; goal = `<b>Goal:</b> ${esc(m.goalText)} in ${Math.round(m.duration / 1000)} seconds. ${esc(m.how)}`;
        const rec = d.bosses[m.id] || {};
        best = rec.won ? `Defeated · best ${num(rec.best)}` : '';
      } else {
        tag = `Daily Challenge · ${sess.date}`; intro = m.rule;
        goal = `${Math.round(sess.cfg.duration / 1000)} seconds · same run for everyone today · best attempt counts`;
        const h = d.daily.history[sess.date];
        best = h ? `Today's best ${num(h.best)}` : '';
      }
      const art = sess.mode === 'tour' ? skyline(m, 'pr-sky big') : sess.mode === 'boss' ? bossArt(m) : sess.mode === 'daily' ? ART.daily : ART.classic;
      els.brief.style.setProperty('--accent', m.accent || 'var(--pr-mint)');
      els.brief.innerHTML = `
        <div class="pr-head"><button type="button" class="pr-icon-btn" data-act="nav" data-to="${backTarget()}" aria-label="Back">${ICON.back}</button><div><p class="pr-brief-tag">${esc(tag)}</p><h2>${esc(title)}</h2></div></div>
        <div class="pr-brief-hero">${art}<p class="pr-brief-intro">${esc(intro)}</p></div>
        <div class="pr-demo" aria-label="How it works"><div class="pr-demo-sign"></div><div class="pr-demo-board"></div><p class="pr-demo-note" aria-live="polite"></p><div class="pr-demo-dots"></div></div>
        <p class="pr-brief-goal">${goal}</p>
        <button type="button" class="pr-btn pr-btn-primary" data-act="play" style="width:100%">${sess.mode === 'boss' ? 'Start the battle' : 'Play'}</button>
        <div class="pr-best"><span>${esc(best)}</span>${hasGateways() ? '<span class="pr-keys">Gateways: <kbd>J</kbd> <kbd>K</kbd> <kbd>L</kbd></span>' : ''}</div>`;
      startDemo();
    }
    function hasGateways() { return !!(sess.rules && sess.rules.features && sess.rules.features.gateways); }
    function startDemo() {
      stopDemo();
      const frames = demoFrames(sess);
      const board = els.brief.querySelector('.pr-demo-board'), note = els.brief.querySelector('.pr-demo-note');
      const sign = els.brief.querySelector('.pr-demo-sign'), dotsEl = els.brief.querySelector('.pr-demo-dots');
      dotsEl.innerHTML = frames.length > 1 ? frames.map(() => '<i></i>').join('') : '';
      let k = 0;
      const step = () => {
        const f = frames[k % frames.length];
        board.innerHTML = f.tiles.map((t, i) => miniT(t, (i === f.tap ? 'tap' : '') + (i === f.skip ? ' skip' : ''))).join('');
        sign.innerHTML = f.sign || '';
        note.textContent = f.note;
        [...dotsEl.children].forEach((d, i) => d.classList.toggle('on', i === k % frames.length));
        k++;
      };
      step();
      if (frames.length > 1) demoTimer = setInterval(step, 2600);
    }
    function stopDemo() { clearInterval(demoTimer); demoTimer = 0; }

    /* ---------- round lifecycle ---------- */
    function resetBoard() {
      rendered.forEach(r => r && r.el.remove());
      rendered = new Array(9).fill(null);
      els.slots.forEach(s => { s.querySelectorAll('.pr-float,.pr-spark').forEach(n => n.remove()); s.classList.remove('dodged'); });
      els.milestone.className = 'pr-milestone';
      els.banner.className = 'pr-banner';
      els.bigcount.className = 'pr-bigcount';
      bannerQueue = []; bannerUntil = 0;
      dispGmv = 0; shownGmv = -1; shownSec = -1; shownMult = 1; shownCombo = -1; powerKey = '';
      els.mult.textContent = '×1';
      mechKey = ''; goalKey = ''; gwKey = '';
      els.powers.innerHTML = '';
    }

    function stopLoop() { cancelAnimationFrame(raf); raf = 0; running = false; }

    function layoutFor() {
      // Classic Normal keeps the original layout exactly; other modes add rows and reserve room for them.
      if (isNormal()) {
        rootEl.removeAttribute('data-mode'); rootEl.style.removeProperty('--pr-chrome');
        els.goal.hidden = true; els.mech.hidden = true; els.gw.hidden = true; els.sub.hidden = true;
        els.gmvLabel.textContent = 'Money processed';
        return;
      }
      const F = sess.rules.features || {};
      rootEl.dataset.mode = sess.mode;
      const hasGoal = !!(sess.rules.objective || F.health || F.backlog);
      const hasMech = !!(F.capacity || (F.methods && F.methods.rotateMs < 1e8) || F.qr);
      els.goal.hidden = !hasGoal; els.mech.hidden = !hasMech; els.gw.hidden = !F.gateways;
      els.sub.hidden = !arcade();
      els.gmvLabel.textContent = arcade() ? 'Score' : 'Money processed';
      const chrome = 330 + (arcade() ? 18 : 0) + (hasGoal ? 42 : 0) + (hasMech ? 40 : 0) + (F.gateways ? 62 : 0);
      rootEl.style.setProperty('--pr-chrome', chrome + 'px');
    }

    // Classic difficulties and the Daily Challenge have putik.ai leaderboards; World Tour and Boss Battles don't.
    function lbBoard() { return sess.mode === 'classic' ? 'classic-' + sess.id : sess.mode === 'daily' ? 'daily' : null; }
    function emitRun(detail) {
      if (!detail.board) return;
      try { rootEl.dispatchEvent(new CustomEvent('putik:run', { bubbles: true, composed: true, detail })); } catch (e) { /* old browsers */ }
    }

    function startRound() {
      stopLoop(); clearTimers(); closeCard();
      paused = false; rootEl.classList.remove('is-paused');
      els.pauseCover.hidden = true;
      if (sess.mode === 'daily') setSession('daily', null); // the date may have rolled over
      emitRun({ phase: 'start', board: lbBoard() });
      lastFailWhy = null;
      if (isNormal()) game = E.createGame(CFG);
      else game = E.createGame(sess.cfg, null, sess.rules);
      layoutFor();
      resetBoard();
      show('game');
      render(16);
      // 3-2-1 count-in, then go
      els.countCover.hidden = false;
      const seq = ['3', '2', '1', 'GO'];
      seq.forEach((n, i) => later(() => {
        els.countNum.textContent = n;
        els.countNum.classList.remove('tick'); void els.countNum.offsetWidth; els.countNum.classList.add('tick');
        Sfx.count(n === 'GO');
      }, i * 480));
      later(() => {
        els.countCover.hidden = true;
        running = true; lastTs = 0;
        raf = requestAnimationFrame(frame);
      }, seq.length * 480);
    }

    function frame(ts) {
      raf = requestAnimationFrame(frame);
      const dt = lastTs ? ts - lastTs : 16;
      lastTs = ts;
      if (!paused) game.update(dt);
      process(game.drain());
      render(dt);
      if (game.state.over && running) finish();
    }

    function setPaused(p) {
      if (!running || game.state.over) return;
      paused = p;
      rootEl.classList.toggle('is-paused', p);
      els.pauseCover.hidden = !p;
      lastTs = 0;
      if (p) { const b = els.pauseCover.querySelector('[data-act="resume"]'); b && b.focus({ preventScroll: true }); }
    }

    function finish() {
      running = false;
      const r = game.results();
      emitRun({ phase: 'end', board: lbBoard(), score: sess.mode === 'daily' ? r.score : r.gmv, stats: { payments: r.payments, accuracy: Math.round(r.accuracy * 100) / 100, maxCombo: r.maxCombo } });
      if (!isNormal()) { finishMode(r); return; }
      const plays = store.plays || 0;
      const prevBest = store.best || 0;
      const last = store.last || null;
      const isBest = r.gmv > prevBest && r.gmv > 0;
      const msg = E.messageFor(CFG, r, { isBest, plays, last });
      store = Store.save({ best: Math.max(prevBest, r.gmv), last: { gmv: r.gmv, accuracy: r.accuracy, maxCombo: r.maxCombo }, plays: plays + 1 });
      result = Object.assign({}, r, { msg, isBest, prevBest, last, plays, seconds: Math.round(game.state.t / 1000) });
      const rec = P.record('normal', 'normal', r, {});
      later(() => {
        stopLoop();
        renderOver(result);
        show('over');
        if (isBest && plays > 0) Sfx.best(); else Sfx.end();
        if (isBest && plays > 0) buzz([20, 40, 20, 40, 60]);
        toastAchievements(rec.achievements, 1600);
      }, 750);
    }

    function finishMode(r) {
      const d = P.load();
      const seconds = Math.round(game.state.t / 1000);
      let prev = null, plays = 0;
      if (sess.mode === 'classic') { prev = d.classic[sess.id].last; plays = d.classic[sess.id].plays; }
      const rec = P.record(sess.mode, sess.id, Object.assign({}, r, { seconds }), { date: sess.date });
      result = Object.assign({}, r, { seconds, rec, mode: sess.mode, id: sess.id });
      if (sess.mode === 'classic') {
        const isBest = r.gmv > (rec.prevBest || 0) && r.gmv > 0;
        Object.assign(result, { isBest, prevBest: rec.prevBest || 0, last: prev, plays, msg: E.messageFor(sess.cfg, r, { isBest, plays, last: prev }) });
      }
      if (r.outcome === 'win' || r.outcome === 'fail') {
        milestone(r.outcome === 'win' ? 'VICTORY!' : (r.x && game.state.health === 0 ? 'KNOCKED OUT' : 'DEFEATED'), '', r.outcome === 'win');
      }
      later(() => {
        stopLoop();
        if (sess.mode === 'classic') renderOver(result); else renderOverMode(result);
        show('over');
        if (r.outcome === 'win') { Sfx.victory(); buzz([20, 40, 20, 40, 60]); }
        else if (r.outcome === 'fail') Sfx.defeat();
        else if (result.isBest || (rec.best > (rec.prevBest || 0) && rec.prevBest > 0)) Sfx.best();
        else Sfx.end();
        toastAchievements(rec.achievements, 1800);
      }, r.outcome ? 1100 : 750);
    }

    /* ---------- per-frame render ---------- */
    function render(dt) {
      const s = game.state;
      const C = isNormal() ? CFG : sess.cfg;
      // money counter eases toward the real value
      const target = arcade() ? s.score : s.gmv;
      dispGmv += (target - dispGmv) * Math.min(1, dt / 110);
      if (Math.abs(target - dispGmv) < 1) dispGmv = target;
      const g = Math.round(dispGmv);
      if (g !== shownGmv) {
        els.gmv.textContent = arcade() ? num(g) : fmt(g); shownGmv = g;
        if (arcade()) els.sub.textContent = sess.rules.features && sess.rules.features.recon ? `${s.x.rec} records fixed` : `${volFmt(s.volume)} processed`;
      }

      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== shownSec) { els.timeNum.textContent = sec; els.time.classList.toggle('low', sec <= 10 && running); shownSec = sec; }
      els.timebar.style.transform = `scaleX(${Math.min(1, s.timeLeft / C.duration)})`;

      const tier = E.tierFor(C, s.combo);
      rootEl.dataset.tier = tier;
      rootEl.dataset.phase = s.phase ? s.phase.name : 'warmup';
      rootEl.dataset.double = s.power.double > 0 ? '1' : '0';
      rootEl.dataset.slow = s.power.slow > 0 ? '1' : '0';

      if (s.mult !== shownMult) {
        els.mult.textContent = '×' + s.mult;
        if (s.mult > shownMult) { els.mult.classList.remove('up'); void els.mult.offsetWidth; els.mult.classList.add('up'); }
        shownMult = s.mult;
      }
      if (s.combo !== shownCombo) {
        els.comboN.textContent = s.combo;
        const cur = C.comboTiers[tier], nxt = E.nextTier(C, s.combo);
        els.comboNext.textContent = nxt ? `×${nxt.mult} at ${nxt.at}` : 'Max multiplier';
        els.comboBar.style.width = nxt ? `${((s.combo - cur.at) / (nxt.at - cur.at)) * 100}%` : '100%';
        shownCombo = s.combo;
      }

      renderPowers(s, C);
      if (!isNormal()) renderMech(s);

      for (let i = 0; i < 9; i++) {
        const t = s.tiles[i];
        let r = rendered[i];
        if (!t) { if (r) { r.el.remove(); rendered[i] = null; } continue; }
        if (!r || r.id !== t.id) {
          if (r) r.el.remove();
          const el = document.createElement('div');
          el.innerHTML = tileInner(t, money);
          els.slots[i].appendChild(el);
          r = rendered[i] = { id: t.id, el, life: el.querySelector('.pr-life i'), sig: '' };
        }
        const sig = t.state + (t.how || '') + (t.auth ? t.auth.stage : '');
        if (sig !== r.sig) {
          if (r.sig && (t.auth || t.state === 'proc' || r.proc)) { r.el.innerHTML = tileInner(t, money); r.life = r.el.querySelector('.pr-life i'); }
          r.proc = t.state === 'proc';
          r.el.className = tileClass(t);
          r.sig = sig;
        }
        if (t.state === 'live') {
          let p;
          if (t.auth && t.auth.stage === 'wait') p = 1 - t.auth.left / t.auth.total;
          else if (t.auth && t.auth.stage === 'confirm') p = Math.max(0, t.auth.left / t.auth.total);
          else p = Math.max(0, 1 - t.age / t.life);
          r.life.style.transform = `scaleX(${p})`;
          r.el.classList.toggle('urgent', p < 0.3 && !(t.auth && t.auth.stage === 'wait'));
        } else if (t.state === 'proc' && r.life) {
          r.life.style.transform = `scaleX(${Math.max(0, 1 - t.proc / t.procTotal)})`;
        }
      }
    }

    function renderPowers(s, C) {
      C = C || CFG;
      const active = [];
      if (s.power.double > 0) active.push('double');
      if (s.power.slow > 0) active.push('slow');
      if (s.power.shield) active.push('shield');
      const key = active.join(',');
      if (key !== powerKey) {
        powerKey = key;
        els.powers.innerHTML = active.length
          ? active.map(k => `<span class="pr-chip k-${k}" data-k="${k}">${ICON[k]}${esc(C.power.labels[k])}${k === 'shield' ? ' ready' : ''}<i class="left"></i></span>`).join('')
          : `<span class="pr-power-hint">${s.t < C.power.firstAt && !(sess.rules && sess.rules.noPowers) ? 'Purple tiles are power-ups' : ''}</span>`;
      }
      for (const k of ['double', 'slow']) {
        if (s.power[k] > 0) {
          const bar = els.powers.querySelector(`[data-k="${k}"] .left`);
          if (bar) bar.style.transform = `scaleX(${s.power[k] / C.power.durations[k]})`;
        }
      }
    }

    // Objective, health, backlog, capacity, accepted methods, QR register and gateways
    function renderMech(s) {
      const R = sess.rules, F = R.features || {};
      if (!els.goal.hidden) {
        const o = game.objective();
        const parts = [];
        if (o) parts.push(`<div class="pr-obj"><span class="pr-sign-k">${esc(objLabel(R.objective))}</span><span class="pr-hbar mint"><i style="width:${Math.min(100, o.value / o.target * 100)}%"></i></span><b>${Math.min(o.value, o.target)}/${o.target}<small> ${esc(objUnit(R.objective))}</small></b></div>`);
        if (F.health && F.health.max > 1) parts.push(healthSign(s.health, F.health.max));
        if (F.health && F.health.max === 1) parts.push(`<div class="pr-sign health"><span class="pr-sign-k">One life</span><b>${s.health ? 'Safe' : 'Out'}</b></div>`);
        if (F.backlog) parts.push(backlogSign(s.backlog, F.backlog.max));
        if (R.objective && R.objective.maxWrong != null) parts.push(`<div class="pr-sign"><span class="pr-sign-k">Wrong flags</span><b>${s.x.recWrong}/${R.objective.maxWrong}</b></div>`);
        const key = parts.join('');
        if (key !== goalKey) { goalKey = key; els.goal.innerHTML = key; }
      }
      if (!els.mech.hidden) {
        const parts = [];
        if (F.capacity) parts.push(capSign(s.capacity.busy, s.capacity.max));
        if (F.methods && F.methods.rotateMs < 1e8) parts.push(methodSign(s.accepted, !!s.methodWarn));
        if (F.qr) parts.push(qrSign(s.qrTarget));
        const key = parts.join('');
        if (key !== mechKey) { mechKey = key; els.mech.innerHTML = key; }
      }
      if (!els.gw.hidden) {
        const key = s.gateways.map((g, i) => g.status + (i === s.route ? '*' : '') + (s.gatewaySoon && s.gatewaySoon[i] ? '!' + s.gatewaySoon[i] : '')).join('|');
        if (key !== gwKey) {
          gwKey = key;
          els.gw.innerHTML = s.gateways.map((g, i) => {
            const soon = s.gatewaySoon && s.gatewaySoon[i];
            return `<button type="button" class="pr-gw-btn s-${g.status}${i === s.route ? ' on' : ''}${soon ? ' soon' : ''}" data-act="route" data-i="${i}" aria-pressed="${i === s.route}" aria-label="Route through ${esc(g.name)}, ${g.status}">
              <b>${esc(g.name)}</b><i>${soon ? (soon === 'up' ? 'BACK SOON' : soon.toUpperCase() + ' SOON') : g.status.toUpperCase()}</i><kbd>${'JKL'[i]}</kbd></button>`;
          }).join('');
        }
      }
    }
    function objUnit(o) { return { payments: 'paid', auth: 'checks', recon: 'fixed', score: 'pts' }[o && o.kind] || ''; }
    function objLabel(o) {
      if (!o) return '';
      return { payments: 'Payments', auth: '3DS checks', recon: 'Records fixed', score: 'Score' }[o.kind] || 'Goal';
    }

    /* ---------- feedback ---------- */
    function floater(cell, text, cls) {
      const el = document.createElement('span');
      el.className = 'pr-float' + (cls ? ' ' + cls : '');
      el.textContent = text;
      els.slots[cell].appendChild(el);
      setTimeout(() => el.remove(), 1000);
    }
    function sparks(cell, gold, n) {
      if (reduced()) return;
      const slot = els.slots[cell], size = slot.clientWidth;
      for (let k = 0; k < n; k++) {
        const el = document.createElement('span');
        const a = (Math.PI * 2 * k) / n + Math.random() * 0.6;
        const d = size * (0.45 + Math.random() * 0.4);
        el.className = 'pr-spark' + (gold ? ' gold' : '') + (k % 3 === 0 ? ' sq' : '');
        el.style.setProperty('--dx', `${Math.cos(a) * d}px`);
        el.style.setProperty('--dy', `${Math.sin(a) * d}px`);
        slot.appendChild(el);
        setTimeout(() => el.remove(), 650);
      }
    }
    function restart(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
    function shake() { if (!reduced()) restart(els.wrap, 'shake'); }
    function milestone(text, sub, gold) {
      els.milestone.innerHTML = esc(text) + (sub ? `<small>${esc(sub)}</small>` : '');
      els.milestone.classList.toggle('gold', !!gold);
      restart(els.milestone, 'go');
    }
    function banner(kind, title, sub) {
      const now = performance.now();
      if (now < bannerUntil) { if (bannerQueue.length < 2) bannerQueue.push([kind, title, sub]); return; }
      els.banner.querySelector('b').textContent = title;
      els.banner.querySelector('span').textContent = sub;
      els.banner.className = 'pr-banner k-' + kind;
      void els.banner.offsetWidth;
      els.banner.classList.add('go');
      bannerUntil = now + 2500;
      later(() => { const next = bannerQueue.shift(); if (next && running) banner(...next); }, 2550);
    }
    function comboBroke(lost) { if (lost >= 3) restart(els.comboInfo, 'broke'); }
    function bumpMoney(bad) {
      if (bad) { els.gmv.classList.add('hurt'); later(() => els.gmv.classList.remove('hurt'), 450); }
      else restart(els.gmv, 'bump');
    }
    function mistakeFx(e, text) {
      const pts = sess.rules ? Math.round(50 * (sess.rules.mistakeMult || 1)) : 0;
      floater(e.cell, arcade() ? `${text} −${pts}` : text, 'bad note');
      comboBroke(e.lost); bumpMoney(true); shake();
      Sfx.declined(); buzz(25);
    }

    function process(events) {
      const C = isNormal() ? CFG : sess.cfg;
      for (const e of events) {
        switch (e.type) {
          case 'pay':
            if (e.points != null && arcade()) floater(e.cell, '+' + num(e.points) + (e.slow ? ' slow' : ''), e.vip ? 'vip' : (e.mult >= 3 || e.double ? 'big' : ''));
            else floater(e.cell, '+' + money(e.amount), e.vip ? 'vip' : (e.mult >= 3 || e.double ? 'big' : ''));
            sparks(e.cell, e.vip || e.double, Math.min(18, 5 + e.tier * 2 + (e.vip ? 6 : 0)));
            if (e.vip) { Sfx.vip(); buzz(18); } else Sfx.pay(e.combo);
            bumpMoney(false);
            break;
          case 'milestone':
            milestone(e.text, e.tierUp ? `×${e.mult} multiplier` : '', e.mult >= 4);
            if (e.tierUp) Sfx.milestone(E.tierFor(C, e.combo));
            break;
          case 'fraud':
            if (arcade()) floater(e.cell, `Fraud! −${Math.round((sess.rules.fraudPoints || 150) * (sess.rules.mistakeMult || 1))}`, 'bad');
            else floater(e.cell, e.penalty ? '−' + money(e.penalty) : 'Fraud!', 'bad');
            shake(); comboBroke(e.lost); bumpMoney(true);
            Sfx.fraud(); buzz([30, 40, 30]);
            break;
          case 'declined':
            floater(e.cell, 'Declined', 'meh'); comboBroke(e.lost);
            Sfx.declined(); buzz(20);
            break;
          case 'miss':
            if (e.lost >= 3) { floater(e.cell, 'Missed', 'meh'); comboBroke(e.lost); Sfx.miss(); }
            break;
          case 'shield':
            floater(e.cell, 'Shield saved you', 'power'); Sfx.shield();
            break;
          case 'power': {
            const [t, sub] = POWER_TEXT[e.kind];
            floater(e.cell, C.power.short[e.kind], 'power');
            sparks(e.cell, true, 10);
            banner('power', t, sub); Sfx.power(); buzz(15);
            break; }
          case 'dodge':
            restart(els.slots[e.cell], 'dodged');
            if (e.blocked) { floater(e.cell, 'Blocked +50', 'meh'); Sfx.blocked(); }
            break;
          case 'eventStart': {
            const k = C.events.kinds[e.kind];
            banner(e.kind, k.label, k.sub); Sfx.event(); buzz([20, 30, 20]);
            break; }
          case 'phase':
            if (e.name === 'rush') banner('phase', 'RUSH HOUR', 'Faster and bigger payments');
            else if (e.name === 'frenzy') banner('phase', 'PAYMENT FRENZY', `Final ${Math.round(C.finalPhaseMs / 1000)} seconds. Everything counts`);
            break;
          case 'tick':
            els.bigcount.textContent = e.sec; restart(els.bigcount, 'go'); Sfx.tick(e.sec);
            break;
          // ---- 2.0 mechanics ----
          case 'authStart': Sfx.authStart(); break;
          case 'authReady': Sfx.authReady(); buzz(12); break;
          case 'authExpired': floater(e.cell, 'Check expired', 'meh'); comboBroke(e.lost); Sfx.miss(); break;
          case 'busy': floater(e.cell, 'Processor busy', 'meh'); Sfx.busy(); { const c = els.mech.querySelector('.cap'); c && restart(c, 'nudge'); } break;
          case 'procStart': Sfx.proc(); break;
          case 'wrongMethod': mistakeFx(e, 'Not accepted'); break;
          case 'wrongQr': mistakeFx(e, 'Wrong symbol'); break;
          case 'routeFail': mistakeFx(e, 'Gateway down'); break;
          case 'routeLocal': mistakeFx(e, 'Needs Local'); break;
          case 'recWrong': mistakeFx(e, 'It matched'); break;
          case 'recFixed':
            floater(e.cell, `+${num(e.points)}`, 'big');
            sparks(e.cell, false, 8 + e.tier * 2); Sfx.fixed(); bumpMoney(false);
            break;
          case 'recMissed': floater(e.cell, 'Missed issue', 'meh'); Sfx.miss(); break;
          case 'clean': floater(e.cell, `Clean ×${e.run} +${num(e.bonus)}`, 'power'); break;
          case 'points': bumpMoney(true); break;
          case 'health': { const h = els.goal.querySelector('.health'); h && restart(h, 'nudge'); Sfx.hurt(); buzz([30, 30]); break; }
          case 'methods': banner('methods', 'NOW ACCEPTING', e.set.map(m => METHOD_LABEL[m]).join(' · ')); Sfx.event(); break;
          case 'methodsSoon': Sfx.alarm(); break;
          case 'qrTarget': { Sfx.route(); later(() => { const q = els.mech.querySelector('.qr'); q && restart(q, 'nudge'); }, 0); break; }
          case 'gatewaySoon': Sfx.alarm(); break;
          case 'gateway': {
            const st = e.st, s = game.state;
            if (st[s.route] === 'down') banner('fraudAttack', `${s.gateways[s.route].name.toUpperCase()} IS DOWN`, 'Switch to a working gateway');
            break; }
          case 'route': Sfx.route(); break;
          case 'defeat': lastFailWhy = e.why; break;
          case 'victory': lastFailWhy = null; break;
        }
      }
    }

    /* ---------- toasts ---------- */
    function toastAchievements(ids, delay) {
      (ids || []).forEach((id, k) => later(() => {
        const a = M.ACHIEVEMENTS.find(x => x.id === id);
        if (!a) return;
        const el = document.createElement('div');
        el.className = 'pr-toast';
        el.innerHTML = `<span class="pr-ach-ico">${ACH_ICON[a.icon]}</span><div><small>Achievement unlocked</small><b>${esc(a.name)}</b></div>`;
        els.toasts.appendChild(el);
        Sfx.achievement();
        setTimeout(() => el.classList.add('bye'), 3400);
        setTimeout(() => el.remove(), 3900);
      }, (delay || 0) + k * 900));
    }

    /* ---------- game over ---------- */
    function renderOver(R) {
      const best = Math.max(R.prevBest, R.gmv);
      const diff = R.last ? R.gmv - R.last.gmv : null;
      els.over.innerHTML = `
        <p class="pr-over-top">Time's up. You processed</p>
        <div class="pr-final">$0</div>
        <p class="pr-over-top" style="margin-top:6px">in ${R.seconds} seconds</p>
        ${R.isBest && R.plays > 0 ? '<div class="pr-best-badge">NEW PERSONAL BEST</div>' : ''}
        <div><span class="pr-rank">${ICON.medal}<span>${esc(R.rank)}</span></span></div>
        <p class="pr-msg">${esc(R.msg)}</p>
        <div class="pr-stats">
          <div class="pr-stat"><b>${R.payments}</b><span>Payments processed</span></div>
          <div class="pr-stat"><b>${R.fraud}</b><span>Fraud tapped</span></div>
          <div class="pr-stat"><b>${R.maxCombo}</b><span>Highest combo</span></div>
          <div class="pr-stat"><b>${Math.round(R.accuracy * 100)}%</b><span>Accuracy</span></div>
        </div>
        <div class="pr-compare">
          <span>Personal best <b>${fmt(best)}</b></span>
          ${diff !== null ? `<span>vs last game <b class="${diff >= 0 ? 'pos' : 'neg'}">${diff >= 0 ? '+' : '−'}${fmt(Math.abs(diff))}</b></span>` : ''}
        </div>
        <div class="pr-actions">
          <button type="button" class="pr-btn pr-btn-primary" data-act="again">Play again</button>
          <div class="pr-actions-row">
            <button type="button" class="pr-btn" data-act="share">${ICON.share}Share</button>
            <button type="button" class="pr-btn" data-act="card">${ICON.card}Score card</button>
            ${GAMES_URL ? `<button type="button" class="pr-btn" data-act="games">${ICON.menu}All games</button>` : `<button type="button" class="pr-btn" data-act="quit">${ICON.menu}Menu</button>`}
          </div>
          <p class="pr-status" aria-live="polite"></p>
        </div>`;
      const fin = els.over.querySelector('.pr-final');
      const rank = els.over.querySelector('.pr-rank');
      const dur = reduced() ? 0 : 1300;
      const t0 = performance.now();
      (function count(now) {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        fin.textContent = fmt(R.gmv * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(count);
        else rank.classList.add('go');
      })(t0);
      if (R.isBest && R.plays > 0 && !reduced()) later(confetti, 1300);
      const again = els.over.querySelector('[data-act="again"]');
      again && again.focus({ preventScroll: true });
    }

    // World Tour, Boss Battle and Daily Challenge results
    function renderOverMode(R) {
      const rec = R.rec, m = sess.meta;
      const isBest = rec.best > (rec.prevBest || 0) && rec.prevBest > 0;
      let top = '', badge = '', line = '', extra = '', primary = 'Play again', secondary = '';
      if (sess.mode === 'tour') {
        top = `${esc(m.name)} · ${R.seconds} seconds`;
        badge = starsHtml(rec.runStars, 'big');
        line = rec.runStars === 3 ? 'Three stars. The whole city is talking about you.' : rec.runStars === 2 ? `Two stars. ${num(m.stars[2])} gets you the third.` : rec.runStars === 1 ? `One star. ${num(m.stars[1])} for the next.` : `So close. ${num(m.stars[0])} earns your first star.`;
        if (rec.newUnlock) extra = `<div class="pr-unlock" style="--accent:${rec.newUnlock.accent}">${skyline(rec.newUnlock)}<div><small>New city unlocked</small><b>${esc(rec.newUnlock.name)}</b></div></div>`;
        const next = M.CITIES[m.index + 1];
        if (next && P.cityUnlocked(m.index + 1)) secondary = `<button type="button" class="pr-btn" data-act="pick" data-mode="tour" data-id="${next.id}">Next: ${esc(next.name)}</button>`;
      } else if (sess.mode === 'boss') {
        const win = R.outcome === 'win';
        top = win ? `${esc(m.name)} defeated in ${R.seconds} seconds` : `${esc(m.name)} wins this round`;
        badge = `<div class="pr-verdict ${win ? 'win' : 'lose'}">${win ? 'VICTORY' : 'DEFEAT'}</div>`;
        const o = R.objective;
        const why = { health: 'You ran out of health.', overwhelmed: 'The backlog overflowed.', mistakes: 'Too many matching records were flagged.', target: o ? `You reached ${o.value} of ${o.target}.` : '' }[game.state.outcome === 'fail' ? (lastWhy() || 'target') : ''] || '';
        line = win ? (rec.firstWin ? 'First time beating this boss. Take a bow.' : 'Defeated again. Showing off now?') : `${why} Every attempt teaches the pattern.`;
        if (rec.newUnlock) extra = `<div class="pr-unlock" style="--accent:${rec.newUnlock.accent}">${bossArt(rec.newUnlock)}<div><small>Next boss unlocked</small><b>${esc(rec.newUnlock.name)}</b></div></div>`;
        primary = win ? 'Fight again' : 'Retry now';
        const next = M.BOSSES[m.index + 1];
        if (win && next && P.bossUnlocked(m.index + 1)) secondary = `<button type="button" class="pr-btn" data-act="pick" data-mode="boss" data-id="${next.id}">Next: ${esc(next.name)}</button>`;
      } else {
        top = `${esc(m.name)} · ${esc(sess.date)}`;
        badge = rec.streak > 1 ? `<div class="pr-streak">${ICON.flame}${rec.streak}-day streak</div>` : '';
        line = R.outcome === 'fail' ? 'One wrong tap. That is the rule today.' : 'Same run for everyone today. Can you squeeze out more?';
      }
      const stat = (v, l) => `<div class="pr-stat"><b>${v}</b><span>${l}</span></div>`;
      const s4 = sess.mode === 'boss' && R.objective ? stat(`${Math.min(R.objective.value, R.objective.target)}/${R.objective.target}`, objLabel(sess.rules.objective))
        : stat(R.payments, 'Payments processed');
      els.over.innerHTML = `
        <p class="pr-over-top">${top}</p>
        <div class="pr-final pr-final-pts">0</div>
        <p class="pr-over-top" style="margin-top:4px">points · ${esc(volFmt(R.volume))} processed</p>
        ${isBest ? '<div class="pr-best-badge">NEW PERSONAL BEST</div>' : ''}
        <div class="pr-badge-slot">${badge}</div>
        <p class="pr-msg">${line}</p>
        ${extra}
        <div class="pr-stats">
          ${s4}
          ${stat(R.mistakes, 'Mistakes')}
          ${stat(R.maxCombo, 'Highest combo')}
          ${stat(Math.round(R.accuracy * 100) + '%', 'Accuracy')}
        </div>
        <div class="pr-compare"><span>${sess.mode === 'daily' ? "Today's best" : 'Personal best'} <b>${num(rec.best)}</b></span></div>
        <div class="pr-actions">
          <button type="button" class="pr-btn pr-btn-primary" data-act="again">${primary}</button>
          <div class="pr-actions-row">
            ${secondary || `<button type="button" class="pr-btn" data-act="share">${ICON.share}Share</button>`}
            <button type="button" class="pr-btn" data-act="card">${ICON.card}Score card</button>
            <button type="button" class="pr-btn" data-act="nav" data-to="${backTarget()}">${ICON.menu}${sess.mode === 'tour' ? 'Map' : sess.mode === 'boss' ? 'Bosses' : 'Daily'}</button>
          </div>
          <p class="pr-status" aria-live="polite"></p>
        </div>`;
      const fin = els.over.querySelector('.pr-final');
      const dur = reduced() ? 0 : 1100;
      const t0 = performance.now();
      (function count(now) {
        const k = dur ? Math.min(1, (now - t0) / dur) : 1;
        fin.textContent = num(R.score * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(count);
        else {
          const st = els.over.querySelectorAll('.pr-stars.big i.on');
          st.forEach((el, i) => later(() => { el.classList.add('pop'); Sfx.star(i); }, i * 260));
          const v = els.over.querySelector('.pr-verdict'); v && v.classList.add('go');
          const u = els.over.querySelector('.pr-unlock'); u && later(() => { u.classList.add('go'); Sfx.unlock(); }, 600);
        }
      })(t0);
      if ((R.outcome === 'win' || rec.runStars === 3 || isBest) && !reduced()) later(confetti, dur + 200);
      const again = els.over.querySelector('[data-act="again"]');
      again && again.focus({ preventScroll: true });
    }
    function lastWhy() { return lastFailWhy; }

    function confetti() {
      const colors = ['#38f2b0', '#ffc84a', '#a98bff', '#ff6b5b', '#f1eef8'];
      for (let i = 0; i < 36; i++) {
        const el = document.createElement('span');
        el.className = 'pr-confetti';
        el.style.background = colors[i % colors.length];
        el.style.setProperty('--dx', `${(Math.random() - 0.5) * 520}px`);
        el.style.setProperty('--dy', `${120 + Math.random() * 260}px`);
        el.style.setProperty('--rot', `${(Math.random() - 0.5) * 900}deg`);
        el.style.animationDelay = `${Math.random() * 0.2}s`;
        els.over.appendChild(el);
        setTimeout(() => el.remove(), 1800);
      }
    }

    function shareText(R) {
      if (!R.mode || R.mode === 'classic' && R.id === 'normal') return `I processed ${fmt(R.gmv)} in ${R.seconds} seconds and became a ${R.rank}. Think you can beat me? Play Payment Rush at putik.ai.`;
      if (R.mode === 'classic') return `I processed ${fmt(R.gmv)} on ${sess.meta.name} difficulty and became a ${R.rank}. Think you can beat me? Play Payment Rush at putik.ai.`;
      if (R.mode === 'tour') return `I scored ${num(R.score)} points and ${R.rec.runStars}/3 stars in ${sess.meta.name} on the Payment Rush World Tour. Play at putik.ai.`;
      if (R.mode === 'boss') return R.outcome === 'win' ? `I defeated ${sess.meta.name} in Payment Rush in ${R.seconds} seconds. Your turn at putik.ai.` : `${sess.meta.name} beat me in Payment Rush. Think you can do better? putik.ai`;
      return `Payment Rush Daily Challenge (${sess.date}, ${sess.meta.name}): ${num(R.score)} points. Same run for everyone today at putik.ai.`;
    }
    function status(text) { const el = els.over.querySelector('.pr-status'); if (el) el.textContent = text; }
    async function copyText(text) {
      try { await navigator.clipboard.writeText(text); return true; } catch (e) { /* fall back */ }
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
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
      const m = R.mode, rec = R.rec || {};
      const extras = !m || m === 'classic'
        ? { best: Math.max(R.prevBest || 0, R.gmv), isBest: !!(R.isBest && R.plays > 0), seconds: R.seconds, modeName: m && R.id !== 'normal' ? sess.meta.name : '' }
        : { points: true, best: rec.best, isBest: rec.best > (rec.prevBest || 0) && rec.prevBest > 0,
            modeName: m === 'tour' ? 'World Tour · ' + sess.meta.name : m === 'boss' ? 'Boss battle · ' + sess.meta.name : 'Daily Challenge · ' + sess.date,
            rank: m === 'tour' ? (rec.runStars || 0) + '/3 stars' : m === 'boss' ? (R.outcome === 'win' ? 'Boss defeated' : 'Rematch pending') : rec.streak > 1 ? rec.streak + '-day streak' : sess.meta.name };
      if (!shareSheet({ game: 'payment-rush', results: R, extras })) textShare();
    }
    async function textShare() {
      const text = shareText(result);
      if (navigator.share) {
        try { await navigator.share({ title: 'Payment Rush', text }); status('Shared. Good luck to them.'); return; }
        catch (e) { if (e && e.name === 'AbortError') return; }
      }
      status((await copyText(text)) ? 'Result copied. Paste it anywhere.' : text);
    }

    /* ---------- score card image ---------- */
    function cardText(R) {
      if (!R.mode || R.mode === 'classic') return { lead: 'I processed', big: fmt(R.gmv), sub: `in ${R.seconds} seconds${R.mode && R.id !== 'normal' ? ' · ' + sess.meta.name : ''}`, pill: R.rank };
      if (R.mode === 'tour') return { lead: `World Tour · ${sess.meta.name}`, big: num(R.score) + ' pts', sub: `${volFmt(R.volume)} processed`, pill: '★'.repeat(R.rec.runStars) + '☆'.repeat(3 - R.rec.runStars) + ' stars' };
      if (R.mode === 'boss') return { lead: `Boss battle · ${sess.meta.name}`, big: num(R.score) + ' pts', sub: R.outcome === 'win' ? `Defeated in ${R.seconds} seconds` : 'The boss won this round', pill: R.outcome === 'win' ? 'Boss defeated' : 'Rematch pending' };
      return { lead: `Daily Challenge · ${sess.date}`, big: num(R.score) + ' pts', sub: sess.meta.name, pill: R.rec.streak > 1 ? `${R.rec.streak}-day streak` : 'Daily player' };
    }
    // Colours from the game's tokens (which read the qlub family theme), for drawing on canvas.
    function tok(name, fallback) { try { return getComputedStyle(rootEl).getPropertyValue(name).trim() || fallback; } catch (e) { return fallback; } }
    async function drawCard(R) {
      try { await Promise.all([document.fonts.load('800 120px Sora'), document.fonts.load('600 30px Inter')]); } catch (e) { /* system fonts */ }
      const K = cardText(R);
      const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
      const x = c.getContext('2d');
      const D = 'Sora, system-ui, sans-serif', T = 'Inter, system-ui, sans-serif';
      x.fillStyle = '#0c0816'; x.fillRect(0, 0, 1200, 630);
      const glow = x.createRadialGradient(600, -60, 40, 600, -60, 700);
      glow.addColorStop(0, 'rgba(125,0,212,0.28)'); glow.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = glow; x.fillRect(0, 0, 1200, 630);
      x.fillStyle = 'rgba(255,255,255,0.05)';
      for (let gx = 11; gx < 1200; gx += 22) for (let gy = 11; gy < 630; gy += 22) x.fillRect(gx, gy, 1.5, 1.5);
      // logo
      x.font = `800 46px ${D}`; x.fillStyle = '#f1eef8'; x.textBaseline = 'alphabetic';
      x.fillText('PAYMENT', 70, 104);
      const w = x.measureText('PAYMENT ').width;
      x.lineWidth = 2; x.strokeStyle = tok('--pr-brand', '#b07cff'); x.strokeText('RUSH', 70 + w, 104);
      x.font = `600 26px ${T}`; x.fillStyle = tok('--pr-brand-soft', '#c9a6ff'); x.fillText('Make every tap count.', 70, 146);
      // score
      x.font = `600 30px ${T}`; x.fillStyle = '#9990ac'; x.fillText(K.lead, 70, 236);
      let size = 132;
      x.font = `800 ${size}px ${D}`;
      while (x.measureText(K.big).width > 720 && size > 70) { size -= 6; x.font = `800 ${size}px ${D}`; }
      x.fillStyle = '#38f2b0'; x.shadowColor = 'rgba(56,242,176,0.45)'; x.shadowBlur = 40;
      x.fillText(K.big, 62, 362); x.shadowBlur = 0;
      x.font = `600 30px ${T}`; x.fillStyle = '#9990ac'; x.fillText(K.sub, 70, 412);
      // rank pill
      x.font = `700 32px ${D}`;
      const rw = x.measureText(K.pill).width + 56;
      x.fillStyle = '#3a2a08'; x.strokeStyle = '#ffc84a'; x.lineWidth = 2.5;
      x.beginPath(); x.roundRect(70, 446, rw, 62, 31); x.fill(); x.stroke();
      x.fillStyle = '#ffc84a'; x.fillText(K.pill, 98, 488);
      // stats
      x.font = `600 24px ${T}`; x.fillStyle = '#9990ac';
      x.fillText(`${R.payments} payments  ·  best combo ${R.maxCombo}  ·  ${Math.round(R.accuracy * 100)}% accuracy`, 70, 566);
      // mini board
      const cols = ['#38f2b0', '#1a102f', '#ffc84a', '#1a102f', '#38f2b0', '#ff6b5b', '#a98bff', '#38f2b0', '#1a102f'];
      cols.forEach((col, i) => {
        const bx = 830 + (i % 3) * 104, by = 200 + Math.floor(i / 3) * 104;
        x.fillStyle = col === '#1a102f' ? 'rgba(255,255,255,0.04)' : col;
        x.globalAlpha = col === '#1a102f' ? 1 : 0.9;
        x.beginPath(); x.roundRect(bx, by, 92, 92, 16); x.fill();
      });
      x.globalAlpha = 1;
      x.font = `700 28px ${D}`; x.fillStyle = '#f1eef8'; x.textAlign = 'right';
      x.fillText('Play at putik.ai', 1130, 566);
      return c.toDataURL('image/png');
    }
    async function openCard() {
      status('Drawing your score card…');
      try { cardUrl = await drawCard(result); } catch (e) { status('Could not draw the score card in this browser.'); return; }
      status('');
      els.modalImg.src = cardUrl;
      els.modal.hidden = false;
      const c = els.modal.querySelector('[data-act="close-card"]'); c && c.focus({ preventScroll: true });
    }
    function closeCard() { els.modal.hidden = true; }
    async function download() {
      const note = els.modal.querySelector('p');
      const name = 'payment-rush-score.png';
      // Inside a Claude artifact viewer, saving goes through its downloads capability.
      const host = root.claude && typeof root.claude.use === 'function' ? await root.claude.use('downloads').catch(() => null) : null;
      if (host) {
        const bin = atob(cardUrl.split(',')[1]);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        try { await host.save({ filename: name, data: bytes }); note.textContent = 'Saved.'; }
        catch (e) { if (!e || e.code !== 'declined') note.textContent = 'Saving is not available here. Right-click or long-press the image instead.'; }
        return;
      }
      // On your own site, a normal download link works.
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
      rootEl.classList.toggle('is-expanded', on);
      els.expandBtn.setAttribute('aria-pressed', String(on));
      els.expandBtn.setAttribute('aria-label', on ? 'Exit expanded mode' : 'Expand game');
      els.expandBtn.innerHTML = on ? ICON.collapse : ICON.expand;
      if (on) { prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; }
      else document.documentElement.style.overflow = prevOverflow;
    }
    function quit() {
      stopLoop(); clearTimers(); paused = false; rootEl.classList.remove('is-paused'); closeCard();
      if (isNormal()) { renderWelcome(); show('welcome'); } else nav(backTarget());
    }
    function route(i) {
      if (!running || paused || !game) return;
      if (game.setGateway(i)) { process(game.drain()); render(0); }
    }

    rootEl.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || !rootEl.contains(b) || b.disabled) return;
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
      else if (act === 'nav') nav(b.dataset.to);
      else if (act === 'pick') pick(b.dataset.mode, b.dataset.id);
      else if (act === 'route') route(+b.dataset.i);
    });
    // Gateway buttons respond on press, like the board
    els.gw.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-act="route"]');
      if (!b) return;
      e.preventDefault();
      route(+b.dataset.i);
    });

    // Tap on pointerdown for instant response; no scroll, zoom or long-press menu on the board.
    els.slots.forEach((slot, i) => {
      slot.addEventListener('pointerdown', e => {
        e.preventDefault();
        if (!running || paused) return;
        if (game.tap(i) || game.state.events.length) { process(game.drain()); render(0); }
      });
    });
    els.board.addEventListener('contextmenu', e => e.preventDefault());
    els.wrap.addEventListener('touchmove', e => e.preventDefault(), { passive: false });

    function onKey(e) {
      if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      if (!els.modal.hidden && e.key === 'Escape') { closeCard(); return; }
      if (screen === 'game' && running) {
        const k = e.key.toLowerCase();
        if (k === 'escape' || k === 'p') { e.preventDefault(); setPaused(!paused); return; }
        if (!paused && k in KEYS && !e.metaKey && !e.ctrlKey && !e.altKey) {
          e.preventDefault();
          if (game.tap(KEYS[k]) || game.state.events.length) { process(game.drain()); render(0); }
          return;
        }
        if (!paused && k in GW_KEYS && hasGateways() && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); route(GW_KEYS[k]); }
      } else if (e.key === 'Escape' && rootEl.classList.contains('is-expanded')) {
        toggleExpand(false);
      }
    }
    document.addEventListener('keydown', onKey);
    // Never keep playing in a background tab
    document.addEventListener('visibilitychange', () => { if (document.hidden && running) setPaused(true); });
    root.addEventListener('blur', () => { if (running) setPaused(true); });

    renderWelcome();
    show('welcome');
    return {
      start: startRound, quit, get state() { return game && game.state; },
      play(mode, id) { pick(mode, id); }, nav
    };
  }

  root.PaymentRush = { mount };
  // Auto-mount: <div data-payment-rush></div>
  function auto() { document.querySelectorAll('[data-payment-rush]').forEach(el => { if (!el.__pr) el.__pr = mount(el); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})(window);
