/* Payment Rush — game engine.
   Pure logic: no DOM, no timers, no audio. The UI calls update(dt) every frame and
   tap(cell) on input, then drains state.events for feedback. Deterministic given an rng,
   which is what lets tools/simulate.js balance the game headlessly.

   Payment Rush 2.0: createGame(cfg, rng, rules) takes an optional ruleset (see modes.js).
   With no ruleset the game is Classic Normal, exactly as it always was: every new mechanic
   below sits behind a `rules` check and never touches the rng in the classic path. */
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

  // Small seeded generator (also used by the Daily Challenge)
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashSeed(...parts) {
    let h = 2166136261 >>> 0;
    for (const ch of parts.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  // Red flags shown on disguised fraud
  const FLAGS = ['New device', 'Geo mismatch', 'Card testing', 'Velocity', 'Proxy IP', 'BIN mismatch'];
  // Tile kinds that count as a legitimate payment the player should take
  const PAYLIKE = { pay: 1, vip: 1, hv: 1, auth: 1 };
  const BASE_POINTS = { pay: 100, vip: 250, hv: 300, auth: 200, rec: 200 };

  function createGame(cfg, rng, rules) {
    const X = rules || null;                       // null = Classic Normal
    const F = (X && X.features) || {};
    const seeded = !!(X && X.seed != null);
    // A seeded session (Daily Challenge) plans everything from the seed, never from Math.random
    rng = seeded ? mulberry32(hashSeed(X.seed, 'plan')) : (rng || Math.random);
    const PM = (X && X.pointsMult) || 1;           // e.g. Double or Nothing
    const MM = (X && X.mistakeMult) || 1;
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

    // ---------- 2.0 state (only when a ruleset is active) ----------
    if (X) {
      s.rules = X;
      s.score = 0;            // standardized arcade points
      s.volume = 0;           // money processed in the local currency (display only)
      s.mistakes = 0;
      s.cleanRun = 0;         // correct actions since the last mistake
      s.outcome = null;       // 'win' | 'fail' when an objective ends the session
      s.x = { hv: 0, auth: 0, authFail: 0, sus: 0, susBlocked: 0, qr: 0, routed: 0, routeFail: 0,
              rec: 0, recWrong: 0, busy: 0, wrongMethod: 0, wrongQr: 0, overflow: 0 };
      if (F.capacity) s.capacity = { max: F.capacity.slots, busy: 0 };
      if (F.health) s.health = F.health.max;
      if (F.backlog) s.backlog = 0;
      if (F.methods) { s.accepted = F.methods.start ? F.methods.start.slice() : F.methods.list.slice(0, F.methods.accept); s.methodSchedule = planRotations(F.methods.rotateMs, F.methods.list, F.methods.accept); s.methodWarn = null; }
      if (F.qr) { s.qrTarget = Math.floor(rng() * F.qr.symbols); s.qrHits = 0; }
      if (F.gateways) {
        s.gateways = F.gateways.list.map(g => ({ id: g.id, name: g.name, local: !!g.local, status: 'up' }));
        s.route = 0;
        s.gatewayPlan = planGateways();
        if (F.gateways.single) { s.gateways.forEach((g, k) => { g.status = k === 0 ? 'up' : 'down'; }); }
      }
      s.powerPlan = seeded ? planPowers() : null;
      if (seeded) { s.eventPlanCopy = s.plan.slice(); s.queue = planQueue(); }
    }

    function planEvents() {
      const kinds = (X && X.events) ? X.events : Object.keys(cfg.events.kinds);
      const plan = [];
      if (!kinds.length) return plan;
      const k1 = pick(kinds);
      plan.push({ at: R(cfg.events.first[0], cfg.events.first[1]), kind: k1 });
      if (rng() < cfg.events.secondChance && kinds.length > 1) {
        const k2 = pick(kinds.filter(k => k !== k1));
        plan.push({ at: R(cfg.events.second[0], cfg.events.second[1]), kind: k2 });
      }
      return plan;
    }
    // Accepted payment methods change on a fixed timeline, announced a moment ahead
    function planRotations(every, list, n) {
      const out = [];
      let at = every, last = null;
      while (at < cfg.duration + 20000) {
        let set;
        do { set = list.slice().sort(() => rng() - 0.5).slice(0, n).sort(); } while (last && set.join() === last.join());
        out.push({ at, set }); last = set; at += every;
      }
      return out;
    }
    // Gateway outages: one at a time, never all down, each announced shortly before.
    // Each plan entry is a full status snapshot, so the UI can show it ahead of time.
    function planGateways() {
      const G = F.gateways, out = [], n = G.list.length;
      const up = () => new Array(n).fill('up');
      let at = G.firstAt || 6000;
      if (G.single) {                  // "One Gateway Left": exactly one works, and it moves
        let cur = 0;
        while (at < cfg.duration + 20000) {
          let nx; do { nx = Math.floor(rng() * n); } while (nx === cur);
          cur = nx;
          out.push({ at, st: up().map((_, k) => k === cur ? 'up' : 'down') });
          at += G.every[0] + rng() * (G.every[1] - G.every[0]);
        }
        return out;
      }
      while (at < cfg.duration + 20000) {
        const i = Math.floor(rng() * n);
        const st = up(); st[i] = rng() < (G.slowChance || 0) ? 'slow' : 'down';
        const len = G.outage[0] + rng() * (G.outage[1] - G.outage[0]);
        out.push({ at, st });
        out.push({ at: at + len, st: up() });
        at += len + G.gap[0] + rng() * (G.gap[1] - G.gap[0]);
      }
      return out;
    }
    function planPowers() {
      // Daily Challenge: the same power-ups for everyone, at fixed moments
      const kinds = ['double', 'slow', 'shield', 'time'];
      const out = [];
      for (let at = cfg.power.firstAt + rng() * 3000; at < cfg.duration - 4000; at += cfg.power.cooldown + 2000 + rng() * 4000) {
        let k = pick(kinds);
        if (k === 'time' && at < cfg.power.timeMinAt) k = 'double';
        out.push({ at, kind: k });
      }
      return out;
    }

    function emit(e) { s.events.push(e); }

    function phaseNow() {
      const ps = cfg.phases;
      if (s.timeLeft <= cfg.finalPhaseMs) return ps[ps.length - 1];
      for (let i = 0; i < ps.length - 1; i++) if (s.t < ps[i].until) return ps[i];
      return ps[ps.length - 2]; // time extension pushed us past 35 s with >10 s left
    }

    function params() { return paramsFor(phaseNow(), s.event ? s.event.kind : null); }
    function paramsFor(p, evKind) {
      const ev = evKind ? cfg.events.kinds[evKind] : null;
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
      for (const x of s.tiles) if (x && (x.state === 'live' || x.state === 'proc') && (!type || x.type === type)) n++;
      return n;
    }
    function liveFraudish() { return liveCount('fraud') + (X ? liveCount('sus') : 0); }

    function weighted(w, r) {
      r = r || rng;
      let total = 0;
      for (const k in w) total += Math.max(0, w[k]);
      if (total <= 0) return 'pay';
      let v = r() * total;
      for (const k in w) { v -= Math.max(0, w[k]); if (v <= 0) return k; }
      return 'pay';
    }

    function pickPower(r) {
      const kinds = [];
      if (s.power.double <= 0) kinds.push('double');
      if (s.power.slow <= 0) kinds.push('slow');
      if (!s.power.shield) kinds.push('shield');
      if (!s.timeExtUsed && s.t >= cfg.power.timeMinAt) kinds.push('time');
      return kinds.length ? kinds[Math.floor(r() * kinds.length)] : null;
    }

    function spawn(P) {
      if (liveCount() >= P.maxLive) return false;
      const free = [];
      for (let i = 0; i < cfg.grid; i++) if (!s.tiles[i] && s.cooldown[i] <= 0) free.push(i);
      if (!free.length) return false;
      const r = rng;
      const cell = free[Math.floor(r() * free.length)];

      let type = null, kind = null;
      if (liveCount('power') === 0 && s.t >= cfg.power.firstAt && s.powerCooldown <= 0 &&
          s.timeLeft > 2500 && r() < cfg.power.chance && !(X && X.noPowers)) {
        kind = pickPower(r);
        if (kind) type = 'power';
      }
      if (!type) {
        const w = Object.assign({}, P.weights);
        if (liveFraudish() >= P.maxFraud) { w.fraud = 0; if (w.sus) w.sus = 0; }
        type = weighted(w, r);
      }
      const tile = buildTile(type, kind, P, r);
      if (type === 'power') s.powerCooldown = cfg.power.cooldown;
      return place(tile, cell);
    }
    function place(tile, cell) {
      tile.id = s.nextId++;
      tile.cell = cell;
      s.tiles[cell] = tile;
      s.stats.spawned++;
      emit({ type: 'spawn', cell, tile });
      return true;
    }
    // Tile content. Same rng call order as the original spawn, so Classic Normal is unchanged.
    function buildTile(type, kind, P, r) {
      const RR = (a, b) => a + r() * (b - a);
      const life = Math.max(cfg.minLifeMs, P.life);
      const tile = { id: 0, cell: -1, type, kind, age: 0, life, value: 0, state: 'live', how: null, outAge: 0 };
      if (type === 'pay') {
        const range = P.valueRange || cfg.values.pay;
        tile.value = Math.round(RR(range[0], range[1]) * (P.valueRange ? 1 : P.valueMult));
      } else if (type === 'vip') {
        tile.value = Math.round(RR(cfg.values.vip[0], cfg.values.vip[1]) / 10) * 10;
        tile.life = Math.max(cfg.vipMinLifeMs, life * cfg.vipLifeMult);
      } else if (type === 'fraud') {
        tile.value = cfg.values.fraudBait[Math.floor(r() * cfg.values.fraudBait.length)];
        tile.life = life * cfg.fraudLifeMult;
      } else if (type === 'declined') {
        tile.value = Math.round(RR(cfg.values.pay[0], cfg.values.pay[1]));
      } else if (type === 'power') {
        tile.life = cfg.power.life;
      } else if (X) {
        decorateAdvanced(tile, r, RR, P, life);
      }
      if (X && PAYLIKE[tile.type]) decoratePayment(tile, r);
      return tile;
    }

    // ---------- Daily Challenge: one fixed timeline for everyone ----------
    // Every transaction (type, value, flags, method, timing), every event and every power-up
    // is planned from the seed before the session starts. The player only decides what to tap.
    // If the board is full when a transaction is due, it waits for room and keeps its place.
    function phaseAt(t) {
      const ps = cfg.phases;
      if (t >= cfg.duration - cfg.finalPhaseMs) return ps[ps.length - 1];
      for (let i = 0; i < ps.length - 1; i++) if (t < ps[i].until) return ps[i];
      return ps[ps.length - 2];
    }
    function eventAt(t) {
      for (const e of s.eventPlanCopy) { const d = cfg.events.kinds[e.kind].duration; if (t >= e.at && t < e.at + d && cfg.duration - e.at > 3000) return e.kind; }
      return null;
    }
    function planQueue() {
      const out = [], powers = s.powerPlan.slice();
      let t = 500, k = 0;
      while (t < cfg.duration + cfg.power.timeBonus + 1000) {
        const r = mulberry32(hashSeed(X.seed, 'tx', k++));
        const P = paramsFor(phaseAt(t), eventAt(t));
        let type, kind = null;
        if (powers.length && t >= powers[0].at) { type = 'power'; kind = powers.shift().kind; }
        else type = weighted(P.weights, r);
        const tile = buildTile(type, kind, P, r);
        tile.due = t;
        tile.pick = r();                  // which free cell it lands in
        out.push(tile);
        t += P.interval * (0.75 + r() * 0.5);
      }
      return out;
    }
    function spawnQueued(P) {
      const q = s.queue;
      if (!q.length || s.timeLeft <= 350) return;
      const due = q[0].due <= s.t || (liveCount() === 0 && q[0].due - s.t < 1500); // no dead air
      if (!due || liveCount() >= P.maxLive) return;
      const next = q[0];
      if ((next.type === 'fraud' || next.type === 'sus') && liveFraudish() >= P.maxFraud) return;
      const free = [];
      for (let i = 0; i < cfg.grid; i++) if (!s.tiles[i] && s.cooldown[i] <= 0) free.push(i);
      if (!free.length) return;
      q.shift();
      place(next, free[Math.floor(next.pick * free.length)]);
    }

    // ---------- 2.0 tile kinds ----------
    function decorateAdvanced(tile, r, RR, P, life) {
      const V = cfg.values;
      if (tile.type === 'hv') {           // high value: worth more, leaves sooner
        tile.value = Math.round(RR(V.hv ? V.hv[0] : 600, V.hv ? V.hv[1] : 2400) / 10) * 10;
        tile.life = Math.max(cfg.minLifeMs, life * ((F.hv && F.hv.lifeMult) || 0.72));
      } else if (tile.type === 'auth') {  // 3DS: tap to start, wait, tap again to confirm
        tile.value = Math.round(RR(V.pay[0] * 2, V.pay[1] * 2));
        tile.life = life * 1.25;
        tile.auth = { stage: 'start', left: 0 };
      } else if (tile.type === 'sus') {   // disguised fraud: looks like a payment but carries a red flag
        tile.value = Math.round(RR(V.pay[0], V.pay[1] * 1.6));
        tile.flag = FLAGS[Math.floor(r() * FLAGS.length)];
        tile.life = life * cfg.fraudLifeMult;
      } else if (tile.type === 'rec') {   // reconciliation record: ledger vs bank
        const amt = Math.round(RR(40, 980) * 100) / 100;
        tile.ledger = amt;
        const roll = r();
        const share = F.recon.discrepancyShare;
        if (roll < share * 0.45) { tile.issue = 'amount'; tile.bank = swapDigits(amt, r); }
        else if (roll < share * 0.75) { tile.issue = 'missing'; tile.bank = null; }
        else if (roll < share) { tile.issue = 'duplicate'; tile.bank = amt; tile.dup = true; }
        else { tile.issue = null; tile.bank = amt; }
        tile.ref = 'TX' + String(1000 + Math.floor(r() * 9000));
        tile.life = life * 1.5;
      }
    }
    function swapDigits(amt, r) {
      const str = amt.toFixed(2);
      const digits = str.replace('.', '').split('');
      let i = Math.floor(r() * (digits.length - 2)), tries = 0;
      while (digits[i] === digits[i + 1] && tries++ < 8) i = Math.floor(r() * (digits.length - 2));
      if (digits[i] === digits[i + 1]) digits[i] = String((+digits[i] + 3) % 10);
      else { const t = digits[i]; digits[i] = digits[i + 1]; digits[i + 1] = t; }
      const v = +(digits.slice(0, -2).join('') + '.' + digits.slice(-2).join(''));
      return v === amt ? +(amt + 9).toFixed(2) : v;
    }
    function decoratePayment(tile, r) {
      if (F.methods) tile.method = F.methods.list[Math.floor(r() * F.methods.list.length)];
      if (F.qr && r() < F.qr.share) tile.qr = Math.floor(r() * F.qr.symbols);
      if (F.gateways && F.gateways.localShare && r() < F.gateways.localShare) tile.local = true;
      if (F.authShare && tile.type !== 'auth' && r() < F.authShare) { tile.type = 'auth'; tile.auth = { stage: 'start', left: 0 }; tile.life *= 1.25; }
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
        if (X && !needsTap(x)) { emit({ type: 'skip', cell: x.cell }); return; }
        s.stats.missed++;
        if (X) missedLegit(x);
        breakCombo('miss', x.cell);
      } else if (x.type === 'fraud') {
        s.stats.dodged++;
        emit({ type: 'dodge', cell: x.cell });
      } else if (X) {
        if (x.type === 'hv' || x.type === 'auth') {
          if (!needsTap(x)) { emit({ type: 'skip', cell: x.cell }); return; }
          s.stats.missed++;
          if (x.type === 'auth' && x.auth.stage !== 'start') s.x.authFail++;
          missedLegit(x);
          breakCombo(x.type === 'auth' && x.auth.stage === 'confirm' ? 'authExpired' : 'miss', x.cell);
        } else if (x.type === 'sus') {
          s.stats.dodged++; s.x.susBlocked++;
          addPoints(50, x.cell, 'blocked');
          emit({ type: 'dodge', cell: x.cell, blocked: true });
        } else if (x.type === 'rec') {
          if (x.issue) { s.stats.missed++; breakCombo('miss', x.cell); emit({ type: 'recMissed', cell: x.cell }); }
          else emit({ type: 'skip', cell: x.cell });
        }
      }
    }
    // In 2.0 modes some payments are not yours to take (wrong method, wrong QR symbol)
    function needsTap(x) {
      if (x.auth && x.auth.stage !== 'start') return true;
      if (x.method && s.accepted && !s.accepted.includes(x.method)) return false;
      if (x.qr != null && F.qr && x.qr !== s.qrTarget) return false;
      if (x.local && s.gateways && !s.gateways.some(g => g.local && g.status !== 'down')) return false;
      return true;
    }
    function missedLegit(x) {
      if (F.backlog) {
        s.backlog = Math.min(F.backlog.max, s.backlog + 1);
        emit({ type: 'backlog', value: s.backlog, cell: x.cell });
        if (s.backlog >= F.backlog.max) endWith('fail', 'overwhelmed');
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

    // ---------- 2.0 scoring ----------
    function addPoints(n, cell, why) {
      if (n < 0) n = Math.round(n * MM);
      s.score = Math.max(0, s.score + n);
      if (n < 0) emit({ type: 'points', cell, amount: n, why });
    }
    function mistake(cell, reason, pts) {
      s.stats.bad++;
      s.mistakes++;
      s.cleanRun = 0;
      if (pts) addPoints(-pts, cell, reason);
      if (F.health && F.health.mistakeDmg) damage(F.health.mistakeDmg, cell);
    }
    function damage(n, cell) {
      if (!F.health) return;
      s.health = Math.max(0, s.health - n);
      emit({ type: 'health', value: s.health, cell, delta: -n });
      if (s.health <= 0) endWith('fail', 'health');
    }
    function endWith(outcome, why) {
      if (s.over) return;
      s.outcome = outcome;
      s.over = true;
      for (const x of s.tiles) if (x && (x.state === 'live' || x.state === 'proc')) { x.state = 'out'; x.how = 'timeout'; }
      if (s.capacity) s.capacity.busy = 0;
      emit({ type: outcome === 'win' ? 'victory' : 'defeat', why });
      emit({ type: 'end' });
    }

    // The heart of every successful payment, classic or 2.0
    function credit(x, i) {
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      const before = s.mult;
      s.mult = multFor(cfg, s.combo);
      const dbl = s.power.double > 0 ? 2 : 1;
      let value = x.value;
      let slowRoute = false;
      if (X && F.gateways && s.gateways[s.route].status === 'slow') { value = Math.round(value * F.gateways.slowMult); slowRoute = true; }
      const amount = Math.round(value * s.mult * dbl);
      s.gmv += amount;
      s.stats.good++;
      if (x.type === 'vip') s.stats.vip++;
      let pts = 0;
      if (X) {
        pts = BASE_POINTS[x.type] || 100;
        if (x.qr != null) { pts += 50; s.x.qr++; }
        if (x.local) { pts += 50; s.x.routed++; }
        if (x.type === 'hv') s.x.hv++;
        if (x.type === 'auth') s.x.auth++;
        if (slowRoute) pts = Math.round(pts * F.gateways.slowMult);
        pts = Math.round(pts * s.mult * dbl * PM);
        s.score += pts;
        s.volume += Math.round(value * dbl * ((X.fx && X.fx.rate) || 1));
        s.cleanRun++;
        if (X.cleanBonus && s.cleanRun % X.cleanBonus.every === 0) {
          const bonus = X.cleanBonus.points * (s.cleanRun / X.cleanBonus.every);
          s.score += bonus;
          emit({ type: 'clean', cell: i, run: s.cleanRun, bonus });
        }
      }
      const ev = { type: 'pay', cell: i, amount, vip: x.type === 'vip' || x.type === 'hv', mult: s.mult, combo: s.combo,
                   tier: tierFor(cfg, s.combo), double: dbl > 1 };
      if (X) Object.assign(ev, { points: pts, kind: x.type, slow: slowRoute });
      emit(ev);
      const text = milestone(s.combo);
      if (text) emit({ type: 'milestone', text, combo: s.combo, mult: s.mult, tierUp: s.mult > before });
      if (X) {
        if (F.backlog && s.backlog > 0) { s.backlog = Math.max(0, s.backlog - (F.backlog.relief || 0.5)); emit({ type: 'backlog', value: s.backlog }); }
        checkObjective();
      }
    }

    function routeOk(x, i) {
      if (!F.gateways) return true;
      const g = s.gateways[s.route];
      if (g.status === 'down') {
        s.x.routeFail++;
        mistake(i, 'route', 50);
        damage(F.gateways.downDmg || 0, i);
        breakCombo('routeFail', i);
        return false;
      }
      if (x.local && !g.local) {
        s.x.routeFail++;
        mistake(i, 'local', 50);
        damage(F.gateways.wrongDmg || 0, i);
        breakCombo('routeLocal', i);
        return false;
      }
      return true;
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

      if (X) updateAdvanced(dt);
      if (s.over) return;

      // Tiles
      const ageRate = s.power.slow > 0 ? cfg.power.slowAgeRate : 1;
      for (let i = 0; i < cfg.grid; i++) {
        if (s.cooldown[i] > 0) s.cooldown[i] -= dt;
        const x = s.tiles[i];
        if (!x) continue;
        if (x.state === 'live') {
          if (x.auth && x.auth.stage === 'wait') {
            x.auth.left -= dt;
            if (x.auth.left <= 0) { x.auth.stage = 'confirm'; x.auth.left = F.auth.confirmMs; x.auth.total = F.auth.confirmMs; emit({ type: 'authReady', cell: i }); }
            continue;
          }
          if (x.auth && x.auth.stage === 'confirm') {
            x.auth.left -= dt * ageRate;
            if (x.auth.left <= 0) expire(x);
            continue;
          }
          x.age += dt * ageRate;
          if (x.age >= x.life) expire(x);
        } else if (x.state === 'proc') {
          x.proc -= dt;
          if (x.proc <= 0) {
            x.state = 'out'; x.how = 'hit';
            s.capacity.busy = Math.max(0, s.capacity.busy - 1);
            if (routeOk(x, i)) credit(x, i);
            if (s.over) return;
          }
        } else {
          x.outAge += dt;
          if (x.outAge >= cfg.outMs) { s.tiles[i] = null; s.cooldown[i] = cfg.cellCooldownMs; }
        }
      }

      // Spawning
      if (seeded) spawnQueued(P);
      else {
        s.spawnIn -= dt;
        if (liveCount() === 0) s.spawnIn = Math.min(s.spawnIn, 140); // no dead air
        if (s.spawnIn <= 0 && s.timeLeft > 350) {
          const ok = spawn(P);
          s.spawnIn = ok ? P.interval * (0.75 + rng() * 0.5) : 60;
        }
      }

      // Final countdown ticks
      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== s.lastSec) {
        s.lastSec = sec;
        if (sec <= 5 && sec > 0) emit({ type: 'tick', sec });
      }

      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        if (X) {
          for (let i = 0; i < cfg.grid; i++) {   // payments already in the processor still count
            const x = s.tiles[i];
            if (x && x.state === 'proc') { x.state = 'out'; x.how = 'hit'; s.capacity.busy = Math.max(0, s.capacity.busy - 1); if (routeOk(x, i)) credit(x, i); }
          }
          if (s.over) return;
          finalOutcome();
          if (s.over) return;
        }
        s.over = true;
        for (const x of s.tiles) if (x && (x.state === 'live' || x.state === 'proc')) { x.state = 'out'; x.how = 'timeout'; }
        emit({ type: 'end' });
      }
    }

    function updateAdvanced(dt) {
      // accepted payment methods rotate, with a heads-up first
      if (F.methods && s.methodSchedule.length) {
        const nx = s.methodSchedule[0];
        if (!s.methodWarn && s.t >= nx.at - F.methods.warnMs) { s.methodWarn = nx.set; emit({ type: 'methodsSoon', set: nx.set }); }
        if (s.t >= nx.at) { s.methodSchedule.shift(); s.accepted = nx.set; s.methodWarn = null; emit({ type: 'methods', set: nx.set }); }
      }
      // gateway outages
      if (F.gateways && s.gatewayPlan.length) {
        const g = s.gatewayPlan[0];
        if (!g.warned && s.t >= g.at - (F.gateways.warnMs || 1400)) {
          g.warned = true;
          const soon = g.st.map((st, k) => st !== s.gateways[k].status ? st : null);
          s.gatewaySoon = soon;
          emit({ type: 'gatewaySoon', soon });
        }
        if (s.t >= g.at) {
          s.gatewayPlan.shift();
          g.st.forEach((st, k) => { s.gateways[k].status = st; });
          s.gatewaySoon = null;
          emit({ type: 'gateway', st: g.st.slice() });
        }
      }
      // objectives that can be won before the clock runs out
      checkObjective();
    }

    function objectiveProgress() {
      const o = X && X.objective;
      if (!o) return null;
      const taps = s.stats.good + s.stats.bad;
      const acc = taps ? s.stats.good / taps : 1;
      switch (o.kind) {
        case 'payments': return { value: s.stats.good, target: o.target };
        case 'auth': return { value: s.x.auth, target: o.target };
        case 'score': return { value: s.score, target: o.target };
        case 'recon': return { value: s.x.rec, target: o.target };
        case 'accuracy': return { value: s.stats.good, target: o.target, accuracy: acc, minAccuracy: o.minAccuracy };
        default: return null;
      }
    }
    function checkObjective() {
      const o = X && X.objective;
      if (!o || s.over || !o.winEarly) return;
      const p = objectiveProgress();
      if (p && p.value >= p.target) endWith('win', 'target');
    }
    function finalOutcome() {
      const o = X && X.objective;
      if (!o || s.over) return;
      const p = objectiveProgress();
      let ok = p ? p.value >= p.target : true;
      if (o.minAccuracy != null) ok = ok && (p.accuracy >= o.minAccuracy);
      if (F.health && s.health <= 0) ok = false;
      if (o.mode === 'boss') endWith(ok ? 'win' : 'fail', ok ? 'survived' : 'target');
    }

    // Returns the tapped tile type, or null if the tap did nothing (empty cell,
    // tile already resolved, game over). A resolved tile can never score twice.
    function tap(i) {
      if (s.over) return null;
      const x = s.tiles[i];
      if (!x || x.state !== 'live') return null;
      if (X) return tapAdvanced(x, i);
      x.state = 'out';
      x.how = 'hit';

      if (x.type === 'pay' || x.type === 'vip') {
        credit(x, i);
      } else if (x.type === 'fraud') {
        tapFraud(i);
      } else if (x.type === 'declined') {
        s.stats.bad++;
        s.stats.declined++;
        breakCombo('declined', i);
      } else if (x.type === 'power') {
        applyPower(x);
      }
      return x.type;
    }
    function tapFraud(i) {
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
    }

    function tapAdvanced(x, i) {
      const t = x.type;
      if (t === 'power') { x.state = 'out'; x.how = 'hit'; applyPower(x); return t; }
      if (t === 'fraud' || t === 'sus') {
        x.state = 'out'; x.how = 'hit';
        if (t === 'sus') s.x.sus++;
        const shielded = s.power.shield;
        tapFraud(i);
        s.mistakes++; s.cleanRun = 0;
        if (!shielded) { addPoints(-(X.fraudPoints || 150), i, 'fraud'); if (F.health && F.health.fraudDmg) damage(F.health.fraudDmg, i); }
        return t;
      }
      if (t === 'declined') {
        x.state = 'out'; x.how = 'hit';
        s.stats.declined++;
        mistake(i, 'declined', 0);
        breakCombo('declined', i);
        return t;
      }
      if (t === 'rec') {
        x.state = 'out'; x.how = 'hit';
        if (x.issue) {
          s.x.rec++;
          const before = s.mult;
          s.combo++; s.maxCombo = Math.max(s.maxCombo, s.combo); s.mult = multFor(cfg, s.combo);
          s.stats.good++; s.cleanRun++;
          const pts = Math.round(BASE_POINTS.rec * s.mult * (s.power.double > 0 ? 2 : 1) * PM);
          s.score += pts;
          emit({ type: 'recFixed', cell: i, issue: x.issue, points: pts, combo: s.combo, tier: tierFor(cfg, s.combo) });
          const text = milestone(s.combo);
          if (text) emit({ type: 'milestone', text, combo: s.combo, mult: s.mult, tierUp: s.mult > before });
          checkObjective();
        } else {
          s.x.recWrong++;
          mistake(i, 'recWrong', 50);
          breakCombo('recWrong', i);
          if (X.objective && X.objective.maxWrong != null && s.x.recWrong > X.objective.maxWrong) endWith('fail', 'mistakes');
        }
        return t;
      }
      if (!PAYLIKE[t]) return null;
      const fresh = !x.auth || x.auth.stage === 'start';
      // a payment this terminal shouldn't take
      if (fresh && x.method && s.accepted && !s.accepted.includes(x.method)) {
        x.state = 'out'; x.how = 'hit';
        s.x.wrongMethod++;
        mistake(i, 'method', 50);
        breakCombo('wrongMethod', i);
        return t;
      }
      if (fresh && x.qr != null && F.qr && x.qr !== s.qrTarget) {
        x.state = 'out'; x.how = 'hit';
        s.x.wrongQr++;
        mistake(i, 'qr', 50);
        breakCombo('wrongQr', i);
        return t;
      }
      if (t === 'auth' && x.auth.stage === 'start') {
        x.auth.stage = 'wait';
        x.auth.left = F.auth.authMs;
        x.auth.total = F.auth.authMs;
        emit({ type: 'authStart', cell: i });
        return t;
      }
      if (t === 'auth' && x.auth.stage === 'wait') { emit({ type: 'authWait', cell: i }); return null; }
      if (x.qr != null && F.qr && fresh) {
        s.qrHits++;
        if (s.qrHits % F.qr.rotateEvery === 0) {
          const qr = seeded ? mulberry32(hashSeed(X.seed, 'qr', s.qrHits)) : rng;
          let n; do { n = Math.floor(qr() * F.qr.symbols); } while (n === s.qrTarget);
          s.qrTarget = n;
          emit({ type: 'qrTarget', value: n });
        }
      }
      // limited processing capacity
      if (s.capacity && t !== 'auth') {
        if (s.capacity.busy >= s.capacity.max) { s.x.busy++; emit({ type: 'busy', cell: i }); return null; }
        s.capacity.busy++;
        x.state = 'proc';
        x.proc = F.capacity.procMs * (t === 'hv' ? (F.capacity.hvMult || 1.4) : 1);
        x.procTotal = x.proc;
        emit({ type: 'procStart', cell: i });
        return t;
      }
      x.state = 'out'; x.how = 'hit';
      if (routeOk(x, i)) credit(x, i);
      return t;
    }

    function setGateway(i) {
      if (!s.gateways || s.over || i < 0 || i >= s.gateways.length || i === s.route) return false;
      s.route = i;
      emit({ type: 'route', i });
      return true;
    }

    function drain() {
      const out = s.events;
      s.events = [];
      return out;
    }

    function results() {
      const taps = s.stats.good + s.stats.bad;
      const out = {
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
      if (X) {
        Object.assign(out, { score: s.score, volume: s.volume, mistakes: s.mistakes, outcome: s.outcome,
          dodged: s.stats.dodged, x: Object.assign({}, s.x), health: s.health, objective: objectiveProgress(),
          seconds: Math.round(s.t / 1000) });
      }
      return out;
    }

    return { state: s, update, tap, drain, results, params, setGateway, objective: objectiveProgress };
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

  const api = { createGame, multFor, tierFor, nextTier, rankFor, messageFor, mulberry32, hashSeed, PAYLIKE };
  root.PaymentRushEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
