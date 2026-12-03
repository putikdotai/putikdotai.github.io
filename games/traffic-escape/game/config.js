/* Traffic Escape — configuration.
   Every number that shapes the game lives here. Distances are logical game units: the road
   is three 72-unit lanes and the screen is 640 units tall on every device, so difficulty
   never depends on screen size. 4000 units are shown as 1 km. */
(function (root) {
  'use strict';

  const CONFIG = {
    storageKey: 'trafficEscape.v1',
    viewH: 640,
    laneW: 72,
    lanes: 3,
    playerY: 540,             // player's centre, measured from the top of the screen
    player: { w: 30, len: 56 },
    spawnY: -90,              // traffic appears just above the screen
    unitsPerKm: 4000,

    // Lane changes: fast enough to feel instant, smooth enough to read
    switchMs: 140,
    rainSwitchMs: 175,

    // Speed: units per second. Capped, so the game never becomes impossible.
    speed: { start: 330, perRide: 25, max: 600 },
    boost: { mult: 1.5, ms: 2600, startCharges: 1, coinsPerCharge: 15, maxCharges: 3 },
    hitSlowMult: 0.35,        // speed right after a collision…
    hitRecoverMs: 1600,       // …recovering over this long
    invulnMs: 1500,

    health: 3,

    // Traffic. `rel` = how fast a thing approaches, as a share of the player's speed.
    vehicles: {
      car:    { w: 30, len: 54, rel: 0.68 },
      taxi:   { w: 30, len: 54, rel: 0.68 },
      van:    { w: 32, len: 64, rel: 0.66 },
      truck:  { w: 36, len: 112, rel: 0.72 },
      bus:    { w: 36, len: 124, rel: 0.72 },
      slow:   { w: 28, len: 46, rel: 0.93 },  // delivery cart with a flashing beacon
      works:  { w: 58, len: 34, rel: 1 },     // roadworks barrier (parked)
      cones:  { w: 50, len: 26, rel: 1 }
    },
    pickups: {
      coin:   { r: 11, rel: 1 },
      power:  { r: 17, rel: 1 }
    },
    hitInset: { x: 4, y: 6 },

    // Fairness: patterns are validated in distance space against these player abilities
    validate: { step: 8, margin: 6, gapMs: 280, tolMs: 130 },

    // Near miss: leave a lane with an obstacle this close (screen units), then pass it cleanly
    nearMiss: { gap: 70, points: 50 },
    combo: { tiers: [{ at: 0, mult: 1 }, { at: 10, mult: 2 }, { at: 25, mult: 3 }, { at: 50, mult: 4 }, { at: 80, mult: 5 }] },
    coinPoints: 10,

    // Difficulty by ride number (1-based), capped at `cap`
    difficulty: {
      cap: 12,
      rowGap:   [[1, 1.25, 1.65], [3, 1.05, 1.45], [5, 0.9, 1.25], [8, 0.78, 1.1], [12, 0.68, 1.0]],   // seconds between rows at cruise speed
      formGap:  [[1, 1.3], [3, 1.05], [6, 0.85], [10, 0.7], [12, 0.62]],                              // seconds between formations
      rows:     [[1, 2, 3], [3, 2, 4], [6, 3, 5], [10, 3, 6]],
      twoLane:  [[1, 0.15], [3, 0.35], [5, 0.5], [8, 0.6], [12, 0.65]],                        // chance a row blocks two lanes
      kinds: {           // which traffic shows up from which ride
        car: 1, taxi: 1, van: 2, slow: 4, works: 4, cones: 3, truck: 4, bus: 5, changer: 7
      },
      changeChance: [[7, 0.18], [10, 0.28], [12, 0.33]],
      jamChance: [[5, 0.12], [8, 0.2], [12, 0.25]]
    },

    // Passengers. fare in fictional dollars; `slack` = time given ÷ time needed at cruise speed
    passengers: {
      regular:  { fare: 50,  slack: 1.6,  km: [0.9, 1.3] },
      tourist:  { fare: 60,  slack: 1.85, km: [1.0, 1.4], objective: 'coins' },
      business: { fare: 100, slack: 1.45, km: [1.1, 1.5], objective: 'noHit' },
      airport:  { fare: 150, slack: 1.28, km: [1.5, 2.0] },
      night:    { fare: 90,  slack: 1.5,  km: [1.1, 1.5] },
      vip:      { fare: 250, slack: 1.35, km: [1.3, 1.7], objective: 'vip' },
      mystery:  { fare: 120, slack: 1.5,  km: [1.0, 1.6], objective: 'mystery' }
    },
    minSlack: 1.12,           // no mission ever needs more than ~90% of cruise speed
    slackDropPerRide: 0.04,   // timers get a little tighter each ride…
    slackDropCap: 0.45,       // …but never by more than this
    timeBonusSec: 6,

    fares: { perRide: 0.04, perRideCap: 15, perfect: 0.5, early: 0.5, tip: 0.3, objective: 0.5, night: 1.25 },
    points: { perDollar: 10, ride: 250, streak: 50 },

    streakMilestones: { 3: 'Smooth operator!', 5: 'Traffic master!', 8: 'Five-star streak!', 10: 'The city is yours!', 15: 'Unstoppable!', 20: 'Legendary driver!' },
    healEvery: 5,             // a health point back every 5 rides…
    perfectHealGap: 3,        // …and for a perfect ride, at most once every 3 rides

    powers: {
      kinds: ['turbo', 'time', 'repair', 'magnet', 'shield', 'clear'],
      fromRide: 2,
      chance: 0.5,            // per formation, once off cooldown
      cooldown: 1400,         // distance between power-ups
      magnetMs: 7000,
      clearDist: 1300
    },

    events: {
      fromRide: 3,
      chance: 0.55,           // per ride, from ride 3
      kinds: ['rushHour', 'rain', 'roadClosed', 'clearHighway', 'airportRush', 'midnight']
    },

    // Calibrated with simulated players (tools/simulate.js); see README for the numbers
    ranks: [
      { min: 0,      title: 'Rookie Driver' },
      { min: 3000,   title: 'City Navigator' },
      { min: 8000,   title: 'Traffic Tamer' },
      { min: 15000,  title: 'Five-Star Chauffeur' },
      { min: 25000,  title: 'Airport Express' },
      { min: 40000,  title: 'Rush Hour Hero' },
      { min: 65000,  title: 'Road Legend' },
      { min: 100000, title: 'King of the City' }
    ]  };

  root.TrafficEscapeConfig = CONFIG;
  if (typeof module !== 'undefined') module.exports = CONFIG;
})(typeof window !== 'undefined' ? window : globalThis);
