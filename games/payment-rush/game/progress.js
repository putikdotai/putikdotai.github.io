/* Payment Rush 2.0 — progress and storage.
   Two local keys, both namespaced to Payment Rush:
     paymentRush.v1  the original Classic Normal record { best, last, plays }. Untouched
                     in shape, still read by the putik.ai Games card.
     paymentRush.v2  everything new: Classic Hard/Expert, World Tour, Boss Battles,
                     Daily Challenge history and streak, achievements and preferences.
   Nothing is ever cleared. Unknown or older v2 data is migrated field by field. */
(function (root) {
  'use strict';
  const M = root.PaymentRushModes;
  const KEY = 'paymentRush.v2';
  const SCHEMA = 1;

  function blank() {
    return {
      schema: SCHEMA,
      classic: { hard: { best: 0, last: null, plays: 0 }, expert: { best: 0, last: null, plays: 0 } },
      tour: {},            // cityId: { best, stars, plays }
      bosses: {},          // bossId: { best, won, plays, wins, fastest }
      daily: { history: {}, streak: 0, bestStreak: 0, lastDate: null }, // history[date] = { id, best, plays, version }
      achievements: {},    // id: ISO timestamp unlocked
      totals: { payments: 0, fraudBlocked: 0, runs: 0 },
      seen: { cities: ['dubai'], bosses: ['meltdown'] }, // unlocks already celebrated
      prefs: {}
    };
  }
  function obj(v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : null; }
  function migrate(raw) {
    const d = blank();
    const r = obj(raw);
    if (!r) return d;
    // copy every known section, keeping anything valid and ignoring garbage
    for (const lvl of ['hard', 'expert']) if (obj(r.classic) && obj(r.classic[lvl])) Object.assign(d.classic[lvl], r.classic[lvl]);
    if (obj(r.tour)) for (const k in r.tour) if (obj(r.tour[k])) d.tour[k] = Object.assign({ best: 0, stars: 0, plays: 0 }, r.tour[k]);
    if (obj(r.bosses)) for (const k in r.bosses) if (obj(r.bosses[k])) d.bosses[k] = Object.assign({ best: 0, won: false, plays: 0, wins: 0, fastest: null }, r.bosses[k]);
    if (obj(r.daily)) {
      Object.assign(d.daily, r.daily);
      d.daily.history = obj(r.daily.history) || {};
    }
    if (obj(r.achievements)) d.achievements = Object.assign({}, r.achievements);
    if (obj(r.totals)) Object.assign(d.totals, r.totals);
    if (obj(r.seen)) { if (Array.isArray(r.seen.cities)) d.seen.cities = r.seen.cities; if (Array.isArray(r.seen.bosses)) d.seen.bosses = r.seen.bosses; }
    if (obj(r.prefs)) d.prefs = Object.assign({}, r.prefs);
    d.schema = SCHEMA;
    return d;
  }

  let mem = null;
  function read(key) { try { return JSON.parse(root.localStorage.getItem(key)); } catch (e) { return null; } }
  function write() { try { root.localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* private mode: keep in memory */ } }
  function load() {
    if (mem) return mem;
    let raw = null;
    try { raw = root.localStorage.getItem(KEY); } catch (e) { /* unavailable */ }
    const parsed = read(KEY);
    // Never lose data: anything unreadable is kept aside before a fresh record is written
    if (raw && !obj(parsed)) { try { root.localStorage.setItem(KEY + '.unreadable', raw); } catch (e) { /* ignore */ } }
    mem = migrate(parsed);
    // Players who already played Classic keep the credit for it
    const v1 = read('paymentRush.v1');
    if (v1 && v1.plays > 0 && !mem.achievements.firstPayment && v1.best > 0) mem.achievements.firstPayment = new Date().toISOString();
    write();
    return mem;
  }
  function reload() { mem = null; return load(); }

  // ---------- derived ----------
  function starsFor(city, score) { let n = 0; city.stars.forEach(t => { if (score >= t) n++; }); return n; }
  function cityUnlocked(i) { const d = load(); return i === 0 || ((d.tour[M.CITIES[i - 1].id] || {}).stars || 0) >= 1; }
  function bossUnlocked(i) { const d = load(); return i === 0 || !!(d.bosses[M.BOSSES[i - 1].id] || {}).won; }
  function tourSummary() {
    const d = load();
    let stars = 0, unlocked = 0;
    M.CITIES.forEach((c, i) => { stars += (d.tour[c.id] || {}).stars || 0; if (cityUnlocked(i)) unlocked++; });
    const max = M.CITIES.length * 3;
    return { stars, max, unlocked, total: M.CITIES.length, pct: Math.round(stars / max * 100) };
  }
  function bossSummary() {
    const d = load();
    const won = M.BOSSES.filter(b => (d.bosses[b.id] || {}).won).length;
    return { won, total: M.BOSSES.length };
  }
  function dayDiff(a, b) { return M.dayNumber(b) - M.dayNumber(a); }
  function streakNow(today) {
    const d = load().daily;
    if (!d.lastDate) return 0;
    const gap = dayDiff(d.lastDate, today);
    return gap <= 1 ? d.streak : 0;
  }

  // ---------- recording a finished run ----------
  // returns { best, prevBest, stars, prevStars, newUnlock, achievements: [ids], streak }
  function record(mode, id, R, extra) {
    const d = load();
    const out = { achievements: [] };
    d.totals.runs++;
    d.totals.payments += R.payments || 0;
    d.totals.fraudBlocked += R.dodged || 0;

    if (mode === 'classic') {
      const slot = d.classic[id];
      out.prevBest = slot.best;
      slot.plays++;
      slot.last = { gmv: R.gmv, payments: R.payments, accuracy: R.accuracy, maxCombo: R.maxCombo };
      if (R.gmv > slot.best) slot.best = R.gmv;
      out.best = slot.best;
    } else if (mode === 'tour') {
      const c = M.CITIES.find(x => x.id === id);
      const slot = d.tour[id] = d.tour[id] || { best: 0, stars: 0, plays: 0 };
      out.prevBest = slot.best; out.prevStars = slot.stars;
      const wasNextLocked = c.index + 1 < M.CITIES.length && !cityUnlocked(c.index + 1);
      slot.plays++;
      if (R.score > slot.best) slot.best = R.score;
      out.runStars = starsFor(c, R.score);
      slot.stars = Math.max(slot.stars, out.runStars);
      out.best = slot.best; out.stars = slot.stars;
      if (wasNextLocked && cityUnlocked(c.index + 1)) out.newUnlock = M.CITIES[c.index + 1];
    } else if (mode === 'boss') {
      const b = M.BOSSES.find(x => x.id === id);
      const slot = d.bosses[id] = d.bosses[id] || { best: 0, won: false, plays: 0, wins: 0, fastest: null };
      out.prevBest = slot.best;
      const wasNextLocked = b.index + 1 < M.BOSSES.length && !bossUnlocked(b.index + 1);
      slot.plays++;
      if (R.outcome === 'win') {
        slot.wins++;
        out.firstWin = !slot.won;
        slot.won = true;
        if (slot.fastest == null || R.seconds < slot.fastest) slot.fastest = R.seconds;
      }
      if (R.score > slot.best) slot.best = R.score;
      out.best = slot.best;
      if (wasNextLocked && bossUnlocked(b.index + 1)) out.newUnlock = M.BOSSES[b.index + 1];
    } else if (mode === 'daily') {
      const date = extra.date;
      const h = d.daily.history[date] = d.daily.history[date] || { id, best: 0, plays: 0, version: M.DAILY_VERSION };
      out.prevBest = h.best;
      h.plays++;
      if (R.score > h.best) h.best = R.score;
      out.best = h.best;
      if (d.daily.lastDate !== date) {
        const gap = d.daily.lastDate ? dayDiff(d.daily.lastDate, date) : 99;
        d.daily.streak = gap === 1 ? d.daily.streak + 1 : 1;
        d.daily.lastDate = date;
        d.daily.bestStreak = Math.max(d.daily.bestStreak || 0, d.daily.streak);
      }
      out.streak = d.daily.streak;
      // keep the last 60 days of history
      const keys = Object.keys(d.daily.history).sort();
      while (keys.length > 60) delete d.daily.history[keys.shift()];
    }

    // achievements
    const has = k => !!d.achievements[k];
    const give = k => { if (!has(k)) { d.achievements[k] = new Date().toISOString(); out.achievements.push(k); } };
    if (R.payments > 0) give('firstPayment');
    const mistakes = R.mistakes != null ? R.mistakes : (R.fraud + R.declined);
    if (R.payments >= 15 && mistakes === 0 && R.outcome !== 'fail') give('perfectCheckout');
    if (R.maxCombo >= 20) give('comboKing');
    if (d.totals.fraudBlocked >= 50) give('fraudHunter');
    if (M.CITIES.every(c => ((d.tour[c.id] || {}).stars || 0) >= 1)) give('globetrotter');
    if (M.CITIES.every(c => ((d.tour[c.id] || {}).stars || 0) >= 3)) give('worldChampion');
    if ((d.bosses.meltdown || {}).won) give('gatewaySurvivor');
    if ((d.bosses.blackfriday || {}).won) give('blackFridayLegend');
    if ((d.daily.bestStreak || 0) >= 7) give('dailyHabit');
    if ((d.bosses.final || {}).won) give('paymentLegend');

    write();
    return out;
  }

  function markSeen(kind, id) { const d = load(); if (!d.seen[kind].includes(id)) { d.seen[kind].push(id); write(); } }
  function pref(k, v) { const d = load(); if (v === undefined) return d.prefs[k]; d.prefs[k] = v; write(); return v; }

  root.PaymentRushProgress = { KEY, SCHEMA, load, reload, migrate, record, starsFor, cityUnlocked, bossUnlocked, tourSummary, bossSummary, streakNow, markSeen, pref };
  if (typeof module !== 'undefined') module.exports = root.PaymentRushProgress;
})(typeof window !== 'undefined' ? window : globalThis);
