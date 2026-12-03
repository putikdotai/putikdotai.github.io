/* Mega Sale Madness — sound and haptics. Original Web Audio synthesis, muted by default.
   The AudioContext is only created once the player turns sound on. */
(function (root) {
  'use strict';
  let ctx = null, master = null, enabled = false, noiseBuf = null;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.22; master.connect(ctx.destination); }
      catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f, start, dur, o) {
    o = o || {};
    const t0 = ctx.currentTime + start, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.gain == null ? 0.3 : o.gain, t0 + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master); osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  function noise(start, dur, gain, freq, type, q) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + start, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = type || 'bandpass'; f.frequency.value = freq || 1500; if (q) f.Q.value = q;
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t0); src.stop(t0 + dur + 0.02);
  }
  const st = (f, n) => f * Math.pow(2, n / 12);
  const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

  const Sfx = {
    get enabled() { return enabled; },
    setEnabled(v) { enabled = !!v; if (enabled && ensure()) tone(880, 0, 0.08, { type: 'triangle', gain: 0.14 }); },
    // cardboard: a soft thump and a little scrape
    pick() { if (!ensure()) return; noise(0, 0.07, 0.22, 380, 'lowpass'); noise(0.01, 0.05, 0.06, 2400, 'bandpass', 2); },
    drop() { if (!ensure()) return; noise(0, 0.08, 0.16, 300, 'lowpass'); },
    // scanner beep, then a chime that climbs with the combo
    sort(combo, kind) {
      if (!ensure()) return;
      tone(1760, 0, 0.05, { type: 'square', gain: 0.06 });
      const n = PENTA[Math.min(PENTA.length - 1, Math.floor(combo / 2))];
      const base = st(659, n);
      tone(base, 0.05, 0.16, { type: 'triangle', gain: 0.2 });
      tone(st(base, 7), 0.1, 0.2, { type: 'sine', gain: 0.12 });
      if (kind === 'express') [12, 16, 19].forEach((k, i) => tone(st(base, k), 0.16 + i * 0.05, 0.22, { type: 'sine', gain: 0.12 }));
      noise(0.04, 0.09, 0.1, 260, 'lowpass');
    },
    reject() { if (!ensure()) return; noise(0, 0.12, 0.28, 180, 'lowpass'); tone(523, 0.06, 0.12, { type: 'triangle', gain: 0.16 }); tone(784, 0.12, 0.16, { type: 'triangle', gain: 0.14 }); },
    mistake() { if (!ensure()) return; tone(220, 0, 0.16, { type: 'sawtooth', gain: 0.1, to: 150 }); tone(196, 0.13, 0.22, { type: 'square', gain: 0.06, to: 130 }); },
    missed() { if (!ensure()) return; noise(0, 0.18, 0.2, 140, 'lowpass'); tone(160, 0.02, 0.18, { type: 'triangle', gain: 0.1, to: 110 }); },
    bounce() { if (!ensure()) return; tone(330, 0, 0.08, { type: 'square', gain: 0.07 }); tone(260, 0.08, 0.1, { type: 'square', gain: 0.07 }); },
    milestone(level) { if (!ensure()) return; const b = st(784, Math.min(level, 6) * 2); [0, 4, 7, 12].forEach((k, i) => tone(st(b, k), i * 0.05, 0.24, { type: 'triangle', gain: 0.14 })); },
    event() { if (!ensure()) return; [0, 4, 7, 12, 16].forEach((k, i) => tone(st(523, k), i * 0.07, 0.2, { type: 'square', gain: 0.06 })); noise(0.3, 0.25, 0.08, 6000, 'highpass'); },
    incident() { if (!ensure()) return; for (let i = 0; i < 3; i++) { tone(880, i * 0.22, 0.12, { type: 'square', gain: 0.07 }); tone(660, i * 0.22 + 0.11, 0.1, { type: 'square', gain: 0.07 }); } },
    fixed() { if (!ensure()) return; tone(262, 0, 0.3, { type: 'sawtooth', gain: 0.06, to: 1047 }); tone(1047, 0.28, 0.15, { type: 'triangle', gain: 0.16 }); },
    mystery() { if (!ensure()) return; [0, 7, 12, 16, 19, 24].forEach((k, i) => tone(st(587, k), i * 0.045, 0.2, { type: 'sine', gain: 0.13 })); noise(0, 0.3, 0.06, 7000, 'highpass'); },
    warn() { if (!ensure()) return; tone(440, 0, 0.3, { type: 'sawtooth', gain: 0.06, to: 660 }); tone(440, 0.32, 0.3, { type: 'sawtooth', gain: 0.06, to: 660 }); },
    tick(sec) { if (!ensure()) return; tone(sec <= 1 ? 1568 : 1175, 0, 0.06, { type: 'square', gain: 0.08 }); },
    count(go) { if (!ensure()) return; tone(go ? 1319 : 659, 0, go ? 0.22 : 0.09, { type: 'square', gain: 0.07 }); },
    end() { if (!ensure()) return; [784, 659, 523].forEach((f, i) => tone(f, i * 0.14, 0.3, { type: 'triangle', gain: 0.18 })); },
    over() { if (!ensure()) return; noise(0, 0.6, 0.25, 200, 'lowpass'); [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.14, 0.3, { type: 'sawtooth', gain: 0.06 })); },
    best() { if (!ensure()) return; [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.32, { type: 'triangle', gain: 0.2 })); tone(1568, 0.5, 0.6, { type: 'sine', gain: 0.16 }); }
  };
  function buzz(p) { try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(p); } catch (e) { /* unsupported */ } }

  root.MegaSaleAudio = { Sfx, buzz };
})(typeof window !== 'undefined' ? window : globalThis);
