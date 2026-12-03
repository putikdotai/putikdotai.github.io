/* Payment Rush 2.0 — modes.
   Everything that makes one mode different from another is data in this file: difficulty
   levels, World Tour cities, Boss Battles, Daily Challenge templates and achievements.
   Each mode resolves to { cfg, rules } for createGame(cfg, rng, rules). Classic Normal
   resolves to the untouched base config and no rules at all. */
(function (root) {
  'use strict';

  const BASE = root.PaymentRushConfig;
  const VERSION = 2;               // content version, part of every Daily Challenge seed
  const DAILY_VERSION = 'd1';

  // ---------- helpers ----------
  function clone(o) { return JSON.parse(JSON.stringify(o, (k, v) => v === Infinity ? '__inf' : v), (k, v) => v === '__inf' ? Infinity : v); }

  // Build the five phases from the classic rhythm, scaled, with extra tile kinds mixed in.
  // add: { kind: [w0..w4] } per phase; scale: { kind: mult }
  function phases(o) {
    o = o || {};
    const ph = clone(BASE.phases);
    ph.forEach((p, i) => {
      p.life = Math.round(p.life * (o.lifeMult || 1));
      p.interval = Math.round(p.interval * (o.intervalMult || 1));
      p.maxLive = Math.min(8, p.maxLive + (o.maxLiveAdd || 0) + (i >= 2 ? (o.lateLiveAdd || 0) : 0));
      if (o.only) p.weights = Object.assign({}, o.only[i] || o.only[o.only.length - 1]);
      for (const k in (o.scale || {})) p.weights[k] = (p.weights[k] || 0) * o.scale[k];
      for (const k in (o.add || {})) p.weights[k] = (p.weights[k] || 0) + o.add[k][i];
    });
    return ph;
  }
  function make(patch) {
    const cfg = clone(BASE);
    for (const k in patch) {
      if (k === 'values' || k === 'power' || k === 'events') cfg[k] = Object.assign(cfg[k], patch[k]);
      else cfg[k] = patch[k];
    }
    cfg.values.hv = cfg.values.hv || [600, 2400];
    return cfg;
  }

  const AUTH = { authMs: 760, confirmMs: 1700 };
  const GATEWAYS = [{ id: 'atlas', name: 'Atlas' }, { id: 'nova', name: 'Nova' }, { id: 'orbit', name: 'Orbit' }];

  // ---------- Classic ----------
  const CLASSIC = {
    normal: { id: 'normal', name: 'Normal', level: 1, blurb: 'The original. Green good, red bad, build that combo.' },
    hard: { id: 'hard', name: 'Hard', level: 2,
      blurb: 'Disguised fraud, 3D Secure checks, big-ticket payments and a processor that can only take three at once.',
      cfg: () => make({ values: { hv: [250, 800] }, phases: phases({ lifeMult: 0.96, scale: { fraud: 0.75 },
        add: { sus: [0, 0.04, 0.08, 0.10, 0.10], hv: [0, 0, 0.06, 0.08, 0.10], auth: [0, 0.04, 0.06, 0.07, 0.07] } }) }),
      rules: { features: { capacity: { slots: 3, procMs: 520, hvMult: 1.4 }, auth: AUTH, hv: { lifeMult: 0.74 } } } },
    expert: { id: 'expert', name: 'Expert', level: 3,
      blurb: 'Everything in Hard, faster and busier, with tighter 3D Secure windows. Accuracy is everything.',
      cfg: () => make({ values: { hv: [250, 800] }, phases: phases({ lifeMult: 0.9, intervalMult: 0.9, lateLiveAdd: 1, scale: { fraud: 0.7 },
        add: { sus: [0, 0.06, 0.11, 0.13, 0.14], hv: [0, 0.04, 0.08, 0.10, 0.12], auth: [0, 0.05, 0.08, 0.09, 0.09] } }) }),
      rules: { features: { capacity: { slots: 3, procMs: 600, hvMult: 1.5 }, auth: { authMs: 820, confirmMs: 1400 }, hv: { lifeMult: 0.7 } } } }
  };

  // ---------- World Tour ----------
  // Fixed, game-defined exchange factors. They only scale the "local volume" readout and are
  // not live or real market rates. Arcade points are the same in every city.
  const CITIES = [
    { id: 'dubai', name: 'Dubai', country: 'United Arab Emirates', cur: 'AED', sym: 'AED', fx: 3.67, accent: '#ffc83d', level: 1,
      themes: ['Cards', 'Wallets', 'Premium shoppers'],
      intro: 'A glittering mall on opening weekend. Premium shoppers, generous timing: the perfect place to warm up.',
      twist: 'More VIPs and big-ticket baskets, and payments stay on screen a little longer.',
      stars: [7000, 15000, 26000],
      cfg: () => make({ phases: phases({ lifeMult: 1.12, scale: { vip: 1.7 }, add: { hv: [0, 0, 0.04, 0.05, 0.06] } }) }),
      features: { methods: { list: ['card', 'wallet'], accept: 2, rotateMs: 1e9 } } },
    { id: 'singapore', name: 'Singapore', country: 'Singapore', cur: 'SGD', sym: 'S$', fx: 1.35, accent: '#38f2b0', level: 2,
      themes: ['PayNow', 'Cards', 'Wallets'],
      intro: 'A hawker centre at lunchtime. Every stall takes different methods, and the sign keeps changing.',
      twist: 'Only take the methods on the ACCEPTING sign. More payments on screen at once.',
      stars: [3500, 7000, 10000],
      cfg: () => make({ phases: phases({ maxLiveAdd: 1, intervalMult: 0.9 }) }),
      features: { methods: { list: ['card', 'wallet', 'paynow'], accept: 2, start: ['card', 'paynow'], rotateMs: 9000, warnMs: 2600 } } },
    { id: 'london', name: 'London', country: 'United Kingdom', cur: 'GBP', sym: '£', fx: 0.79, accent: '#a98bff', level: 2,
      themes: ['Contactless', '3D Secure'],
      intro: 'Rush hour at a busy station café. Tap, tap, tap, and every so often the bank wants a word.',
      twist: 'Payments expire faster, and 3D Secure checks need a second tap once they turn ready.',
      stars: [6000, 12500, 22000],
      cfg: () => make({ phases: phases({ lifeMult: 0.84 }) }),
      features: { authShare: 0.2, auth: { authMs: 740, confirmMs: 1600 }, methods: { list: ['contactless', 'card'], accept: 2, rotateMs: 1e9 } } },
    { id: 'tokyo', name: 'Tokyo', country: 'Japan', cur: 'JPY', sym: '¥', fx: 150, accent: '#ff6b9a', level: 3,
      themes: ['QR payments', 'Speed'],
      intro: 'A neon arcade street. QR codes everywhere, and the register only reads one pattern at a time.',
      twist: 'QR payments must match the symbol on your register, which changes as you go. Fast pace.',
      stars: [4500, 8500, 14000],
      cfg: () => make({ phases: phases({ intervalMult: 0.86, lifeMult: 0.92 }) }),
      features: { qr: { symbols: 3, share: 0.5, rotateEvery: 5 } } },
    { id: 'sydney', name: 'Sydney', country: 'Australia', cur: 'AUD', sym: 'A$', fx: 1.52, accent: '#3db8ff', level: 3,
      themes: ['Tap to Pay', 'High value'],
      intro: 'A harbourside festival. Big orders everywhere, and the processor can only handle so much.',
      twist: 'Lots of high-value payments and limited processing capacity. Pick your battles.',
      stars: [8000, 16000, 29000],
      cfg: () => make({ phases: phases({ maxLiveAdd: 1, add: { hv: [0.04, 0.08, 0.14, 0.16, 0.18] } }) }),
      features: { capacity: { slots: 3, procMs: 640, hvMult: 1.5 }, hv: { lifeMult: 0.74 } } },
    { id: 'riyadh', name: 'Riyadh', country: 'Saudi Arabia', cur: 'SAR', sym: 'SAR', fx: 3.75, accent: '#7be36b', level: 4,
      themes: ['Local debit', 'Routing'],
      intro: 'A late-night boulevard market. Local debit cards need the local switch, and gateways come and go.',
      twist: 'Route payments through a working gateway. LOCAL cards only go through the Local switch.',
      stars: [5500, 11000, 19000],
      cfg: () => make({ phases: phases({}) }),
      features: { gateways: { list: [{ id: 'local', name: 'Local', local: true }, GATEWAYS[0], GATEWAYS[1]], localShare: 0.35,
        firstAt: 7000, outage: [4500, 7000], gap: [3000, 5500], slowChance: 0.3, slowMult: 0.5, warnMs: 1500 } } },
    { id: 'saopaulo', name: 'São Paulo', country: 'Brazil', cur: 'BRL', sym: 'R$', fx: 5.0, accent: '#ff8a3d', level: 5,
      themes: ['PIX', 'Everything at once'],
      intro: 'Carnival week. PIX is flying, fraudsters are in costume, and the processor is sweating.',
      twist: 'Rotating methods, disguised fraud, 3D Secure and limited capacity, all together.',
      stars: [3300, 6500, 9700],
      cfg: () => make({ phases: phases({ lifeMult: 0.94, scale: { fraud: 0.75 }, add: { sus: [0, 0.05, 0.08, 0.1, 0.1], hv: [0, 0.03, 0.05, 0.06, 0.08] } }) }),
      features: { methods: { list: ['card', 'pix', 'wallet'], accept: 2, start: ['card', 'pix'], rotateMs: 8500, warnMs: 2600 },
        authShare: 0.12, auth: AUTH, capacity: { slots: 3, procMs: 560, hvMult: 1.4 }, hv: { lifeMult: 0.74 } } }
  ];
  CITIES.forEach((c, i) => { c.index = i; });

  // ---------- Boss Battles ----------
  const BOSSES = [
    { id: 'meltdown', name: 'Gateway Meltdown', level: 2, accent: '#ff6b5b',
      intro: 'Three gateways, zero chill. They keep falling over like dominoes at a wedding. Keep the money moving.',
      how: 'Switch to a working gateway before you take payments. Routing into a DOWN gateway hurts.',
      goalText: 'Process 30 payments', duration: 60000,
      cfg: () => make({ duration: 60000, phases: phases({ lifeMult: 1.05 }), events: { first: [99e3, 99e3], second: [99e3, 99e3] } }),
      rules: { events: [], objective: { kind: 'payments', target: 30, winEarly: true, mode: 'boss' },
        features: { health: { max: 100, fraudDmg: 15 }, gateways: { list: GATEWAYS, firstAt: 4000, outage: [3500, 6000], gap: [1200, 2600],
          slowChance: 0.25, slowMult: 0.5, warnMs: 1600, downDmg: 20 } } } },
    { id: 'blackfriday', name: 'Black Friday', level: 2, accent: '#ffc83d',
      intro: 'The doors open at midnight and so does everyone\'s wallet. Your processor has three lanes. Good luck.',
      how: 'Only three payments can process at once. Missed payments pile into the backlog. Fill it and it\'s over.',
      goalText: 'Process 50 payments', duration: 60000,
      cfg: () => make({ duration: 60000, phases: phases({ intervalMult: 0.72, maxLiveAdd: 2, scale: { fraud: 0.8 } }) }),
      rules: { events: ['blackFriday'], objective: { kind: 'payments', target: 50, winEarly: true, mode: 'boss' },
        features: { capacity: { slots: 3, procMs: 520, hvMult: 1.4 }, backlog: { max: 8, relief: 0.5 } } } },
    { id: 'fraud', name: 'Fraud Invasion', level: 3, accent: '#a98bff',
      intro: 'The fraudsters bought nicer outfits. Some of them now look almost exactly like real customers.',
      how: 'Watch for the warning flag on suspicious payments: NEW DEVICE, VELOCITY, GEO MISMATCH. Let those expire.',
      goalText: 'Process 30 payments, survive 4 fraud strikes', duration: 60000,
      cfg: () => make({ duration: 60000, phases: phases({ scale: { fraud: 0.8 }, add: { sus: [0.08, 0.14, 0.2, 0.22, 0.22] } }) }),
      rules: { events: ['fraudAttack'], objective: { kind: 'payments', target: 30, winEarly: true, mode: 'boss' },
        features: { health: { max: 100, fraudDmg: 25 } } } },
    { id: 'threeds', name: '3DS Nightmare', level: 3, accent: '#3db8ff',
      intro: 'Every bank in the world just decided to double-check everything. At the same time.',
      how: 'Tap to start a check, wait for READY, then tap again before the window closes. Missed checks pile up.',
      goalText: 'Complete 16 3D Secure checks', duration: 60000,
      cfg: () => make({ duration: 60000, phases: phases({ lifeMult: 1.05, scale: { fraud: 0.6 } }) }),
      rules: { events: [], objective: { kind: 'auth', target: 16, winEarly: true, mode: 'boss' },
        features: { authShare: 0.6, auth: { authMs: 820, confirmMs: 1400 }, backlog: { max: 6, relief: 0.4 } } } },
    { id: 'recon', name: 'Reconciliation Disaster', level: 4, accent: '#38f2b0',
      intro: 'Month end. The ledger and the bank statement are no longer on speaking terms. Find out why.',
      how: 'Tap a record only when something is wrong: amounts differ, the bank side is missing (—), or it appears twice (×2).',
      goalText: 'Fix 12 broken records, at most 4 wrong flags', duration: 70000,
      cfg: () => make({ duration: 70000, phases: phases({ lifeMult: 1.55, intervalMult: 1.25, maxLiveAdd: -1,
        only: [{ rec: 1 }, { rec: 1 }, { rec: 0.92, declined: 0.08 }] }) }),
      rules: { events: [], noPowers: true, objective: { kind: 'recon', target: 12, winEarly: true, mode: 'boss', maxWrong: 4 },
        features: { recon: { discrepancyShare: 0.5 } } } },
    { id: 'final', name: 'Final Settlement', level: 5, accent: '#ff8a3d',
      intro: 'Everything, everywhere, all at once. The last batch of the year has to settle before midnight.',
      how: 'Gateways fail, methods rotate, fraud hides, banks double-check and the processor has three lanes.',
      goalText: 'Process 40 payments', duration: 70000,
      cfg: () => make({ duration: 70000, phases: phases({ scale: { fraud: 0.7 }, add: { sus: [0, 0.05, 0.08, 0.1, 0.1], hv: [0, 0.03, 0.05, 0.06, 0.06] } }) }),
      rules: { objective: { kind: 'payments', target: 40, winEarly: true, mode: 'boss' },
        features: { health: { max: 100, fraudDmg: 20 }, capacity: { slots: 3, procMs: 520, hvMult: 1.4 }, authShare: 0.1, auth: AUTH,
          hv: { lifeMult: 0.74 },
          methods: { list: ['card', 'wallet', 'qr'], accept: 2, start: ['card', 'wallet'], rotateMs: 10000, warnMs: 2600 },
          gateways: { list: GATEWAYS, firstAt: 9000, outage: [4000, 6000], gap: [3500, 6000], slowChance: 0.3, slowMult: 0.5, warnMs: 1600, downDmg: 15 } } } }
  ];
  BOSSES.forEach((b, i) => { b.index = i; });

  // ---------- Daily Challenge ----------
  // Every template is applied on top of the same arcade baseline. The seed fixes spawns,
  // values, types, events, power-ups and gateway or method changes for everyone that day.
  const DAILIES = [
    { id: 'fraudFrenzy', name: 'Fraud Frenzy', level: 3, rule: 'Twice the fraud, half of it in disguise. Every blocked fraud scores +50.',
      cfg: () => make({ phases: phases({ scale: { fraud: 1.3 }, add: { sus: [0, 0.1, 0.14, 0.16, 0.16] } }) }), rules: { events: ['fraudAttack'] } },
    { id: 'millionaire', name: 'Millionaire Run', level: 2, rule: 'High-value payments everywhere. They leave fast, so prioritise.',
      cfg: () => make({ phases: phases({ add: { hv: [0.1, 0.14, 0.2, 0.22, 0.24] } }) }), rules: { events: ['payday', 'blackFriday'], features: { hv: { lifeMult: 0.72 } } } },
    { id: 'noMistakes', name: 'No Mistakes Allowed', level: 3, rule: 'One wrong tap ends the run. Missing a payment is fine.',
      cfg: () => make({ phases: phases({ add: { sus: [0, 0.03, 0.05, 0.06, 0.06] } }) }), rules: { features: { health: { max: 1, mistakeDmg: 1, fraudDmg: 1 } } } },
    { id: 'gatewayChaos', name: 'Gateway Chaos', level: 3, rule: 'Gateways fail constantly. Keep switching to one that works.',
      cfg: () => make({ phases: phases({}) }),
      rules: { features: { gateways: { list: GATEWAYS, firstAt: 3000, outage: [3000, 5000], gap: [800, 2000], slowChance: 0.3, slowMult: 0.5, warnMs: 1400 } } } },
    { id: 'walletWednesday', name: 'Wallet Wednesday', level: 2, rule: 'Only the methods on the sign. Wallets are always welcome.',
      cfg: () => make({ phases: phases({ maxLiveAdd: 1 }) }),
      rules: { features: { methods: { list: ['card', 'wallet', 'qr'], accept: 2, start: ['wallet', 'card'], rotateMs: 7500, warnMs: 2400 } } } },
    { id: 'qrRush', name: 'QR Rush', level: 2, rule: 'Most payments are QR codes. Match the symbol on your register.',
      cfg: () => make({ phases: phases({ intervalMult: 0.88 }) }), rules: { features: { qr: { symbols: 3, share: 0.7, rotateEvery: 4 } } } },
    { id: 'doubleOrNothing', name: 'Double or Nothing', level: 3, rule: 'Every payment scores double. Every mistake costs triple.',
      cfg: () => make({ phases: phases({ add: { sus: [0, 0.03, 0.05, 0.06, 0.06] } }) }), rules: { pointsMult: 2, mistakeMult: 3, fraudPoints: 150 } },
    { id: 'express', name: 'Express Checkout', level: 2, rule: 'Thirty seconds. Faster spawns. No time to think.',
      cfg: () => make({ duration: 30000, finalPhaseMs: 8000, phases: phases({ intervalMult: 0.8, lifeMult: 0.92 }).map((p, i) => Object.assign(p, { until: [3000, 6000, 15000, 22000, Infinity][i] })),
        power: { firstAt: 6000, timeMinAt: 12000 }, events: { first: [9000, 13000], second: [17000, 20000] } }), rules: {} },
    { id: 'oneGateway', name: 'One Gateway Left', level: 4, rule: 'Only one gateway works at a time, and it keeps moving.',
      cfg: () => make({ phases: phases({ lifeMult: 1.05 }) }),
      rules: { features: { gateways: { list: GATEWAYS, single: true, firstAt: 6000, every: [5000, 8000], warnMs: 1500 } } } }
  ];

  // ---------- Achievements ----------
  const ACHIEVEMENTS = [
    { id: 'firstPayment', name: 'First Payment', desc: 'Process your first payment.', icon: 'coin' },
    { id: 'perfectCheckout', name: 'Perfect Checkout', desc: 'Finish a run with 15+ payments and no mistakes.', icon: 'check' },
    { id: 'comboKing', name: 'Combo King', desc: 'Reach a 20× combo streak.', icon: 'crown' },
    { id: 'fraudHunter', name: 'Fraud Hunter', desc: 'Let 50 fraud attempts expire untouched.', icon: 'shield' },
    { id: 'globetrotter', name: 'Globetrotter', desc: 'Earn at least one star in all 7 cities.', icon: 'globe' },
    { id: 'worldChampion', name: 'World Champion', desc: 'Earn all 21 World Tour stars.', icon: 'trophy' },
    { id: 'gatewaySurvivor', name: 'Gateway Survivor', desc: 'Defeat Gateway Meltdown.', icon: 'plug' },
    { id: 'blackFridayLegend', name: 'Black Friday Legend', desc: 'Defeat Black Friday.', icon: 'tag' },
    { id: 'dailyHabit', name: 'Daily Habit', desc: 'Play the Daily Challenge 7 days in a row.', icon: 'calendar' },
    { id: 'paymentLegend', name: 'Payment Legend', desc: 'Defeat the Final Settlement.', icon: 'star' }
  ];

  // ---------- resolution ----------
  function utcDate(ms) { return new Date(ms == null ? Date.now() : ms).toISOString().slice(0, 10); }
  function dayNumber(date) { return Math.floor(Date.parse(date + 'T00:00:00Z') / 86400000); }
  function dailyFor(date) {
    const d = dayNumber(date);
    const weekday = new Date(d * 86400000).getUTCDay(); // 3 = Wednesday
    if (weekday === 3) return DAILIES.find(x => x.id === 'walletWednesday');
    const others = DAILIES.filter(x => x.id !== 'walletWednesday');
    return others[((d * 5) % others.length + others.length) % others.length];
  }
  function dailySeed(date) {
    const E = root.PaymentRushEngine;
    return E.hashSeed('payment-rush-daily', DAILY_VERSION, date);
  }

  function resolve(mode, id, opts) {
    opts = opts || {};
    if (mode === 'classic') {
      const d = CLASSIC[id] || CLASSIC.normal;
      if (d.id === 'normal') return { cfg: BASE, rules: null, meta: d };
      return { cfg: d.cfg(), rules: Object.assign({ score: 'gmv', mode: 'classic', id: d.id }, clone(d.rules)), meta: d };
    }
    if (mode === 'tour') {
      const c = CITIES.find(x => x.id === id);
      return { cfg: c.cfg(), meta: c, rules: { score: 'arcade', mode: 'tour', id: c.id, fx: { cur: c.cur, sym: c.sym, rate: c.fx },
        cleanBonus: { every: 10, points: 150 }, features: clone(c.features) } };
    }
    if (mode === 'boss') {
      const b = BOSSES.find(x => x.id === id);
      return { cfg: b.cfg(), meta: b, rules: Object.assign({ score: 'arcade', mode: 'boss', id: b.id, cleanBonus: { every: 10, points: 150 } }, clone(b.rules)) };
    }
    if (mode === 'daily') {
      const date = opts.date || utcDate();
      const t = dailyFor(date);
      const r = clone(t.rules);
      r.features = r.features || {};
      return { cfg: t.cfg(), meta: Object.assign({ date }, t),
        rules: Object.assign({ score: 'arcade', mode: 'daily', id: t.id, date, seed: dailySeed(date),
          cleanBonus: { every: 10, points: 150 } }, r) };
    }
    throw new Error('Unknown mode ' + mode);
  }

  root.PaymentRushModes = { VERSION, DAILY_VERSION, CLASSIC, CITIES, BOSSES, DAILIES, ACHIEVEMENTS, resolve, utcDate, dailyFor, dailySeed, dayNumber };
  if (typeof module !== 'undefined') module.exports = root.PaymentRushModes;
})(typeof window !== 'undefined' ? window : globalThis);
