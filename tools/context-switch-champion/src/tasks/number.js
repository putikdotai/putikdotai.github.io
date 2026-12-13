// Number Cruncher. Parity and magnitude use the same single digits (1–9, never 5) and two
// fixed response positions, so repeat and switch trials are directly comparable.
import { int, pick, shuffle } from '../core/rng.js';

export const RULES = {
  parity: { label: 'Odd or even?', short: 'Odd or even', icon: 'parity' },
  magnitude: { label: 'Below or above 5?', short: 'Below or above 5', icon: 'scale' },
  sum: { label: 'What is the total?', short: 'Add them', icon: 'plus' },
  largest: { label: 'Tap the largest', short: 'Largest', icon: 'up' },
  sequence: { label: 'What comes next?', short: 'Next in line', icon: 'seq' },
};
const opt = (id, label) => ({ id, label });
function three(r, answer, near) {
  const set = new Set([answer]);
  for (const d of shuffle(r, near)) { if (set.size === 3) break; if (d > 0 && d !== answer) set.add(d); }
  return shuffle(r, [...set]).map((n) => opt(String(n), String(n)));
}
export function makeTrial(r, rule, o = {}) {
  if (rule === 'parity' || rule === 'magnitude') {
    let d; do { d = int(r, 1, 9); } while (d === 5 || d === o.avoid);
    const answer = rule === 'parity' ? (d % 2 ? 'odd' : 'even') : d < 5 ? 'lo' : 'hi';
    const options = rule === 'parity' ? [opt('odd', 'Odd'), opt('even', 'Even')] : [opt('lo', 'Below 5'), opt('hi', 'Above 5')];
    return { module: 'number', rule, stim: { kind: 'digit', value: d }, options, answer, key: 'number', stimKey: d };
  }
  if (rule === 'sum') {
    const a = int(r, 2, 9), b = int(r, 1, 9), s = a + b;
    return { module: 'number', rule, stim: { kind: 'text', value: `${a} + ${b}` }, options: three(r, s, [s - 1, s + 1, s - 2, s + 2, s + 10]), answer: String(s), key: 'number-sum', stimKey: s };
  }
  if (rule === 'largest') {
    const set = new Set(); while (set.size < 3) set.add(int(r, 11, 98));
    const nums = [...set]; const max = Math.max(...nums);
    return { module: 'number', rule, stim: { kind: 'none' }, options: nums.map((n) => opt(String(n), String(n))), answer: String(max), key: 'number-largest', stimKey: max };
  }
  // sequence: an obvious step (+2, +3, +5, +10 or ×2)
  const kind = pick(r, ['+2', '+3', '+5', '+10', 'x2']);
  const start = kind === 'x2' ? int(r, 1, 6) : int(r, 1, 20);
  const seq = [start]; for (let i = 0; i < 3; i++) seq.push(kind === 'x2' ? seq[i] * 2 : seq[i] + Number(kind.slice(1)));
  const ans = seq.pop();
  return { module: 'number', rule, stim: { kind: 'text', value: `${seq.join(', ')}, ?` }, options: three(r, ans, [ans + 1, ans - 1, ans + 2, ans - 2, ans * 2]), answer: String(ans), key: 'number-seq', stimKey: ans };
}
export function explain(t) {
  const v = t.stim.value;
  if (t.rule === 'parity') return `${v} is ${v % 2 ? 'odd' : 'even'}.`;
  if (t.rule === 'magnitude') return `${v} is ${v < 5 ? 'below' : 'above'} 5.`;
  if (t.rule === 'sum') return `${v} = ${t.answer}.`;
  if (t.rule === 'largest') return `${t.answer} is the largest.`;
  return `The pattern continues with ${t.answer}.`;
}
