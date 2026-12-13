// The session engine: task state, the "director" that decides what comes next, interruption
// scheduling, scoring and the raw records analytics are computed from. No DOM: the UI drives it
// with tick(dt) and player actions, and the play-test bots drive it the same way.
import { rng, pick, int, range, shuffle } from '../core/rng.js';
import * as C from './config.js';
import { MODULES } from '../tasks/index.js';
import { makeVault, scoreRecall } from '../tasks/memory.js';
import { makeNote, BOSS_LINES } from '../tasks/notify.js';
import { summarise } from './analytics.js';

export class Session {
  constructor({ mode = 'rush', seed = String(Date.now()), access = false } = {}) {
    this.mode = mode; this.seed = String(seed); this.access = access;
    this.plan = C.PLANS[mode];
    this.t = 0; this.score = 0; this.streak = 0; this.bestStreak = 0;
    this.contexts = []; this.active = null; this.ctxSeq = 0; this.trialSeq = 0; this.noteSeq = 0; this.fxSeq = 0;
    this.newCtxCount = 0; this.lastModule = null;
    this.notes = []; this.fx = [];
    this.focus = { charges: this.plan.focusCharges, until: 0 };
    this.rec = { trials: [], triage: [], resumes: [], memory: [], unnecessary: 0, completed: 0, dropped: 0, singleTask: 0, criticalMissed: 0, pauses: 0, phase: 0 };
    this.choose = false; this.chooseSince = 0;
    this.load = 0; this.stress = 0; this.overSince = 0;
    this.boss = this.plan.boss ? { ...this.plan.boss, hpLeft: this.plan.boss.hp } : null;
    this.paused = false; this.over = false; this.result = null;
    // Named streams: the n-th of each thing is the same for every player of a seed.
    this.rNoteTime = rng(this.seed + ':note-time'); this.rNote = rng(this.seed + ':note');
    this.rInt = rng(this.seed + ':interrupt'); this.rSpawn = rng(this.seed + ':spawn');
    this.phaseIdx = -1; this.enterPhase(0);
    this.next();
  }

  /* ---------- helpers ---------- */
  get phase() { return this.plan.phases[this.phaseIdx]; }
  ctx(id) { return this.contexts.find((c) => c.id === id); }
  activeCtx() { return this.active ? this.ctx(this.active) : null; }
  open(state) { return this.contexts.filter((c) => c.state === state); }
  say(text, kind = 'info', pts = 0) { this.fx.push({ id: ++this.fxSeq, text, kind, pts, t: this.t }); if (this.fx.length > 12) this.fx.shift(); }
  add(pts, label, kind) { this.score = Math.max(0, this.score + pts); if (label) this.say(label, kind || (pts >= 0 ? 'good' : 'bad'), pts); }
  hit() { this.streak = 0; }
  good() { this.streak++; if (this.streak > this.bestStreak) this.bestStreak = this.streak; if (this.streak === 15 && this.plan.focusCharges) { this.focus.charges++; this.say('Streak 15: +1 Focus', 'info'); } }
  mult() { return C.comboFor(this.streak) * (this.phase.mult || 1); }

  enterPhase(i) {
    this.phaseIdx = i; this.rec.phase = Math.max(this.rec.phase, i); this.phaseCount = 0;
    const p = this.phase;
    this.nextNoteAt = p.notify ? this.t + range(this.rNoteTime, p.notify.gap) * (i === 0 || this.t < 1 ? 0.6 : 1) : Infinity;
    this.nextIntAt = p.interrupt ? this.t + range(this.rInt, p.interrupt.gap) : Infinity;
    this.nextSpawnAt = p.spawn ? this.t + range(this.rSpawn, p.spawn.gap) : Infinity;
    if (i > 0 || this.mode !== 'boss') this.say(p.name, 'phase');
  }

  /* ---------- time ---------- */
  tick(dt) {
    if (this.over || this.paused) return;
    this.t += Math.min(dt, 250);
    const P = this.plan.phases; let i = this.phaseIdx;
    while (i + 1 < P.length && this.t >= P[i + 1].start) i++;
    if (i !== this.phaseIdx) this.enterPhase(i);
    if (this.plan.duration && this.t >= this.plan.duration) return this.end('time');
    const p = this.phase;
    if (this.t >= this.nextNoteAt) { this.deliverNote(); this.nextNoteAt = this.t + range(this.rNoteTime, p.notify.gap); }
    if (this.t >= this.nextIntAt) this.tryInterrupt();
    if (this.t >= this.nextSpawnAt) { this.spawnWork(); this.nextSpawnAt = this.t + range(this.rSpawn, p.spawn.gap); }
    if (this.focus.until && this.t >= this.focus.until) this.endFocus();
    for (const n of this.notes) if (n.state === 'pending' && this.t >= n.exp) this.expireNote(n);
    for (const c of this.contexts) if (c.state === 'suspended' && c.deadline && this.t >= c.deadline) this.drop(c);
    const a = this.activeCtx();
    if (a && a.vault && a.vault.stage === 'memorize' && this.t >= a.vault.showUntil) this.lockVault(a.id);
    if (a && a.trial && !a.trial.answered && this.t >= a.trial.readyAt + a.trial.window) this.timeout(a);
    if (this.plan.load) this.updateLoad(dt);
    if (this.boss && this.stress >= 100) this.end('stress');
  }
  pause() { if (this.over || this.paused) return; this.paused = true; this.rec.pauses++; const a = this.activeCtx(); if (a && a.trial) a.trial.disturbed = true; }
  resume() { this.paused = false; }

  /* ---------- contexts ---------- */
  createContext(o = {}) {
    const p = this.phase; const idx = ++this.ctxSeq;
    // Main tasks, interruptions and queued work each have their own numbered stream, so the
    // n-th main task is the same for every player of a seed, whatever else happened.
    const main = !o.interrupter && !o.urgent && !o.waiting;
    const vaultOpen = this.contexts.some((c) => c.vault && ['active', 'suspended'].includes(c.state));
    const memoryTurn = main && p.memory && !vaultOpen && this.phaseCount > 0 && this.phaseCount % p.memory.every === 0;
    if (main) { this.newCtxCount++; this.phaseCount++; }
    const name = o.stream || (main ? `n${this.phaseIdx}.${this.phaseCount}` : o.interrupter ? 'i' + (this.intSeq = (this.intSeq || 0) + 1) : 'x' + idx);
    const r = rng(this.seed + ':ctx:' + name);
    let module = o.module || (memoryTurn ? 'memory' : null);
    if (!module && main) module = this.mainModule(this.phaseIdx, this.phaseCount);
    if (!module) { const pool = p.modules.length > 1 ? p.modules.filter((m) => m !== this.lastModule) : p.modules; module = pick(r, pool); }
    const c = { id: idx, module, r, state: 'new', done: 0, correct: 0, lastRule: null, trial: null, switchedAway: false, justResumed: false, deadline: 0, created: this.t, ...o.flags };
    c.title = o.title || pick(r, C.CONTEXT_TITLES[module]);
    if (module === 'memory') {
      c.vault = makeVault(r, p.memory ? p.memory.len : 3); c.steps = 1; c.memoryDeadline = p.memory ? p.memory.deadline : 30000;
    } else {
      const rules = (p.rules[module] || C.RUSH.phases[3].rules[module]).slice();
      c.steps = o.steps || int(r, p.steps[0], p.steps[1]);
      const seq = [pick(r, rules)];
      for (let k = 1; k < c.steps; k++) { const prev = seq[k - 1]; seq.push(rules.length > 1 && r() < p.switchP ? pick(r, rules.filter((x) => x !== prev)) : prev); }
      c.rules = seq;
    }
    c.interrupter = !!o.interrupter; c.urgent = !!o.urgent;
    this.contexts.push(c); this.lastModule = module;
    return c;
  }
  /** The k-th main task's module in a phase depends only on seed, phase and k (never repeats the previous one). */
  mainModule(ph, k) {
    const memo = (this._mm ||= {}); const id = ph + '.' + k; if (memo[id]) return memo[id];
    const mods = this.plan.phases[ph].modules; const prev = k > 1 ? this.mainModule(ph, k - 1) : null;
    const pool = mods.length > 1 ? mods.filter((m) => m !== prev) : mods;
    return (memo[id] = pick(rng(this.seed + ':mod:' + id), pool));
  }
  activate(c) {
    const resumed = c.state === 'suspended';
    c.state = 'active'; this.active = c.id; this.choose = false;
    if (resumed) { c.resumedNow = true; c.justResumed = !!c.recoverable; c.resumeAt = this.t; c.deadline = 0; }
    if (c.vault) {
      if (c.vault.stage === 'memorize') c.vault.showUntil = this.t + c.vault.showFor;
      else if (c.vault.stage === 'locked') c.vault.stage = 'recall';
      return;
    }
    this.newTrial(c);
  }
  suspend(c, voluntary) {
    if (c.trial && !c.trial.answered) { this.record(c, c.trial, { abandoned: true }); c.trial = null; }
    c.state = 'suspended'; c.suspendedAt = this.t;
    if (!c.deadline) c.deadline = this.t + (c.vault ? c.memoryDeadline : C.RESUME_DEADLINE);
    if (voluntary) c.switchedAway = true;
    c.recoverable = !voluntary;
    if (this.active === c.id) this.active = null;
  }
  drop(c) {
    c.state = 'dropped'; this.rec.dropped++; this.hit();
    if (c.vault) { this.rec.memory.push({ len: c.vault.len, right: 0, total: c.vault.len, expired: true }); this.rec.resumes.push({ module: 'memory', correct: false, expired: true }); this.say('The vault timed out. It happens.', 'bad'); }
    else this.say(`Dropped: ${c.title}`, 'bad');
    if (this.plan.load) this.stress += 8;
  }
  next() {
    if (this.over) return;
    if (this.open('suspended').length) { this.active = null; this.choose = true; this.chooseSince = this.t; return; }
    const waiting = this.open('waiting');
    if (waiting.length) return this.activate(waiting[0]);
    this.activate(this.createContext());
  }
  complete(c) {
    c.state = 'done'; c.trial = null; this.rec.completed++;
    if (this.active === c.id) this.active = null;
    if (!c.vault && c.steps >= 3) {
      const share = c.correct / c.steps;
      if (share >= 0.75) this.add(Math.round(C.SCORE.multiStage * share), `Task done: ${c.title}`);
      if (!c.switchedAway && share === 1) { this.rec.singleTask++; this.add(C.SCORE.singleTask, 'Finished before switching'); }
    }
    if (this.plan.load && !c.vault && c.steps >= 2 && c.correct / c.steps < 0.5) {
      this.say('Too many mistakes. It’s back in the queue.', 'bad');
      this.addWaiting(c.module, 'Redo: ' + c.title.replace(/^Redo: /, ''));
    }
    this.next();
  }
  /** A tab tap. Leaving unfinished work for anything other than an emergency costs points. */
  openTab(id) {
    if (this.over || this.paused) return;
    const target = this.ctx(id);
    if (!target || target.id === this.active || !['suspended', 'waiting'].includes(target.state)) return;
    const cur = this.activeCtx();
    if (cur) {
      this.rec.unnecessary++; this.hit();
      this.add(C.SCORE.unnecessary, 'You multitasked your way into another task.', 'bad');
      if (this.plan.load) this.stress += 5;
      this.suspend(cur, true);
    }
    this.activate(target);
  }

  /* ---------- steps ---------- */
  newTrial(c) {
    const rule = c.rules[c.done];
    const t = MODULES[c.module].makeTrial(c.r, rule, { access: this.access, prevRule: c.lastRule, avoid: c.lastStim });
    t.id = ++this.trialSeq; t.ctx = c.id; t.readyAt = this.t + C.ITI; t.window = this.phase.window;
    t.transition = c.resumedNow ? 'resume' : c.lastRule == null ? 'start' : rule === c.lastRule ? 'repeat' : 'switch';
    t.mixed = new Set(this.phase.rules[c.module] || []).size > 1; // only mixed-rule tasks count for switch cost
    if (c.slow) { t.readyAt += 700; c.slow = false; }
    if (c.done === 0 && (c.interrupter || c.urgent) && t.transition === 'start') t.readyAt += 650;  // a short pause after a mistake, showing the right answer
    t.disturbed = false; t.phase = this.phaseIdx; c.resumedNow = false;
    c.trial = t;
  }
  answer(trialId, optionId, rt) {
    const c = this.activeCtx(); const t = c && c.trial;
    if (!t || t.id !== trialId || t.answered || this.over || this.paused || this.t < t.readyAt) return null;
    t.answered = true;
    const guess = rt != null && rt < C.SCORE.anticipationMs; // no onset timestamp: still an answer, just untimed
    const correct = optionId === t.answer && !guess;
    this.record(c, t, { correct, rt, guess, picked: optionId });
    let pts;
    if (correct) {
      this.good();
      pts = Math.round((C.SCORE.correct + (t.transition === 'switch' ? C.SCORE.switchBonus : 0)) * this.mult());
      if (rt != null) pts += Math.round(C.SCORE.speedMax * Math.min(1, Math.max(0, (2000 - rt) / 1300)));
      this.add(pts, t.transition === 'switch' ? 'Clean switch' : null);
      if (c.justResumed) { this.rec.resumes.push({ module: c.module, correct: true, time: this.t - c.resumeAt }); this.add(C.SCORE.recovery, 'Context Recovery Bonus', 'good'); }
      if (this.boss) this.bossHit(this.boss.hitStep);
    } else {
      this.hit(); c.slow = true; this.add(C.SCORE.wrong, guess ? 'Too fast to be a decision' : null, 'bad');
      if (this.plan.load) this.stress += 5;
      if (c.justResumed) this.rec.resumes.push({ module: c.module, correct: false, time: this.t - c.resumeAt });
      if (this.boss) this.stress += 4;
    }
    c.justResumed = false; c.done++; c.correct += correct ? 1 : 0; c.lastRule = t.rule; c.lastStim = t.stimKey;
    if (c.done >= c.steps) this.complete(c); else this.newTrial(c);
    return { correct, answer: t.answer, trial: t };
  }
  timeout(c) {
    const t = c.trial; t.answered = true; t.timedOut = true;
    this.record(c, t, { correct: false, timeout: true }); this.hit(); this.say('Too slow. It happens.', 'bad');
    if (c.justResumed) { this.rec.resumes.push({ module: c.module, correct: false, time: this.t - c.resumeAt }); c.justResumed = false; }
    c.done++; c.lastRule = t.rule; c.lastStim = t.stimKey;
    if (c.done >= c.steps) this.complete(c); else this.newTrial(c);
  }
  record(c, t, o) {
    this.rec.trials.push({
      id: t.id, ctx: c.id, module: t.module, key: t.key, rule: t.rule, transition: t.transition, phase: t.phase, t: this.t,
      correct: !!o.correct, rt: o.rt ?? null, timeout: !!o.timeout, abandoned: !!o.abandoned, guess: !!o.guess,
      lure: t.lure && o.picked === t.lure, mixed: !!t.mixed, valid: !o.timeout && !o.abandoned && !o.guess && !t.disturbed && o.rt != null,
    });
  }

  /* ---------- memory vault ---------- */
  lockVault(id) {
    const c = this.ctx(id); if (!c || !c.vault || c.vault.stage !== 'memorize' || this.active !== id) return;
    c.vault.stage = 'locked'; this.suspend(c, false); c.deadline = this.t + c.memoryDeadline;
    this.say('Vault locked. Hold that thought.', 'info');
    this.activate(this.createContext({ interrupter: true, steps: int(c.r, 2, 3), title: pick(c.r, C.INTERRUPT_TITLES) }));
  }
  vaultTap(id, symbol) {
    const c = this.ctx(id); if (!c || !c.vault || c.vault.stage !== 'recall' || this.active !== id || this.paused || this.over) return;
    const v = c.vault; if (v.input.length >= v.len) return;
    if (!v.input.length) v.firstTap = this.t;
    v.input.push(symbol);
    if (v.input.length === v.len) this.finishVault(c);
  }
  vaultUndo(id) { const c = this.ctx(id); if (c && c.vault && c.vault.stage === 'recall') c.vault.input.pop(); }
  finishVault(c) {
    const v = c.vault; const right = scoreRecall(v.seq, v.input); const all = right === v.len;
    v.stage = 'done'; v.right = right;
    this.rec.memory.push({ len: v.len, right, total: v.len });
    this.rec.resumes.push({ module: 'memory', correct: all, time: (v.firstTap ?? this.t) - c.resumeAt });
    if (all) {
      this.good();
      this.add(Math.round((C.SCORE.memoryItem * right + C.SCORE.multiStage) * (this.phase.mult || 1)), 'Vault cracked');
      this.add(C.SCORE.recovery, 'You remembered what you were doing. Incredible.', 'good');
    } else {
      this.hit(); this.add(C.SCORE.memoryItem * right, `${right} of ${v.len} in the right place`, right ? 'info' : 'bad');
    }
    c.justResumed = false; c.done = 1; c.correct = all ? 1 : 0;
    this.complete(c);
  }

  /* ---------- notifications ---------- */
  deliverNote() {
    const p = this.phase; const n = makeNote(this.rNote, p.notify.mix);
    n.id = ++this.noteSeq; n.at = this.t; n.exp = this.t + (n.critical ? C.NOTE_LIFE.now : C.NOTE_LIFE.other);
    n.state = this.focus.until > this.t && !n.critical ? 'held' : 'pending';
    if (p.notify.fake) n.shout = BOSS_LINES[n.id % BOSS_LINES.length];
    this.notes.push(n);
    const a = this.activeCtx(); if (a && a.trial && n.state === 'pending') a.trial.distracted = true;
  }
  triage(id, action) {
    const n = this.notes.find((x) => x.id === id);
    if (!n || n.state !== 'pending' || this.over || this.paused) return;
    n.state = 'done'; n.choice = action;
    const correct = action === n.action;
    const a = this.activeCtx(); if (a && a.trial && !a.trial.answered) a.trial.disturbed = true;
    this.rec.triage.push({ kind: n.kind, action: n.action, choice: action, correct, time: this.t - n.at, critical: n.critical });
    if (correct) {
      this.good(); this.add(C.SCORE.triage, action === 'later' ? 'Deferred. Good call.' : action === 'dismiss' ? 'Dismissed.' : 'On it.');
      if (this.boss) { this.bossHit(this.boss.hitTriage); this.stress = Math.max(0, this.stress - 3); }
      if (this.plan.load) this.stress = Math.max(0, this.stress - 5); // a handled inbox is a lighter head
      if (action === 'now') this.urgent(n);
      if (action === 'later' && n.kind === 'aidraft' && this.phase.aiDrafts) this.addWaiting('aiqc', 'Agent draft to review');
    } else {
      this.hit();
      if (n.critical) { this.rec.criticalMissed++; this.add(C.SCORE.criticalMissed, 'That one really was urgent.', 'bad'); }
      else if (action === 'now') { this.rec.unnecessary++; this.add(C.SCORE.triageWrong, 'Everything is urgent. Apparently.', 'bad'); }
      else this.add(C.SCORE.triageWrong, action === 'dismiss' ? 'That one needed a reply.' : 'That one needed nothing.', 'bad');
      if (this.boss) this.stress += this.boss.stressWrong;
      if (this.plan.load) this.stress += 6;
    }
    n.correct = correct;
  }
  expireNote(n) {
    n.state = 'expired';
    this.rec.triage.push({ kind: n.kind, action: n.action, choice: null, correct: n.action === 'dismiss', time: null, critical: n.critical, expired: true });
    if (n.action === 'dismiss') return; // ignoring an FYI is fine
    this.hit();
    if (n.critical) { this.rec.criticalMissed++; this.add(C.SCORE.criticalMissed, n.kind === 'incident' ? 'The incident escalated.' : 'The approval window closed.', 'bad'); }
    else this.add(C.SCORE.askLost, 'That ask got lost.', 'bad');
    if (this.boss) this.stress += this.boss.stressMissed;
    if (this.plan.load) { // ignored work doesn't disappear: it comes back, unplanned
      this.stress += n.critical ? 18 : 12;
      if (n.kind === 'aidraft') this.addWaiting('aiqc', 'Agent draft to review');
      if (n.kind === 'incident') { this.addWaiting('aiqc', 'Incident fallout'); this.addWaiting('number', 'Incident fallout: the numbers'); }
    }
  }
  urgent(n) {
    const cur = this.activeCtx();
    const c = this.createContext({ module: 'aiqc', urgent: true, steps: 1, title: n.kind === 'incident' ? 'Incident: check the fix' : 'Approval: check it first', stream: 'u' + n.id });
    if (cur) this.suspend(cur, false);
    this.activate(c);
  }
  addWaiting(module, title) {
    this.waitSeq = (this.waitSeq || 0) + 1;
    const c = this.createContext({ module, waiting: true, steps: module === 'aiqc' ? 1 : undefined, title, stream: 'w' + this.waitSeq });
    c.state = 'waiting';
    if (!this.active && !this.choose) this.next();
  }
  spawnWork() {
    const p = this.phase; const r = this.rSpawn;
    const vaultOpen = this.contexts.some((c) => c.vault && ['active', 'suspended', 'waiting'].includes(c.state));
    const x = r();
    if (p.memory && !vaultOpen && x < 0.14) this.addWaiting('memory', pick(r, C.CONTEXT_TITLES.memory));
    else if (x < 0.5) this.addWaiting('aiqc', pick(r, C.CONTEXT_TITLES.aiqc));
    else { const m = pick(r, p.modules); this.addWaiting(m, pick(r, C.CONTEXT_TITLES[m])); }
  }
  tryInterrupt() {
    const p = this.phase; const cur = this.activeCtx();
    const ok = cur && !cur.vault && !cur.urgent && !cur.interrupter && cur.trial && cur.done > 0 && cur.done < cur.steps && this.open('suspended').length < p.maxSuspended;
    if (!ok) { this.nextIntAt = this.t + 2000; return; }
    this.nextIntAt = this.t + range(this.rInt, p.interrupt.gap);
    this.say(`Incoming: ${pick(this.rInt, C.INTERRUPT_TITLES)}`, 'info');
    this.suspend(cur, false);
    this.activate(this.createContext({ interrupter: true, steps: int(this.rInt, 2, 3), title: pick(this.rInt, C.INTERRUPT_TITLES) }));
  }

  /* ---------- focus mode ---------- */
  useFocus() {
    if (this.over || this.paused || this.focus.charges <= 0 || this.focus.until > this.t) return false;
    this.focus.charges--; this.focus.until = this.t + C.FOCUS_MS;
    for (const n of this.notes) if (n.state === 'pending' && !n.critical) { n.state = 'held'; }
    this.say('Focus Mode: non-critical notifications held for 12 s', 'info');
    return true;
  }
  endFocus() {
    this.focus.until = 0;
    for (const n of this.notes) if (n.state === 'held') { n.state = 'pending'; n.at = this.t; n.exp = this.t + C.NOTE_LIFE.other; }
  }

  /* ---------- AI Overload load meter and boss ---------- */
  updateLoad(dt) {
    const L = this.plan.load;
    this.stress = Math.max(0, this.stress - (L.decay * dt) / 1000);
    const pending = this.notes.filter((n) => n.state === 'pending').length;
    this.load = Math.min(100, this.open('waiting').length * L.waiting + this.open('suspended').length * L.suspended + pending * L.note + this.stress);
    if (this.load >= L.max) { if (!this.overSince) this.overSince = this.t; if (this.t - this.overSince > 2500) this.end('overload'); }
    else this.overSince = 0;
  }
  bossHit(n) { if (!this.boss) return; this.boss.hpLeft = Math.max(0, this.boss.hpLeft - n); if (this.boss.hpLeft === 0) { this.add(1000, 'Boss defeated', 'good'); this.end('boss'); } }

  /* ---------- end ---------- */
  end(reason) {
    if (this.over) return;
    this.over = true; this.endReason = reason;
    for (const c of this.contexts) if (c.vault && ['suspended', 'active'].includes(c.state) && c.vault.stage !== 'memorize') {
      this.rec.memory.push({ len: c.vault.len, right: 0, total: c.vault.len, unfinished: true });
    }
    this.result = summarise(this);
  }
  snapshotNotes() { return this.notes.filter((n) => n.state === 'pending' || n.state === 'held'); }
}
