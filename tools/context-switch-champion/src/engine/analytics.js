// Performance review, computed only from what the session recorded.
// Switch cost = median correct RT on rule-switch trials minus median correct RT on repeat
// trials, within the same task module (same stimuli, response mapping and difficulty), using
// only consecutive steps of one task. Task changes, resumptions, timeouts, guesses and steps
// disturbed by a pause or a notification decision are excluded.
import { median } from '../core/rng.js';
import { titleFor, CONFIG_VERSION } from './config.js';

export const MIN_PER_CELL = 3;    // valid correct trials per module, for switch and for repeat
export const MIN_TOTAL = 8;       // switch trials and repeat trials across modules, before an estimate is shown

export function switchCost(trials) {
  const byKey = {};
  for (const t of trials) {
    if (!t.valid || !t.correct || !t.mixed || (t.transition !== 'switch' && t.transition !== 'repeat')) continue;
    if (t.key === 'aiqc') continue; // one rule only: no rule switches to compare
    (byKey[t.key] ||= { switch: [], repeat: [] })[t.transition].push(t.rt);
  }
  const parts = [];
  for (const [key, v] of Object.entries(byKey)) {
    if (v.switch.length >= MIN_PER_CELL && v.repeat.length >= MIN_PER_CELL) {
      parts.push({ key, cost: median(v.switch) - median(v.repeat), n: Math.min(v.switch.length, v.repeat.length), nSw: v.switch.length, nRep: v.repeat.length, sw: median(v.switch), rep: median(v.repeat) });
    }
  }
  const n = parts.reduce((s, p) => s + p.n, 0);
  const nSw = parts.reduce((s, p) => s + p.nSw, 0), nRep = parts.reduce((s, p) => s + p.nRep, 0);
  if (nSw < MIN_TOTAL || nRep < MIN_TOTAL) return { cost: null, n, nSw, nRep, parts, need: MIN_TOTAL };
  const cost = parts.reduce((s, p) => s + p.cost * p.n, 0) / n;
  const w = (f) => parts.reduce((s, p) => s + p[f] * p.n, 0) / n;
  return { cost: Math.round(cost), n, nSw, nRep, parts, sw: Math.round(w('sw')), rep: Math.round(w('rep')) };
}

const pct = (a, b) => (b ? Math.round((100 * a) / b) : null);

export function summarise(s) {
  const tr = s.rec.trials.filter((t) => !t.abandoned);
  const right = tr.filter((t) => t.correct).length;
  const valid = tr.filter((t) => t.valid && t.correct);
  const of = (tx) => tr.filter((t) => t.transition === tx);
  const sw = of('switch'), rep = of('repeat');
  const sc = switchCost(s.rec.trials);
  const lowAcc = tr.length && right / tr.length < 0.7; // too many errors for a fair timing estimate
  const res = s.rec.resumes; const resOk = res.filter((r) => r.correct);
  const mem = s.rec.memory; const memRight = mem.reduce((a, m) => a + m.right, 0); const memTotal = mem.reduce((a, m) => a + m.total, 0);
  const tri = s.rec.triage.filter((x) => !(x.expired && x.action === 'dismiss')); // ignoring an FYI is fine, not a decision
  const triOk = tri.filter((x) => x.correct).length;
  const crit = s.rec.triage.filter((x) => x.critical); const critOk = crit.filter((x) => x.correct && !x.expired).length;
  const deferOk = s.rec.triage.filter((x) => x.action === 'later' && x.choice === 'later').length;
  const accuracy = pct(right, tr.length);
  const t = titleFor(s.score, s.mode, s.t / 1000);
  return {
    version: CONFIG_VERSION, mode: s.mode, seed: s.seed, access: s.access, endedBy: s.endReason,
    score: s.score, title: t.title, titleLine: t.line, rank: t.rank,
    duration: Math.round(s.t), phase: s.rec.phase, phaseName: s.plan.phases[s.rec.phase].name,
    steps: tr.length, accuracy,
    medianRt: median(valid.map((t) => t.rt)),
    switchAcc: pct(sw.filter((t) => t.correct).length, sw.length), repeatAcc: pct(rep.filter((t) => t.correct).length, rep.length),
    nSwitch: sw.length, nRepeat: rep.length,
    switchCost: lowAcc ? null : sc.cost, switchCostWhy: lowAcc ? 'accuracy' : sc.cost == null ? 'data' : null, switchCostN: sc.n, nSwValid: sc.nSw || 0, nRepValid: sc.nRep || 0, switchRt: sc.sw ?? null, repeatRt: sc.rep ?? null, switchParts: sc.parts,
    perseveration: tr.filter((t) => t.lure).length,
    recoveries: resOk.length, resumes: res.length, resumeAcc: pct(resOk.length, res.length),
    resumeTime: median(resOk.map((r) => r.time).filter((x) => x != null)),
    memoryAcc: pct(memRight, memTotal), vaults: mem.length, vaultsCracked: mem.filter((m) => m.right === m.total).length,
    notifAcc: pct(triOk, tri.length), notifs: tri.length, critical: crit.length, criticalOk: critOk, deferOk,
    bestStreak: s.bestStreak, completed: s.rec.completed, dropped: s.rec.dropped,
    unnecessary: s.rec.unnecessary, singleTask: s.rec.singleTask, timeouts: tr.filter((t) => t.timeout).length,
    pauses: s.rec.pauses, interrupted: s.rec.pauses > 0,
    boss: s.boss ? { won: s.endReason === 'boss', hpLeft: s.boss.hpLeft } : null,
    when: Date.now(),
  };
}

/** Game-specific skill indicators, 0–100, from recent sessions. Not clinical, not percentiles. */
export function profile(history) {
  const recent = history.filter((h) => h.mode !== 'gym').slice(-10);
  if (!recent.length) return null;
  const avg = (f) => { const v = recent.map(f).filter((x) => x != null && !Number.isNaN(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const clamp = (x) => (x == null ? null : Math.max(0, Math.min(100, Math.round(x))));
  const costs = recent.map((h) => h.switchCost).filter((x) => x != null);
  return [
    { id: 'switching', label: 'Switching efficiency', value: costs.length ? clamp(100 - (avg((h) => h.switchCost) / 6)) * 0.6 + clamp(avg((h) => h.switchAcc)) * 0.4 : null, note: 'Smaller in-game switch cost and accurate switch steps', gym: 'roulette' },
    { id: 'accuracy', label: 'Accuracy', value: clamp(avg((h) => h.accuracy)), note: 'Correct steps across all tasks', gym: 'number' },
    { id: 'memory', label: 'Memory recall', value: clamp(avg((h) => h.memoryAcc)), note: 'Vault symbols back in the right place', gym: 'memory' },
    { id: 'recovery', label: 'Context recovery', value: clamp(avg((h) => h.resumeAcc)), note: 'Right first answer after returning to a task', gym: 'memory' },
    { id: 'distraction', label: 'Distraction management', value: clamp(avg((h) => (h.notifAcc ?? 100) - Math.min(40, (h.unnecessary || 0) * 8))), note: 'Correct notification calls, few needless switches', gym: 'notify' },
    { id: 'priority', label: 'Prioritisation', value: clamp(avg((h) => (h.critical ? (100 * h.criticalOk) / h.critical : null))), note: 'Urgent items handled in time', gym: 'notify' },
  ].map((x) => ({ ...x, value: x.value == null ? null : Math.round(x.value) }));
}
