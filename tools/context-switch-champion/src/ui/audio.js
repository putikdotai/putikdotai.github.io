// Tiny synthesised sound effects (no audio files). Started from a tap, as browsers require.
let ctx = null, on = true;
export const setSound = (v) => { on = v; };
function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; } } if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
export function unlock() { ac(); }
function tone(freq, dur, { type = 'sine', vol = 0.06, at = 0, slide = 0 } = {}) {
  if (!on) return; const c = ac(); if (!c) return;
  const t = c.currentTime + at; const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  right: () => { tone(660, 0.09); tone(990, 0.12, { at: 0.05 }); },
  wrong: () => tone(180, 0.18, { type: 'triangle', vol: 0.07, slide: 0.7 }),
  switch: () => tone(420, 0.16, { type: 'triangle', vol: 0.05, slide: 1.8 }),
  note: () => { tone(1240, 0.07, { vol: 0.04 }); tone(1560, 0.09, { vol: 0.035, at: 0.06 }); },
  urgent: () => { tone(880, 0.08, { type: 'square', vol: 0.03 }); tone(880, 0.08, { type: 'square', vol: 0.03, at: 0.13 }); },
  resume: () => { tone(523, 0.1); tone(659, 0.1, { at: 0.07 }); tone(784, 0.16, { at: 0.14 }); },
  phase: () => { tone(330, 0.35, { vol: 0.04, slide: 1.5 }); tone(495, 0.35, { vol: 0.03, at: 0.05, slide: 1.5 }); },
  lock: () => tone(300, 0.12, { type: 'triangle', vol: 0.05, slide: 0.6 }),
  tick: () => tone(1000, 0.03, { vol: 0.025 }),
  end: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, { at: i * 0.09, vol: 0.05 })); },
};
