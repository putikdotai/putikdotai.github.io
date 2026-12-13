// Memory Vault: memorise a short sequence, get pulled away, come back and rebuild it.
// Symbols are distinct shapes drawn in one colour, so nothing depends on colour vision.
import { shuffle } from '../core/rng.js';

export const SYMBOLS = ['circle', 'triangle', 'square', 'diamond', 'star', 'plus', 'hex', 'bolt'];
export const NAMES = { circle: 'circle', triangle: 'triangle', square: 'square', diamond: 'diamond', star: 'star', plus: 'plus', hex: 'hexagon', bolt: 'bolt' };
export function makeVault(r, len) {
  const seq = shuffle(r, SYMBOLS).slice(0, len);
  const pad = shuffle(r, [...seq, ...shuffle(r, SYMBOLS.filter((s) => !seq.includes(s))).slice(0, Math.max(0, 6 - len))]);
  return { seq, pad, len, stage: 'memorize', input: [], showFor: 900 * len + 900 };
}
export const scoreRecall = (seq, input) => seq.reduce((n, s, i) => n + (input[i] === s ? 1 : 0), 0);
