/* Mega Sale Madness — configuration. Every balancing number lives here. */
(function (root) {
  'use strict';

  const CONFIG = {
    duration: 60000,
    storageKey: 'megaSale.v1',

    // Lanes, left to right. The reject bin is always last.
    lanes: [
      { id: 'elec',   label: 'Electronics',   short: 'Tech',   color: '#ff8a3d', key: '1' },
      { id: 'fash',   label: 'Fashion',       short: 'Fashion', color: '#a879ff', key: '2' },
      { id: 'home',   label: 'Home & Living', short: 'Home',   color: '#3ddc9b', key: '3' },
      { id: 'reject', label: 'Reject',        short: 'Reject', color: '#ff5470', key: '4' }
    ],
    categories: ['elec', 'fash', 'home'],

    pkgSize: 46,          // map units
    minGap: 58,           // spacing between packages on the belt (map units)
    startPackages: 2,

    // The day's rhythm. Speed is belt speed in map units per second; interval is ms between packages.
    phases: [
      { name: 'open',    label: 'Opening sale',        until: 15000,    speed: 44, interval: 1500,
        weights: { regular: 1 } },
      { name: 'busy',    label: 'Orders coming in',    until: 30000,    speed: 52, interval: 1150,
        weights: { regular: 0.72, express: 0.14, damaged: 0.14 } },
      { name: 'rush',    label: 'Mega sale rush',      until: 45000,    speed: 60, interval: 960,
        weights: { regular: 0.6, express: 0.14, damaged: 0.13, dup: 0.13 } },
      { name: 'madness', label: 'Absolute madness',    until: Infinity, speed: 68, interval: 860,
        weights: { regular: 0.56, express: 0.16, damaged: 0.14, dup: 0.14 } }
    ],

    points: { regular: 100, express: 250, reject: 150, dupCatch: 150, mystery: 0 },
    mistakePenalty: 50,
    expressMs: 6500,           // express countdown; when it runs out the order becomes a regular one

    comboTiers: [
      { at: 0, mult: 1 }, { at: 3, mult: 1.5 }, { at: 5, mult: 2 },
      { at: 10, mult: 3 }, { at: 15, mult: 4 }, { at: 20, mult: 5 }
    ],
    milestones: {
      3:  'Nice sorting!',
      5:  'On a roll!',
      10: '10× STREAK!',
      15: 'Unstoppable!',
      20: 'Supreme sorter!',
      30: 'Are you a robot?'
    },

    // Backlog: unprocessed packages. Fill it up and the warehouse is overwhelmed.
    capacity: 14,
    warnAt: 10,
    easeFrom: 5, easeMax: 0.8,  // from 5 waiting, slow new arrivals by up to 80%
    clearEvery: 5,             // every 5 correct actions in a row clear one backlog package

    // Mystery boxes: rare, always helpful
    mystery: {
      first: [27000, 35000], second: [47000, 53000], secondChance: 0.6,
      weights: { autosort: 0.24, slowmo: 0.22, double: 0.22, reset: 0.18, bonus: 0.14 }
    },
    power: {
      autosort: { label: 'Auto sort',       ms: 3000, every: 260 },
      slowmo:   { label: 'Slow motion',     ms: 5000, factor: 0.5 },
      double:   { label: 'Double points',   ms: 5000 },
      reset:    { label: 'Warehouse reset' },
      bonus:    { label: 'Bonus', points: 500 }
    },

    // Campaign events: one, sometimes two, per shift
    events: {
      first: [16000, 23000], second: [36000, 42000], secondChance: 0.7,
      kinds: {
        mega:    { label: '11.11 MEGA SALE',        sub: 'Order burst! Points ×1.5',            ms: 7000, burst: 4, mult: 1.5 },
        flash:   { label: 'MIDNIGHT FLASH SALE',    sub: 'Double points for 5 seconds',         ms: 5000, mult: 2 },
        free:    { label: 'FREE SHIPPING FRENZY',   sub: 'Only regular orders. Build that combo', ms: 7000, weights: { regular: 1 }, intervalMult: 0.82 },
        glitch:  { label: 'VOUCHER GLITCH',         sub: 'Duplicates everywhere. Reject the copies', ms: 7000, weights: { regular: 0.45, dup: 0.4, damaged: 0.15 } },
        express: { label: 'EXPRESS DELIVERY RUSH',  sub: 'Big express fares. Move fast',        ms: 6000, burst: 3, burstKind: 'express', weights: { regular: 0.5, express: 0.5 } }
      }
    },

    // Technical incidents: one tap fixes each
    incidents: {
      first: [25000, 32000], second: [46000, 52000], secondChance: 0.5,
      kinds: {
        breakdown: { label: 'CONVEYOR BREAKDOWN', sub: 'Tap the wrench to restart it', ms: 7000, backlogEvery: 2600 },
        scanner:   { label: 'SCANNER OFFLINE',    sub: 'Tap the lane to reboot it',    ms: 8000 }
      },
      fixPoints: 50
    },

    // Calibrated with tools/simulate.js; see the README for the distribution.
    ranks: [
      { min: 0,     title: 'Warehouse Intern' },
      { min: 2000,  title: 'Packing Rookie' },
      { min: 5000,  title: 'Order Ninja' },
      { min: 8500,  title: 'Shipping Specialist' },
      { min: 12500, title: 'Flash Sale Survivor' },
      { min: 17500, title: 'Mega Sale Commander' },
      { min: 24000, title: 'Fulfillment Legend' },
      { min: 33000, title: 'Supreme Lord of 11.11' }
    ]
  };

  root.MegaSaleConfig = CONFIG;
  if (typeof module !== 'undefined') module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
