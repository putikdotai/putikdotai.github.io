/* Ride Rush — configuration. Every balancing number lives here. */
(function (root) {
  'use strict';

  const CONFIG = {
    duration: 60000,
    storageKey: 'rideRush.v1',
    startDrivers: 3,
    maxDrivers: 4,
    speed: 72,                 // map units per second
    turboMult: 1.5,
    accel: 2.6,                // how fast cars reach full speed (per second, of full speed)
    boardMs: 520,              // passenger hops in
    dropMs: 380,               // passenger hops out
    outMs: 420,                // marker exit animation
    minSpacing: 34,            // keep markers from overlapping (map units)
    minTrip: 120,              // shortest ride worth taking
    longTrip: 330,             // long-distance rides go at least this far
    patienceFloorMs: 3200,     // every passenger is reachable: patience ≥ nearest-car ETA + this
    startPassengers: 2,

    phases: [
      { name: 'quiet',  label: 'Quiet morning', until: 15000, interval: 3300, maxWaiting: 3, patience: 15000,
        weights: { std: 1 } },
      { name: 'busy',   label: 'Getting busy',  until: 30000, interval: 2400, maxWaiting: 4, patience: 13000,
        weights: { std: 0.7, vip: 0.15, urgent: 0.15 } },
      { name: 'rush',   label: 'Rush hour',     until: 45000, interval: 1900, maxWaiting: 5, patience: 12000,
        weights: { std: 0.55, vip: 0.15, urgent: 0.13, long: 0.17 } },
      { name: 'frenzy', label: 'City frenzy',   until: Infinity, interval: 1500, maxWaiting: 6, patience: 11000,
        weights: { std: 0.5, vip: 0.18, urgent: 0.14, long: 0.18 } }
    ],

    types: {
      std:    { label: 'Passenger',     points: 100, patience: 1 },
      vip:    { label: 'VIP',           points: 250, patience: 0.8 },
      urgent: { label: 'Urgent',        points: 160, patience: 0, fixedPatience: 7000 },
      long:   { label: 'Long distance', points: 220, patience: 1.05 }
    },

    fastBonus: { max: 50, fullUnderMs: 2500, zeroAtMs: 8500 }, // based on how long they waited
    smartBonus: 20,          // you sent (about) the closest free car
    smartSlackMs: 600,
    cancelPenalty: 50,

    comboTiers: [
      { at: 0, mult: 1 }, { at: 3, mult: 1.5 }, { at: 5, mult: 2 },
      { at: 10, mult: 3 }, { at: 15, mult: 4 }, { at: 20, mult: 5 }
    ],
    milestones: {
      3:  { text: 'Smooth operator!' },
      5:  { text: 'The city loves you!', power: 'turbo' },
      10: { text: 'Dispatch master!', power: 'patience' },
      15: { text: 'Unstoppable!', power: 'turbo' },
      20: { text: 'Legendary dispatch!', power: 'double' }
    },
    power: {
      turbo:    { label: 'Turbo',          ms: 6000 },
      patience: { label: 'Patience boost', addMs: 5000 },
      double:   { label: 'Double points',  ms: 8000 }
    },

    // A fourth driver joins at 30 s if you're doing well, or at 38 s either way.
    unlock: { at: 30000, minRides: 5, fallbackAt: 38000 },

    events: {
      first: [17000, 24000],
      second: [34000, 41000],
      secondChance: 0.6,
      kinds: {
        rain:    { label: 'RAINY DAY',        sub: 'Nobody wants to walk. Demand is up', ms: 9000, intervalMult: 0.6 },
        concert: { label: 'CONCERT FINISHED', sub: 'Fans are leaving the stadium', ms: 6000, burst: 3, district: 'stadium' },
        airport: { label: 'AIRPORT RUSH',     sub: 'Big fares to and from the airport', ms: 8000, weights: { long: 0.55, vip: 0.2, std: 0.25 } },
        jam:     { label: 'TRAFFIC JAM',      sub: 'One road is crawling. Route around it', ms: 11000, slow: 0.35 }
      }
    },

    // Calibrated with tools/simulate.js. Simulated dispatchers (median score: novice ≈ 4.5k,
    // casual ≈ 7.3k, good ≈ 8.9k, expert ≈ 10.6k) judge routes perfectly, so real players land
    // about a step lower. Legend needs a near-perfect round.
    ranks: [
      { min: 0,     title: 'Rookie Dispatcher' },
      { min: 1500,  title: 'Pickup Apprentice' },
      { min: 3500,  title: 'Traffic Tamer' },
      { min: 6000,  title: 'Fleet Commander' },
      { min: 9000,  title: 'Rush Hour Hero' },
      { min: 13000, title: 'Sultan of Surge' },
      { min: 17000, title: 'City Legend' }
    ]  };

  root.RideRushConfig = CONFIG;
  if (typeof module !== 'undefined') module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
