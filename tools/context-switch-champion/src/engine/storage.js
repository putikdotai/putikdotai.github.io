// Versioned local storage: personal bests, Daily results, session history and settings.
// Stays in this browser. No personal or health information is collected.
import { CONFIG_VERSION } from './config.js';
const KEY = 'contextSwitchChampion.v1';
const blank = () => ({ v: 1, best: {}, daily: {}, history: [], settings: { sound: true, access: false, calm: false }, played: 0 });
export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (!raw || raw.v !== 1) return blank();
    return { ...blank(), ...raw, settings: { ...blank().settings, ...(raw.settings || {}) } };
  } catch (e) { return blank(); }
}
export function save(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable: keep playing */ } }
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** Adds a finished session. Daily: the first complete attempt of the day is the official one.
 *  Benchmark and Daily runs that were paused are kept but marked interrupted, not compared. */
export function addResult(d, r) {
  const key = r.mode === 'daily' ? 'daily:' + today() : r.mode;
  const prev = d.best[key] ?? null;
  let official = true;
  if (r.mode === 'daily') { const day = today(); if (d.daily[day]) official = false; else if (!r.interrupted) d.daily[day] = { score: r.score, version: CONFIG_VERSION }; }
  const comparable = !r.interrupted && official;
  const metric = r.mode === 'overload' ? r.duration : r.score;
  const isBest = comparable && metric > 0 && (prev == null || metric > prev);
  if (isBest) d.best[key] = metric;
  d.history.push({ ...r, official, comparable, switchParts: undefined });
  if (d.history.length > 80) d.history.splice(0, d.history.length - 80);
  d.played++;
  save(d);
  return { isBest, prev, official, comparable };
}
