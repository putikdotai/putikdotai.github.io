/* Ride Rush — game engine.
   Pure logic: no DOM, no timers. The UI calls update(dt) every frame and assign() on input,
   then drains state.events for feedback. Deterministic for a given rng, so the simulator can
   balance it headlessly. */
(function (root) {
  'use strict';

  function multFor(cfg, combo) { let m = 1; for (const t of cfg.comboTiers) if (combo >= t.at) m = t.mult; return m; }
  function tierFor(cfg, combo) { let k = 0; cfg.comboTiers.forEach((t, i) => { if (combo >= t.at) k = i; }); return k; }
  function nextTier(cfg, combo) { return cfg.comboTiers.find(t => t.at > combo) || null; }
  function rankFor(cfg, score) { let r = cfg.ranks[0]; for (const x of cfg.ranks) if (score >= x.min) r = x; return r; }
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function createGame(cfg, city, rng) {
    rng = rng || Math.random;
    const R = (a, b) => a + rng() * (b - a);
    const pick = arr => arr[Math.floor(rng() * arr.length)];
    const stops = city.stops;

    const s = {
      t: 0, timeLeft: cfg.duration, score: 0, rides: 0, cancelled: 0,
      combo: 0, maxCombo: 0, mult: 1,
      drivers: [], passengers: [], nextId: 1, spawnIn: 1400,
      phase: null, event: null, plan: [], jam: null,
      power: { turbo: 0, double: 0 }, unlocked: false,
      over: false, lastSec: Math.ceil(cfg.duration / 1000),
      stats: { waits: [], fast: 0, smart: 0, vip: 0, long: 0, urgent: 0 },
      events: []
    };
    const emit = e => s.events.push(e);

    /* ---------- helpers ---------- */
    const edgeFactor = e => (s.jam && s.jam.e === e ? cfg.events.kinds.jam.slow : 1);
    const cost = e => 1 / edgeFactor(e);
    const stopLoc = st => ({ e: st.e, t: st.t });
    const speed = () => cfg.speed * (s.power.turbo > 0 ? cfg.turboMult : 1);
    function pathTime(path) {
      if (!path) return Infinity;
      let ms = 0;
      for (const g of path.segs) ms += g.len / (speed() * edgeFactor(g.e)) * 1000;
      return ms + 250; // pulling away from the curb
    }
    const driverById = id => s.drivers.find(d => d.id === id);
    const paxById = id => s.passengers.find(p => p.id === id);
    const waiting = () => s.passengers.filter(p => p.state === 'waiting' || p.state === 'assigned');

    function makeDriver(st) {
      const e = city.edges[st.e], a = city.nodes[e.u], b = city.nodes[e.v];
      const d = { id: s.nextId++, state: 'idle', loc: stopLoc(st), x: st.rx, y: st.ry,
        heading: Math.atan2(b.y - a.y, b.x - a.x), path: null, si: 0, d: 0, v: 0, pax: null, timer: 0 };
      s.drivers.push(d);
      return d;
    }

    function farthestStops(n) {
      const chosen = [];
      const targets = [{ x: 120, y: 170 }, { x: 300, y: 300 }, { x: 70, y: 390 }, { x: 330, y: 120 }];
      for (let i = 0; i < n; i++) {
        const tgt = targets[i % targets.length];
        let best = null, bd = Infinity;
        for (const st of stops) {
          if (st.district === 'airport') continue;
          const dd = dist(st, tgt);
          if (dd < bd && chosen.every(c => dist(c, st) > 60)) { bd = dd; best = st; }
        }
        chosen.push(best);
      }
      return chosen;
    }

    /* ---------- setup ---------- */
    farthestStops(cfg.startDrivers).forEach(makeDriver);
    s.plan = (() => {
      const kinds = Object.keys(cfg.events.kinds);
      const k1 = pick(kinds);
      const plan = [{ at: R(cfg.events.first[0], cfg.events.first[1]), kind: k1 }];
      if (rng() < cfg.events.secondChance) plan.push({ at: R(cfg.events.second[0], cfg.events.second[1]), kind: pick(kinds.filter(k => k !== k1)) });
      return plan;
    })();

    function phaseNow() {
      for (const p of cfg.phases) if (s.t < p.until) return p;
      return cfg.phases[cfg.phases.length - 1];
    }
    function params() {
      const p = phaseNow();
      const ev = s.event ? cfg.events.kinds[s.event.kind] : null;
      return {
        phase: p,
        interval: p.interval * ((ev && ev.intervalMult) || 1),
        maxWaiting: p.maxWaiting + (ev && ev.intervalMult ? 1 : 0),
        patience: p.patience,
        weights: (ev && ev.weights) || p.weights
      };
    }
    function weighted(w) {
      let total = 0; for (const k in w) total += w[k];
      let r = rng() * total;
      for (const k in w) { r -= w[k]; if (r <= 0) return k; }
      return 'std';
    }

    /* ---------- ETA and assignment ---------- */
    function etaMs(driverId, paxId) {
      const d = driverById(driverId), p = paxById(paxId);
      if (!d || !p) return Infinity;
      return pathTime(city.route(d.loc, stopLoc(stops[p.stop]), cost));
    }
    function preview(driverId, paxId) {
      const d = driverById(driverId), p = paxById(paxId);
      if (!d || !p) return null;
      return city.route(d.loc, stopLoc(stops[p.stop]), cost);
    }
    function assign(driverId, paxId) {
      if (s.over) return false;
      const d = driverById(driverId), p = paxById(paxId);
      if (!d || !p || d.state !== 'idle' || p.state !== 'waiting') return false;
      const path = city.route(d.loc, stopLoc(stops[p.stop]), cost);
      if (!path) return false;
      const myEta = pathTime(path);
      let best = myEta;
      for (const o of s.drivers) if (o.state === 'idle' && o !== d) best = Math.min(best, etaMs(o.id, p.id));
      p.smart = myEta <= best + cfg.smartSlackMs && s.drivers.filter(o => o.state === 'idle').length > 1;
      p.state = 'assigned';
      p.driver = d.id;
      d.state = 'pickup';
      d.pax = p;
      setPath(d, path);
      emit({ type: 'assign', driver: d.id, pax: p.id, eta: myEta, late: myEta > p.patience - p.waited });
      return true;
    }
    function setPath(d, path) {
      d.path = path; d.si = 0; d.d = 0;
      if (!path.segs.length) d.path = { segs: [], len: 0 };
    }

    /* ---------- spawning ---------- */
    function markerPoints() {
      const pts = [];
      for (const p of s.passengers) if (p.state !== 'out' || p.outAge < cfg.outMs) pts.push(stops[p.stop]);
      for (const d of s.drivers) if (d.pax && d.state !== 'pickup') pts.push(stops[d.pax.dest]);
      return pts;
    }
    function usedStops() {
      const used = new Set();
      for (const p of s.passengers) { used.add(p.stop); if (p.state !== 'out') used.add(p.dest); }
      for (const d of s.drivers) if (d.pax) used.add(d.pax.dest);
      return used;
    }
    function nearestEta(st) {
      let idle = Infinity, busy = Infinity;
      for (const d of s.drivers) {
        const ms = pathTime(city.route(d.loc, stopLoc(st), cost));
        if (d.state === 'idle') idle = Math.min(idle, ms);
        else busy = Math.min(busy, ms + 4000);
      }
      return isFinite(idle) ? idle : busy;
    }
    function spawn(opts) {
      opts = opts || {};
      const P = params();
      if (!opts.burst && waiting().length >= P.maxWaiting) return false;
      const markers = markerPoints();
      const used = usedStops();
      let cands = stops.filter(st => !used.has(st.id) &&
        markers.every(m => dist(m, st) >= cfg.minSpacing) &&
        s.drivers.every(d => dist(d, st) >= 26));
      if (opts.district) { const c = cands.filter(st => st.district === opts.district); if (c.length) cands = c; }
      if (!cands.length) return false;
      let type = opts.type || weighted(P.weights);
      const st = pick(cands);
      let dests = stops.filter(d => d.id !== st.id && !used.has(d.id) && city.stopDist[st.id][d.id] >= cfg.minTrip &&
        markers.every(m => dist(m, d) >= cfg.minSpacing * 0.7));
      if (type === 'long') {
        const far = dests.filter(d => city.stopDist[st.id][d.id] >= cfg.longTrip);
        const air = far.filter(d => d.district === 'airport');
        if (air.length && rng() < 0.5) dests = air; else if (far.length) dests = far; else type = 'std';
      }
      if (type !== 'long') { const near = dests.filter(d => city.stopDist[st.id][d.id] <= 300); if (near.length) dests = near; }
      if (!dests.length) return false;
      const dest = pick(dests);
      const T = cfg.types[type];
      let patience = T.fixedPatience || P.patience * T.patience;
      patience = Math.max(patience, nearestEta(st) + cfg.patienceFloorMs);
      const p = { id: s.nextId++, type, stop: st.id, dest: dest.id, x: st.x, y: st.y,
        patience, waited: 0, state: 'waiting', driver: null, smart: false, spawnT: s.t, outAge: 0, how: null };
      s.passengers.push(p);
      emit({ type: 'spawn', pax: p.id, ptype: type });
      return true;
    }

    /* ---------- rides ---------- */
    function cancel(p) {
      p.state = 'out'; p.how = 'cancel'; p.outAge = 0;
      const d = p.driver ? driverById(p.driver) : null;
      if (d && d.pax === p && d.state === 'pickup') { d.state = 'idle'; d.path = null; d.pax = null; d.v = 0; }
      const lost = Math.min(s.score, cfg.cancelPenalty);
      s.score = Math.max(0, s.score - cfg.cancelPenalty);
      s.cancelled++;
      const brokenCombo = s.combo;
      s.combo = 0; s.mult = 1;
      emit({ type: 'cancel', pax: p.id, x: p.x, y: p.y, lost, combo: brokenCombo });
    }
    function fastBonus(wait) {
      const f = cfg.fastBonus;
      if (wait <= f.fullUnderMs) return f.max;
      if (wait >= f.zeroAtMs) return 0;
      return Math.round(f.max * (f.zeroAtMs - wait) / (f.zeroAtMs - f.fullUnderMs));
    }
    function complete(d) {
      const p = d.pax;
      const T = cfg.types[p.type];
      const fast = fastBonus(p.wait);
      const smart = p.smart ? cfg.smartBonus : 0;
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      const before = s.mult;
      s.mult = multFor(cfg, s.combo);
      const dbl = s.power.double > 0 ? 2 : 1;
      const total = Math.round((T.points + fast + smart) * s.mult * dbl);
      s.score += total;
      s.rides++;
      if (fast >= cfg.fastBonus.max) s.stats.fast++;
      if (smart) s.stats.smart++;
      if (p.type !== 'std') s.stats[p.type]++;
      emit({ type: 'complete', driver: d.id, x: d.x, y: d.y, total, ptype: p.type, fast, smart: !!smart,
        combo: s.combo, mult: s.mult, double: dbl > 1, tierUp: s.mult > before });
      const m = cfg.milestones[s.combo];
      if (m) {
        emit({ type: 'milestone', text: m.text, combo: s.combo, mult: s.mult, power: m.power || null });
        if (m.power) applyPower(m.power);
      }
      d.pax = null;
      d.state = 'idle';
      d.v = 0;
    }
    function applyPower(k) {
      if (k === 'turbo') s.power.turbo = cfg.power.turbo.ms;
      else if (k === 'double') s.power.double = cfg.power.double.ms;
      else if (k === 'patience') for (const p of waiting()) p.patience += cfg.power.patience.addMs;
      emit({ type: 'power', kind: k });
    }

    function moveDriver(d, dt) {
      if (!d.path) return;
      d.v = Math.min(1, d.v + cfg.accel * dt / 1000);
      let step = 0;
      for (;;) {
        const g = d.path.segs[d.si];
        if (!g) { arrive(d); return; }
        const remainingPath = d.path.segs.slice(d.si).reduce((a, x) => a + x.len, 0) - d.d;
        const brake = remainingPath < 16 ? Math.max(0.35, remainingPath / 16) : 1;
        if (step === 0) step = speed() * edgeFactor(g.e) * Math.max(0.25, d.v) * brake * dt / 1000;
        const left = g.len - d.d;
        if (step < left) {
          d.d += step;
          const k = d.d / g.len;
          d.x = g.ax + (g.bx - g.ax) * k; d.y = g.ay + (g.by - g.ay) * k;
          d.loc = { e: g.e, t: g.t0 + (g.t1 - g.t0) * k };
          turn(d, Math.atan2(g.by - g.ay, g.bx - g.ax), dt);
          return;
        }
        step -= left;
        d.x = g.bx; d.y = g.by; d.loc = { e: g.e, t: g.t1 };
        d.si++; d.d = 0;
        if (d.si >= d.path.segs.length) { arrive(d); return; }
        if (step <= 0.0001) return;
      }
    }
    function turn(d, target, dt) {
      let diff = target - d.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      d.heading += diff * Math.min(1, dt / 1000 * 14);
    }
    function arrive(d) {
      d.path = null;
      if (d.state === 'pickup') {
        const p = d.pax;
        if (!p || p.state !== 'assigned') { d.state = 'idle'; d.pax = null; return; }
        p.wait = p.waited;
        p.state = 'out'; p.how = 'picked'; p.outAge = 0;
        s.stats.waits.push(p.waited);
        d.state = 'board'; d.timer = cfg.boardMs;
        emit({ type: 'pickup', driver: d.id, pax: p.id, x: p.x, y: p.y, wait: p.waited, perfect: p.waited <= cfg.fastBonus.fullUnderMs });
      } else if (d.state === 'trip') {
        d.state = 'drop'; d.timer = cfg.dropMs;
        emit({ type: 'arrive', driver: d.id, x: stops[d.pax.dest].x, y: stops[d.pax.dest].y });
      }
    }

    function unlockDriver(reason) {
      if (s.drivers.length >= cfg.maxDrivers) return;
      let best = null, bd = -1;
      const used = usedStops();
      for (const st of stops) {
        if (used.has(st.id) || st.district === 'airport') continue;
        const md = Math.min(...s.drivers.map(d => dist(d, st)));
        if (md > bd) { bd = md; best = st; }
      }
      if (!best) return;
      const d = makeDriver(best);
      s.unlocked = true;
      emit({ type: 'driverJoined', driver: d.id, reason });
    }

    /* ---------- frame ---------- */
    function update(dtIn) {
      if (s.over) return;
      const dt = Math.max(0, Math.min(dtIn, 100));
      s.t += dt;
      s.timeLeft -= dt;

      // events
      if (s.event) {
        s.event.left -= dt;
        if (s.event.left <= 0) { emit({ type: 'eventEnd', kind: s.event.kind }); s.event = null; }
      }
      if (s.jam) { s.jam.left -= dt; if (s.jam.left <= 0) { emit({ type: 'jamEnd', e: s.jam.e }); s.jam = null; } }
      if (!s.event && s.plan.length && s.t >= s.plan[0].at) {
        const e = s.plan.shift();
        const k = cfg.events.kinds[e.kind];
        if (s.timeLeft > 5000) {
          s.event = { kind: e.kind, left: k.ms, total: k.ms };
          let extra = {};
          if (e.kind === 'jam') {
            const busy = city.jamCandidates;
            s.jam = { e: pick(busy), left: k.ms };
            extra = { e: s.jam.e };
          }
          emit(Object.assign({ type: 'eventStart', kind: e.kind }, extra));
          if (k.burst) for (let i = 0; i < k.burst; i++) spawn({ burst: true, district: k.district });
        }
      }

      const P = params();
      if (P.phase !== s.phase) {
        const had = s.phase; s.phase = P.phase;
        if (had) emit({ type: 'phase', name: P.phase.name, label: P.phase.label });
      }

      for (const k of ['turbo', 'double']) {
        if (s.power[k] > 0) { s.power[k] = Math.max(0, s.power[k] - dt); if (!s.power[k]) emit({ type: 'powerEnd', kind: k }); }
      }

      if (!s.unlocked) {
        if (s.t >= cfg.unlock.at && s.rides >= cfg.unlock.minRides) unlockDriver('earned');
        else if (s.t >= cfg.unlock.fallbackAt) unlockDriver('backup');
      }

      // drivers
      for (const d of s.drivers) {
        if (d.state === 'board' || d.state === 'drop') {
          d.timer -= dt;
          if (d.timer <= 0) {
            if (d.state === 'board') {
              const path = city.route(d.loc, stopLoc(stops[d.pax.dest]), cost);
              d.state = 'trip';
              setPath(d, path || { segs: [], len: 0 });
              d.v = 0;
              emit({ type: 'tripStart', driver: d.id, dest: d.pax.dest });
            } else complete(d);
          }
        } else if (d.state === 'pickup' || d.state === 'trip') {
          moveDriver(d, dt);
        }
      }

      // passengers
      for (const p of s.passengers) {
        if (p.state === 'waiting' || p.state === 'assigned') {
          p.waited += dt;
          if (p.waited >= p.patience) cancel(p);
        } else if (p.state === 'out') p.outAge += dt;
      }
      s.passengers = s.passengers.filter(p => !(p.state === 'out' && p.outAge > cfg.outMs + 200));

      // spawning
      if (s.t < 400 && !s.started) {
        s.started = true;
        for (let i = 0; i < cfg.startPassengers; i++) spawn({ type: 'std' });
      }
      s.spawnIn -= dt;
      if (waiting().length === 0) s.spawnIn = Math.min(s.spawnIn, 500);
      if (s.spawnIn <= 0 && s.timeLeft > 2500) {
        const ok = spawn();
        s.spawnIn = ok ? P.interval * R(0.8, 1.2) : 300;
      }

      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== s.lastSec) { s.lastSec = sec; if (sec <= 5 && sec > 0) emit({ type: 'tick', sec }); }

      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        s.over = true;
        emit({ type: 'end' });
      }
    }

    function drain() { const out = s.events; s.events = []; return out; }

    function results() {
      const done = s.rides + s.cancelled;
      const w = s.stats.waits;
      return {
        score: s.score, rides: s.rides, cancelled: s.cancelled, maxCombo: s.maxCombo,
        completion: done ? s.rides / done : 0,
        avgPickup: w.length ? w.reduce((a, b) => a + b, 0) / w.length / 1000 : 0,
        vip: s.stats.vip, fast: s.stats.fast, smart: s.stats.smart,
        rank: rankFor(cfg, s.score).title
      };
    }

    return { state: s, update, assign, etaMs, preview, drain, results, params };
  }

  // Personalised end-of-game line. ctx = { isBest, plays, last }
  function messageFor(cfg, r, ctx) {
    const first = !ctx.plays;
    const improved = ctx.last && r.score > ctx.last.score;
    const rankIdx = cfg.ranks.findIndex(x => x.title === r.rank);
    if (r.rides === 0 && r.cancelled === 0) return 'Some passengers are still waiting. Drag a car onto one to start.';
    if (r.rides === 0) return 'Some passengers are still waiting. Try dragging a green car onto one.';
    if (ctx.isBest && !first) return 'New personal best. The city is officially in good hands.';
    if (r.completion < 0.6) return 'Your drivers would like a holiday. Your passengers would like a ride.';
    if (r.maxCombo >= 20) return 'Rain? Rush hour? Nothing can stop you.';
    if (r.cancelled === 0 && r.rides >= 12) return "You've made traffic look easy.";
    if (rankIdx >= 4) return 'Your dispatch algorithm deserves a promotion.';
    if (improved) return 'Congratulations, you solved supply and demand. Almost.';
    if (r.avgPickup && r.avgPickup < 4) return 'Fast pickups all round. Your passengers barely had time to check their phones.';
    if (first) return 'Not bad for a first shift. The city wants you back.';
    return 'Some passengers are still waiting. One more round?';
  }

  const api = { createGame, multFor, tierFor, nextTier, rankFor, messageFor };
  root.RideRushEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
