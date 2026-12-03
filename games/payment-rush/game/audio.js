/* Payment Rush — sound and haptics.
   Every effect is synthesised with the Web Audio API: no files to load.
   Muted by default; the AudioContext is only created after the player turns sound on. */
(function (root) {
  'use strict';

  let ctx = null, master = null, enabled = false;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.22;
        master.connect(ctx.destination);
      } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, start, dur, opt) {
    opt = opt || {};
    const t0 = ctx.currentTime + start;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t0 + dur);
    const peak = opt.gain == null ? 0.4 : opt.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + (opt.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }

  let noiseBuf = null;
  function noise(start, dur, gain, hp) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + start;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = hp || 4000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }

  const semis = (base, n) => base * Math.pow(2, n / 12);

  const Sfx = {
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v;
      if (enabled && ensure()) tone(1046, 0, 0.08, { type: 'triangle', gain: 0.18 });
    },
    // Ka-ching that climbs a semitone per combo step (capped at an octave).
    pay(combo) {
      if (!ensure()) return;
      const f = semis(880, Math.min(combo, 12));
      noise(0, 0.035, 0.07, 6500);
      tone(f, 0, 0.07, { type: 'triangle', gain: 0.32 });
      tone(f * 1.5, 0.045, 0.17, { type: 'sine', gain: 0.26 });
    },
    vip() {
      if (!ensure()) return;
      [0, 4, 7, 12, 16].forEach((n, i) => tone(semis(1046, n), i * 0.05, 0.22, { type: 'triangle', gain: 0.24 }));
      noise(0.02, 0.08, 0.06, 8000);
    },
    fraud() {
      if (!ensure()) return;
      tone(190, 0, 0.3, { type: 'square', gain: 0.14, to: 75 });
      tone(127, 0.02, 0.26, { type: 'sawtooth', gain: 0.07, to: 60 });
    },
    declined() {
      if (!ensure()) return;
      tone(260, 0, 0.13, { type: 'triangle', gain: 0.22, to: 150 });
    },
    miss() {
      if (!ensure()) return;
      tone(420, 0, 0.09, { type: 'sine', gain: 0.06, to: 300 });
    },
    power() {
      if (!ensure()) return;
      tone(420, 0, 0.3, { type: 'sine', gain: 0.26, to: 1260 });
      tone(630, 0.05, 0.28, { type: 'triangle', gain: 0.12, to: 1890 });
    },
    shield() {
      if (!ensure()) return;
      tone(980, 0, 0.12, { type: 'triangle', gain: 0.2 });
      tone(740, 0.08, 0.2, { type: 'triangle', gain: 0.16 });
    },
    milestone(level) {
      if (!ensure()) return;
      const base = semis(1318, Math.min(level, 5));
      [0, 5, 9].forEach((n, i) => tone(semis(base, n), i * 0.045, 0.2, { type: 'sine', gain: 0.16 }));
    },
    event() {
      if (!ensure()) return;
      tone(523, 0, 0.11, { type: 'square', gain: 0.1 });
      tone(784, 0.12, 0.18, { type: 'square', gain: 0.1 });
    },
    tick(sec) {
      if (!ensure()) return;
      tone(sec <= 1 ? 1480 : 1040, 0, 0.06, { type: 'square', gain: 0.1 });
    },
    count(final) {
      if (!ensure()) return;
      tone(final ? 1318 : 660, 0, final ? 0.22 : 0.09, { type: 'square', gain: 0.09 });
    },
    end() {
      if (!ensure()) return;
      tone(784, 0, 0.18, { type: 'triangle', gain: 0.2 });
      tone(659, 0.15, 0.18, { type: 'triangle', gain: 0.2 });
      tone(523, 0.3, 0.4, { type: 'triangle', gain: 0.2 });
    },
    best() {
      if (!ensure()) return;
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.32, { type: 'triangle', gain: 0.24 }));
      tone(1568, 0.46, 0.6, { type: 'sine', gain: 0.18 });
      noise(0.46, 0.25, 0.05, 9000);
    },

    // ---- Payment Rush 2.0 additions (the sounds above are unchanged) ----
    authStart() { if (!ensure()) return; tone(700, 0, 0.07, { type: 'sine', gain: 0.14 }); },
    authReady() {
      if (!ensure()) return;
      tone(1175, 0, 0.07, { type: 'triangle', gain: 0.2 });
      tone(1568, 0.07, 0.1, { type: 'triangle', gain: 0.18 });
    },
    busy() { if (!ensure()) return; tone(330, 0, 0.06, { type: 'square', gain: 0.06 }); tone(330, 0.09, 0.06, { type: 'square', gain: 0.06 }); },
    proc() { if (!ensure()) return; noise(0, 0.05, 0.04, 3000); },
    alarm() {
      if (!ensure()) return;
      tone(880, 0, 0.12, { type: 'square', gain: 0.08 });
      tone(660, 0.14, 0.12, { type: 'square', gain: 0.08 });
    },
    route() { if (!ensure()) return; tone(520, 0, 0.05, { type: 'triangle', gain: 0.14 }); tone(780, 0.04, 0.07, { type: 'triangle', gain: 0.12 }); },
    hurt() { if (!ensure()) return; tone(150, 0, 0.22, { type: 'sawtooth', gain: 0.1, to: 70 }); },
    blocked() { if (!ensure()) return; tone(1400, 0, 0.05, { type: 'sine', gain: 0.08 }); },
    fixed() { if (!ensure()) return; tone(988, 0, 0.06, { type: 'triangle', gain: 0.2 }); tone(1318, 0.05, 0.12, { type: 'triangle', gain: 0.18 }); },
    star(n) { if (!ensure()) return; tone(semis(880, n * 4), 0, 0.25, { type: 'triangle', gain: 0.22 }); noise(0, 0.06, 0.05, 8000); },
    unlock() {
      if (!ensure()) return;
      [0, 7, 12, 19].forEach((n, i) => tone(semis(659, n), i * 0.08, 0.3, { type: 'triangle', gain: 0.2 }));
    },
    victory() {
      if (!ensure()) return;
      [0, 4, 7, 12].forEach((n, i) => tone(semis(523, n), i * 0.12, 0.36, { type: 'square', gain: 0.1 }));
      [0, 4, 7].forEach(n => tone(semis(1046, n), 0.5, 0.7, { type: 'triangle', gain: 0.14 }));
    },
    defeat() {
      if (!ensure()) return;
      [0, -3, -6, -10].forEach((n, i) => tone(semis(392, n), i * 0.16, 0.3, { type: 'triangle', gain: 0.16 }));
    },
    achievement() {
      if (!ensure()) return;
      tone(1318, 0, 0.12, { type: 'sine', gain: 0.18 });
      tone(1976, 0.1, 0.3, { type: 'sine', gain: 0.16 });
    }
  };

  // Haptics follow the sound toggle: a player who wants feedback gets both.
  function buzz(pattern) {
    if (!enabled) return;
    try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(pattern); } catch (e) { /* unsupported */ }
  }

  root.PaymentRushAudio = { Sfx, buzz };
})(typeof window !== 'undefined' ? window : globalThis);
