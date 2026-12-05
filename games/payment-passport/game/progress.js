/* Payment Passport: progress, passport, achievements and the leaderboard service.
   Everything is stored under one versioned localStorage key, namespaced to this game. */
(function (root) {
  const PP = (root.PP = root.PP || {});
  const SCHEMA = 1;

  function blank() {
    return {
      schema: SCHEMA, sound: false, nickname: '',
      countries: {}, // code: { best, bestScore, bestCorrect, attempts, firstStamp, lastPlayed }
      bests: { quick: 0, expert: 0, daily: 0 },
      daily: { last: null, streak: 0, bestStreak: 0, history: [] }, // history: [{ date, score, correct }]
      achievements: {}, stats: { answered: 0, correct: 0, cat: {} },
      results: [], lb: {}
    };
  }

  const mem = { data: null };
  function storage() {
    try { const s = root.localStorage; s.getItem('x'); return s; } catch (e) { return null; }
  }

  PP.Store = {
    available: !!storage(),
    load() {
      const s = storage();
      let d = null;
      if (s) {
        try { d = JSON.parse(s.getItem(PP.CONFIG.storageKey) || 'null'); } catch (e) {
          try { s.setItem(PP.CONFIG.storageKey + '.unreadable', s.getItem(PP.CONFIG.storageKey)); } catch (e2) { /* ignore */ }
          d = null;
        }
      }
      const base = blank();
      if (d && typeof d === 'object') {
        for (const k of Object.keys(base)) if (d[k] !== undefined) base[k] = d[k];
        base.bests = Object.assign(blank().bests, d.bests || {});
        base.daily = Object.assign(blank().daily, d.daily || {});
        base.stats = Object.assign(blank().stats, d.stats || {});
        base.schema = SCHEMA;
      }
      mem.data = base;
      return base;
    },
    get data() { return mem.data || this.load(); },
    save() {
      const s = storage();
      if (!s) return false;
      try { s.setItem(PP.CONFIG.storageKey, JSON.stringify(mem.data)); return true; } catch (e) { return false; }
    },
    reset() { mem.data = blank(); this.save(); }
  };

  /* ---------- passport ---------- */
  PP.passport = function (cov) {
    const d = PP.Store.data;
    const playable = cov.playable;
    let points = 0, bronze = 0, silver = 0, gold = 0, visited = 0, mastered = 0;
    for (const c of PP.COUNTRIES) {
      const p = d.countries[c.code];
      if (!p) continue;
      if (p.attempts) visited++;
      if (p.best === 'gold') { gold++; mastered++; }
      if (p.best === 'silver') silver++;
      if (p.best === 'bronze') bronze++;
      points += PP.STAMP_RANK[p.best] || 0;
    }
    const max = playable.length * 3;
    const regions = PP.REGIONS.map((r) => {
      const list = playable.filter((c) => c.region === r.id);
      const got = list.filter((c) => (d.countries[c.code] || {}).best).length;
      return { id: r.id, name: r.name, total: list.length, stamped: got };
    });
    return { points, max, pct: max ? Math.round((points / max) * 100) : 0, bronze, silver, gold, stamps: bronze + silver + gold, visited, mastered, regions, title: PP.titleFor(points, max) };
  };

  PP.TITLES = [[0, 'Checkout Rookie'], [1, 'Payment Tourist'], [3, 'Fintech Explorer'], [5, 'Wallet Wizard'], [8, 'Payment Specialist'], [11, 'Global Payment Expert'], [14, 'Payment Globetrotter'], [18, 'Global Payment Legend']];
  PP.titleFor = function (points, max) {
    const scale = max ? max / 18 : 1;
    let t = PP.TITLES[0][1];
    for (const [n, name] of PP.TITLES) {
      const need = n === 18 ? max : Math.round(n * scale);
      if (max && points >= need) t = name;
      else if (!max && n === 0) t = name;
    }
    return t;
  };

  /* Which tour markets are open: the first, plus any after a stamped market, plus any already played. */
  PP.unlocked = function (cov) {
    const d = PP.Store.data;
    const open = new Set();
    cov.playable.forEach((c, i) => {
      if (i === 0) open.add(c.code);
      const p = d.countries[c.code];
      if (p && p.attempts) open.add(c.code);
      if (p && p.best && cov.playable[i + 1]) open.add(cov.playable[i + 1].code);
    });
    return open;
  };

  /* ---------- achievements ---------- */
  const catCorrect = (d, cats) => cats.reduce((n, c) => n + ((d.stats.cat[c] || {}).correct || 0), 0);
  const regionDone = (cov, d, region) => {
    const list = cov.playable.filter((c) => c.region === region);
    return list.length > 0 && list.every((c) => (d.countries[c.code] || {}).best);
  };
  PP.ACHIEVEMENTS = [
    { id: 'first-checkout', name: 'First Checkout', desc: 'Answer your first question correctly.', test: (d) => d.stats.correct >= 1 },
    { id: 'payment-tourist', name: 'Payment Tourist', desc: 'Earn your first passport stamp.', test: (d) => Object.values(d.countries).some((c) => c.best) },
    { id: 'mea-explorer', name: 'Middle East Explorer', desc: 'Stamp every playable Middle East & Africa market.', test: (d, x) => regionDone(x.cov, d, 'mea') },
    { id: 'apac-explorer', name: 'Asia-Pacific Explorer', desc: 'Stamp every playable Asia-Pacific market.', test: (d, x) => regionDone(x.cov, d, 'apac') },
    { id: 'europe-explorer', name: 'Europe Explorer', desc: 'Stamp every playable European market.', test: (d, x) => regionDone(x.cov, d, 'europe') },
    { id: 'americas-explorer', name: 'Americas Explorer', desc: 'Stamp every playable Americas market.', test: (d, x) => regionDone(x.cov, d, 'americas') },
    { id: 'qr-master', name: 'QR Code Master', desc: 'Earn gold in Singapore, home of the first unified payment QR code.', test: (d) => (d.countries.sg || {}).best === 'gold' },
    { id: 'wallet-wizard', name: 'Wallet Wizard', desc: 'Answer 4 wallet questions correctly.', test: (d) => catCorrect(d, ['wallets']) >= 4 },
    { id: 'card-whisperer', name: 'Card Whisperer', desc: 'Answer 12 card questions correctly.', test: (d) => catCorrect(d, ['cards']) >= 12 },
    { id: 'currency-collector', name: 'Currency Collector', desc: 'Answer 10 currency questions correctly.', test: (d) => catCorrect(d, ['currency']) >= 10 },
    { id: 'bank-transfer-guru', name: 'Bank Transfer Guru', desc: 'Answer 20 instant payment questions correctly.', test: (d) => catCorrect(d, ['instant', 'qr']) >= 20 },
    { id: 'fraud-detective', name: 'Fraud Detective', desc: 'Answer 5 security and fraud questions correctly.', test: (d) => catCorrect(d, ['security']) >= 5 },
    { id: 'settlement-specialist', name: 'Settlement Specialist', desc: 'Score 8 or more out of 10 in Payment Expert.', test: (d, x) => x.out && x.out.mode === 'expert' && x.out.correct >= 8 },
    { id: 'perfect-checkout', name: 'Perfect Checkout', desc: 'Answer all 10 questions right in a country challenge.', test: (d, x) => x.out && x.out.perfect },
    { id: 'express-lane', name: 'Express Lane', desc: 'Get 12 right in one Quick Checkout run.', test: (d, x) => x.out && x.out.mode === 'quick' && x.out.correct >= 12 },
    { id: 'daily-explorer', name: 'Daily Explorer', desc: 'Play the Daily Challenge three days in a row.', test: (d) => d.daily.streak >= 3 },
    { id: 'global-legend', name: 'Global Payment Legend', desc: 'Earn gold in every playable market.', test: (d, x) => x.cov.playable.length > 0 && x.cov.playable.every((c) => (d.countries[c.code] || {}).best === 'gold') }
  ];

  /* ---------- recording a finished round ---------- */
  PP.record = function (out, cov) {
    const d = PP.Store.data;
    const today = PP.utcDate();
    const before = PP.unlocked(cov);
    const fx = { newBest: false, prevBest: 0, stampUpgrade: false, prevStamp: null, practice: false, achievements: [], unlockedCountry: null };

    for (const r of out.results) {
      if (r.skipped) continue;
      d.stats.answered++;
      const c = (d.stats.cat[r.q.cat] = d.stats.cat[r.q.cat] || { answered: 0, correct: 0 });
      c.answered++;
      if (r.correct) { d.stats.correct++; c.correct++; }
    }

    if (out.mode === 'tour') {
      const p = (d.countries[out.country] = d.countries[out.country] || { best: null, bestScore: 0, bestCorrect: 0, attempts: 0 });
      p.attempts++;
      p.lastPlayed = today;
      fx.prevStamp = p.best;
      fx.prevBest = p.bestScore;
      if (out.stamp && (PP.STAMP_RANK[out.stamp] || 0) > (PP.STAMP_RANK[p.best] || 0)) {
        p.best = out.stamp;
        fx.stampUpgrade = true;
        if (!p.firstStamp) p.firstStamp = today;
        p.stampDate = today;
      }
      if (out.score > p.bestScore) { p.bestScore = out.score; fx.newBest = fx.prevBest > 0; }
      p.bestCorrect = Math.max(p.bestCorrect, out.correct);
    } else if (out.mode === 'daily') {
      const already = d.daily.history.find((h) => h.date === out.date);
      if (already) fx.practice = true;
      else {
        const y = new Date(Date.parse(out.date + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
        d.daily.streak = d.daily.last === y ? d.daily.streak + 1 : 1;
        d.daily.bestStreak = Math.max(d.daily.bestStreak, d.daily.streak);
        d.daily.last = out.date;
        d.daily.history.push({ date: out.date, score: out.score, correct: out.correct });
        d.daily.history = d.daily.history.slice(-30);
        fx.prevBest = d.bests.daily;
        if (out.score > d.bests.daily) { d.bests.daily = out.score; fx.newBest = fx.prevBest > 0; }
      }
    } else {
      fx.prevBest = d.bests[out.mode] || 0;
      if (out.score > fx.prevBest) { d.bests[out.mode] = out.score; fx.newBest = fx.prevBest > 0; }
    }

    d.results.unshift({ mode: out.mode, country: out.country, date: today, score: out.score, correct: out.correct, total: out.total, stamp: out.stamp });
    d.results = d.results.slice(0, 12);

    for (const a of PP.ACHIEVEMENTS) {
      if (d.achievements[a.id]) continue;
      if (a.test(d, { cov, out })) { d.achievements[a.id] = today; fx.achievements.push(a); }
    }
    const after = PP.unlocked(cov);
    for (const c of after) if (!before.has(c)) fx.unlockedCountry = PP.countryByCode(c);
    PP.Store.save();
    return fx;
  };

  /* ---------- leaderboard service ----------
     Local-only until a backend exists. A remote adapter can replace `adapter` with the same
     interface (submit, top) and set remote = true; see README "Leaderboard integration". */
  const localAdapter = {
    remote: false,
    label: 'On this device',
    top(board) { return (PP.Store.data.lb[board] || []).slice(0, 10); },
    submit(board, entry) {
      const d = PP.Store.data;
      const list = (d.lb[board] = d.lb[board] || []);
      const row = { name: String(entry.name || 'Explorer').slice(0, 18), score: entry.score | 0, correct: entry.correct | 0, at: Date.now() };
      list.push(row);
      list.sort((a, b) => b.score - a.score || a.at - b.at);
      d.lb[board] = list.slice(0, 10);
      PP.Store.save();
      return d.lb[board].indexOf(row) + 1;
    }
  };
  PP.Leaderboard = {
    adapter: localAdapter,
    get remote() { return this.adapter.remote; },
    get label() { return this.adapter.label; },
    /* Only scores from identical rules are compared: board ids carry mode, scope and bank version. */
    boardId(mode, scope) { return [mode, scope || 'all', 'bank' + PP.BANK.version, 'r' + PP.RULES_VERSION].join(':'); },
    top(board) { return this.adapter.top(board); },
    submit(board, entry) { return this.adapter.submit(board, entry); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
