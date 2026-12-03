/* Waiter Rush — game engine.
   Pure logic: no DOM, no canvas, no audio. The UI calls update(dt) every frame, tap(target)
   when the player taps a table, the kitchen pass or the door, then drains state.events for
   feedback. Deterministic for a given rng, so tools/simulate.js can balance the shift.

   Each table runs one small state machine:
     closed → free → seating → seated → order → food → eating → bill (or qrpay) → leaving → dirty → free
   with optional requests while eating. Every transition happens in exactly one place. */
(function (root) {
  'use strict';

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const NAMES = {
    regular: ['The Regulars', 'Two Friends', 'A Quiet Couple', 'Lunch Buddies'],
    impatient: ['Always Late', 'Mr. Five Minutes', 'Quick Bite Club'],
    business: ['The Quarterly Review', 'Synergy Lunch', 'Laptop Table'],
    family: ['The Big Family', 'Sunday Crew', 'Three Generations'],
    splitter: ['Separate Cheques', 'The Calculator Club', 'Split It Six Ways'],
    vip: ['A Food Critic', 'Very Important Diner', 'The Influencer'],
    birthday: ['Birthday Party', 'Surprise Party', 'Big Birthday']
  };

  function createGame(cfg, rng, opts) {
    rng = rng || Math.random;
    opts = opts || {};
    const R = (a, b) => a + rng() * (b - a);
    const pick = a => a[Math.floor(rng() * a.length)];

    const s = {
      t: 0, over: false, cause: null,
      tables: cfg.tables.map(t => ({ id: t.id, x: t.x, y: t.y, seats: t.seats, opensAt: t.opensAt, open: false, state: 'closed', party: null, timer: 0, patience: 0, patienceMax: 0, request: null, flash: 0 })),
      queue: [], nextArrival: 2500, partyN: 0,
      kitchen: { tickets: [], counter: [], nextId: 1 },
      waiter: { x: cfg.nodes.K[0], y: cfg.nodes.K[1], node: 'K', path: [], cur: null, carry: [], dir: 1, moving: false },
      actions: [],
      tips: 0, score: 0, diners: 0, tablesDone: 0, streak: 0, bestStreak: 0, mult: 1,
      reputation: cfg.reputation.start, unhappy: 0, correct: 0, wrong: 0, qrPays: 0, qualitySum: 0, qualityN: 0,
      unlocked: {}, power: { held: null, active: null, left: 0 }, sincePower: 0,
      event: null, nextEventAt: cfg.events.from * 1000, lastEvent: null, forceTypes: [], delay: 0,
      phase: 0, autoSeat: 2, events: [], pressure: 1
    };
    const emit = e => s.events.push(e);
    const sec = () => s.t / 1000;
    const phase = () => { let p = cfg.phases[0]; for (const x of cfg.phases) if (sec() >= x.at) p = x; return p; };
    const pressure = () => Math.min(cfg.pressure.max, 1 + Math.max(0, sec() - cfg.pressure.from) / cfg.pressure.per * cfg.pressure.rate);
    const capacity = () => (s.unlocked.tray ? 2 : 1);
    const tableById = id => s.tables.find(t => t.id === id);

    /* ---------- walking ---------- */
    const adj = {};
    for (const [a, b] of cfg.edges) { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); }
    const dist = (a, b) => Math.hypot(cfg.nodes[a][0] - cfg.nodes[b][0], cfg.nodes[a][1] - cfg.nodes[b][1]);
    function route(from, to) {
      const D = { [from]: 0 }, P = {}, open = new Set(Object.keys(cfg.nodes));
      while (open.size) {
        let u = null;
        for (const n of open) if (D[n] != null && (u === null || D[n] < D[u])) u = n;
        if (u === null || u === to) break;
        open.delete(u);
        for (const v of adj[u] || []) { const nd = D[u] + dist(u, v); if (D[v] == null || nd < D[v]) { D[v] = nd; P[v] = u; } }
      }
      const path = [];
      for (let n = to; n && n !== from; n = P[n]) path.unshift(n);
      return path;
    }
    function nodeFor(target) {
      if (target.kind === 'kitchen') return 'K';
      if (target.kind === 'door') return 'D';
      return 'T' + target.id;
    }
    function routeLength(fromNode, target) {
      const p = route(fromNode, nodeFor(target));
      let L = 0, prev = fromNode;
      for (const n of p) { L += dist(prev, n); prev = n; }
      return L;
    }

    /* ---------- arrivals ---------- */
    function chooseType() {
      if (s.forceTypes.length) return s.forceTypes.shift();
      return pick(phase().types);
    }
    function makeParty(type) {
      const T = cfg.types[type];
      const P = phase();
      let size = T.size ? T.size[0] + Math.floor(rng() * (T.size[1] - T.size[0] + 1)) : 1 + Math.floor(rng() * Math.min(P.maxSize, 2)) + (P.maxSize > 2 && rng() < 0.35 ? 1 + Math.floor(rng() * 2) : 0);
      size = clamp(size, 1, 4);
      const menu = sec() >= cfg.menu.laterAt ? cfg.menu.later : cfg.menu.early;
      const n = T.dishes > 1 ? T.dishes : (size >= 3 ? 2 : 1);
      const dishes = [];
      for (let i = 0; i < n; i++) dishes.push(i === 1 && sec() >= 30 && rng() < 0.35 ? pick(cfg.menu.drinks) : pick(menu));
      return {
        id: ++s.partyN, type, size, dishes, label: pick(NAMES[type]),
        q: [], served: 0, wantsDessert: !!T.cake, look: Array.from({ length: size }, () => Math.floor(rng() * 1000)),
        doorPatience: cfg.patience.queue * T.patience * P.patience / pressure(), doorMax: cfg.patience.queue * T.patience * P.patience / pressure(),
        qrOrder: false, qrPay: false
      };
    }
    function spawn(type) {
      if (s.queue.length >= 4) return false;
      const party = makeParty(type || chooseType());
      s.queue.push(party);
      emit({ type: 'arrive', party });
      return true;
    }

    /* ---------- patience and quality ---------- */
    function startPatience(t, stage, mul) {
      const T = cfg.types[t.party.type];
      t.patienceMax = cfg.patience[stage] * T.patience * phase().patience * (mul || 1) / (stage === 'food' ? Math.sqrt(pressure()) : pressure());
      t.patience = t.patienceMax;
    }
    function quality(t) { return clamp(0.35 + 0.65 * (t.patience / Math.max(1, t.patienceMax)), 0.2, 1); }
    function sample(t) { t.party.q.push(quality(t)); }

    function bump(points, reason, where) {
      s.streak++;
      s.bestStreak = Math.max(s.bestStreak, s.streak);
      let m = 1; for (const x of cfg.streakTiers) if (s.streak >= x.at) m = x.mult;
      if (m > s.mult) emit({ type: 'multUp', mult: m });
      s.mult = m;
      const pts = Math.round(points * m);
      s.score += pts;
      const line = cfg.streakLines[s.streak];
      if (line) emit({ type: 'streak', streak: s.streak, text: line });
      emit({ type: 'points', points: pts, reason, x: where && where.x, y: where && where.y });
      checkUnlocks();
    }
    function breakStreak(reason) {
      if (s.streak >= 3) emit({ type: 'streakLost', streak: s.streak, reason });
      s.streak = 0; s.mult = 1;
    }
    function hurt(n, reason, t) {
      s.reputation = Math.max(0, s.reputation - n);
      emit({ type: 'reputation', delta: -n, reason, table: t && t.id });
      if (s.reputation <= 0 && !s.over) end('reputation');
    }
    function heal(n) { if (n > 0) { s.reputation = Math.min(cfg.reputation.start, s.reputation + n); emit({ type: 'reputation', delta: n }); } }

    /* ---------- table lifecycle ---------- */
    function seat(t, party) {
      t.party = party;
      t.state = 'seating';
      t.timer = 1.1;
      t.request = null;
      emit({ type: 'seat', table: t.id, party });
    }
    function cancelFood(t) {
      const pid = t.party.id;
      s.kitchen.tickets = s.kitchen.tickets.filter(k => k.party !== pid);
      const before = s.kitchen.counter.length;
      s.kitchen.counter = s.kitchen.counter.filter(k => k.party !== pid);
      if (s.kitchen.counter.length < before) emit({ type: 'binned', where: 'counter' });
      const carried = s.waiter.carry.length;
      s.waiter.carry = s.waiter.carry.filter(k => k.party !== pid);
      if (s.waiter.carry.length < carried) emit({ type: 'binned', where: 'tray' });
    }
    function leave(t, why) {
      const party = t.party;
      cancelFood(t);
      s.unhappy += party.size;
      breakStreak('left');
      emit({ type: 'leave', table: t.id, why, party });
      t.state = 'leaving'; t.timer = cfg.leaveWalk; t.grumpy = true;
      t.request = null;
      hurt(why === 'order' ? cfg.reputation.leaveOrder : cfg.reputation.leaveFood, why, t);
    }
    function finishTable(t, grumpy) {
      const party = t.party;
      const q = party.q.length ? party.q.reduce((a, b) => a + b, 0) / party.q.length : 0.5;
      const T = cfg.types[party.type];
      let tip = 0;
      if (!grumpy) {
        tip = T.tip * (0.4 + 1.1 * q * q) * (1 + 0.15 * (party.size - 1));
        if (T.fast && party.cycle < 40) tip *= 1.3;
        tip += T.tip * 0.04 * Math.min(40, s.streak);
        if (s.power.active === 'happy') tip *= 2;
        tip = Math.max(1, Math.round(tip));
      }
      s.tips += tip;
      s.score += tip * cfg.points.perTip;
      s.diners += party.size;
      s.tablesDone++;
      s.qualitySum += q; s.qualityN++;
      if (grumpy || q < 0.45) s.unhappy += party.size;
      if (!grumpy) heal(q >= 0.8 ? cfg.reputation.happy : q >= 0.55 ? cfg.reputation.ok : 0);
      const stars = clamp(Math.round(q * 5), 1, 5);
      emit({ type: 'tip', table: t.id, tip, stars, q, grumpy, party, x: t.x, y: t.y });
      t.state = 'leaving'; t.timer = cfg.leaveWalk; t.grumpy = grumpy;
      s.sincePower++;
      if (s.sincePower >= cfg.powers.every && !s.power.held && !s.power.active) {
        s.sincePower = 0;
        s.power.held = pick(cfg.powers.kinds);
        emit({ type: 'powerReady', kind: s.power.held });
      }
      checkUnlocks();
    }

    function tickTable(t, dt) {
      const drain = s.power.active === 'calm' ? 0.3 : 1;
      if (t.flash > 0) t.flash -= dt;
      switch (t.state) {
        case 'closed':
          if (sec() >= t.opensAt) { t.open = true; t.state = 'free'; if (t.opensAt > 0) emit({ type: 'tableOpen', table: t.id }); }
          return;
        case 'seating':
          t.timer -= dt;
          if (t.timer <= 0) { t.state = 'seated'; t.timer = R(cfg.browse[0], cfg.browse[1]); t.party.since = s.t; }
          return;
        case 'seated':
          t.timer -= dt;
          if (t.timer <= 0) {
            if (s.unlocked.qrorder && !t.party.qrOrder && rng() < cfg.qrOrderShare) {
              t.party.qrOrder = true;
              sendOrder(t);
              t.party.q.push(1);
              emit({ type: 'qrOrder', table: t.id });
            } else { t.state = 'order'; startPatience(t, 'order'); emit({ type: 'wantsOrder', table: t.id }); }
          }
          return;
        case 'order':
          t.patience -= dt * drain;
          if (t.patience <= 0) leave(t, 'order');
          return;
        case 'food':
          t.patience -= dt * drain;
          if (t.patience <= 0) leave(t, 'food');
          return;
        case 'eating':
          if (t.request) {
            t.request.patience -= dt * drain;
            if (t.request.patience <= 0) {
              const r = t.request;
              t.request = null;
              if (r.ticket) { s.kitchen.tickets = s.kitchen.tickets.filter(k => k.id !== r.ticket); s.kitchen.counter = s.kitchen.counter.filter(k => k.id !== r.ticket); s.waiter.carry = s.waiter.carry.filter(k => k.id !== r.ticket); }
              t.party.q.push(0.3);
              breakStreak('request');
              emit({ type: 'requestMissed', table: t.id, kind: r.kind });
              hurt(cfg.reputation.requestMissed, 'request', t);
            }
            return; // they wait for what they asked for
          }
          t.timer -= dt;
          if (t.party.requestAt != null && t.timer <= t.party.requestAt) { t.party.requestAt = null; makeRequest(t); return; }
          if (t.timer <= 0) wantsBill(t);
          return;
        case 'bill':
          t.patience -= dt * drain;
          if (t.patience <= 0) {
            // they pay, grudgingly, and leave no tip
            hurt(cfg.reputation.grumpyBill, 'bill', t);
            breakStreak('bill');
            finishTable(t, true);
          }
          return;
        case 'qrpay':
          t.timer -= dt;
          if (t.timer <= 0) {
            s.qrPays++;
            t.party.q.push(1);
            emit({ type: 'qrPaid', table: t.id });
            finishTable(t, false);
          }
          return;
        case 'leaving':
          t.timer -= dt;
          if (t.timer <= 0) { t.party = null; t.state = 'dirty'; t.grumpy = false; emit({ type: 'dirty', table: t.id }); }
          return;
      }
    }
    function sendOrder(t) {
      const P = phase();
      for (const kind of t.party.dishes) {
        const total = R(cfg.cook.time[0], cfg.cook.time[1]) * P.prep * (kind === 'coffee' || kind === 'juice' || kind === 'lemonade' ? 0.5 : 1);
        s.kitchen.tickets.push({ id: s.kitchen.nextId++, table: t.id, party: t.party.id, kind, left: total, total, started: false });
      }
      t.state = 'food';
      startPatience(t, 'food');
      t.party.served = 0;
    }
    function makeRequest(t) {
      const kinds = ['water', 'cutlery', 'drink'];
      if (t.party.wantsDessert) { t.party.wantsDessert = false; kinds.length = 0; kinds.push('dessert'); }
      const kind = pick(kinds);
      const T = cfg.types[t.party.type];
      const r = { kind, patience: cfg.patience.request * T.patience * phase().patience / pressure(), max: 0 };
      r.max = r.patience;
      if (kind === 'drink' || kind === 'dessert') {
        const item = kind === 'drink' ? pick(cfg.menu.drinks) : (t.party.type === 'birthday' ? 'cake' : pick(cfg.menu.desserts));
        const total = R(2.5, 4) * phase().prep;
        const id = s.kitchen.nextId++;
        s.kitchen.tickets.push({ id, table: t.id, party: t.party.id, kind: item, left: total, total, started: false, extra: true });
        r.ticket = id; r.item = item;
        r.patience += total; r.max = r.patience;
      }
      t.request = r;
      emit({ type: 'request', table: t.id, kind, item: r.item });
    }
    function wantsBill(t) {
      if (s.unlocked.qrpay && !cfg.types[t.party.type].split && rng() < cfg.qrPayShare) {
        t.state = 'qrpay'; t.timer = cfg.qrPayMs / 1000; t.party.qrPay = true;
        emit({ type: 'qrPay', table: t.id });
        return;
      }
      t.state = 'bill';
      startPatience(t, 'bill');
      emit({ type: 'wantsBill', table: t.id });
    }

    /* ---------- kitchen ---------- */
    function tickKitchen(dt) {
      const K = s.kitchen;
      let speed = 1;
      if (s.power.active === 'express') speed = 2.5;
      if (s.delay > 0) speed /= 1.6;
      let cooking = 0;
      for (const k of K.tickets) {
        if (cooking >= cfg.cook.slots + (sec() >= 60 ? 1 : 0) + (sec() >= 120 ? 1 : 0)) break;
        cooking++;
        k.started = true;
        k.left -= dt * speed;
      }
      for (let i = 0; i < K.tickets.length; i++) {
        const k = K.tickets[i];
        if (k.left <= 0 && K.counter.length < cfg.counterSlots) {
          K.tickets.splice(i, 1); i--;
          const dish = { id: k.id, table: k.table, party: k.party, kind: k.kind, extra: k.extra, age: 0 };
          K.counter.push(dish);
          emit({ type: 'dishReady', dish });
        }
      }
      for (const d of K.counter) d.age += dt;
    }

    /* ---------- the waiter ---------- */
    // What would happen if the waiter got to this target now? null = nothing to do there.
    function intent(target) {
      const W = s.waiter;
      if (target.kind === 'kitchen') {
        if (!s.kitchen.counter.length) return null;
        if (W.carry.length >= capacity()) return null;
        if (target.dish && !s.kitchen.counter.some(d => d.id === target.dish)) return null;
        return 'pickup';
      }
      if (target.kind === 'door') {
        if (!s.queue.length) return null;
        return 'seat';
      }
      const t = tableById(target.id);
      if (!t || !t.open) return null;
      switch (t.state) {
        case 'dirty': return 'clean';
        case 'order': return 'order';
        case 'bill': return 'pay';
        case 'food': return W.carry.length ? (W.carry.some(d => d.party === t.party.id) ? 'serve' : 'wrong') : null;
        case 'eating':
          if (!t.request) return null;
          if (t.request.ticket) return W.carry.some(d => d.id === t.request.ticket) ? 'serve' : (W.carry.length ? 'wrong' : null);
          return 'request';
      }
      return null;
    }
    function sameTarget(a, b) { return a.kind === b.kind && a.id === b.id && (a.dish || 0) === (b.dish || 0); }

    function tap(target) {
      if (s.over) return { ok: false };
      // tapping something already lined up cancels it
      const qi = s.actions.findIndex(a => sameTarget(a, target));
      if (qi >= 0) {
        s.actions.splice(qi, 1);
        emit({ type: 'cancel', target });
        return { ok: true, cancelled: true };
      }
      if (s.waiter.cur && s.waiter.cur.stage === 'walk' && sameTarget(s.waiter.cur.target, target)) {
        s.waiter.cur.cancel = true;
        emit({ type: 'cancel', target });
        return { ok: true, cancelled: true };
      }
      const pending = s.actions.length + (s.waiter.cur ? 1 : 0);
      if (pending >= cfg.queueMax) { emit({ type: 'queueFull' }); return { ok: false, full: true }; }
      // an action that can't possibly mean anything yet still queues if it will by the time we get there
      // (for example: food for a table that is still being cooked), but nothing at all is refused
      const why = intent(target);
      if (!why && !plausible(target)) { emit({ type: 'nothing', target }); return { ok: false }; }
      s.actions.push(target);
      emit({ type: 'queued', target, n: s.actions.length + (s.waiter.cur ? 1 : 0) });
      return { ok: true };
    }
    // Queueing a trip that becomes useful on the way is allowed
    function plausible(target) {
      if (target.kind === 'kitchen') return s.kitchen.tickets.length > 0 || s.kitchen.counter.length > 0;
      if (target.kind === 'door') return false;
      const t = tableById(target.id);
      if (!t || !t.open) return false;
      if (t.state === 'food') return s.actions.some(a => a.kind === 'kitchen') || (s.waiter.cur && s.waiter.cur.target.kind === 'kitchen');
      if (t.state === 'eating' && t.request && t.request.ticket) return s.actions.some(a => a.kind === 'kitchen') || (s.waiter.cur && s.waiter.cur.target.kind === 'kitchen');
      return false;
    }

    function startNext() {
      const W = s.waiter;
      while (s.actions.length) {
        const target = s.actions.shift();
        if (!intent(target) && !plausible(target)) { emit({ type: 'skip', target }); continue; }
        W.cur = { target, stage: 'walk', path: route(W.node, nodeFor(target)) };
        W.moving = true;
        emit({ type: 'go', target });
        return;
      }
      W.cur = null; W.moving = false;
    }
    function actDuration(kind, t) {
      const A = cfg.act;
      let d = A[kind] || 0.3;
      if (kind === 'pay') {
        d = s.unlocked.tappay ? A.tapPay : A.pay;
        if (cfg.types[t.party.type].split) d += s.unlocked.split ? 0.25 : A.splitExtra;
      }
      if (kind === 'clean' && t && t.lastType && cfg.types[t.lastType].messy) d = A.cleanFamily;
      if (kind === 'serve') d = A.serve;
      if (s.power.active === 'speedy') d *= 0.6;
      return d;
    }
    function tickWaiter(dt) {
      const W = s.waiter;
      if (!W.cur) { if (s.actions.length) startNext(); if (!W.cur) return; }
      const C = W.cur;
      if (C.stage === 'walk') {
        let step = cfg.walk * (s.power.active === 'speedy' ? 1.6 : 1) * dt;
        while (step > 0 && C.path.length) {
          const n = C.path[0], [nx, ny] = cfg.nodes[n];
          const dx = nx - W.x, dy = ny - W.y, d = Math.hypot(dx, dy);
          if (Math.abs(dx) > 0.5) W.dir = dx > 0 ? 1 : -1;
          if (d <= step) { W.x = nx; W.y = ny; W.node = n; C.path.shift(); step -= d; if (C.cancel) { C.path.length = 0; } }
          else { W.x += dx / d * step; W.y += dy / d * step; step = 0; }
        }
        if (!C.path.length) {
          if (C.cancel) { W.cur = null; W.moving = false; return; }
          const why = intent(C.target);
          if (!why) { emit({ type: 'skip', target: C.target, arrived: true }); W.cur = null; W.moving = false; return; }
          const t = C.target.kind === 'table' ? tableById(C.target.id) : null;
          C.stage = 'act'; C.what = why; C.left = actDuration(why, t); C.total = C.left;
          W.moving = false;
          emit({ type: 'actStart', what: why, target: C.target });
        }
        return;
      }
      C.left -= dt;
      if (C.left <= 0) { perform(C.target, C.what); W.cur = null; }
    }

    function perform(target, what) {
      const W = s.waiter, P = cfg.points;
      // the world may have changed during the action
      if (intent(target) !== what) { emit({ type: 'skip', target, arrived: true }); return; }
      if (what === 'pickup') {
        const K = s.kitchen;
        const want = [];
        if (target.dish) want.push(K.counter.find(d => d.id === target.dish));
        // then the oldest dishes, as many as the tray holds
        for (const d of K.counter.slice().sort((a, b) => b.age - a.age)) if (want.length < capacity() - W.carry.length && !want.includes(d)) want.push(d);
        const got = want.filter(Boolean).slice(0, capacity() - W.carry.length);
        for (const d of got) { K.counter.splice(K.counter.indexOf(d), 1); W.carry.push(d); }
        emit({ type: 'pickup', dishes: got });
        return;
      }
      if (what === 'seat') {
        const party = s.queue[0];
        const t = bestTableFor(party);
        if (!t) { emit({ type: 'noTable' }); return; }
        s.queue.shift();
        seat(t, party);
        bump(P.seat, 'seat', t);
        return;
      }
      const t = tableById(target.id);
      if (what === 'clean') {
        t.state = 'free';
        emit({ type: 'clean', table: t.id });
        bump(P.clean, 'clean', t);
        return;
      }
      if (what === 'order') {
        sample(t);
        sendOrder(t);
        emit({ type: 'ordered', table: t.id, dishes: t.party.dishes });
        bump(P.order, 'order', t);
        return;
      }
      if (what === 'request') {
        sampleRequest(t);
        emit({ type: 'requestDone', table: t.id, kind: t.request.kind });
        t.request = null;
        bump(P.request, 'request', t);
        return;
      }
      if (what === 'serve') {
        if (t.state === 'eating') {
          const d = W.carry.find(x => x.id === t.request.ticket);
          W.carry.splice(W.carry.indexOf(d), 1);
          sampleRequest(t);
          t.request = null;
          s.correct++;
          emit({ type: 'served', table: t.id, dishes: [d] });
          bump(P.request, 'serve', t);
          return;
        }
        const mine = W.carry.filter(d => d.party === t.party.id);
        W.carry = W.carry.filter(d => d.party !== t.party.id);
        t.party.served += mine.length;
        s.correct += mine.length;
        emit({ type: 'served', table: t.id, dishes: mine, multi: mine.length > 1 });
        bump(P.serve * mine.length, 'serve', t);
        if (t.party.served >= t.party.dishes.length) {
          sample(t);
          const T = cfg.types[t.party.type];
          t.state = 'eating';
          t.timer = R(cfg.eat[0], cfg.eat[1]) * (T.eat || 1);
          t.request = null;
          const reqChance = phase().requests * (T.requests || 1) * cfg.eatingRequestChance * 2;
          t.party.requestAt = (t.party.wantsDessert || rng() < reqChance) ? t.timer * R(0.25, 0.6) : null;
          emit({ type: 'eating', table: t.id });
        }
        return;
      }
      if (what === 'wrong') {
        s.wrong++;
        t.flash = 1.2;
        t.party.q.push(0.3);
        breakStreak('wrong');
        emit({ type: 'wrong', table: t.id });
        hurt(cfg.reputation.wrongDish, 'wrong', t);
        return;
      }
      if (what === 'pay') {
        sample(t);
        t.party.cycle = (s.t - t.party.since) / 1000;
        emit({ type: 'paid', table: t.id, tap: !!s.unlocked.tappay, split: !!cfg.types[t.party.type].split });
        bump(P.pay, 'pay', t);
        t.lastType = t.party.type;
        finishTable(t, false);
      }
    }
    function sampleRequest(t) { t.party.q.push(clamp(0.35 + 0.65 * (t.request.patience / Math.max(1, t.request.max)), 0.2, 1)); }

    function bestTableFor(party) {
      const free = s.tables.filter(t => t.open && t.state === 'free' && t.seats >= party.size);
      if (!free.length) return null;
      free.sort((a, b) => a.seats - b.seats || b.y - a.y);
      return free[0];
    }

    /* ---------- events, unlocks, power-ups ---------- */
    function checkUnlocks() {
      for (const u of cfg.unlocks) {
        if (s.unlocked[u.id]) continue;
        const w = u.when;
        const ok = (w.tables == null || s.tablesDone >= w.tables) && (w.time == null || sec() >= w.time);
        const viaStreak = w.streak != null && s.bestStreak >= w.streak && s.tablesDone >= Math.floor(w.tables * 0.6);
        if (ok || viaStreak) { s.unlocked[u.id] = true; emit({ type: 'unlock', id: u.id, title: u.title, sub: u.sub }); }
      }
    }
    const EVENT_TEXT = {
      lunchRush: ['LUNCH RUSH', 'A wave of hungry diners at the door'],
      birthday: ['BIRTHDAY PARTY', 'A big table with big tips. Cake later'],
      kitchenDelay: ['KITCHEN DELAY', 'The chef dropped a tray. Dishes take longer'],
      billRush: ['EVERYONE WANTS THE BILL', 'All at once. Classic'],
      influencer: ['INFLUENCER VISIT', 'A VIP table with high expectations'],
      familySunday: ['FAMILY SUNDAY', 'Big tables and lots of requests'],
      inspection: ['SURPRISE INSPECTION', 'Keep tables clean for 20 seconds']
    };
    function startEvent() {
      const kinds = Object.keys(EVENT_TEXT).filter(k => k !== s.lastEvent);
      const k = pick(kinds);
      s.lastEvent = k;
      s.event = { kind: k, left: 20000, total: 20000, title: EVENT_TEXT[k][0], sub: EVENT_TEXT[k][1], clean: true };
      emit({ type: 'event', kind: k, title: EVENT_TEXT[k][0], sub: EVENT_TEXT[k][1] });
      if (k === 'lunchRush') { s.forceTypes.push('regular', 'impatient', 'business'); s.nextArrival = Math.min(s.nextArrival, 800); s.rush = 3; }
      if (k === 'birthday') s.forceTypes.unshift('birthday');
      if (k === 'influencer') s.forceTypes.unshift('vip');
      if (k === 'familySunday') s.forceTypes.push('family', 'family');
      if (k === 'kitchenDelay') s.delay = 20000;
      if (k === 'billRush') for (const t of s.tables) if (t.state === 'eating' && !t.request) t.timer = Math.min(t.timer, R(0.3, 1.5));
      if (k === 'birthday' || k === 'influencer') s.nextArrival = Math.min(s.nextArrival, 1000);
    }
    function endEvent() {
      const e = s.event;
      if (e.kind === 'inspection') {
        const ok = e.clean && !s.tables.some(t => t.state === 'dirty');
        if (ok) { s.tips += 30; s.score += 30 * cfg.points.perTip; heal(6); }
        emit({ type: 'inspection', passed: ok });
      }
      emit({ type: 'eventEnd', kind: e.kind });
      s.event = null;
      s.nextEventAt = s.t + R(cfg.events.gap[0], cfg.events.gap[1]) * 1000;
    }
    function activatePower() {
      if (!s.power.held || s.power.active || s.over) return false;
      s.power.active = s.power.held; s.power.held = null;
      s.power.left = s.power.total = cfg.powers.ms[s.power.active];
      emit({ type: 'power', kind: s.power.active });
      return true;
    }

    /* ---------- the loop ---------- */
    function update(dtMs) {
      if (s.over) return;
      const ms = clamp(dtMs, 0, 60), dt = ms / 1000;
      s.t += ms;
      s.pressure = pressure();
      const P = phase();
      const pi = cfg.phases.indexOf(P);
      if (pi !== s.phase) { s.phase = pi; emit({ type: 'phase', name: P.name, index: pi }); }

      // arrivals: never more than the restaurant can realistically take
      s.nextArrival -= ms;
      if (s.nextArrival <= 0) {
        const open = s.tables.filter(t => t.open).length;
        const busy = s.tables.filter(t => t.open && t.state !== 'free' && t.state !== 'dirty').length;
        if (s.queue.length < 3 && busy + s.queue.length < open + 2) spawn();
        let gap = R(P.arrive[0], P.arrive[1]) * 1000 / Math.sqrt(pressure());
        if (s.rush > 0) { s.rush--; gap = R(2000, 3000); }
        s.nextArrival = gap;
      }
      // the door queue: early guests are seated by the host
      for (let i = 0; i < s.queue.length; i++) {
        const g = s.queue[i];
        g.doorPatience -= dt * (s.power.active === 'calm' ? 0.3 : 1);
        if (g.doorPatience <= 0) {
          s.queue.splice(i, 1); i--;
          s.unhappy += g.size;
          breakStreak('door');
          emit({ type: 'leaveDoor', party: g });
          hurt(cfg.reputation.leaveQueue, 'door');
          if (s.over) return;
        }
      }
      if (s.autoSeat > 0 && s.queue.length) {
        const t = bestTableFor(s.queue[0]);
        if (t) { s.autoSeat--; seat(t, s.queue.shift()); emit({ type: 'hostSeat', table: t.id }); }
      }

      for (const t of s.tables) { tickTable(t, dt); if (s.over) return; }
      tickKitchen(dt);
      tickWaiter(dt);

      if (s.power.active) { s.power.left -= ms; if (s.power.left <= 0) { emit({ type: 'powerEnd', kind: s.power.active }); s.power.active = null; } }
      if (s.delay > 0) s.delay -= ms;
      if (s.event) {
        s.event.left -= ms;
        if (s.event.kind === 'inspection' && s.tables.some(t => t.state === 'dirty' && t.dirtySince != null && s.t - t.dirtySince > 6000)) s.event.clean = false;
        if (s.event.left <= 0) endEvent();
      } else if (!opts.noEvents && s.t >= s.nextEventAt) startEvent();
      for (const t of s.tables) { if (t.state === 'dirty') { if (t.dirtySince == null) t.dirtySince = s.t; } else t.dirtySince = null; }
    }

    function endShift() { if (!s.over) end('ended'); }
    function end(cause) { s.over = true; s.cause = cause; s.actions = []; emit({ type: 'over', cause }); }
    function drain() { const e = s.events; s.events = []; return e; }
    function results() {
      return {
        score: Math.round(s.score), tips: s.tips, diners: s.diners, tables: s.tablesDone, seconds: Math.round(s.t / 1000),
        bestStreak: s.bestStreak, unhappy: s.unhappy, correct: s.correct, wrong: s.wrong, qrPays: s.qrPays,
        rating: s.qualityN ? Math.round(s.qualitySum / s.qualityN * 50) / 10 : 0, cause: s.cause, reputation: Math.round(s.reputation),
        rank: rankFor(cfg, s.score).title
      };
    }

    return { state: s, pressure, update, tap, drain, results, activatePower, endShift, intent, plausible, routeLength, capacity, phase };
  }

  function rankFor(cfg, score) { let r = cfg.ranks[0]; for (const x of cfg.ranks) if (score >= x.min) r = x; return r; }

  // End-of-shift lines that depend on what actually happened
  function messageFor(R, ctx) {
    if (R.cause === 'ended') {
      if (R.tables >= 25) return 'You have earned a well-deserved staff meal.';
      if (R.qrPays >= 6) return 'QR payments saved your shift.';
      return 'Shift over. Your feet would like a word.';
    }
    if (ctx.isBest && ctx.plays > 0) return 'Congratulations. You are now working the weekend shift.';
    if (R.tables === 0) return 'The diners are still waiting. So is the menu.';
    if (ctx.billRush) return 'Everyone wanted the bill at the same time. Classic.';
    if (ctx.birthday && R.tables >= 6) return 'You survived the birthday table.';
    if (R.rating >= 4.5 && R.tables >= 10) return 'That restaurant deserves another five-star review.';
    if (R.qrPays >= 6) return 'QR payments saved your shift.';
    if (R.seconds >= 240) return 'Your tips are looking better than your work-life balance.';
    if (R.wrong >= 3) return 'Somewhere, a chef is quietly re-plating your mistakes.';
    if (R.tables >= 15) return 'Somewhere, a chef is proud of you.';
    if (R.rating >= 4) return 'Your customers would like to request you again.';
    return 'The restaurant manager has entered the chat.';
  }
  function causeText(R) {
    if (R.cause === 'ended') return 'You ended your shift on your own terms.';
    if (R.unhappy >= R.diners) return 'Too many diners walked out hungry. The reputation meter gave up.';
    return 'The reputation meter hit zero. The manager is closing early.';
  }

  /* ---------- autopilot: the welcome demo and simulated waiters ---------- */
  // profile: { think: ms between decisions, sloppy: chance of a poor choice, plan: queue one extra action }
  function autopilot(game, cfg, profile, rng) {
    rng = rng || Math.random;
    const s = game.state;
    let wait = 0;
    function candidates() {
      const out = [];
      const W = s.waiter;
      const add = (target, urgency) => { if (game.intent(target)) out.push({ target, urgency }); };
      for (const t of s.tables) {
        if (!t.open) continue;
        const target = { kind: 'table', id: t.id };
        const frac = t.patienceMax ? t.patience / t.patienceMax : 1;
        if (t.state === 'food' && W.carry.some(d => d.party === t.party.id)) add(target, 9 - frac * 3);
        else if (t.state === 'eating' && t.request && t.request.ticket && W.carry.some(d => d.id === t.request.ticket)) add(target, 8);
        else if (t.state === 'order') add(target, 4 + (1 - frac) * 5);
        else if (t.state === 'bill') add(target, 3.5 + (1 - frac) * 5);
        else if (t.state === 'eating' && t.request && !t.request.ticket) add(target, 3 + (1 - t.request.patience / t.request.max) * 5);
        else if (t.state === 'dirty') add(target, s.queue.length ? 3.2 : 1.2);
      }
      if (s.kitchen.counter.length && W.carry.length < game.capacity()) add({ kind: 'kitchen' }, 3 + Math.min(4, s.kitchen.counter.length));
      if (s.queue.length && s.tables.some(t => t.open && t.state === 'free' && t.seats >= s.queue[0].size)) add({ kind: 'door' }, 3 + (1 - s.queue[0].doorPatience / s.queue[0].doorMax) * 5);
      const from = W.cur ? null : W.node;
      for (const c of out) c.score = c.urgency - (from ? game.routeLength(from, c.target) / 160 : 0);
      return out.sort((a, b) => b.score - a.score);
    }
    return {
      update(dt) {
        if (s.over) return;
        if (s.power.held && rng() < 0.01) game.activatePower();
        const busy = s.waiter.cur || s.actions.length;
        if (busy && !(profile.plan && s.actions.length === 0 && s.waiter.cur && s.waiter.cur.stage === 'act')) return;
        if (wait > 0) { wait -= dt; return; }
        const c = candidates();
        if (!c.length) return;
        let choice = c[0];
        if (profile.sloppy && rng() < profile.sloppy) choice = c[Math.floor(rng() * c.length)];
        if (busy && sameNode(choice.target)) return;
        game.tap(choice.target);
        wait = profile.think * (0.6 + rng() * 0.8);
      }
    };
    function sameNode(target) { const c = s.waiter.cur; return c && c.target.kind === target.kind && c.target.id === target.id; }
  }

  const api = { createGame, rankFor, messageFor, causeText, autopilot };
  root.WaiterRushEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
