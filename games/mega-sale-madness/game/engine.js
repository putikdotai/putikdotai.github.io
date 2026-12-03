/* Mega Sale Madness — game engine.
   Pure logic: no DOM, no timers. The UI calls update(dt) every frame and sort()/repair()/reboot()
   on input, then drains state.events for feedback. Deterministic for a given rng, so the
   simulator can balance it headlessly. */
(function (root) {
  'use strict';

  function multFor(cfg, combo) { let m = 1; for (const t of cfg.comboTiers) if (combo >= t.at) m = t.mult; return m; }
  function tierFor(cfg, combo) { let k = 0; cfg.comboTiers.forEach((t, i) => { if (combo >= t.at) k = i; }); return k; }
  function nextTier(cfg, combo) { return cfg.comboTiers.find(t => t.at > combo) || null; }
  function rankFor(cfg, score) { let r = cfg.ranks[0]; for (const x of cfg.ranks) if (score >= x.min) r = x; return r; }

  const REJECT = 3;

  function createGame(cfg, track, rng) {
    rng = rng || Math.random;
    const R = (a, b) => a + rng() * (b - a);
    const pick = arr => arr[Math.floor(rng() * arr.length)];
    function weighted(w) {
      let total = 0; for (const k in w) total += w[k];
      let r = rng() * total;
      for (const k in w) { r -= w[k]; if (r <= 0) return k; }
      return Object.keys(w)[0];
    }

    const s = {
      t: 0, timeLeft: cfg.duration, score: 0,
      shipped: 0, express: 0, rejected: 0, dupCaught: 0, correct: 0, attempts: 0, mistakes: 0, missed: 0,
      combo: 0, maxCombo: 0, mult: 1, sinceClear: 0,
      backlog: 0, packages: [], nextId: 1, spawnIn: 700, queue: [],
      phase: null, event: null, incident: null,
      power: { autosort: 0, slowmo: 0, double: 0 }, autoIn: 0,
      speed: 0, beltOffset: 0,
      over: false, endedEarly: false, lastSec: Math.ceil(cfg.duration / 1000),
      dupNext: 1, groups: {},
      events: []
    };
    const emit = e => s.events.push(e);

    /* ---------- schedules ---------- */
    function schedule(spec, kinds) {
      const k1 = pick(kinds);
      const out = [{ at: R(spec.first[0], spec.first[1]), kind: k1 }];
      if (rng() < spec.secondChance) out.push({ at: R(spec.second[0], spec.second[1]), kind: pick(kinds.length > 1 ? kinds.filter(k => k !== k1) : kinds) });
      return out;
    }
    const eventPlan = schedule(cfg.events, Object.keys(cfg.events.kinds));
    const incidentPlan = schedule(cfg.incidents, Object.keys(cfg.incidents.kinds));
    const mysteryPlan = [R(cfg.mystery.first[0], cfg.mystery.first[1])];
    if (rng() < cfg.mystery.secondChance) mysteryPlan.push(R(cfg.mystery.second[0], cfg.mystery.second[1]));

    function phaseNow() {
      for (const p of cfg.phases) if (s.t < p.until) return p;
      return cfg.phases[cfg.phases.length - 1];
    }
    function params() {
      const p = phaseNow();
      const ev = s.event ? cfg.events.kinds[s.event.kind] : null;
      // a filling warehouse eases intake a little, so a struggling player can still recover
      const ease = 1 + cfg.easeMax * Math.max(0, s.backlog - cfg.easeFrom) / (cfg.capacity - cfg.easeFrom);
      return { phase: p, interval: p.interval * ((ev && ev.intervalMult) || 1) * ease, weights: (ev && ev.weights) || p.weights };
    }

    /* ---------- packages ---------- */
    const onBelt = () => s.packages.filter(p => p.state === 'belt');
    function entryClear() {
      for (const p of s.packages) if (p.state === 'belt' && !p.held && p.s < cfg.minGap) return false;
      return true;
    }
    function makePackage(kind, extra) {
      const p = Object.assign({ id: s.nextId++, kind, cat: pick(cfg.categories), s: 0, state: 'belt', held: false,
        expressLeft: kind === 'express' ? cfg.expressMs : 0, group: 0, mustReject: false, born: s.t }, extra || {});
      s.packages.push(p);
      emit({ type: 'spawn', pkg: p.id, kind: p.kind });
      return p;
    }
    function spawnKind(kind) {
      if (kind === 'dup') {
        // the first of a pair: its twin follows as soon as there's room
        const g = s.dupNext++;
        const p = makePackage('dup', { group: g });
        s.groups[g] = { first: null, ids: [p.id] };
        s.queue.unshift({ kind: 'dup', twinOf: g, cat: p.cat });
        return p;
      }
      return makePackage(kind);
    }
    function spawnFromQueue() {
      const q = s.queue.shift();
      if (q.twinOf) {
        const g = s.groups[q.twinOf];
        const p = makePackage('dup', { group: q.twinOf, cat: q.cat });
        g.ids.push(p.id);
        if (g.first === 'shipped') { p.mustReject = true; emit({ type: 'dupFlag', pkg: p.id }); }
        return;
      }
      spawnKind(q.kind);
    }

    /* ---------- scoring ---------- */
    function eventMult() {
      const ev = s.event ? cfg.events.kinds[s.event.kind] : null;
      return Math.max(s.power.double > 0 ? 2 : 1, (ev && ev.mult) || 1);
    }
    function good(p, lane, base, label, auto) {
      s.combo++;
      s.maxCombo = Math.max(s.maxCombo, s.combo);
      const before = s.mult;
      s.mult = multFor(cfg, s.combo);
      const em = eventMult();
      const total = Math.round(base * s.mult * em);
      s.score += total;
      s.correct++; s.attempts++;
      if (lane === REJECT) s.rejected++; else s.shipped++;
      if (p.kind === 'express') s.express++;
      s.sinceClear++;
      let cleared = false;
      if (s.sinceClear >= cfg.clearEvery) {
        s.sinceClear = 0;
        if (s.backlog > 0) { s.backlog--; cleared = true; }
      }
      emit({ type: 'sorted', ok: true, pkg: p.id, kind: p.kind, cat: p.cat, lane, total, label, combo: s.combo, mult: s.mult,
        boosted: em > 1, tierUp: s.mult > before, auto: !!auto, at: track.point(p.s) });
      if (cleared) emit({ type: 'backlogDown', backlog: s.backlog });
      const m = cfg.milestones[s.combo];
      if (m) emit({ type: 'milestone', text: m, combo: s.combo, mult: s.mult });
    }
    function bad(p, lane, reason) {
      s.attempts++; s.mistakes++;
      const lost = Math.min(s.score, cfg.mistakePenalty);
      s.score = Math.max(0, s.score - cfg.mistakePenalty);
      const broken = s.combo;
      s.combo = 0; s.mult = 1; s.sinceClear = 0;
      emit({ type: 'sorted', ok: false, pkg: p.id, kind: p.kind, cat: p.cat, lane, reason, lost, brokenCombo: broken, at: track.point(p.s) });
    }

    // What the correct drop for this package is right now: a category lane index or REJECT
    function correctLane(p) {
      if (p.kind === 'damaged') return REJECT;
      if (p.kind === 'dup' && p.mustReject) return REJECT;
      return cfg.categories.indexOf(p.cat);
    }

    function sort(id, lane, opts) {
      opts = opts || {};
      if (s.over) return null;
      const p = s.packages.find(q => q.id === id);
      if (!p || p.state !== 'belt' || lane < 0 || lane > REJECT) return null;
      if (!opts.auto && s.incident && s.incident.kind === 'scanner' && s.incident.lane === lane) {
        p.held = false;
        emit({ type: 'bounce', pkg: p.id, lane });
        return 'offline';
      }
      p.state = 'gone'; p.held = false;
      s.packages = s.packages.filter(q => q !== p);
      if (p.kind === 'mystery') { openMystery(p, lane); return 'mystery'; }

      const catLane = cfg.categories.indexOf(p.cat);
      if (p.kind === 'dup' && !p.mustReject) {
        const g = s.groups[p.group];
        const twin = g.ids.map(i => s.packages.find(q => q.id === i)).find(q => q && q !== p);
        if (g.first === null) {
          if (lane === catLane) {
            g.first = 'shipped';
            if (twin) { twin.mustReject = true; emit({ type: 'dupFlag', pkg: twin.id }); }
            good(p, lane, cfg.points.regular, 'SHIPPED', opts.auto);
            return 'ok';
          }
          if (lane === REJECT) {
            g.first = 'rejected';
            s.dupCaught++;
            good(p, lane, cfg.points.dupCatch, 'DUPLICATE DETECTED!', opts.auto);
            return 'ok';
          }
          g.first = 'mistake';
          bad(p, lane, 'wrongLane');
          return 'bad';
        }
        // its twin was already handled (rejected or fumbled): this one is the real order
        if (lane === catLane) { good(p, lane, cfg.points.regular, 'SHIPPED', opts.auto); return 'ok'; }
        bad(p, lane, lane === REJECT ? 'rejectedValid' : 'wrongLane');
        return 'bad';
      }
      const want = correctLane(p);
      if (lane === want) {
        if (lane === REJECT) {
          if (p.kind === 'dup') { s.dupCaught++; good(p, lane, cfg.points.dupCatch, 'DUPLICATE DETECTED!', opts.auto); }
          else good(p, lane, cfg.points.reject, 'DAMAGED REMOVED', opts.auto);
        } else if (p.kind === 'express') good(p, lane, cfg.points.express, 'EXPRESS!', opts.auto);
        else good(p, lane, cfg.points.regular, null, opts.auto);
        return 'ok';
      }
      let reason = 'wrongLane';
      if (lane === REJECT) reason = 'rejectedValid';
      else if (p.kind === 'damaged') reason = 'shippedDamaged';
      else if (p.kind === 'dup' && p.mustReject) reason = 'shippedDup';
      bad(p, lane, reason);
      return 'bad';
    }

    function openMystery(p, lane) {
      const w = Object.assign({}, cfg.mystery.weights);
      if (s.backlog === 0) delete w.reset;
      const k = weighted(w);
      let bonus = 0;
      if (k === 'autosort') { s.power.autosort = cfg.power.autosort.ms; s.autoIn = 0; }
      else if (k === 'slowmo') s.power.slowmo = cfg.power.slowmo.ms;
      else if (k === 'double') s.power.double = cfg.power.double.ms;
      else if (k === 'reset') s.backlog = 0;
      else if (k === 'bonus') { bonus = cfg.power.bonus.points; s.score += bonus; }
      emit({ type: 'mystery', pkg: p.id, lane, power: k, bonus, at: track.point(p.s) });
    }

    function hold(id, on) {
      const p = s.packages.find(q => q.id === id);
      if (!p || p.state !== 'belt') return false;
      p.held = !!on;
      return true;
    }

    /* ---------- incidents ---------- */
    function repair() {
      if (!s.incident || s.incident.kind !== 'breakdown' || s.over) return false;
      resolveIncident(true);
      return true;
    }
    function reboot(lane) {
      if (!s.incident || s.incident.kind !== 'scanner' || s.incident.lane !== lane || s.over) return false;
      resolveIncident(true);
      return true;
    }
    function resolveIncident(byPlayer) {
      const inc = s.incident;
      s.incident = null;
      let pts = 0;
      if (byPlayer) { pts = cfg.incidents.fixPoints; s.score += pts; }
      emit({ type: 'incidentEnd', kind: inc.kind, lane: inc.lane, byPlayer, points: pts });
    }

    function addBacklog(n, why) {
      s.backlog = Math.min(cfg.capacity, s.backlog + n);
      emit({ type: 'backlogUp', backlog: s.backlog, why });
      if (s.backlog >= cfg.warnAt && s.backlog - n < cfg.warnAt) emit({ type: 'warn' });
    }
    function miss(p) {
      p.state = 'gone';
      s.packages = s.packages.filter(q => q !== p);
      if (p.kind === 'mystery') { emit({ type: 'mysteryLost', pkg: p.id }); return; }
      s.missed++;
      const broken = s.combo;
      s.combo = 0; s.mult = 1; s.sinceClear = 0;
      emit({ type: 'missed', pkg: p.id, kind: p.kind, brokenCombo: broken });
      if (p.kind === 'dup') { const g = s.groups[p.group]; if (g && g.first === null) g.first = 'missed'; }
      addBacklog(1, 'missed');
    }

    /* ---------- frame ---------- */
    function update(dtIn) {
      if (s.over) return;
      const dt = Math.max(0, Math.min(dtIn, 100));
      s.t += dt;
      s.timeLeft -= dt;

      const P = params();
      if (P.phase !== s.phase) {
        const had = s.phase; s.phase = P.phase;
        if (had) emit({ type: 'phase', name: P.phase.name, label: P.phase.label });
      }

      // campaign events
      if (s.event) { s.event.left -= dt; if (s.event.left <= 0) { emit({ type: 'eventEnd', kind: s.event.kind }); s.event = null; } }
      if (!s.event && eventPlan.length && s.t >= eventPlan[0].at) {
        const e = eventPlan.shift(), k = cfg.events.kinds[e.kind];
        if (s.timeLeft > 4000) {
          s.event = { kind: e.kind, left: k.ms, total: k.ms };
          emit({ type: 'eventStart', kind: e.kind });
          if (k.burst) for (let i = 0; i < k.burst; i++) {
            let kind = k.burstKind || weighted(P.phase.weights);
            if (kind === 'dup' || kind === 'damaged') kind = i % 2 ? 'express' : 'regular';
            s.queue.push({ kind });
          }
        }
      }
      // technical incidents
      if (s.incident) {
        s.incident.left -= dt;
        if (s.incident.kind === 'breakdown') {
          s.incident.backlogIn -= dt;
          if (s.incident.backlogIn <= 0) { s.incident.backlogIn = cfg.incidents.kinds.breakdown.backlogEvery; addBacklog(1, 'breakdown'); }
        }
        if (s.incident && s.incident.left <= 0) resolveIncident(false);
      }
      if (!s.incident && incidentPlan.length && s.t >= incidentPlan[0].at) {
        const e = incidentPlan.shift(), k = cfg.incidents.kinds[e.kind];
        if (s.timeLeft > 5000) {
          s.incident = { kind: e.kind, left: k.ms, total: k.ms, backlogIn: k.backlogEvery || 0 };
          if (e.kind === 'scanner') {
            // take a lane that has work waiting, so the reboot matters
            const counts = [0, 0, 0];
            for (const p of onBelt()) if (p.kind !== 'damaged') counts[cfg.categories.indexOf(p.cat)]++;
            const max = Math.max(...counts);
            s.incident.lane = pick([0, 1, 2].filter(i => counts[i] === max));
          }
          emit({ type: 'incidentStart', kind: e.kind, lane: s.incident.lane });
        }
      }
      // mystery boxes join the queue
      if (mysteryPlan.length && s.t >= mysteryPlan[0]) { mysteryPlan.shift(); s.queue.push({ kind: 'mystery' }); }

      // power-ups
      for (const k of ['autosort', 'slowmo', 'double']) {
        if (s.power[k] > 0) { s.power[k] = Math.max(0, s.power[k] - dt); if (!s.power[k]) emit({ type: 'powerEnd', kind: k }); }
      }

      // the belt
      const broken = s.incident && s.incident.kind === 'breakdown';
      s.speed = broken ? 0 : P.phase.speed * (s.power.slowmo > 0 ? cfg.power.slowmo.factor : 1);
      const step = s.speed * dt / 1000;
      s.beltOffset = (s.beltOffset + step) % 1000;
      for (const p of s.packages.slice()) {
        if (p.state !== 'belt') continue;
        if (p.kind === 'express') {
          p.expressLeft -= dt;
          if (p.expressLeft <= 0) { p.kind = 'regular'; p.expressLeft = 0; emit({ type: 'expressLate', pkg: p.id }); }
        }
        if (p.held) continue;
        p.s += step;
        if (p.s >= track.LENGTH) miss(p);
      }

      // auto sort sends the package furthest along into its lane
      if (s.power.autosort > 0) {
        s.autoIn -= dt;
        if (s.autoIn <= 0) {
          s.autoIn = cfg.power.autosort.every;
          const c = onBelt().filter(p => !p.held && p.kind !== 'mystery' && p.s > 20).sort((a, b) => b.s - a.s)[0];
          if (c) sort(c.id, correctLane(c), { auto: true });
        }
      }

      // spawning
      if (s.t < 300 && !s.started) {
        s.started = true;
        for (let i = 0; i < cfg.startPackages; i++) s.queue.push({ kind: 'regular' });
      }
      if (!broken) {
        s.spawnIn -= dt;
        if (s.queue.length && entryClear()) spawnFromQueue();
        else if (s.spawnIn <= 0 && s.timeLeft > 1500) {
          if (entryClear()) { spawnKind(weighted(P.weights)); s.spawnIn = P.interval * R(0.85, 1.15); }
        }
      }

      if (s.backlog >= cfg.capacity && !s.over) {
        s.over = true; s.endedEarly = true;
        emit({ type: 'overwhelmed' });
        emit({ type: 'end' });
        return;
      }
      const sec = Math.ceil(s.timeLeft / 1000);
      if (sec !== s.lastSec) { s.lastSec = sec; if (sec <= 5 && sec > 0) emit({ type: 'tick', sec }); }
      if (s.timeLeft <= 0) { s.timeLeft = 0; s.over = true; emit({ type: 'end' }); }
    }

    function drain() { const out = s.events; s.events = []; return out; }

    function results() {
      return {
        score: s.score, shipped: s.shipped, express: s.express, rejected: s.rejected, dupCaught: s.dupCaught,
        accuracy: s.attempts ? s.correct / s.attempts : 0, attempts: s.attempts, mistakes: s.mistakes,
        maxCombo: s.maxCombo, missed: s.missed, endedEarly: s.endedEarly,
        seconds: Math.round(s.t / 1000), rank: rankFor(cfg, s.score).title
      };
    }

    return { state: s, update, sort, hold, repair, reboot, drain, results, correctLane, params, REJECT };
  }

  // Personalised end-of-game line. ctx = { isBest, plays, last }
  function messageFor(cfg, r, ctx) {
    const rankIdx = cfg.ranks.findIndex(x => x.title === r.rank);
    if (r.attempts === 0) return 'Please investigate ASAP. The packages are still waiting.';
    if (r.endedEarly) return r.score > 3000 ? 'That was not a campaign. That was a natural disaster.' : 'The warehouse manager would like a word.';
    if (ctx.isBest && ctx.plays > 0) return "You've earned a day off. Just kidding, 12.12 is coming.";
    if (r.accuracy < 0.7) return 'Somewhere, a customer is refreshing their tracking page.';
    if (r.maxCombo >= 25) return 'Your fulfillment SLA deserves a celebration.';
    if (rankIdx >= 5) return 'The tech support team can finally go home.';
    if (r.missed === 0 && r.accuracy >= 0.95) return 'All systems operational. Somehow.';
    if (r.dupCaught >= 3) return 'Your BI dashboard has never looked better.';
    if (!ctx.plays) return "Congratulations! You've survived your first mega sale.";
    if (r.missed >= 5) return 'Somewhere, a customer is refreshing their tracking page.';
    return "Congratulations! You've survived another mega sale.";
  }

  const api = { createGame, multFor, tierFor, nextTier, rankFor, messageFor, REJECT };
  root.MegaSaleEngine = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
