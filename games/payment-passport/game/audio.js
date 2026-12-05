/* Payment Passport: original synthesised sound effects (Web Audio). Muted by default. */
(function (root) {
  const PP = (root.PP = root.PP || {});
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch (e) { ctx = null; }
    return ctx;
  }
  function tone(freq, start, dur, type = 'sine', vol = 0.6, slide = 0) {
    const t0 = ctx.currentTime + start;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(start, dur, vol = 0.5, cutoff = 900) {
    const t0 = ctx.currentTime + start;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const src = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.value = vol;
    src.buffer = buf; src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  const SFX = {
    correct() { tone(660, 0, 0.12, 'triangle', 0.5); tone(990, 0.08, 0.22, 'triangle', 0.45); },
    wrong() { tone(220, 0, 0.22, 'sine', 0.4, -60); },
    stamp() { noise(0, 0.18, 0.9, 700); tone(90, 0, 0.2, 'sine', 0.7, -40); },
    combo() { tone(784, 0, 0.09, 'square', 0.18); tone(1046, 0.07, 0.14, 'square', 0.16); },
    tick() { tone(1200, 0, 0.04, 'square', 0.12); },
    chime() { tone(523, 0, 0.5, 'sine', 0.45); tone(659, 0.28, 0.6, 'sine', 0.4); },
    achievement() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.25, 'triangle', 0.35)); },
    record() { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.06, 0.3, 'triangle', 0.3)); },
    tap() { tone(520, 0, 0.05, 'sine', 0.2); }
  };

  PP.Audio = {
    enabled: false,
    setEnabled(on) {
      this.enabled = !!on;
      if (on) { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); }
    },
    play(name) {
      if (!this.enabled || !SFX[name]) return;
      if (!ensure()) return;
      try { SFX[name](); } catch (e) { /* audio is optional */ }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
