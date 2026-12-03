/* Traffic Escape — game engine.
   Pure logic: no DOM, no canvas, no audio. The UI calls update(dt) every frame, steer(±1) and
   boost() on input, then drains state.events for feedback. Deterministic for a given rng, which
   lets tools/simulate.js balance the game and prove that traffic is always passable.

   The key idea: everything on the road is a function of the distance the player has driven
   (s.d), never of time. An obstacle's screen position is  y = playerY + rel × (d − arriveD).
   Boosts and collisions change how fast d grows, not the shape of the traffic, so a pattern
   that is passable at one speed is passable at every speed. Each formation of traffic is
   checked by a reachability search before it is placed: from every lane, a player who needs
   `switchMs` per lane change and `gapMs` between changes must have a clean way through. */
(function (root) {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = k => 1 - Math.pow(1 - k, 3);
  const lerpTable = (table, r, col) => {
    let prev = table[0];
    for (const row of table) {
      if (r <= row[0]) {
        if (row === prev || row[0] === prev[0]) return row[col];
        const k = (r - prev[0]) / (row[0] - prev[0]);
        return prev[col] + (row[col] - prev[col]) * k;
      }
      prev = row;
    }
    return table[table.length - 1][col];
  };

  /* ---------- passengers and places (all fictional) ---------- */
  const NAMES = ['Lina', 'Omar', 'Maya', 'Jon', 'Aisha', 'Ravi', 'Sofia', 'Ken', 'Noor', 'Leo', 'Hana', 'Sam', 'Yara', 'Dev', 'Mia', 'Tariq', 'Ana', 'Ben', 'Zara', 'Ivan', 'Priya', 'Max', 'Layla', 'Theo'];
  const LINES = {
    regular: ['Five stars if we get there on time.', 'Can we avoid the traffic?', 'I should have left twenty minutes ago.', 'Just follow the road. All of it.', 'My coffee is getting cold.'],
    tourist: ['Is that a famous building? Every building?', 'Take the scenic route. Quickly.', 'My guidebook says this takes an hour.', 'Wow. So many cars. Very authentic.'],
    business: ['This meeting definitely could have been an email.', 'I am on mute. Please drive smoothly.', 'My calendar says I am already there.', 'Synergy waits for no one.'],
    airport: ['My flight leaves soon. No pressure.', 'Gate closes in a bit. Totally fine.', 'Please tell me you know a shortcut.', 'I packed in four minutes. Drive like it.'],
    night: ['Why is the city so busy at this hour?', 'Wake me up when we arrive.', 'The night is young. I am not.', 'Is that the moon or a traffic light?'],
    vip: ['I expect the ride to match my shoes.', 'Smooth and on time, darling.', 'My assistant said you were the best.', 'Not a scratch, please. On anything.'],
    mystery: ['Take me somewhere interesting.', 'Don\'t ask. Just drive.', 'I will tell you where when we get there.', 'Follow that… never mind.']
  };
  const PLACES = {
    regular: [['Corner Café', 'cafe'], ['City Library', 'museum'], ['Riverside Mall', 'shop'], ['Central Station', 'station'], ['Old Market', 'market'], ['Green Park', 'park']],
    tourist: [['Harbour Viewpoint', 'park'], ['Old Town Gate', 'museum'], ['Botanical Garden', 'park'], ['Grand Museum', 'museum'], ['Spice Market', 'market']],
    business: [['Tower 7 Offices', 'office'], ['Convention Centre', 'office'], ['Financial District', 'office'], ['Co-working Hub', 'office']],
    airport: [['Airport · Terminal 1', 'airport'], ['Airport · Terminal 3', 'airport'], ['Airport · Departures', 'airport']],
    night: [['Night Market', 'market'], ['Late-night Diner', 'cafe'], ['Rooftop Venue', 'hotel'], ['Home, finally', 'home']],
    vip: [['Grand Hotel', 'hotel'], ['Opera House', 'museum'], ['Private Marina', 'park'], ['Skyline Restaurant', 'hotel']],
    mystery: [['The Secret Garden', 'park'], ['A Very Small Museum', 'museum'], ['The Lighthouse', 'hotel'], ['Someone\'s Birthday', 'home']]
  };
  const TYPE_LABEL = { regular: 'Passenger', tourist: 'Tourist', business: 'Business', airport: 'Airport run', night: 'Late night', vip: 'VIP', mystery: 'Mystery' };

  function createGame(cfg, rng, opts) {
    rng = rng || Math.random;
    opts = opts || {};
    const R = (a, b) => a + rng() * (b - a);
    const pick = arr => arr[Math.floor(rng() * arr.length)];
    const PY = cfg.playerY, PL = cfg.player.len, PW = cfg.player.w, LW = cfg.laneW;
    const laneX = l => (l - 1) * LW;

    const s = {
      t: 0, d: 0, V: cfg.speed.start, cruise: cfg.speed.start,
      lane: 1, x: 0, xFrom: 0, sw: 0, swDur: 1,
      health: cfg.health, invuln: 0, shield: false, magnet: 0, recover: 1,
      boost: { charges: cfg.boost.startCharges, left: 0, coins: 0 },
      objects: [], pending: [], planD: 0, powerCD: 900, nextId: 1,
      missions: [], mission: null, ride: 0, rides: 0,
      fare: 0, score: 0, combo: 0, maxCombo: 0, mult: 1,
      coins: 0, nearMisses: 0, perfect: 0, hits: 0, lastHealRide: -9,
      starsSum: 0, starsN: 0, rating: 5,
      clearUntil: 0, airportClean: false, events: [], over: false, cause: null, lastEvent: null,
      stats: { forms: 0, fallback: 0, retries: 0 }
    };

    /* ---------- difficulty ---------- */
    function cruiseAt(r) { return Math.min(cfg.speed.max, cfg.speed.start + cfg.speed.perRide * (r - 1)); }
    function diff(ride) {
      const D = cfg.difficulty, r = Math.min(ride, D.cap);
      return {
        r,
        cruise: cruiseAt(r),
        rowGap: [lerpTable(D.rowGap, r, 1) * cruiseAt(r), lerpTable(D.rowGap, r, 2) * cruiseAt(r)],
        formGap: lerpTable(D.formGap, r, 1) * cruiseAt(r),
        rows: [Math.round(lerpTable(D.rows, r, 1)), Math.round(lerpTable(D.rows, r, 2))],
        twoLane: lerpTable(D.twoLane, r, 1),
        change: r >= D.kinds.changer ? lerpTable(D.changeChance, r, 1) : 0,
        jam: r >= 5 ? lerpTable(D.jamChance, r, 1) : 0,
        kinds: Object.keys(D.kinds).filter(k => k !== 'changer' && r >= D.kinds[k])
      };
    }

    /* ---------- missions ---------- */
    function typeFor(ride, ev) {
      if (ev === 'airportRush') return 'airport';
      if (ev === 'midnight') return 'night';
      if (ride === 1) return 'regular';
      if (ride === 2) return pick(['regular', 'tourist']);
      const pool = ['regular', 'regular', 'tourist', 'business', 'business'];
      if (ride >= 3) pool.push('airport', 'mystery');
      if (ride >= 4) pool.push('night', 'airport');
      if (ride >= 5) pool.push('vip');
      return pick(pool);
    }
    function themeFor(type, ride) {
      if (type === 'airport') return 'highway';
      if (type === 'tourist') return 'residential';
      if (type === 'business' || type === 'vip' || type === 'night') return 'downtown';
      if (ride === 1) return 'downtown';
      return pick(['downtown', 'residential', ride >= 4 ? 'highway' : 'residential']);
    }
    function makeMission(startD, ride) {
      let ev = null;
      if (ride >= cfg.events.fromRide && rng() < cfg.events.chance && !opts.noEvents) {
        const pool = cfg.events.kinds.length > 1 ? cfg.events.kinds.filter(x => x !== s.lastEvent) : cfg.events.kinds;
        const k = pick(pool);
        ev = k; s.lastEvent = k;
      }
      const type = typeFor(ride, ev);
      const P = cfg.passengers[type];
      const D = diff(ride);
      const dist = Math.round(R(P.km[0], P.km[1]) * cfg.unitsPerKm);
      const slack = Math.max(cfg.minSlack, P.slack - Math.min(cfg.slackDropCap, cfg.slackDropPerRide * (ride - 1)) - (ev === 'airportRush' ? 0.06 : 0));
      const place = pick(PLACES[type]);
      const m = {
        ride, type, label: TYPE_LABEL[type], name: pick(NAMES), line: pick(LINES[type]),
        dest: { name: place[0], kind: place[1] }, startD, endD: startD + dist, dist,
        time: Math.max(12000, dist / D.cruise * slack * 1000), left: 0,
        fareBase: P.fare * (ev === 'airportRush' ? 1.5 : 1),
        theme: themeFor(type, ride), night: type === 'night' || ev === 'midnight', rain: ev === 'rain',
        event: ev, dense: ev === 'rushHour', hits: 0, coins: 0, near: 0, objective: null
      };
      if (ev === 'clearHighway') m.theme = 'highway';
      if (P.objective === 'coins') m.objective = { kind: 'coins', target: 12, label: 'Collect 12 coins' };
      else if (P.objective === 'noHit') m.objective = { kind: 'noHit', label: 'No bumps on the way' };
      else if (P.objective === 'vip') m.objective = { kind: 'vip', label: 'No bumps, arrive with time to spare' };
      else if (P.objective === 'mystery') m.objective = pick([{ kind: 'coins', target: 15, label: 'Collect 15 coins' }, { kind: 'near', target: 3, label: 'Pull off 3 near misses' }, { kind: 'noHit', label: 'No bumps on the way' }]);
      m.left = m.time;
      // The airport appears for the last stretch of an airport run
      m.themes = [{ at: startD, theme: m.theme }];
      if (type === 'airport') m.themes.push({ at: m.endD - dist * 0.4, theme: 'airport' });
      return m;
    }
    function missionAt(d) {
      for (const m of s.missions) if (d < m.endD) return m;
      return null;
    }
    function ensureMissions(d) {
      while (!s.missions.length || s.missions[s.missions.length - 1].endD <= d) {
        const last = s.missions[s.missions.length - 1];
        s.missions.push(makeMission(last ? last.endD : 0, (last ? last.ride : 0) + 1));
      }
    }

    /* ---------- traffic geometry ---------- */
    const half = k => (cfg.vehicles[k] || { len: 26 }).len / 2;
    function blockHalfD(o) { return ((o.len + PL) / 2 + cfg.validate.margin) / o.rel; }
    function yAt(o, d) { return PY + o.rel * (d - o.arriveD); }
    // lanes an object occupies at player-distance d (a changing car blocks both while it moves)
    function lanesAt(o, d) {
      if (!o.change) return [o.lane];
      const y = yAt(o, d);
      if (y < o.change.atY) return [o.lane];
      if (y < o.change.atY + o.change.moveY) return [o.lane, o.change.to];
      return [o.change.to];
    }
    function objLaneX(o) {
      if (!o.change) return laneX(o.lane);
      const k = clamp((o.y - o.change.atY) / o.change.moveY, 0, 1);
      return laneX(o.lane) + (laneX(o.change.to) - laneX(o.lane)) * easeOut(k);
    }

    // Reachability: can a player starting in ANY lane at d0 get to d1 without touching a block?
    function validate(objs, d0, d1, V, switchMs, wantPath) {
      const V0 = cfg.validate;
      const step = V0.step, N = Math.ceil((d1 - d0) / step) + 1;
      const blocked = new Uint8Array(N * 3);
      for (const o of objs) {
        if (o.pickup) continue;
        const h = blockHalfD(o);
        const a = Math.max(0, Math.floor((o.arriveD - h - d0) / step)), b = Math.min(N - 1, Math.ceil((o.arriveD + h - d0) / step));
        for (let i = a; i <= b; i++) for (const l of lanesAt(o, d0 + i * step)) blocked[i * 3 + l] = 1;
      }
      const ds = Math.max(1, Math.ceil(V * switchMs / 1000 / step));
      const gap = Math.max(ds, Math.ceil(V * V0.gapMs / 1000 / step));
      // humans need timing slack: the window to make a lane change must be longer than the change itself
      const tol = Math.ceil(V * V0.tolMs / 1000 / step);
      const G = gap + 1;
      const free = (i, l) => i >= N || !blocked[i * 3 + l];
      let path = null;
      for (let start = 0; start < 3; start++) {
        const seen = new Uint8Array(N * 3 * G);
        const parent = wantPath && start === 1 ? new Int32Array(N * 3 * G).fill(-1) : null;
        const stack = [];
        const key = (i, l, c) => (i * 3 + l) * G + c;
        if (!free(0, start)) return { ok: false };
        stack.push([0, start, 0]); seen[key(0, start, 0)] = 1;
        let found = -1;
        while (stack.length) {
          const [i, l, c] = stack.pop();
          if (i >= N - 1) { found = key(Math.min(i, N - 1), l, c); break; }
          // try moving first when allowed so the stack explores lane changes eagerly
          if (c === 0) for (const nl of [l - 1, l + 1]) {
            if (nl < 0 || nl > 2) continue;
            let ok = true;
            for (let k = 1; k <= ds + tol && ok; k++) if (!free(i + k, l) || !free(i + k, nl)) ok = false;
            if (!ok) continue;
            const ni = Math.min(N - 1, i + ds), kk = key(ni, nl, gap);
            if (!seen[kk]) { seen[kk] = 1; if (parent) parent[kk] = key(i, l, c); stack.push([ni, nl, gap]); }
          }
          if (free(i + 1, l)) {
            const kk = key(i + 1, l, Math.max(0, c - 1));
            if (!seen[kk]) { seen[kk] = 1; if (parent) parent[kk] = key(i, l, c); stack.push([i + 1, l, Math.max(0, c - 1)]); }
          }
        }
        if (found < 0) return { ok: false };
        if (parent) {
          path = new Int8Array(N).fill(-1);
          let k = found;
          while (k >= 0) { const il = Math.floor(k / G); path[Math.floor(il / 3)] = il % 3; k = parent[k]; }
        }
      }
      return { ok: true, path, step, d0, N };
    }
    // Two vehicles in the same lane must never overlap on screen
    function overlaps(objs) {
      const vis = objs.filter(o => !o.pickup);
      for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
        const A = vis[i], B = vis[j];
        const lanesA = [A.lane].concat(A.change ? [A.change.to] : []), lanesB = [B.lane].concat(B.change ? [B.change.to] : []);
        if (!lanesA.some(l => lanesB.includes(l))) continue;
        const lo = Math.min(A.spawnD, B.spawnD), hi = Math.max(A.arriveD, B.arriveD) + 300;
        for (let d = lo; d <= hi; d += 12) {
          const ya = yAt(A, d), yb = yAt(B, d);
          if (ya < cfg.spawnY - 60 && yb < cfg.spawnY - 60) continue;
          if (ya > cfg.viewH + 60 && yb > cfg.viewH + 60) break;
          if (Math.abs(ya - yb) < (A.len + B.len) / 2 + 10) {
            const la = lanesAt(A, d), lb = lanesAt(B, d);
            if (la.some(l => lb.includes(l))) return true;
          }
        }
      }
      return false;
    }

    function vehicle(kind, lane, arriveD, change) {
      const V = cfg.vehicles[kind];
      const o = { kind, lane, arriveD, w: V.w, len: V.len, rel: V.rel, tint: Math.floor(rng() * 8) };
      if (change) o.change = change;
      o.spawnD = arriveD - (PY - cfg.spawnY + o.len / 2) / o.rel;
      return o;
    }
    function pickup(kind, lane, arriveD, power) {
      const o = { kind, lane, arriveD, pickup: true, power, w: 24, len: 24, rel: 1 };
      o.spawnD = arriveD - (PY - cfg.spawnY) / o.rel;
      return o;
    }

    function pickKind(D, lanesBlocked) {
      const w = { car: 5, taxi: 2, van: 1.5, slow: 1, works: 1.2, cones: 1.2, truck: 1.4, bus: 1 };
      const ks = D.kinds.filter(k => w[k]);
      let tot = 0; for (const k of ks) tot += w[k];
      let v = rng() * tot;
      for (const k of ks) { v -= w[k]; if (v <= 0) return k; }
      return 'car';
    }

    // One formation of traffic, built row by row: every row is kept only if the whole formation
    // so far is still passable from every lane (and no two vehicles overlap on screen)
    function genFormation(d0, m) {
      const D = diff(m.ride);
      const V = D.cruise, swMs = m.rain ? cfg.rainSwitchMs : cfg.switchMs;
      const dense = m.dense ? 0.8 : 1;
      const jam = rng() < D.jam * (m.dense ? 2 : 1);
      const rows = jam ? 4 + Math.floor(rng() * 3) : D.rows[0] + Math.floor(rng() * (D.rows[1] - D.rows[0] + 1));
      let objs = [], res = null, end = d0;
      let at = d0 + V * (0.85 + rng() * 0.2);
      let openLane = Math.floor(rng() * 3);
      for (let r = 0; r < rows; r++) {
        let accepted = false;
        for (let attempt = 0; attempt < 6 && !accepted; attempt++) {
          const row = [];
          let lanes, ol = openLane;
          if (jam) {
            // dense traffic: one open lane that drifts at most one lane per row
            ol = clamp(openLane + (rng() < 0.6 ? (rng() < 0.5 ? -1 : 1) : 0), 0, 2);
            lanes = [0, 1, 2].filter(l => l !== ol);
          } else {
            const two = rng() < Math.min(0.8, D.twoLane + (m.dense ? 0.15 : 0)) && attempt < 4;
            const order = [0, 1, 2].sort(() => rng() - 0.5);
            lanes = order.slice(0, two ? 2 : 1);
          }
          for (const l of lanes) {
            const kind = jam ? pick(['car', 'car', 'taxi', 'van']) : pickKind(D);
            let change = null;
            if (!jam && lanes.length === 1 && rng() < D.change && (kind === 'car' || kind === 'taxi' || kind === 'van')) {
              const to = l === 0 ? 1 : l === 2 ? 1 : (rng() < 0.5 ? 0 : 2);
              change = { to, atY: R(130, 260), moveY: cfg.vehicles[kind].rel * V * 0.42, signalY: 200 };
            }
            row.push(vehicle(kind, l, at + (jam ? 0 : R(-12, 12)), change));
          }
          const cand = objs.concat(row);
          if (overlaps(cand)) { s.stats.ovl = (s.stats.ovl || 0) + 1; continue; }
          const e = Math.max(...cand.map(o => o.arriveD + blockHalfD(o)));
          const v = validate(cand, d0, e + 40, V, swMs, true);
          if (!v.ok) { s.stats.inval = (s.stats.inval || 0) + 1; continue; }
          objs = cand; res = v; end = e; openLane = ol; accepted = true;
        }
        if (!accepted) break;
        at += jam ? R(0.5, 0.62) * V : R(D.rowGap[0], D.rowGap[1]) * dense;
      }
      if (!objs.length) {
        // Always-fair fallback: a single car with plenty of room
        s.stats.fallback++;
        const o = vehicle('car', Math.floor(rng() * 3), d0 + V);
        return { objs: [o], end: o.arriveD + blockHalfD(o), jam: false };
      }
      s.stats.forms++;
      addCoins(objs, res, m);
      return { objs, end, jam };
    }

    // Coins follow a lane the validator proved safe, so they double as a hint
    function addCoins(objs, res, m) {
      if (!res.path) return;
      const n = res.N, step = res.step;
      const runs = 1 + (rng() < 0.5 ? 1 : 0);
      let from = 0;
      for (let k = 0; k < runs; k++) {
        if (from >= n - 10) break;
        let i = from + Math.floor(rng() * Math.max(1, (n - from) * 0.5)), placed = 0;
        let lastLane = -1;
        for (; i < n && placed < 7; i += 5) {
          const l = res.path[i];
          if (l < 0) break;
          if (lastLane >= 0 && l !== lastLane) { lastLane = l; continue; }
          lastLane = l;
          objs.push(pickup('coin', l, res.d0 + i * step));
          placed++;
        }
        from = i + 12;
      }
      // A power-up sits on the safe line too
      if (m.ride >= cfg.powers.fromRide && s.powerCD <= 0 && rng() < cfg.powers.chance) {
        const i = Math.floor(n * (0.3 + rng() * 0.4));
        const l = res.path[i];
        if (l >= 0) {
          let kinds = cfg.powers.kinds.slice();
          if (s.health >= cfg.health) kinds = kinds.filter(k => k !== 'repair');
          if (s.health <= 1 && rng() < 0.5) kinds = ['repair'];
          const kind = pick(kinds);
          objs.push(pickup('power', l, res.d0 + i * step, kind));
          s.powerCD = cfg.powers.cooldown;
        }
      }
    }

    function coinLine(d0, d1, lane) {
      const out = [];
      for (let d = d0; d < d1; d += 46) out.push(pickup('coin', lane, d));
      return out;
    }
    function roadClosed(d0, m) {
      // A long lane closure announced by a sign, then light traffic in the open lanes
      const D = diff(m.ride);
      const closed = Math.floor(rng() * 3);
      const objs = [];
      const len = 1200, a0 = d0 + D.cruise * 1.1;
      objs.push(Object.assign(vehicle('works', closed, a0), { sign: true }));
      for (let d = a0 + 90; d < a0 + len; d += 64) objs.push(vehicle('cones', closed, d));
      const others = [0, 1, 2].filter(l => l !== closed);
      for (let d = a0 + D.cruise * 0.9; d < a0 + len - 100; d += D.cruise * R(1.1, 1.5)) objs.push(vehicle(pick(['car', 'taxi', 'van']), pick(others), d));
      const end = Math.max(...objs.map(o => o.arriveD + blockHalfD(o)));
      if (!overlaps(objs) && validate(objs, d0, end + 40, D.cruise, m.rain ? cfg.rainSwitchMs : cfg.switchMs).ok) return { objs, end };
      return null;
    }

    // Keep the road planned well ahead of the player
    const LOOKAHEAD = 2600;
    function plan() {
      while (s.planD < s.d + LOOKAHEAD) {
        ensureMissions(s.planD + 1);
        const m = missionAt(s.planD + 1);
        const D = diff(m.ride);
        // drop-off zones stay clear: nothing within 300 before and 340 after the destination
        if (s.planD > m.endD - 600) {
          s.planD = m.endD + 340;
          continue;
        }
        if (m.event === 'clearHighway' && s.planD < m.startD + 2200) {
          // a short breather full of coins
          const lane = Math.floor(rng() * 3);
          queue(coinLine(s.planD + 120, s.planD + 700, lane).concat(coinLine(s.planD + 900, s.planD + 1500, (lane + 1 + Math.floor(rng() * 2)) % 3)));
          s.planD = m.startD + 2200;
          continue;
        }
        if (s.planD < s.clearUntil) { s.planD = s.clearUntil; continue; }
        let f = null;
        if (m.event === 'roadClosed' && !m.closedDone && s.planD > m.startD + 300) { f = roadClosed(s.planD, m); m.closedDone = true; }
        if (!f) f = genFormation(s.planD, m);
        if (f.end > m.endD - 300) {
          // would run into the drop-off: keep only what fits, the validator already cleared it
          f.objs = f.objs.filter(o => o.arriveD + (o.pickup ? 0 : blockHalfD(o)) < m.endD - 300);
          if (!validate(f.objs, s.planD, m.endD - 300, D.cruise, cfg.rainSwitchMs).ok) f.objs = [];
          queue(f.objs, 'trim@' + Math.round(s.planD));
          s.planD = m.endD + 340;
          continue;
        }
        queue(f.objs, (f.jam ? 'jam' : 'form') + '@' + Math.round(s.planD) + '-' + Math.round(f.end));
        s.powerCD -= f.end - s.planD;
        s.planD = f.end + D.formGap * (m.dense ? 0.8 : 1);
      }
    }
    let formN = 0;
    function queue(objs, tag) {
      formN++;
      for (const o of objs) { o.id = s.nextId++; o.form = formN; o.tag = tag || ''; s.pending.push(o); }
      s.pending.sort((a, b) => a.spawnD - b.spawnD);
    }

    /* ---------- player ---------- */
    function steer(dir) {
      if (s.over) return false;
      const to = s.lane + dir;
      if (to < 0 || to > 2) { emit({ type: 'edge', dir }); return false; }
      // near-miss candidates: obstacles just ahead in the lane being left
      for (const o of s.objects) {
        if (o.pickup || o.hit || o.passed) continue;
        if (!lanesAt(o, s.d).includes(s.lane)) continue;
        const gapY = (PY - PL / 2) - (o.y + o.len / 2);
        if (gapY > -8 && gapY < cfg.nearMiss.gap) o.near = true;
      }
      s.xFrom = s.x;
      s.lane = to;
      s.sw = 0;
      const m = s.mission;
      s.swDur = (m && m.rain ? cfg.rainSwitchMs : cfg.switchMs);
      emit({ type: 'steer', dir, lane: to });
      return true;
    }
    function boost() {
      if (s.over || s.boost.left > 0 || s.boost.charges <= 0) return false;
      s.boost.charges--;
      s.boost.left = cfg.boost.ms;
      emit({ type: 'boost' });
      return true;
    }
    function addCombo(n) {
      s.combo += n;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      let m = 1;
      for (const t of cfg.combo.tiers) if (s.combo >= t.at) m = t.mult;
      if (m > s.mult) emit({ type: 'comboUp', mult: m });
      s.mult = m;
    }

    function emit(e) { s.events.push(e); }

    /* ---------- the loop ---------- */
    function update(dtIn) {
      if (s.over) return;
      const dt = clamp(dtIn, 0, 50);
      s.t += dt;

      // speed: cruise for this ride, dented by collisions, lifted by boost
      const m = s.mission;
      if (s.recover < 1) s.recover = Math.min(1, s.recover + (1 - cfg.hitSlowMult) * dt / cfg.hitRecoverMs);
      let bf = 1;
      if (s.boost.left > 0) {
        s.boost.left -= dt;
        bf = cfg.boost.mult;
        if (s.boost.left <= 0) { s.boost.left = 0; emit({ type: 'boostEnd' }); }
      }
      const target = s.cruise * s.recover * bf;
      s.V += (target - s.V) * Math.min(1, dt / 180);
      s.d += s.V * dt / 1000;

      // lane change easing
      if (s.sw < 1) {
        s.sw = Math.min(1, s.sw + dt / s.swDur);
        s.x = s.xFrom + (laneX(s.lane) - s.xFrom) * easeOut(s.sw);
      } else s.x = laneX(s.lane);

      if (s.invuln > 0) s.invuln -= dt;
      if (s.magnet > 0) { s.magnet -= dt; if (s.magnet <= 0) emit({ type: 'powerEnd', kind: 'magnet' }); }

      // mission flow
      ensureMissions(s.d + 1);
      if (!s.mission) startMission(s.missions[0]);
      const cur = s.mission;
      if (s.d >= cur.endD) completeMission(cur);
      if (s.over) return;
      const mm = s.mission;
      mm.left -= dt;
      const sec = Math.ceil(mm.left / 1000);
      if (sec !== mm.lastSec) { mm.lastSec = sec; if (sec <= 5 && sec > 0) emit({ type: 'tick', sec }); }
      if (mm.left <= 0) { mm.left = 0; return end('timer'); }

      plan();
      // spawn
      while (s.pending.length && s.pending[0].spawnD <= s.d) {
        const o = s.pending.shift();
        s.objects.push(o);
      }
      // move, collide, collect
      const px = s.x, pTop = PY - PL / 2, pBot = PY + PL / 2;
      const ix = cfg.hitInset.x, iy = cfg.hitInset.y;
      for (const o of s.objects) {
        if (o.gone) continue;
        if (o.mag) {
          // magnetised coin flies to the car
          const k = Math.min(1, dt / 90);
          o.x += (px - o.x) * k; o.y += (PY - 10 - o.y) * k;
          if (Math.abs(o.x - px) < 14 && Math.abs(o.y - PY + 10) < 18) collect(o);
          continue;
        }
        o.y = yAt(o, s.d);
        o.x = o.pickup ? laneX(o.lane) : objLaneX(o);
        if (o.change && !o.signalled && o.y > o.change.atY - o.change.signalY) { o.signalled = true; emit({ type: 'signal', id: o.id }); }
        if (o.pickup) {
          if (s.magnet > 0 && o.kind === 'coin' && Math.abs(o.y - PY) < 170 && Math.abs(o.x - px) < 170 && o.y < PY + 20) { o.mag = true; continue; }
          if (Math.abs(o.y - PY) < (PL / 2 + 12) && Math.abs(o.x - px) < (PW / 2 + 12)) collect(o);
          if (o.y > cfg.viewH + 60) o.gone = true;
          continue;
        }
        if (!o.hit && !o.passed) {
          const dx = Math.abs(o.x - px), dy = Math.abs(o.y - PY);
          if (dx < (o.w + PW) / 2 - ix && dy < (o.len + PL) / 2 - iy) collide(o);
          else if (o.y - o.len / 2 > pBot) {
            o.passed = true;
            addCombo(1);
            if (o.near) {
              s.nearMisses++; if (s.mission) s.mission.near++;
              const pts = cfg.nearMiss.points * s.mult;
              s.score += pts;
              addCombo(2);
              emit({ type: 'near', x: o.x, y: PY - 30, points: pts });
            }
          }
        }
        if (o.y - o.len / 2 > cfg.viewH + 80) o.gone = true;
      }
      if (s.objects.length > 60 || s.t % 1000 < dt) s.objects = s.objects.filter(o => !o.gone);
    }

    function collect(o) {
      o.gone = true;
      if (o.kind === 'coin') {
        s.coins++;
        if (s.mission) s.mission.coins++;
        const pts = cfg.coinPoints * s.mult;
        s.score += pts;
        addCombo(1);
        s.boost.coins++;
        if (s.boost.coins >= cfg.boost.coinsPerCharge) {
          s.boost.coins = 0;
          if (s.boost.charges < cfg.boost.maxCharges) { s.boost.charges++; emit({ type: 'charge' }); }
        }
        emit({ type: 'coin', x: o.x, y: o.y, points: pts });
        return;
      }
      const k = o.power;
      if (k === 'turbo') { if (s.boost.charges < cfg.boost.maxCharges) s.boost.charges++; s.boost.left = Math.max(s.boost.left, cfg.boost.ms); }
      else if (k === 'time') { if (s.mission) s.mission.left += cfg.timeBonusSec * 1000; }
      else if (k === 'repair') { s.health = Math.min(cfg.health, s.health + 1); }
      else if (k === 'magnet') s.magnet = cfg.powers.magnetMs;
      else if (k === 'shield') s.shield = true;
      else if (k === 'clear') clearRoad();
      emit({ type: 'power', kind: k, x: o.x, y: o.y });
    }
    function clearRoad() {
      // traffic ahead pulls over and the planner leaves a gap
      for (const o of s.objects) if (!o.pickup && !o.hit && o.y < PY - 150) { o.gone = true; emit({ type: 'poof', x: o.x, y: o.y, kind: o.kind }); }
      s.pending = s.pending.filter(o => o.pickup || o.arriveD > s.d + cfg.powers.clearDist);
      s.clearUntil = Math.max(s.clearUntil, s.d + cfg.powers.clearDist);
      s.planD = Math.max(s.planD, s.clearUntil);
    }

    function collide(o) {
      o.hit = true;
      if (s.boost.left > 0) { emit({ type: 'bump', x: o.x, y: o.y, kind: o.kind }); o.knock = (o.x >= s.x ? 1 : -1); return; }
      if (s.invuln > 0) return;
      if (s.shield) { s.shield = false; s.invuln = 600; o.knock = (o.x >= s.x ? 1 : -1); emit({ type: 'shield', x: o.x, y: o.y }); return; }
      s.health--;
      s.hits++;
      s.invuln = cfg.invulnMs;
      s.recover = cfg.hitSlowMult;
      if (s.mission) s.mission.hits++;
      const lost = s.combo;
      s.combo = 0; s.mult = 1;
      emit({ type: 'hit', x: (o.x + s.x) / 2, y: PY - PL / 2, health: s.health, lost, kind: o.kind });
      if (s.health <= 0) end('crash');
    }

    function startMission(m) {
      s.mission = m;
      s.ride = m.ride;
      s.cruise = diff(m.ride).cruise;
      emit({ type: 'mission', mission: m });
      if (m.event) emit({ type: 'event', kind: m.event });
    }

    function completeMission(m) {
      const F = cfg.fares;
      const ratio = clamp(m.left / m.time, 0, 1);
      let stars = 5 - Math.min(3, m.hits) - (ratio < 0.15 ? 1 : 0);
      if (m.type === 'business' && m.hits) stars -= 1;
      let objectiveMet = null;
      if (m.objective) {
        const o = m.objective;
        objectiveMet = o.kind === 'coins' ? m.coins >= o.target : o.kind === 'near' ? m.near >= o.target
          : o.kind === 'noHit' ? m.hits === 0 : (m.hits === 0 && ratio >= 0.35);
        if (o.kind === 'vip' && !objectiveMet) stars -= 1;
      }
      stars = clamp(stars, 1, 5);
      s.starsSum += stars; s.starsN++;
      s.rating = (5 * 2 + s.starsSum) / (2 + s.starsN);
      const base = m.fareBase * (1 + F.perRide * Math.min(m.ride - 1, F.perRideCap));
      const perfect = m.hits === 0;
      const parts = { base: Math.round(base) };
      if (perfect) parts.perfect = Math.round(base * F.perfect);
      parts.early = Math.round(base * F.early * ratio);
      const tipK = clamp((s.rating - 3) / 2, 0, 1) * (stars >= 4 ? 1 : 0);
      if (tipK > 0) parts.tip = Math.round(base * F.tip * tipK);
      if (objectiveMet) parts.objective = Math.round(base * F.objective);
      let total = 0; for (const k in parts) total += parts[k];
      if (m.night && m.event === 'midnight') { parts.night = Math.round(total * (F.night - 1)); total += parts.night; }
      s.fare += total;
      s.rides++;
      if (perfect) s.perfect++;
      if (m.type === 'airport' && perfect) s.airportClean = true;
      const pts = total * cfg.points.perDollar + cfg.points.ride + cfg.points.streak * s.rides;
      s.score += pts;
      let healed = false;
      const milestone = cfg.streakMilestones[s.rides] || null;
      if (s.health < cfg.health && (s.rides % cfg.healEvery === 0 || (perfect && s.rides - s.lastHealRide >= cfg.perfectHealGap && s.rides >= 2))) {
        s.health++; healed = true; s.lastHealRide = s.rides;
      }
      emit({ type: 'dropoff', mission: m, fare: total, parts, stars, ratio, perfect, objectiveMet, points: pts, rides: s.rides, milestone, healed, rating: s.rating });
      s.missions.shift();
      s.mission = null;
      ensureMissions(s.d + 1);
      startMission(s.missions[0]);
    }

    function end(cause) {
      s.over = true;
      s.cause = cause;
      emit({ type: 'over', cause });
    }

    function drain() { const e = s.events; s.events = []; return e; }

    function results() {
      return {
        score: Math.round(s.score), fare: Math.round(s.fare), rides: s.rides, streak: s.rides,
        km: s.d / cfg.unitsPerKm, perfect: s.perfect, nearMisses: s.nearMisses, coins: s.coins,
        rating: s.rating, hits: s.hits, cause: s.cause, maxCombo: s.maxCombo, airportClean: s.airportClean,
        rank: rankFor(cfg, s.score).title, seconds: Math.round(s.t / 1000), lastType: s.mission ? s.mission.type : null
      };
    }

    // Upcoming blocks for a bot: which lanes are blocked at each distance step ahead
    function lookahead(horizon, knownSince, knows) {
      const step = cfg.validate.step, N = Math.ceil(horizon / step) + 1;
      const blocked = new Uint8Array(N * 3);
      const pool = s.objects.concat(s.pending);
      for (const o of pool) {
        if (o.pickup || o.hit || o.gone || o.passed) continue;
        if (knownSince != null && o.spawnD > s.d - knownSince) continue;
        if (knows && !knows(o)) continue;
        const h = blockHalfD(o);
        if (o.arriveD + h < s.d || o.arriveD - h > s.d + horizon) continue;
        const a = Math.max(0, Math.floor((o.arriveD - h - s.d) / step)), b = Math.min(N - 1, Math.ceil((o.arriveD + h - s.d) / step));
        for (let i = a; i <= b; i++) for (const l of lanesAt(o, s.d + i * step)) blocked[i * 3 + l] = 1;
      }
      return { blocked, N, step };
    }

    // Which scenery belongs at distance d (the UI paints the roadside from this)
    function themeAt(d) {
      for (const m of s.missions) if (d < m.endD) {
        let t = m.themes[0].theme;
        for (const x of m.themes) if (d >= x.at) t = x.theme;
        return { theme: t, night: m.night, rain: m.rain, mission: m };
      }
      const m = s.missions[s.missions.length - 1];
      return { theme: m.theme, night: m.night, rain: m.rain, mission: m };
    }

    ensureMissions(1);
    startMission(s.missions[0]);
    plan();

    return { state: s, update, steer, boost, drain, results, lookahead, laneX, themeAt };
  }

  function rankFor(cfg, score) {
    let r = cfg.ranks[0];
    for (const x of cfg.ranks) if (score >= x.min) r = x;
    return r;
  }

  // Game-over lines that depend on how the run actually went
  function messageFor(cfg, R, ctx) {
    if (R.rides === 0 && R.cause === 'crash') return 'Your car would like to discuss annual leave.';
    if (R.rides === 0) return 'Every legend starts with one ride. Go again.';
    if (ctx.isBest && ctx.plays > 0) return 'Rush hour has officially met its match.';
    if (R.rating >= 4.9 && R.rides >= 4) return 'Five stars. No complaints. A miracle.';
    if (R.airportClean && R.lastType === 'airport') return 'You have unlocked the impossible: a happy airport passenger.';
    if (R.rides >= 12) return 'The city never sleeps. Apparently, neither do you.';
    if (R.nearMisses >= 15) return 'Somewhere, a navigation app is impressed.';
    if (R.hits >= 3 && R.rides >= 3) return 'Your passengers appreciate the commitment.';
    if (R.rating >= 4.5) return 'Your passenger has requested you again.';
    return 'Your passengers made it. Mostly in one piece.';
  }
  function causeText(R) {
    if (R.cause === 'timer') {
      if (R.lastType === 'airport') return 'Your airport passenger missed their flight window.';
      return 'Your last passenger missed their arrival window.';
    }
    if (R.rides >= 6) return 'Rush hour finally caught up with you.';
    return 'Your car needs a well-deserved break.';
  }

  /* ---------- autopilot: plays the demo on the welcome screen and the simulated players ---------- */
  // profile: { rt: reaction ms, miss: chance to not react to a plan change, boostAt: timer ratio }
  function autopilot(game, cfg, profile, rng) {
    rng = rng || Math.random;
    const s = game.state;
    let wait = 0, plannedDir = 0, cooldown = 0, dbg = null;
    // Furthest distance index reachable from (i, lane) with a cooldown, over a blocked grid
    function reachFrom(L, i0, l0, c0, ds, gap) {
      const { blocked, N } = L, G = gap + 1;
      const free = (i, l) => i >= N || !blocked[i * 3 + l];
      if (!free(i0, l0)) return -1;
      const seen = new Uint8Array((N + ds + 2) * 3 * G);
      const stack = [[i0, l0, c0]];
      let best = i0;
      while (stack.length) {
        const [i, l, c] = stack.pop();
        if (i > best) best = i;
        if (i >= N - 1) return N;
        if (free(i + 1, l)) { const k = ((i + 1) * 3 + l) * G + Math.max(0, c - 1); if (!seen[k]) { seen[k] = 1; stack.push([i + 1, l, Math.max(0, c - 1)]); } }
        if (c === 0) for (const nl of [l - 1, l + 1]) {
          if (nl < 0 || nl > 2) continue;
          let ok = true;
          for (let q = 1; q <= ds && ok; q++) if (!free(i + q, l) || !free(i + q, nl)) ok = false;
          if (!ok) continue;
          const ni = Math.min(N - 1, i + ds), k = (ni * 3 + nl) * G + gap;
          if (!seen[k]) { seen[k] = 1; stack.push([ni, nl, gap]); }
        }
      }
      return best;
    }
    // Humans sometimes notice a car late: it only registers once it is `lateY` from the bottom
    const notice = new Map();
    function knows(o) {
      if (!profile.lapse) return true;
      let y = notice.get(o.id);
      if (y === undefined) { y = rng() < profile.lapse ? cfg.playerY - (profile.lateY || 230) * (0.7 + rng() * 0.6) : -1e9; notice.set(o.id, y); }
      if (y === -1e9) return true;
      const oy = o.y != null ? o.y : -1e9;
      return oy >= y;
    }
    function decide() {
      const known = profile.rt ? s.V * profile.rt / 1000 : null;
      const L = game.lookahead(1400, known, knows);
      const step = L.step;
      const ds = Math.max(1, Math.ceil(s.V * cfg.switchMs / 1000 / step)) + 1;
      const gap = Math.max(ds, Math.ceil(s.V * 220 / 1000 / step));
      const free = (i, l) => i >= L.N || !L.blocked[i * 3 + l];
      const cur = s.lane;
      // "stay" = don't move this instant (moving later is still allowed)
      const stay = free(1, cur) ? reachFrom(L, 1, cur, 0, ds, gap) : -1;
      let straight = 0;
      while (straight < L.N && free(straight, cur)) straight++;
      const soon = straight < ds * 3 + gap;   // trouble ahead in this lane: act now, not at the last moment
      let dir = 0, bestV = stay;
      for (const nl of [cur - 1, cur + 1]) {
        if (nl < 0 || nl > 2) continue;
        let ok = true;
        for (let q = 0; q <= ds && ok; q++) if (!free(q, cur) || !free(q, nl)) ok = false;
        if (!ok) continue;
        const v = reachFrom(L, ds, nl, gap, ds, gap);
        // never trade a good plan for a worse one; with trouble close ahead, a tie means move now
        if (v > bestV + (soon ? 0 : 2) || (soon && v >= bestV && v >= L.N && (dir === 0 || rng() < 0.5))) { bestV = v; dir = nl - cur; }
      }
      dbg = { d: Math.round(s.d), cur, stay, straight, soon, dir, N: L.N, ds, gap };
      // coins: drift toward a nearby coin when that lane is just as safe
      if (dir === 0 && stay >= L.N && profile.coins) {
        const c = s.objects.find(o => o.kind === 'coin' && !o.gone && o.y < cfg.playerY - 70 && o.y > cfg.playerY - 240);
        if (c && Math.abs(c.lane - cur) === 1) {
          let ok = true;
          for (let q = 0; q <= ds && ok; q++) if (!free(q, cur) || !free(q, c.lane)) ok = false;
          if (ok && reachFrom(L, ds, c.lane, gap, ds, gap) >= L.N) dir = c.lane - cur;
        }
      }
      return dir;
    }
    return {
      get debug() { return dbg; },
      update(dt) {
        if (s.over) return;
        if (cooldown > 0) cooldown -= dt;
        if (wait > 0) { wait -= dt; if (wait <= 0 && plannedDir) { game.steer(plannedDir); plannedDir = 0; cooldown = cfg.switchMs + (profile.gap || 60); } return; }
        if (cooldown > 0 || s.sw < 1) return;
        const dir = decide();
        if (dir) {
          if (profile.miss && rng() < profile.miss) { wait = profile.rt || 0; plannedDir = 0; return; }
          if (profile.rt) { wait = profile.rt * (0.7 + rng() * 0.6) * 0.4; plannedDir = dir; }
          else { game.steer(dir); cooldown = cfg.switchMs; }
        }
        const m = s.mission;
        if (m && s.boost.charges > 0 && s.boost.left <= 0) {
          const need = (m.endD - s.d) / s.cruise * 1000;
          if (m.left < need * (profile.boostAt || 1.15) || s.boost.charges >= cfg.boost.maxCharges) game.boost();
        }
      }
    };
  }

  const api = { createGame, rankFor, messageFor, causeText, autopilot, TYPE_LABEL };
  root.TrafficEscapeEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
