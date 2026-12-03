/* Ride Rush — sound and haptics. Original Web Audio synthesis, muted by default.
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
    g.gain.exponentialRampToValueAtTime(o.gain == null ? 0.35 : o.gain, t0 + (o.attack || 0.008));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master); osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  function noise(start, dur, gain, freq, type) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + start, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; f.type = type || 'bandpass'; f.frequency.value = freq || 1800;
    g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master); src.start(t0); src.stop(t0 + dur + 0.02);
  }
  const st = (f, n) => f * Math.pow(2, n / 12);

  const Sfx = {
    get enabled() { return enabled; },
    setEnabled(v) { enabled = !!v; if (enabled && ensure()) tone(880, 0, 0.08, { type: 'triangle', gain: 0.16 }); },
    select() { if (!ensure()) return; tone(660, 0, 0.05, { type: 'triangle', gain: 0.14 }); },
    assign() { if (!ensure()) return; tone(587, 0, 0.07, { type: 'triangle', gain: 0.22 }); tone(880, 0.06, 0.1, { type: 'triangle', gain: 0.2 }); },
    pickup() { if (!ensure()) return; noise(0, 0.05, 0.12, 900); tone(784, 0.04, 0.12, { type: 'sine', gain: 0.24 }); tone(1175, 0.11, 0.14, { type: 'sine', gain: 0.18 }); },
    complete(combo, vip) {
      if (!ensure()) return;
      const base = st(784, Math.min(combo, 12));
      [0, 4, 7].forEach((n, i) => tone(st(base, n), i * 0.06, 0.2, { type: 'triangle', gain: 0.22 }));
      if (vip) [12, 16].forEach((n, i) => tone(st(base, n), 0.2 + i * 0.06, 0.25, { type: 'sine', gain: 0.18 }));
      noise(0, 0.04, 0.05, 6000, 'highpass');
    },
    cancel() { if (!ensure()) return; tone(392, 0, 0.18, { type: 'sawtooth', gain: 0.09, to: 262 }); tone(330, 0.14, 0.26, { type: 'sawtooth', gain: 0.08, to: 196 }); },
    milestone(level) { if (!ensure()) return; const b = st(1046, Math.min(level, 5)); [0, 5, 9, 12].forEach((n, i) => tone(st(b, n), i * 0.05, 0.22, { type: 'sine', gain: 0.15 })); },
    power() { if (!ensure()) return; tone(330, 0, 0.32, { type: 'sawtooth', gain: 0.08, to: 990 }); tone(660, 0.05, 0.28, { type: 'triangle', gain: 0.12, to: 1320 }); },
    event() { if (!ensure()) return; tone(440, 0, 0.14, { type: 'square', gain: 0.09 }); tone(554, 0.16, 0.2, { type: 'square', gain: 0.09 }); },
    driver() { if (!ensure()) return; tone(110, 0, 0.45, { type: 'sawtooth', gain: 0.07, to: 220 }); tone(880, 0.35, 0.12, { type: 'triangle', gain: 0.16 }); },
    tick(sec) { if (!ensure()) return; tone(sec <= 1 ? 1480 : 1040, 0, 0.06, { type: 'square', gain: 0.09 }); },
    count(go) { if (!ensure()) return; tone(go ? 1318 : 660, 0, go ? 0.22 : 0.09, { type: 'square', gain: 0.08 }); },
    end() { if (!ensure()) return; [784, 659, 523].forEach((f, i) => tone(f, i * 0.15, 0.3, { type: 'triangle', gain: 0.2 })); },
    best() { if (!ensure()) return; [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.32, { type: 'triangle', gain: 0.24 })); tone(1568, 0.46, 0.6, { type: 'sine', gain: 0.18 }); }
  };
  function buzz(p) { try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(p); } catch (e) { /* unsupported */ } }

  root.RideRushAudio = { Sfx, buzz };
})(typeof window !== 'undefined' ? window : globalThis);
