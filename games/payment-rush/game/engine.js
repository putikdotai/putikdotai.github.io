/* Payment Rush — game engine.
   Pure logic: no DOM, no timers, no audio. The UI calls update(dt) every frame and
   tap(cell) on input, then drains state.events for feedback. Deterministic given an rng,
   which is what lets tools/simulate.js balance the game headlessly. */
(function (root) {
  'use strict';

  function multFor(cfg, combo) {
    let m = 1;
    for (const t of cfg.comboTiers) if (combo >= t.at) m = t.mult;
    return m;
  }
  function tierFor(cfg, combo) {
    let k = 0;
    cfg.comboTiers.forEach((t, i) => { if (combo >= t.at) k = i; });
    return k;
  }
  function nextTier(cfg, combo) {
    return cfg.comboTiers.find(t => t.at > combo) || null;
  }
  function rankFor(cfg, gmv) {
    let r = cfg.ranks[0];
    for (const x of cfg.ranks) if (gmv >= x.min) r = x;
    return r;
  }

  function createGame(cfg, rng) {
    rng = rng || Math.random;
    const R = (a, b) => a + rng() * (b - a);
    const pick = arr => arr[Math.floor(rng() * arr.length)];

    const s = {
      t: 0,
      timeLeft: cfg.duration,
      gmv: 0,
      combo: 0,
      maxCombo: 0,
      mult: 1,
      tiles: new Array(cfg.grid).fill(null),
      cooldown: new Array(cfg.grid).fill(0),
      spawnIn: 500,
      nextId: 1,
      power: { double: 0, slow: 0, shield: false },
      timeExtUsed: false,
      powerCooldown: cfg.power.firstAt,
      event: null,
      plan: [],
      phase: null,
      stats: { good: 0, bad: 0, fraud: 0, declined: 0, vip: 0, missed: 0, powers: 0, dodged: 0, spawned: 0 },
      over: false,
      lastSec: Math.ceil(cfg.duration / 1000),
      events: []
    };
    s.plan = planEvents();

    function planEvents() {
      const kinds = Object.keys(cfg.events.kinds);
      const plan = [];
      const k1 = pick(kinds);
      plan.push({ at: R(cfg.events.first[0], cfg.events.first[1]), kind: k1 });
      if (rng() < cfg.events.secondChance) {
        const k2 = pick(kinds.filter(k => k !== k1));
        plan.push({ at: R(cfg.events.second[0], cfg.events.second[1]), kind: k2 });
      }
      return plan;
    }

    function emit(e) { s.events.push(e); }

    function phaseNow() {
      const ps = cfg.phases;
      if (s.timeLeft <= cfg.finalPhaseMs) return ps[ps.length - 1];
      for (let i = 0; i < ps.length - 1; i++) if (s.t < ps[i].until) return ps[i];
      return ps[ps.length - 2]; // time extension pushed us past 35 s with >10 s left
    }

    function params() {
      const p = phaseNow();
      const ev = s.event ? cfg.events.kinds[s.event.kind] : null;
      const w = Object.assign({}, p.weights);
      if (ev && ev.weightMult) for (const k in ev.weightMult) w[k] = (w[k] || 0) * ev.weightMult[k];
      return {
        phase: p,
        weights: w,
        interval: p.interval * ((ev && ev.intervalMult) || 1),
        maxLive: p.maxLive + ((ev && ev.maxLiveAdd) || 0),
        life: p.life * ((ev && ev.lifeMult) || 1),
        valueMult: p.value * ((ev && ev.valueMult) || 1),
        valueRange: ev && ev.valueRange,
        maxFraud: (ev && ev.maxFraud) || cfg.maxFraudLive
      };
    }

    function liveCount(type) {
      let n = 0;
      for (const x of s.tiles) if (x && x.state === 'live' && (!type || x.type === type)) n++;
      return n;
    }

    function weighted(w) {
      let total = 0;
      for (const k in w) total += Math.max(0, w[k]);
      if (total <= 0) return 'pay';
      let r = rng() * total;
      for (const k in w) { r -= Math.max(0, w[k]); if (r <= 0) return k; }
      return 'pay';
    }

    function pickPower() {
      const kinds = [];
      if (s.power.double <= 0) kinds.push('double');
      if (s.power.slow <= 0) kinds.push('slow');
      if (!s.power.shield) kinds.push('shield');
      if (!s.timeExtUsed && s.t >= cfg.power.timeMinAt) kinds.push('time');
      return kinds.length ? pick(kinds) : null;
    }

    function spawn(P) {
      if (liveCount() >= P.maxLive) return false;
      const free = [];
      for (let i = 0; i < cfg.grid; i++) if (!s.tiles[i] && s.cooldown[i] <= 0) free.push(i);
      if (!free.length) return false;
      const cell = pick(free);

      let type = null, kind = null;
      if (liveCount('power') === 0 && s.t >= cfg.power.firstAt && s.powerCooldown <= 0 &&
          s.timeLeft > 2500 && rng() < cfg.power.chance) {
        kind = pickPower();
        if (kind) type = 'power';
      }
      if (!type) {
        const w = Object.assign({}, P.weights);
        if (liveCount('fraud') >= P.maxFraud) w.fraud = 0;
        type = weighted(w);
      }

      const life = Math.max(cfg.minLifeMs, P.life);
      const tile = { id: s.nextId++, cell, type, kind, age: 0, life, value: 0, state: 'live', how: null, outAge: 0 };
      if (type === 'pay') {
        const range = P.valueRange || cfg.values.pay;
        tile.value = Math.round(R(range[0], range[1]) * (P.valueRange ? 1 : P.valueMult));
      } else if (type === 'vip') {
        tile.value = Math.round(R(cfg.values.vip[0], cfg.values.vip[1]) / 10) * 10;
        tile.life = Math.max(cfg.vipMinLifeMs, life * cfg.vipLifeMult);
      } else if (type === 'fraud') {
        tile.value = pick(cfg.values.fraudBait);
        tile.life = life * cfg.fraudLifeMult;
      } else if (type === 'declined') {
        tile.value = Math.round(R(cfg.values.pay[0], cfg.values.pay[1]));
      } else if (type === 'power') {
        tile.life = cfg.power.life;
        s.powerCooldown = cfg.power.cooldown;
      }
      s.tiles[cell] = tile;
      s.stats.spawned++;
      emit({ type: 'spawn', cell, tile });
      return true;
    }

    // A combo-breaking moment. Returns true if the shield absorbed it.
    function breakCombo(reason, cell) {
      if (s.power.shield) {
        s.power.shield = false;
        emit({ type: 'shield', cell, reason });
        return true;
      }
      const lost = s.combo;
      s.combo = 0;
      s.mult = 1;
      emit({ type: reason, cell, lost });
      return false;
    }

    function expire(x) {
      x.state = 'out';
      x.how = 'expired';
      if (x.type === 'pay' || x.type === 'vip') {
        s.stats.missed++;
        breakCombo('miss', x.cell);
      } else if (x.type === 'fraud') {
        s.stats.dodged++;
        emit({ type: 'dodge', cell: x.cell });
      }
    }

    function milestone(combo) {
      if (cfg.milestones[combo]) return cfg.milestones[combo];
      const last = cfg.comboTiers[cfg.comboTiers.length - 1].at;
      if (combo > last && combo % cfg.milestoneEvery === 0) return cfg.milestoneLate;
      return null;
    }

    function applyPower(x) {
      s.stats.powers++;
      const k = x.kind;
      if (k === 'double' || k === 'slow') s.power[k] = cfg.power.durations[k];
      else if (k === 'shield') s.power.shield = true;
      else if (k === 'time') { s.timeLeft += cfg.power.timeBonus; s.timeExtUsed = true; }
      emit({ type: 'power', cell: x.cell, kind: k });
    }

    function update(dtIn) {
      if (s.over) return;
      const dt = Math.max(0, Math.min(dtIn, 100)); // a long frame never skips the game ahead
      s.t += dt;
      s.timeLeft -= dt;

      // Surprise events
      if (s.event) {
        s.event.left -= dt;
        if (s.event.left <= 0) { emit({ type: 'eventEnd', kind: s.event.kind }); s.event = null; }
      }
      if (!s.event && s.plan.length && s.t >= s.plan[0].at) {
        const e = s.plan.shift();
        if (s.timeLeft > 3000) {
          const d = cfg.events.kinds[e.kind].duration;
          s.event = { kind: e.kind, left: d, total: d };
          emit({ type: 'eventStart', kind: e.kind });
        }
      }

      const P = params();
      if (P.phase !== s.phase) {
        const had = s.phase;
        s.phase = P.phase;
        if (had && had.label !== P.phase.label) emit({ type: 'phase', name: P.phase.name, label: P.phase.label });
      }

      // Power-up timers
      for (const k of ['double', 'slow']) {
        if (s.power[k] > 0) {
          s.power[k] = Math.max(0, s.power[k] - dt);
          if (s.power[k] === 0) emit({ type: 'powerEnd', kind: k });
        }
      }
      if (s.powerCooldown > 0) s.powerCooldown -= dt;

      // Tiles
      const ageRate = s.power.slow > 0 ? cfg.power.slowAgeRate : 1;
      for (let i = 0; i < cfg.grid; i++) {
        if (s.cooldown[i] > 0) s.cooldown[i] -= dt;
        const x = s.tiles[i];
        if (!x) continue;
        if (x.state === 'live') {
          x.age += dt * ageRate;
          if (x.age >= x.life) expire(x);
        } else {
          x.outAge += dt;
          if (x.outAge >= cfg.outMs) { s.tiles[i] = null; s.cooldown[i] = cfg.cellCooldownMs; }
        }
      }

      // Spawning
      s.spawnIn -= dt;
      if (liveCount() === 0) s.spawnIn = Math.min(s.spawnIn, 140); // no dead air
      if (s.spawnIn <= 0 && s.timeLeft > 350) {
        const ok = spawn(P);
        s.spawnIn = ok ? P.interval * R(0.75, 1.25) : 60;
      }

      // Final countdown ticks
      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== s.lastSec) {
        s.lastSec = sec;
        if (sec <= 5 && sec > 0) emit({ type: 'tick', sec });
      }

      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        s.over = true;
        for (const x of s.tiles) if (x && x.state === 'live') { x.state = 'out'; x.how = 'timeout'; }
        emit({ type: 'end' });
      }
    }

    // Returns the tapped tile type, or null if the tap did nothing (empty cell,
    // tile already resolved, game over). A resolved tile can never score twice.
    function tap(i) {
      if (s.over) return null;
      const x = s.tiles[i];
      if (!x || x.state !== 'live') return null;
      x.state = 'out';
      x.how = 'hit';

      if (x.type === 'pay' || x.type === 'vip') {
        s.combo++;
        s.maxCombo = Math.max(s.maxCombo, s.combo);
        const before = s.mult;
        s.mult = multFor(cfg, s.combo);
        const dbl = s.power.double > 0 ? 2 : 1;
        const amount = Math.round(x.value * s.mult * dbl);
        s.gmv += amount;
        s.stats.good++;
        if (x.type === 'vip') s.stats.vip++;
        emit({ type: 'pay', cell: i, amount, vip: x.type === 'vip', mult: s.mult, combo: s.combo,
               tier: tierFor(cfg, s.combo), double: dbl > 1 });
        const text = milestone(s.combo);
        if (text) emit({ type: 'milestone', text, combo: s.combo, mult: s.mult, tierUp: s.mult > before });
      } else if (x.type === 'fraud') {
        s.stats.bad++;
        s.stats.fraud++;
        if (s.power.shield) {
          s.power.shield = false;
          emit({ type: 'shield', cell: i, reason: 'fraud' });
        } else {
          const penalty = Math.min(s.gmv, Math.max(cfg.fraudPenalty.min, Math.round(s.gmv * cfg.fraudPenalty.pct)));
          s.gmv = Math.max(0, s.gmv - penalty);
          const lost = s.combo;
          s.combo = 0;
          s.mult = 1;
          emit({ type: 'fraud', cell: i, penalty, lost });
        }
      } else if (x.type === 'declined') {
        s.stats.bad++;
        s.stats.declined++;
        breakCombo('declined', i);
      } else if (x.type === 'power') {
        applyPower(x);
      }
      return x.type;
    }

    function drain() {
      const out = s.events;
      s.events = [];
      return out;
    }

    function results() {
      const taps = s.stats.good + s.stats.bad;
      return {
        gmv: s.gmv,
        payments: s.stats.good,
        vip: s.stats.vip,
        fraud: s.stats.fraud,
        declined: s.stats.declined,
        missed: s.stats.missed,
        maxCombo: s.maxCombo,
        accuracy: taps ? s.stats.good / taps : 0,
        taps,
        rank: rankFor(cfg, s.gmv).title
      };
    }

    return { state: s, update, tap, drain, results, params };
  }

  // Personalised end-of-game line. `ctx` = { isBest, plays, last } (last = previous result or null).
  function messageFor(cfg, r, ctx) {
    const first = !ctx.plays;
    const improved = ctx.last && r.gmv > ctx.last.gmv;
    const rankIdx = cfg.ranks.findIndex(x => x.title === r.rank);
    if (r.taps === 0) return 'Bold strategy: process nothing, risk nothing. Try tapping the green ones.';
    if (ctx.isBest && !first) return 'New personal best. Your CFO approves this message.';
    if (r.accuracy < 0.7) return 'Somewhere, a fraud analyst is crying. Green good, red bad.';
    if (r.maxCombo >= 20) return 'Money printer goes brrr. That streak deserves a promotion.';
    if (r.fraud === 0 && r.payments >= 15) return 'Zero fraud let through. Your risk team wants to hire you.';
    if (r.maxCombo >= 12) return 'That acceptance rate deserves a promotion.';
    if (improved) return "You've officially outperformed a Monday morning payment gateway.";
    if (rankIdx >= 4) return 'Your investors would like to see these numbers.';
    if (first && rankIdx >= 2) return 'Have you considered a career in fintech?';
    if (first) return 'Every payments legend started as an intern. Go again.';
    return 'Your payment gateway is proud of you. Run it back?';
  }

  const api = { createGame, multFor, tierFor, nextTier, rankFor, messageFor };
  root.PaymentRushEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
