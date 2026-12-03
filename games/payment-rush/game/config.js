/* Payment Rush — configuration.
   Every number that shapes the game lives here, so balancing never means touching logic. */
(function (root) {
  'use strict';

  const CONFIG = {
    duration: 45000,          // ms per round (Time Extension can add to it)
    grid: 9,                  // 3 × 3
    outMs: 260,               // exit animation length before a cell is free again
    cellCooldownMs: 140,      // breathing room before a cell can be reused
    minLifeMs: 950,           // no tile is ever on screen for less than this
    vipLifeMult: 0.68,        // VIPs leave faster…
    vipMinLifeMs: 880,        // …but never unfairly fast
    fraudLifeMult: 1.15,      // fraud lingers a little, so ignoring it is a choice
    maxFraudLive: 2,          // never a board full of red
    finalPhaseMs: 10000,      // "Payment frenzy" = last 10 s of the clock

    // Session rhythm. `until` is elapsed time; the last phase is driven by time left.
    phases: [
      { name: 'warmup',  label: 'Warm-up',        until: 5000,  interval: 900, maxLive: 2, life: 1850, value: 1.0,
        weights: { pay: 0.92, declined: 0.08, fraud: 0,    vip: 0 } },
      { name: 'warmup2', label: 'Warm-up',        until: 10000, interval: 800, maxLive: 2, life: 1700, value: 1.0,
        weights: { pay: 0.82, declined: 0.08, fraud: 0.10, vip: 0 } },
      { name: 'busy',    label: 'Getting busy',   until: 25000, interval: 560, maxLive: 3, life: 1450, value: 1.0,
        weights: { pay: 0.62, declined: 0.10, fraud: 0.20, vip: 0.08 } },
      { name: 'rush',    label: 'Rush hour',      until: 35000, interval: 420, maxLive: 4, life: 1280, value: 1.15,
        weights: { pay: 0.58, declined: 0.09, fraud: 0.22, vip: 0.11 } },
      { name: 'frenzy',  label: 'Payment frenzy', until: Infinity, interval: 340, maxLive: 5, life: 1180, value: 1.3,
        weights: { pay: 0.60, declined: 0.07, fraud: 0.20, vip: 0.13 } }
    ],

    values: {
      pay: [10, 200],
      vip: [300, 1000],
      fraudBait: [1999, 2499, 4999, 7999, 9999], // suspiciously tempting numbers
    },

    comboTiers: [
      { at: 0,  mult: 1 },
      { at: 3,  mult: 1.5 },
      { at: 5,  mult: 2 },
      { at: 10, mult: 3 },
      { at: 15, mult: 4 },
      { at: 20, mult: 5 }
    ],
    milestones: { 3: 'Nice!', 5: 'On a roll!', 10: 'Payment machine!', 15: 'Unstoppable!', 20: 'Money printer!' },
    milestoneEvery: 10,        // after 20: 30, 40… get "Legendary!"
    milestoneLate: 'Legendary!',

    fraudPenalty: { min: 75, pct: 0.06 }, // lose the larger of $75 or 6% of GMV (never below $0)

    power: {
      firstAt: 9000,           // nothing special during the first seconds
      cooldown: 8000,          // gap after a power-up appears
      chance: 0.12,            // per spawn, once off cooldown
      life: 1700,
      timeMinAt: 18000,        // +3s can only show up after this
      durations: { double: 5000, slow: 5000 },
      slowAgeRate: 0.55,       // tiles age at 55% speed in slow motion
      timeBonus: 3000,
      labels: { double: '2× Money', slow: 'Slow-mo', shield: 'Fraud shield', time: '+3 seconds' },
      short:  { double: '2×', slow: 'SLOW', shield: 'SHIELD', time: '+3s' }
    },

    events: {
      first: [13000, 20000],
      second: [27000, 33000],
      secondChance: 0.6,
      kinds: {
        blackFriday: { label: 'BLACK FRIDAY', sub: 'Bigger baskets for 5 seconds', duration: 5000,
          valueMult: 2, intervalMult: 0.8, weightMult: { pay: 1.3, fraud: 0.8 } },
        payday:      { label: 'PAYDAY', sub: 'VIPs are out shopping', duration: 5000,
          weightMult: { vip: 4 } },
        fraudAttack: { label: 'FRAUD ATTACK', sub: 'Careful. Lots of red incoming', duration: 5000,
          weightMult: { fraud: 2.2 }, maxFraud: 3 },
        flashSale:   { label: 'FLASH SALE', sub: 'Small and fast. Build that combo', duration: 4500,
          intervalMult: 0.55, valueRange: [5, 45], weightMult: { fraud: 0.3, declined: 0.5 }, maxLiveAdd: 1, lifeMult: 1.1 }
      }
    },

    // Calibrated with simulated players (tools/simulate.js). Simulated players never misread
    // a tile, so real scores run lower: these sit roughly one step below the simulated medians
    // (sim novice ≈ $10k, casual ≈ $23k, good ≈ $40k, expert ≈ $60k).
    ranks: [
      { min: 0,     title: 'Payment Intern' },
      { min: 2500,  title: 'Checkout Rookie' },
      { min: 7000,  title: 'Transaction Specialist' },
      { min: 14000, title: 'Payment Wizard' },
      { min: 24000, title: 'Fintech Rockstar' },
      { min: 36000, title: 'GMV Millionaire' },
      { min: 50000, title: 'Payment Legend' }
    ]
  };

  root.PaymentRushConfig = CONFIG;
  if (typeof module !== 'undefined') module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
