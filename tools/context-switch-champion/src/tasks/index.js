import * as number from './number.js';
import * as roulette from './roulette.js';
import * as stroop from './stroop.js';
import * as aiqc from './aiqc.js';
export const MODULES = { number, roulette, stroop, aiqc };
export const NAMES = { number: 'Number Cruncher', roulette: 'Rule Roulette', stroop: 'Color Conflict', aiqc: 'AI Quality Control', memory: 'Memory Vault', notify: 'Notification Ninja' };
export function ruleInfo(module, rule, access) {
  const r = MODULES[module]?.RULES?.[rule]; if (!r) return { label: '', short: '', icon: 'dot' };
  return access && r.alt ? r.alt : r;
}
