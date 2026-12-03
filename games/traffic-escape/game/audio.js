/* Traffic Escape — sound and haptics. All synthesised with the Web Audio API: no files.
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
        musicBus = ctx.createGain(); musicBus.gain.value = 0.28; musicBus.connect(master);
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
    return f;
  }
  const semis = (b, n) => b * Math.pow(2, n / 12);

  // A light, original arcade groove whose energy follows the ride count
  const BASS = [0, 0, 7, 0, 5, 5, 3, 7];
  function schedule() {
    if (!ctx || !enabled) return;
    const spb = 60 / (112 + energy * 3) / 2;
    while (nextBeat < ctx.currentTime + 0.15) {
      const t = nextBeat - ctx.currentTime;
      const step = beat % 16;
      if (step % 4 === 0) { tone(60, t, 0.12, { type: 'sine', gain: 0.5, to: 38, bus: musicBus }); }
      if (step % 2 === 1 && energy > 0) noise(t, 0.04, 0.05, 7000, 'highpass', musicBus);
      if (step % 2 === 0) tone(semis(55, BASS[(beat >> 1) % 8]), t, spb * 1.6, { type: 'triangle', gain: 0.22, bus: musicBus });
      if (energy >= 3 && step % 8 === 4) noise(t, 0.09, 0.09, 1800, 'bandpass', musicBus);
      if (energy >= 6 && (step === 3 || step === 11)) tone(semis(440, BASS[(beat >> 2) % 8] + 12), t, 0.12, { type: 'square', gain: 0.05, bus: musicBus });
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
    lane(dir) { if (!ensure()) return; const f = noise(0, 0.09, 0.08, 1200, 'bandpass'); f.frequency.exponentialRampToValueAtTime(dir < 0 ? 600 : 2600, ctx.currentTime + 0.09); },
    edge() { if (!ensure()) return; tone(160, 0, 0.06, { type: 'square', gain: 0.06 }); },
    coin(n) { if (!ensure()) return; const f = semis(1318, Math.min(n % 8, 7)); tone(f, 0, 0.06, { type: 'square', gain: 0.07 }); tone(f * 1.5, 0.05, 0.12, { type: 'sine', gain: 0.14 }); },
    near() { if (!ensure()) return; noise(0, 0.22, 0.12, 900, 'bandpass'); tone(1568, 0.04, 0.14, { type: 'triangle', gain: 0.16 }); tone(2093, 0.1, 0.16, { type: 'triangle', gain: 0.12 }); },
    boost() { if (!ensure()) return; tone(180, 0, 0.6, { type: 'sawtooth', gain: 0.08, to: 720 }); noise(0, 0.6, 0.1, 800, 'bandpass'); },
    hit() { if (!ensure()) return; tone(110, 0, 0.3, { type: 'square', gain: 0.18, to: 45 }); noise(0, 0.25, 0.22, 500, 'lowpass'); noise(0.02, 0.15, 0.1, 4000); },
    bump() { if (!ensure()) return; tone(220, 0, 0.12, { type: 'square', gain: 0.1, to: 110 }); noise(0, 0.12, 0.12, 900, 'lowpass'); },
    shield() { if (!ensure()) return; tone(988, 0, 0.12, { type: 'triangle', gain: 0.2 }); tone(740, 0.08, 0.2, { type: 'triangle', gain: 0.15 }); },
    power() { if (!ensure()) return; tone(420, 0, 0.3, { type: 'sine', gain: 0.22, to: 1260 }); tone(630, 0.05, 0.28, { type: 'triangle', gain: 0.1, to: 1890 }); },
    pickup() { if (!ensure()) return; tone(784, 0, 0.12, { type: 'sine', gain: 0.2 }); tone(1046, 0.12, 0.2, { type: 'sine', gain: 0.2 }); },
    dropoff() {
      if (!ensure()) return;
      noise(0, 0.05, 0.1, 6000); tone(1760, 0, 0.08, { type: 'square', gain: 0.08 });
      [0, 4, 7, 12].forEach((n, i) => tone(semis(784, n), 0.08 + i * 0.07, 0.25, { type: 'triangle', gain: 0.2 }));
    },
    star(i) { if (!ensure()) return; tone(semis(1046, i * 3), 0, 0.18, { type: 'sine', gain: 0.14 }); },
    milestone() { if (!ensure()) return; [0, 5, 9, 12, 16].forEach((n, i) => tone(semis(659, n), i * 0.06, 0.3, { type: 'triangle', gain: 0.18 })); },
    event() { if (!ensure()) return; tone(392, 0, 0.16, { type: 'square', gain: 0.09 }); tone(523, 0.18, 0.22, { type: 'square', gain: 0.09 }); },
    tick(sec) { if (!ensure()) return; tone(sec <= 2 ? 1480 : 1040, 0, 0.06, { type: 'square', gain: 0.08 }); },
    over() { if (!ensure()) return; [0, -3, -7, -12].forEach((n, i) => tone(semis(523, n), i * 0.15, 0.3, { type: 'triangle', gain: 0.18 })); },
    best() {
      if (!ensure()) return;
      [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.11, 0.32, { type: 'triangle', gain: 0.22 }));
      tone(1568, 0.46, 0.6, { type: 'sine', gain: 0.16 }); noise(0.46, 0.25, 0.05, 9000);
    },
    unlock() { if (!ensure()) return; [0, 7, 12, 19].forEach((n, i) => tone(semis(659, n), i * 0.08, 0.3, { type: 'triangle', gain: 0.2 })); },
    count(final) { if (!ensure()) return; tone(final ? 1318 : 660, 0, final ? 0.22 : 0.09, { type: 'square', gain: 0.08 }); }
  };

  // Haptics follow the sound toggle
  function buzz(p) { if (!enabled) return; try { if (root.navigator && root.navigator.vibrate) root.navigator.vibrate(p); } catch (e) { /* unsupported */ } }

  root.TrafficEscapeAudio = { Sfx, buzz };
})(typeof window !== 'undefined' ? window : globalThis);
