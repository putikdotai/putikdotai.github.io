// Practice Lab: untimed practice on one module. Difficulty adapts to recent accuracy (allowed
// here, never in Switch Rush, Daily or Benchmark). Wrong answers explain themselves and can be retried.
import { rng, pick } from '../core/rng.js';
import { MODULES, ruleInfo } from '../tasks/index.js';
import { makeVault, scoreRecall } from '../tasks/memory.js';
import { makeNote, explain as noteExplain, BOSS_LINES } from '../tasks/notify.js';

const LEVELS = {
  number: [{ rules: ['parity'], p: 0 }, { rules: ['parity', 'magnitude'], p: 0.35 }, { rules: ['parity', 'magnitude'], p: 0.55 }, { rules: ['parity', 'magnitude', 'sum', 'sequence'], p: 0.6 }, { rules: ['parity', 'magnitude', 'sum', 'sequence', 'largest'], p: 0.7 }],
  roulette: [{ rules: ['shape', 'color'], p: 0.25 }, { rules: ['shape', 'color'], p: 0.5 }, { rules: ['shape', 'color', 'count'], p: 0.45 }, { rules: ['shape', 'color', 'count'], p: 0.65 }],
  stroop: [{ rules: ['ink'], p: 0 }, { rules: ['word', 'ink'], p: 0.3 }, { rules: ['word', 'ink'], p: 0.55 }],
  aiqc: [{ rules: ['review'], p: 0 }],
  memory: [3, 4, 5, 6].map((len) => ({ len })),
  notify: [{ fake: false }, { fake: true }],
};
export const GYM_INFO = {
  number: 'Odd or even, below or above 5, then simple sums and sequences. The rule banner tells you which.',
  roulette: 'Each card matches the target in one way only. Match by whatever the banner says, and ignore the rest.',
  stroop: 'Read the word, or name the ink colour, as the banner asks. The word will try to win.',
  memory: 'Memorise the sequence, answer one quick question, then rebuild the sequence in order.',
  notify: 'Decide now, later or dismiss using the rules card. Later levels shout URGENT at everything.',
  aiqc: 'Read the instruction, then check the AI output: approve it, or name the one problem.',
};

export class Gym {
  constructor(module, { access = false, seed = String(Date.now()) } = {}) {
    this.module = module; this.access = access; this.r = rng('gym:' + module + ':' + seed);
    this.level = 0; this.recent = []; this.n = 0; this.right = 0; this.lastRule = null; this.streak = 0; this.best = 0;
    this.items = 0; this.retrying = false; this.byRule = {}; this.startLevel = 0;
    this.next();
  }
  get levels() { return LEVELS[this.module]; }
  next() {
    this.feedback = null; this.retrying = false; this.items++;
    const L = this.levels[this.level];
    if (this.module === 'memory') { this.vault = makeVault(this.r, L.len); this.stage = 'memorize'; this.trial = null; return; }
    if (this.module === 'notify') { this.note = makeNote(this.r, { now: 0.34, later: 0.33, dismiss: 0.33 }); if (L.fake) this.note.shout = pick(this.r, BOSS_LINES); this.trial = null; return; }
    const rule = this.lastRule && L.rules.includes(this.lastRule) && this.r() >= L.p ? this.lastRule : pick(this.r, L.rules.filter((x) => L.rules.length === 1 || x !== this.lastRule || this.r() < 0.2));
    this.trial = MODULES[this.module].makeTrial(this.r, rule, { access: this.access, prevRule: this.lastRule });
    this.trial.switched = this.lastRule != null && rule !== this.lastRule;
    this.lastRule = rule;
  }
  lockVault() { if (this.stage !== 'memorize') return; this.stage = 'between'; this.trial = MODULES.number.makeTrial(this.r, 'parity', {}); }
  /** What the current item practises, for the end-of-set summary. */
  label() {
    if (this.module === 'memory') return `${this.vault.len}-symbol sequences`;
    if (this.module === 'notify') return { now: 'Now calls', later: 'Later calls', dismiss: 'Dismiss calls' }[this.note.action];
    if (this.module === 'aiqc') return { ok: 'Spotting good output', count: 'Too many items', number: 'Wrong numbers', order: 'Wrong order', missing: 'Missing requirements' }[this.trial.answer];
    return ruleInfo(this.module, this.trial.rule, this.access).label;
  }
  score(correct, explanation) {
    // A retry is practice: it gets feedback but doesn't change the stats or the level.
    if (this.retrying) { this.feedback = { correct, explanation, moved: 0, retry: true }; return this.feedback; }
    const k = this.label(); const t = (this.byRule[k] ||= [0, 0]); t[1]++; if (correct) t[0]++;
    this.n++; if (correct) { this.right++; this.streak++; this.best = Math.max(this.best, this.streak); } else this.streak = 0;
    this.recent.push(correct); if (this.recent.length > 8) this.recent.shift();
    const acc = this.recent.filter(Boolean).length / this.recent.length;
    let moved = 0;
    if (this.recent.length >= 6 && acc >= 0.9 && this.level < this.levels.length - 1) { this.level++; this.recent = []; moved = 1; }
    else if (this.recent.length >= 4 && acc < 0.6 && this.level > 0) { this.level--; this.recent = []; moved = -1; }
    this.feedback = { correct, explanation, moved };
    return this.feedback;
  }
  answer(id) {
    if (this.feedback) return this.feedback;
    if (this.module === 'memory' && this.stage === 'between') { this.stage = 'recall'; this.input = []; this.trial = null; return null; }
    const t = this.trial; const correct = id === t.answer;
    return this.score(correct, correct ? null : MODULES[this.module].explain(t, id));
  }
  triage(action) {
    if (this.feedback) return this.feedback;
    const correct = action === this.note.action;
    return this.score(correct, correct ? null : noteExplain(this.note));
  }
  tap(sym) {
    if (this.stage !== 'recall' || this.feedback) return;
    this.input.push(sym);
    if (this.input.length === this.vault.len) {
      const k = scoreRecall(this.vault.seq, this.input);
      this.score(k === this.vault.len, k === this.vault.len ? null : `${k} of ${this.vault.len} in the right place.`);
      this.stage = 'done';
    }
  }
  undo() { if (this.stage === 'recall' && this.input.length) this.input.pop(); }
  retry() { this.feedback = null; this.retrying = true; if (this.module === 'memory') { this.stage = 'memorize'; this.input = []; } }
  summary() {
    const rows = Object.entries(this.byRule).map(([k, [r, n]]) => ({ k, r, n, rate: r / n }));
    const hard = rows.filter((x) => x.n >= 2 && x.rate < 1).sort((a, b) => a.rate - b.rate)[0] || null;
    return { answered: this.n, right: this.right, accuracy: this.n ? Math.round((100 * this.right) / this.n) : null, best: this.best,
      level: this.level + 1, levels: this.levels.length, rows: rows.sort((a, b) => b.n - a.n), hard };
  }
}
