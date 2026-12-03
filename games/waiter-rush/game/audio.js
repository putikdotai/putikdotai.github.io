/* Waiter Rush — sound and haptics, synthesised with the Web Audio API (no files).
   Muted by default; the AudioContext is created only after the player turns sound on. */
(function (root) {
  'use strict';

  let ctx = null, master = null, musicBus = null, enabled = false;
  let musicTimer = 0, nextBeat = 0, beat = 0, energy = 0;

  function ensure() {
    if (!enabled) return null;
    if (!ctx) {
      const AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
        master = ctx.createGain(); master.gain.value = 0.22; master.connect(ctx.destination);
        musicBus = ctx.createGain(); musicBus.gain.value = 0.22; musicBus.connect(master);
      } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f, start, dur, o) {
    o = o || {};
    const t0 = ctx.currentTime + start;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.gain == null ? 0.3 : o.gain, t0 + (o.attack || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(o.bus || master);
    osc.start(t0); osc.stop(t0 + dur + 0.03);
  }
  let noiseBuf = null;
  function noise(start, dur, gain, freq, type, bus) {
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = ctx.currentTime + start;
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type || 'highpass'; f.frequency.value = freq || 3000;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(bus || master);
    src.start(t0); src.stop(t0 + dur + 0.02);
  }
  const semis = (b, n) => b * Math.pow(2, n / 12);

  // A light, original bistro swing whose tempo follows the dining room
  const CHORDS = [[0, 4, 7, 11], [5, 9, 12, 16], [2, 5, 9, 12], [7, 11, 14, 17]];
  function schedule() {
    if (!ctx || !enabled) return;
    const spb = 60 / (96 + energy * 4) / 2;
    while (nextBeat < ctx.currentTime + 0.15) {
      const t = nextBeat - ctx.currentTime;
      const step = beat % 16, bar = Math.floor(beat / 16) % 4, ch = CHORDS[bar];
      if (step % 4 === 0) tone(semis(110, ch[0] - 12 + (step === 8 ? 7 : 0)), t, spb * 1.8, { type: 'triangle', gain: 0.28, bus: musicBus });
      if (step % 4 === 2) noise(t, 0.05, 0.05, 6000, 'highpass', musicBus);
      if (step === 4 || step === 12) ch.slice(1).forEach(n => tone(semis(220, n), t, spb * 1.2, { type: 'sine', gain: 0.06, bus: musicBus }));
      if (energy >= 3 && (step === 6 || step === 14)) tone(semis(440, ch[(beat >> 1) % 4]), t, 0.1, { type: 'triangle', gain: 0.06, bus: musicBus });
      if (energy >= 6 && step % 2 === 1) noise(t, 0.03, 0.03, 8000, 'highpass', musicBus);
      nextBeat += spb; beat++;
    }
  }

  const Sfx = {
    get enabled() { return enabled; },
    setEnabled(v) {
      enabled = !!v;
      if (enabled && ensure()) tone(880, 0, 0.08, { type: 'triangle', gain: 0.16 });
      if (!enabled) Sfx.musicStop();
    },
    musicStart() {
      if (!ensure() || musicTimer) return;
      nextBeat = ctx.currentTime + 0.05; beat = 0;
      musicTimer = setInterval(schedule, 50);
    },
    musicStop() { clearInterval(musicTimer); musicTimer = 0; },
    setEnergy(n) { energy = Math.min(10, n); },
    tap() { if (!ensure()) return; tone(1200, 0, 0.04, { type: 'triangle', gain: 0.08 }); },
    cancel() { if (!ensure()) return; tone(500, 0, 0.07, { type: 'triangle', gain: 0.08, to: 300 }); },
    nope() { if (!ensure()) return; tone(220, 0, 0.08, { type: 'square', gain: 0.05 }); },
    step() { if (!ensure()) return; noise(0, 0.03, 0.03, 1500, 'bandpass'); },
    bell() { if (!ensure()) return; tone(2093, 0, 0.5, { type: 'sine', gain: 0.14 }); tone(4186, 0, 0.25, { type: 'sine', gain: 0.04 }); },
    door() { if (!ensure()) return; tone(1318, 0, 0.2, { type: 'sine', gain: 0.12 }); tone(1046, 0.12, 0.3, { type: 'sine', gain: 0.12 }); },
    seat() { if (!ensure()) return; noise(0, 0.08, 0.06, 500, 'lowpass'); tone(660, 0.02, 0.1, { type: 'triangle', gain: 0.12 }); },
    order() { if (!ensure()) return; noise(0, 0.1, 0.05, 4000, 'bandpass'); tone(880, 0.06, 0.08, { type: 'triangle', gain: 0.12 }); tone(1175, 0.13, 0.1, { type: 'triangle', gain: 0.12 }); },
    pickup() { if (!ensure()) return; tone(1568, 0, 0.05, { type: 'triangle', gain: 0.1 }); noise(0, 0.05, 0.06, 5000); },
    serve() { if (!ensure()) return; noise(0, 0.05, 0.08, 3000, 'bandpass'); [0, 4, 7].forEach((n, i) => tone(semis(784, n), 0.04 + i * 0.06, 0.18, { type: 'triangle', gain: 0.16 })); },
    request() { if (!ensure()) return; tone(1046, 0, 0.1, { type: 'sine', gain: 0.12 }); tone(1318, 0.09, 0.12, { type: 'sine', gain: 0.1 }); },
    tip(n) {
      if (!ensure()) return;
      const k = Math.min(6, 2 + Math.floor(n / 10));
      for (let i = 0; i < k; i++) tone(semis(1760, (i * 5) % 12), i * 0.05, 0.12, { type: 'square', gain: 0.05 });
      tone(2637, k * 0.05, 0.25, { type: 'sine', gain: 0.12 });
    },
    qr() { if (!ensure()) return; tone(1975, 0, 0.06, { type: 'sine', gain: 0.12 }); tone(2637, 0.08, 0.14, { type: 'sine', gain: 0.12 }); },
    clean() { if (!ensure()) return; noise(0, 0.25, 0.06, 2500, 'bandpass'); tone(1760, 0.2, 0.1, { type: 'sine', gain: 0.08 }); },
    wrong() { if (!ensure()) return; tone(330, 0, 0.12, { type: 'square', gain: 0.08 }); tone(262, 0.12, 0.2, { type: 'square', gain: 0.08 }); },
    leave() { if (!ensure()) return; [0, -3, -7].forEach((n, i) => tone(semis(392, n), i * 0.1, 0.2, { type: 'triangle', gain: 0.12 })); },
    streak() { if (!ensure()) return; [0, 4, 7, 12].forEach((n, i) => tone(semis(659, n), i * 0.06, 0.25, { type: 'triangle', gain: 0.16 })); },
    power() { if (!ensure()) return; tone(420, 0, 0.3, { type: 'sine', gain: 0.2, to: 1260 }); tone(630, 0.05, 0.28, { type: 'triangle', gain: 0.1, to: 1890 }); },
    unlock() { if (!ensure()) return; [0, 7, 12, 19].forEach((n, i) => tone(semis(659, n), i * 0.08, 0.3, { type: 'triangle', gain: 0.18 })); },
    event() { if (!ensure()) return; tone(392, 0, 0.16, { type: 'square', gain: 0.07 }); tone(523, 0.18, 0.22, { type: 'square', gain: 0.07 }); },
    over() { if (!ensure()) return; [0, -3, -7, -12].forEach((n, i) => tone(semis(523, n), i * 0.15, 0.3, { type: 'triangle', gain: 0.16 })); },
    best() {
      if (!ensure()) return;
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.32, { type: 'triangle', gain: 0.2 }));
      tone(1568, 0.46, 0.6, { type: 'sine', gain: 0.14 }); noise(0.46, 0.25, 0.05, 9000);
    },
    count(final) { if (!ensure()) return; tone(final ? 1318 : 660, 0, final ? 0.2 : 0.08, { type: 'square', gain: 0.06 }); }
  };

  // Haptics follow the sound toggle
  function buzz(p) { if (!enabled) return; try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(p); } catch (e) { /* unsupported */ } }

  root.WaiterRushAudio = { Sfx, buzz };
})(typeof window !== 'undefined' ? window : globalThis);
