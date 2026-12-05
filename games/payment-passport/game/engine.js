/* Payment Passport: game engine (pure logic, no DOM).
   Modes, scoring, combos, lifelines, daily selection and session flow. */
(function (root) {
  const PP = (root.PP = root.PP || {});

  /* ---------- randomness ---------- */
  function hash(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  PP.hash = hash;
  PP.rng = rng;
  PP.shuffle = shuffle;

  /* ---------- difficulty and scoring ---------- */
  PP.DIFFICULTY = {
    1: { name: 'Beginner', points: 100 },
    2: { name: 'Explorer', points: 200 },
    3: { name: 'Specialist', points: 300 },
    4: { name: 'Expert', points: 500 }
  };
  PP.RULES_VERSION = 2;
  PP.SCORING = { speedMax: 50, untimedSpeedRef: 20, perfectBonus: 1000, combo: [[10, 3], [5, 2], [3, 1.5]] };

  PP.FORMAT_LABEL = {
    country: 'Guess the country', method: 'Guess the payment method', currency: 'Currency challenge',
    history: 'Payment history', scenario: 'Payment scenario', odd: 'Spot the odd one out',
    tf: 'True or false', match: 'Match the pairs', order: 'Order the sequence'
  };

  PP.multiplierFor = function (streak) {
    for (const [n, m] of PP.SCORING.combo) if (streak >= n) return m;
    return 1;
  };

  /* fraction: 1 for fully correct, 0..1 for partially correct matching.
     mods: { fifty, ask, extra } lifelines used on this question; penalties: competitive modes. */
  PP.scoreAnswer = function ({ d, fraction, elapsed, limit, streakAfter, mods = {}, penalties = false }) {
    const base = PP.DIFFICULTY[d].points;
    if (fraction <= 0) return { points: 0, base: 0, speed: 0, mult: 1 };
    let b = base * fraction;
    if (penalties && mods.fifty) b *= 0.5;
    if (penalties && mods.ask) b *= 0.75;
    let speed = 0;
    if (fraction === 1 && !mods.extra) {
      const ref = limit || PP.SCORING.untimedSpeedRef;
      speed = Math.round(PP.SCORING.speedMax * Math.max(0, Math.min(1, 1 - elapsed / ref)));
    }
    const mult = fraction === 1 ? PP.multiplierFor(streakAfter) : 1;
    return { points: Math.round((b + speed) * mult), base: Math.round(b), speed, mult };
  };

  PP.stampFor = function (correct) {
    const t = PP.CONFIG.stampThresholds;
    if (correct >= t.gold) return 'gold';
    if (correct >= t.silver) return 'silver';
    if (correct >= t.bronze) return 'bronze';
    return null;
  };
  PP.STAMP_RANK = { bronze: 1, silver: 2, gold: 3 };

  /* ---------- modes ---------- */
  PP.MODES = {
    /* Every question is on a short clock, so there is no time to look answers up. */
    tour: { id: 'tour', name: 'World Tour', timed: true, perQ: 15, perQLong: 30, penalties: false, extraTime: 5, lifelines: { fifty: 1, ask: 1, extra: 1, skip: 1 } },
    quick: { id: 'quick', name: 'Quick Checkout', timed: true, clock: 60, perQ: 10, perQLong: 10, penalties: true, wrongPenalty: 3, milestoneEvery: 5, milestoneBonus: 3, extraTime: 5, lifelines: { fifty: 1, skip: 2, extra: 1 } },
    daily: { id: 'daily', name: 'Daily Payment Challenge', timed: true, perQ: 15, perQLong: 30, penalties: true, extraTime: 5, lifelines: { fifty: 1, ask: 1, extra: 1 } },
    expert: { id: 'expert', name: 'Payment Expert', timed: true, perQ: 20, perQLong: 40, penalties: true, extraTime: 5, lifelines: { fifty: 1, ask: 1, extra: 1 } }
  };
  PP.LIFELINES = {
    fifty: { name: '50:50', desc: 'Removes two wrong answers.' },
    ask: { name: 'Ask the Local', desc: 'A hint from someone who lives there.' },
    skip: { name: 'Skip', desc: 'Move past this question.' },
    extra: { name: 'Extra time', desc: 'Adds time to the clock.' }
  };
  PP.lifelineRule = function (mode) {
    if (!PP.MODES[mode].penalties) return 'Lifelines are free here. Pausing or leaving the tab mid-question counts as a miss.';
    return 'Pausing or leaving the tab mid-question counts as a miss. Same lifelines for every player. 50:50 halves a question’s points, Ask the Local takes a quarter off, Extra time drops the speed bonus.';
  };

  const LONG = ['match', 'order'];
  const QUICK_FORMATS = ['country', 'method', 'currency', 'history', 'scenario', 'odd', 'tf'];

  /* Prepare a playable instance of a question: shuffled options or puzzle pieces. */
  PP.instance = function (q, r, mode) {
    const inst = { q, id: q.id };
    if (q.f === 'tf') inst.opts = q.o.slice();
    else if (q.o) inst.opts = shuffle(q.o, r);
    if (q.f === 'match') {
      inst.left = q.pairs.map((p) => p[0]);
      inst.right = shuffle(q.pairs.map((p) => p[1]), r);
    }
    if (q.f === 'order') {
      let s = shuffle(q.items, r);
      let guard = 0;
      while (s.every((x, i) => x === q.items[i]) && guard++ < 10) s = shuffle(q.items, r);
      inst.items = s;
    }
    const m = PP.MODES[mode];
    if (m.perQ) inst.limit = q.t || (LONG.includes(q.f) ? m.perQLong : m.perQ);
    return inst;
  };

  /* Grade a response. Returns fraction correct (match can be partial). */
  PP.grade = function (inst, response) {
    const q = inst.q;
    if (response == null) return 0;
    if (q.f === 'match') {
      let ok = 0;
      for (const [l, r] of q.pairs) if (response[l] === r) ok++;
      return ok === q.pairs.length ? 1 : ok / q.pairs.length;
    }
    if (q.f === 'order') return response.length === q.items.length && response.every((x, i) => x === q.items[i]) ? 1 : 0;
    return response === q.a ? 1 : 0;
  };

  /* ---------- daily challenge ---------- */
  PP.DAILY_TEMPLATES = [
    { id: 'world', name: 'Around the World in Ten', filter: () => true },
    { id: 'instant', name: 'Instant Everything', filter: (q) => q.cat === 'instant' },
    { id: 'gulf', name: 'Gulf Standard Time', filter: (q) => ['ae', 'sa', 'kw', 'qa', 'bh'].includes(q.m) },
    { id: 'apac', name: 'Asia-Pacific Express', filter: (q) => { const c = PP.countryByCode(q.m); return c && c.region === 'apac'; } },
    { id: 'cards', name: 'Card Network Night', filter: (q) => ['cards', 'security', 'settlement'].includes(q.cat) },
    { id: 'currency', name: 'The Currency Exchange', filter: (q) => q.cat === 'currency' },
    { id: 'history', name: 'Payments Through Time', filter: (q) => q.f === 'history' || q.f === 'order' || q.cat === 'history' },
    { id: 'firsts', name: 'Firsts and Linkages', filter: (q) => /first|link/i.test(q.q + ' ' + q.exp) }
  ];

  PP.utcDate = function (d = new Date()) {
    return d.toISOString().slice(0, 10);
  };
  PP.msToNextUtcDay = function (d = new Date()) {
    const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    return next - d.getTime();
  };

  PP.dailySet = function (pool, date, bankVersion) {
    const seed = hash(date + '|bank' + bankVersion);
    const r = rng(seed);
    const tpl = PP.DAILY_TEMPLATES[seed % PP.DAILY_TEMPLATES.length];
    const want = { 1: 3, 2: 3, 3: 2, 4: 2 };
    const picked = [];
    const used = new Set();
    let long = 0;
    const take = (cands, n) => {
      for (const q of shuffle(cands, r)) {
        if (n <= 0) break;
        if (used.has(q.id)) continue;
        if (LONG.includes(q.f)) { if (long >= 1) continue; long++; }
        used.add(q.id); picked.push(q); n--;
      }
      return n;
    };
    for (const d of [1, 2, 3, 4]) {
      let left = take(pool.filter((q) => q.d === d && tpl.filter(q)), want[d]);
      if (left > 0) left = take(pool.filter((q) => q.d === d), left);
      if (left > 0 && d === 4) take(pool.filter((q) => q.d === 3), left);
    }
    if (picked.length < 10) take(pool, 10 - picked.length);
    picked.sort((a, b) => a.d - b.d);
    return { seed, template: tpl, questions: picked.slice(0, 10), rng: r };
  };

  /* ---------- sessions ---------- */
  PP.createSession = function ({ mode, pool, country = null, date = null, bankVersion = 1, seed = Date.now() }) {
    const m = PP.MODES[mode];
    const s = {
      mode, cfg: m, country, date, index: 0, score: 0, streak: 0, bestStreak: 0, correct: 0, answered: 0,
      results: [], lifelines: Object.assign({}, m.lifelines), used: {}, clock: m.clock || 0, ended: false,
      queue: [], reserve: [], seen: new Set(), pool, templateName: null, started: Date.now()
    };
    let r;
    if (mode === 'daily') {
      const ds = PP.dailySet(pool, date, bankVersion);
      r = ds.rng;
      s.templateName = ds.template.name;
      s.queue = ds.questions.map((q) => PP.instance(q, r, mode));
    } else {
      r = rng(seed >>> 0);
      if (mode === 'tour') {
        const own = shuffle(pool.filter((q) => q.m === country), r);
        // keep at most one match and one order puzzle in the ten
        const chosen = [];
        const spare = [];
        let match = 0, order = 0;
        for (const q of own) {
          if (q.f === 'match' && match++ >= 1) { spare.push(q); continue; }
          if (q.f === 'order' && order++ >= 1) { spare.push(q); continue; }
          (chosen.length < PP.CONFIG.countryQuestions ? chosen : spare).push(q);
        }
        while (chosen.length < PP.CONFIG.countryQuestions && spare.length) chosen.push(spare.shift());
        chosen.sort((a, b) => a.d - b.d || (a.f === 'match') - (b.f === 'match'));
        s.queue = chosen.map((q) => PP.instance(q, r, mode));
        s.reserve = spare;
      } else if (mode === 'expert') {
        const hard = shuffle(pool.filter((q) => q.d >= 3), r);
        let long = 0;
        const chosen = [];
        for (const q of hard) {
          if (LONG.includes(q.f) && long++ >= 1) continue;
          if (chosen.length < 10) chosen.push(q);
        }
        chosen.sort((a, b) => a.d - b.d);
        s.queue = chosen.map((q) => PP.instance(q, r, mode));
      }
    }
    s.rng = r;
    if (mode === 'quick') PP.drawQuick(s);
    s.queue.forEach((i) => s.seen.add(i.id));
    return s;
  };

  PP.quickBand = function (n) {
    if (n < 4) return [1];
    if (n < 8) return [1, 2];
    if (n < 13) return [2, 3];
    return [3, 4];
  };
  PP.drawQuick = function (s) {
    const band = PP.quickBand(s.answered + s.results.filter((x) => x.skipped).length);
    const fresh = s.pool.filter((q) => QUICK_FORMATS.includes(q.f) && !s.seen.has(q.id));
    let cands = fresh.filter((q) => band.includes(q.d));
    if (!cands.length) cands = fresh;
    if (!cands.length) { s.seen = new Set(); cands = s.pool.filter((q) => QUICK_FORMATS.includes(q.f)); }
    const q = cands[Math.floor(s.rng() * cands.length)];
    const inst = PP.instance(q, s.rng, 'quick');
    s.queue.push(inst);
    s.seen.add(q.id);
    return inst;
  };

  PP.current = function (s) {
    return s.queue[s.index] || null;
  };

  /* Record an answer. elapsed in seconds. Returns the result record. */
  PP.submit = function (s, response, elapsed, timedOut = false) {
    const inst = PP.current(s);
    if (!inst || inst.done) return null;
    inst.done = true;
    const fraction = timedOut ? 0 : PP.grade(inst, response);
    const full = fraction === 1;
    const mods = s.used[inst.id] || {};
    const streakAfter = full ? s.streak + 1 : 0;
    const sc = PP.scoreAnswer({ d: inst.q.d, fraction, elapsed, streakAfter, mods, penalties: s.cfg.penalties, limit: inst.limit || (s.mode === 'quick' ? 10 : undefined) });
    s.streak = streakAfter;
    s.bestStreak = Math.max(s.bestStreak, s.streak);
    s.score += sc.points;
    s.answered++;
    if (full) s.correct++;
    let clockDelta = 0;
    if (s.mode === 'quick') {
      if (!full) clockDelta = -s.cfg.wrongPenalty;
      else if (s.streak > 0 && s.streak % s.cfg.milestoneEvery === 0) clockDelta = s.cfg.milestoneBonus;
      s.clock = Math.max(0, s.clock + clockDelta);
    }
    const rec = { id: inst.id, q: inst.q, response, fraction, correct: full, points: sc.points, mult: sc.mult, speed: sc.speed, elapsed, timedOut, mods, clockDelta };
    s.results.push(rec);
    return rec;
  };

  PP.useLifeline = function (s, kind) {
    const inst = PP.current(s);
    if (!inst || inst.done || !s.lifelines[kind]) return null;
    const q = inst.q;
    const mods = (s.used[inst.id] = s.used[inst.id] || {});
    if (mods[kind]) return null;
    if (kind === 'fifty') {
      if (!inst.opts || inst.opts.length < 4) return null;
      const wrong = inst.opts.filter((o) => o !== q.a);
      const remove = shuffle(wrong, s.rng).slice(0, 2);
      inst.removed = remove;
    } else if (kind === 'ask') {
      if (!q.hint) return null;
    } else if (kind === 'extra') {
      if (!s.cfg.extraTime) return null;
      if (s.mode === 'quick') s.clock += s.cfg.extraTime;
      inst.limit += s.cfg.extraTime;
    } else if (kind === 'skip') {
      inst.done = true;
      s.results.push({ id: inst.id, q, skipped: true, correct: false, points: 0, fraction: 0, mods: {} });
      if (s.mode === 'tour' && s.reserve.length) {
        const nq = s.reserve.shift();
        const ni = PP.instance(nq, s.rng, 'tour');
        s.queue.splice(s.index + 1, 0, ni);
        s.queue.splice(s.index, 1);
        s.index--; // next() will step onto the replacement
        s.replacedSkip = true;
      }
    }
    mods[kind] = true;
    s.lifelines[kind]--;
    return { kind, inst };
  };

  PP.canUse = function (s, kind) {
    const inst = PP.current(s);
    if (!inst || inst.done || !s.lifelines[kind]) return false;
    if ((s.used[inst.id] || {})[kind]) return false;
    if (kind === 'fifty') return !!(inst.opts && inst.opts.length >= 4);
    if (kind === 'ask') return !!inst.q.hint;
    if (kind === 'skip') return true;
    if (kind === 'extra') return !!s.cfg.extraTime;
    return false;
  };

  PP.next = function (s) {
    s.index++;
    if (s.mode === 'quick') {
      if (s.clock <= 0) { s.ended = true; return null; }
      if (s.index >= s.queue.length) PP.drawQuick(s);
      return PP.current(s);
    }
    if (s.index >= s.queue.length) { s.ended = true; return null; }
    return PP.current(s);
  };

  PP.finish = function (s) {
    s.ended = true;
    const answered = s.results.filter((r) => !r.skipped);
    const times = answered.filter((r) => !r.timedOut && r.elapsed != null).map((r) => r.elapsed);
    const out = {
      mode: s.mode, country: s.country, date: s.date, template: s.templateName,
      score: s.score, correct: s.correct, answered: answered.length, total: s.mode === 'quick' ? answered.length : s.queue.length,
      accuracy: answered.length ? s.correct / answered.length : 0,
      bestStreak: s.bestStreak, avgTime: times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0,
      results: s.results, stamp: null, perfect: false
    };
    if (s.mode === 'tour') {
      out.stamp = PP.stampFor(s.correct);
      if (s.correct >= PP.CONFIG.countryQuestions) {
        out.perfect = true;
        out.score += PP.SCORING.perfectBonus;
        s.score = out.score;
      }
    }
    return out;
  };

  /* ---------- coverage ---------- */
  PP.coverage = function (published, drafts) {
    const by = {};
    for (const c of PP.COUNTRIES) by[c.code] = { published: 0, drafts: 0 };
    by.global = { published: 0, drafts: 0 };
    for (const q of published) by[q.m].published++;
    for (const q of drafts) by[q.m].drafts++;
    const order = (c) => (c.route || 900) + PP.COUNTRIES.indexOf(c) / 100;
    const playable = PP.COUNTRIES.filter((c) => by[c.code].published >= PP.CONFIG.minCountryQuestions).sort((a, b) => order(a) - order(b));
    return { by, playable, route: playable.map((c) => c.code) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
