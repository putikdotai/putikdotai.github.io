/* Waiter Rush — configuration. Every number that shapes the shift lives here.
   The restaurant is a fixed 400 × 640 logical floor plan, scaled to fit any screen. */
(function (root) {
  'use strict';

  const CONFIG = {
    storageKey: 'waiterRush.v1',
    W: 400, H: 640,

    // Floor plan (logical units). Tables sit either side of a central aisle.
    tables: [
      { id: 1, x: 96,  y: 212, seats: 2, opensAt: 0 },
      { id: 2, x: 304, y: 212, seats: 2, opensAt: 0 },
      { id: 3, x: 96,  y: 328, seats: 4, opensAt: 30 },
      { id: 4, x: 304, y: 328, seats: 4, opensAt: 30 },
      { id: 5, x: 96,  y: 444, seats: 4, opensAt: 60 },
      { id: 6, x: 304, y: 444, seats: 4, opensAt: 60 }
    ],
    // Walking graph: the aisle, the kitchen pass, the door and a stand point beside each table
    nodes: {
      K:  [200, 132], A1: [200, 212], A2: [200, 328], A3: [200, 444], A4: [200, 540], D: [112, 560],
      T1: [156, 212], T2: [244, 212], T3: [156, 328], T4: [244, 328], T5: [156, 444], T6: [244, 444]
    },
    edges: [['K', 'A1'], ['A1', 'A2'], ['A2', 'A3'], ['A3', 'A4'], ['A4', 'D'],
      ['A1', 'T1'], ['A1', 'T2'], ['A2', 'T3'], ['A2', 'T4'], ['A3', 'T5'], ['A3', 'T6']],
    walk: 170,                // units per second
    queueMax: 3,              // the player can line up three actions

    // How long things take (seconds)
    act: { order: 0.8, serve: 0.35, request: 0.45, pay: 1.5, tapPay: 0.55, splitExtra: 1.6, clean: 0.9, cleanFamily: 1.4, seat: 0.35, pickup: 0.3 },
    browse: [2.6, 4.2],       // reading the menu before calling you
    eat: [8, 12],
    cook: { slots: 2, time: [5.5, 8] },
    counterSlots: 6,
    leaveWalk: 1.2,

    // Patience (seconds) for each stage, before personality and phase multipliers
    patience: { queue: 26, order: 24, food: 34, request: 15, bill: 22 },
    eatingRequestChance: 0.45,

    // Difficulty by shift time (seconds). Capped after the last row.
    phases: [
      { at: 0,   name: 'Opening time',   arrive: [13, 16], patience: 1.5, prep: 1.15, maxSize: 2, requests: 0,    types: ['regular'] },
      { at: 30,  name: 'Lunch service',  arrive: [9.5, 12], patience: 1.25, prep: 1.0, maxSize: 2, requests: 0.35, types: ['regular', 'regular', 'impatient', 'business'] },
      { at: 60,  name: 'Getting busy',   arrive: [7.5, 9.5], patience: 1.1, prep: 1.0, maxSize: 4, requests: 0.5,  types: ['regular', 'regular', 'impatient', 'business', 'family', 'splitter'] },
      { at: 120, name: 'Dinner rush',    arrive: [6.6, 8.2], patience: 1.0, prep: 0.95, maxSize: 4, requests: 0.55, types: ['regular', 'impatient', 'business', 'family', 'splitter', 'vip', 'birthday'] },
      { at: 180, name: 'Absolute chaos', arrive: [6.0, 7.4], patience: 0.95, prep: 0.9, maxSize: 4, requests: 0.6,  types: ['regular', 'impatient', 'business', 'family', 'splitter', 'vip', 'birthday'] }
    ],

    // Diner personalities (all fictional)
    types: {
      regular:   { label: 'Regular',    patience: 1,    tip: 8,  dishes: 1 },
      impatient: { label: 'In a hurry', patience: 0.72, tip: 10,  dishes: 1 },
      business:  { label: 'Business',   patience: 0.85, tip: 14,  dishes: 1, fast: true },
      family:    { label: 'Family',     patience: 1.05, tip: 14,  dishes: 2, requests: 1.6, messy: true, size: [3, 4] },
      splitter:  { label: 'Split bill', patience: 1,    tip: 12,  dishes: 2, split: true, size: [3, 4] },
      vip:       { label: 'VIP',        patience: 0.8,  tip: 30, dishes: 1, size: [2, 2] },
      birthday:  { label: 'Birthday',   patience: 1.1,  tip: 28, dishes: 2, eat: 1.5, cake: true, size: [4, 4] }
    },
    menu: {
      early: ['burger', 'pizza', 'pasta', 'salad'],
      later: ['burger', 'pizza', 'pasta', 'salad', 'steak', 'fries'],
      drinks: ['coffee', 'juice', 'lemonade'],
      desserts: ['cake', 'icecream'],
      laterAt: 60
    },

    // Reputation is the only way to lose. Recovery comes from good tables.
    reputation: { start: 100, leaveQueue: 6, leaveOrder: 11, leaveFood: 14, requestMissed: 5, wrongDish: 5, grumpyBill: 7, happy: 2, ok: 1 },
    // After the first rush the restaurant keeps getting busier: patience shrinks and arrivals speed up
    pressure: { from: 75, per: 90, rate: 0.55, max: 2.8 },

    // Points: each successful action scores, multiplied by the streak tier
    points: { seat: 10, order: 20, serve: 25, request: 25, pay: 30, clean: 10, perTip: 5 },
    streakTiers: [{ at: 0, mult: 1 }, { at: 10, mult: 1.5 }, { at: 20, mult: 2 }, { at: 35, mult: 2.5 }, { at: 50, mult: 3 }],
    streakLines: { 5: 'Great service!', 10: 'Smooth service!', 15: 'Happy diners!', 20: 'Five-star streak!', 30: 'Tip magnet!', 45: 'Restaurant superstar!' },

    // Restaurant technology unlocks during each shift
    unlocks: [
      { id: 'tray',    when: { tables: 3, time: 25 },  title: 'TRAY UNLOCKED',   sub: 'Carry two dishes at once' },
      { id: 'qrpay',   when: { tables: 5 },            title: 'QR PAY UNLOCKED', sub: 'Some diners can now pay without calling you' },
      { id: 'qrorder', when: { tables: 10 },           title: 'QR ORDERING',     sub: 'Some diners now order straight to the kitchen' },
      { id: 'tappay',  when: { tables: 15, streak: 12 }, title: 'TAP TO PAY',    sub: 'Payments at the table are much quicker' },
      { id: 'split',   when: { tables: 22 },           title: 'BILL SPLITTING',  sub: 'Groups split the bill in one tap' }
    ],
    qrPayShare: 0.45,
    qrOrderShare: 0.5,
    qrPayMs: 2200,

    powers: {
      every: 6,               // a power-up after every 6 tables completed
      kinds: ['speedy', 'express', 'calm'],
      ms: { speedy: 12000, express: 12000, calm: 15000 }
    },

    events: { from: 95, gap: [40, 60] },

    ranks: [
      { min: 0,     title: 'Waiter in Training' },
      { min: 600,   title: 'Table Rookie' },
      { min: 1500,  title: 'Service Specialist' },
      { min: 2800,  title: 'Tip Magnet' },
      { min: 4200,  title: 'Five-Star Waiter' },
      { min: 6000,  title: 'Dinner Rush Hero' },
      { min: 8500,  title: 'Restaurant Rockstar' },
      { min: 12000, title: 'Hospitality Legend' },
      { min: 17000, title: 'Supreme Master of Service' }
    ]
  };

  root.WaiterRushConfig = CONFIG;
  if (typeof module !== 'undefined') module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
