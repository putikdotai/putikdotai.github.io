// Rule Roulette. Every option matches the target on exactly one attribute, so the option
// that was right under the previous rule is always there as a lure (perseveration).
import { pick, shuffle } from '../core/rng.js';

export const SHAPES = ['circle', 'triangle', 'square', 'diamond'];
export const COLORS = ['lav', 'cyan', 'mint', 'amber'];
export const PATTERNS = ['solid', 'stripes', 'dots', 'ring'];
export const COUNTS = [1, 2, 3];
export const RULES = {
  shape: { label: 'Match the shape', short: 'Shape', icon: 'shape' },
  color: { label: 'Match the colour', short: 'Colour', icon: 'drop', alt: { label: 'Match the pattern', short: 'Pattern', icon: 'pattern' } },
  count: { label: 'Match the number', short: 'Number', icon: 'count' },
};
const DIM = { shape: 'shape', color: 'fill', count: 'n' };
const other = (r, list, not) => pick(r, list.filter((x) => x !== not));

export function makeTrial(r, rule, o = {}) {
  const fills = o.access ? PATTERNS : COLORS;
  const target = { shape: pick(r, SHAPES), fill: pick(r, fills), n: pick(r, COUNTS) };
  const make = (dim) => ({
    shape: dim === 'shape' ? target.shape : other(r, SHAPES, target.shape),
    fill: dim === 'fill' ? target.fill : other(r, fills, target.fill),
    n: dim === 'n' ? target.n : other(r, COUNTS, target.n),
    match: dim,
  });
  const cards = shuffle(r, [make('shape'), make('fill'), make('n')]).map((c, i) => ({ ...c, id: 'abc'[i] }));
  const answer = cards.find((c) => c.match === DIM[rule]).id;
  const lure = o.prevRule && o.prevRule !== rule ? cards.find((c) => c.match === DIM[o.prevRule])?.id : null;
  return { module: 'roulette', rule, stim: { kind: 'card', target, access: !!o.access }, options: cards.map((c) => ({ id: c.id, card: c })), answer, lure, key: 'roulette', stimKey: target.shape + target.fill + target.n };
}
const NAME = { lav: 'lavender', cyan: 'cyan', mint: 'mint', amber: 'amber', solid: 'solid', stripes: 'striped', dots: 'dotted', ring: 'outlined' };
export function explain(t, picked) {
  const c = t.options.find((x) => x.id === t.answer).card;
  const what = t.rule === 'shape' ? `the same shape (${c.shape})` : t.rule === 'count' ? `the same number (${c.n})` : `the same ${t.stim.access ? 'pattern' : 'colour'} (${NAME[c.fill]})`;
  const p = picked && t.options.find((x) => x.id === picked);
  const was = p && p.card.match !== { shape: 'shape', color: 'fill', count: 'n' }[t.rule] ? ` Yours matched the ${p.card.match === 'n' ? 'number' : p.card.match === 'fill' ? (t.stim.access ? 'pattern' : 'colour') : 'shape'}.` : '';
  return `The right card has ${what}.${was}`;
}
