// Color Conflict (Stroop-inspired). Fixed button order, so word and ink trials share one
// response mapping. Colour-free mode swaps ink for position: LEFT or RIGHT, written on the left or right.
import { pick } from '../core/rng.js';

export const INKS = { purple: '#b9a3ff', blue: '#5cc8ff', green: '#4fe0a4', orange: '#ffb547' };
export const RULES = {
  word: { label: 'What does it say?', short: 'Read the word', icon: 'read', alt: { label: 'What does it say?', short: 'Read the word', icon: 'read' } },
  ink: { label: 'What colour is the ink?', short: 'Name the ink', icon: 'drop', alt: { label: 'Which side is it on?', short: 'Name the side', icon: 'scale' } },
};
export function makeTrial(r, rule, o = {}) {
  if (o.access) {
    const word = pick(r, ['left', 'right']); const side = r() < 0.75 ? (word === 'left' ? 'right' : 'left') : word;
    return { module: 'stroop', rule, stim: { kind: 'side', word, side }, options: [{ id: 'left', label: 'Left' }, { id: 'right', label: 'Right' }], answer: rule === 'word' ? word : side, key: 'stroop-a', stimKey: word + side };
  }
  const names = Object.keys(INKS);
  const word = pick(r, names); const ink = r() < 0.75 ? pick(r, names.filter((n) => n !== word)) : word;
  return { module: 'stroop', rule, stim: { kind: 'stroop', word, ink }, options: names.map((n) => ({ id: n, label: n[0].toUpperCase() + n.slice(1), swatch: INKS[n] })), answer: rule === 'word' ? word : ink, key: 'stroop', stimKey: word + ink };
}
export function explain(t) {
  if (t.stim.kind === 'side') return t.rule === 'word' ? `It says ${t.stim.word.toUpperCase()}, wherever it sits.` : `It sits on the ${t.stim.side}, whatever it says.`;
  return t.rule === 'word' ? `It says ${t.stim.word.toUpperCase()}, whatever the ink.` : `The ink is ${t.stim.ink}, whatever the word says.`;
}
