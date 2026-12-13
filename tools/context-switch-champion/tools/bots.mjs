// Simulated players for tuning: they drive the real engine through the same actions as the UI.
// node tools/bots.mjs [mode] [runs]
import { Session } from '../src/engine/session.js';
import { rng } from '../src/core/rng.js';

const P = {
  novice:  { rt: 1150, sd: 0.3, sc: 260, rc: 900, acc: 0.88, accSw: 0.8, tri: 0.75, triDelay: 2400, mem: 0.8, focus: false },
  average: { rt: 880, sd: 0.28, sc: 190, rc: 700, acc: 0.93, accSw: 0.87, tri: 0.86, triDelay: 1700, mem: 0.88, focus: true },
  skilled: { rt: 680, sd: 0.25, sc: 130, rc: 500, acc: 0.97, accSw: 0.94, tri: 0.95, triDelay: 1200, mem: 0.95, focus: true },
  expert:  { rt: 540, sd: 0.22, sc: 90, rc: 380, acc: 0.985, accSw: 0.975, tri: 0.98, triDelay: 850, mem: 0.98, focus: true },
  random:  { random: true },
  switcher:{ rt: 680, sd: 0.25, sc: 130, rc: 500, acc: 0.97, accSw: 0.94, tri: 0.95, triDelay: 1200, mem: 0.95, switcher: true },
  ignorer: { rt: 680, sd: 0.25, sc: 130, rc: 500, acc: 0.97, accSw: 0.94, tri: 0, triDelay: 1e9, mem: 0.95, ignore: true },
};
const EXTRA = { number: 0, roulette: 260, stroop: 180, aiqc: 1700 };

function play(mode, who, seed) {
  const b = P[who]; const r = rng('bot:' + who + ':' + seed);
  const s = new Session({ mode, seed });
  const lognorm = (mean, sd) => { const z = Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r()); return mean * Math.exp(sd * z - (sd * sd) / 2); };
  const plan = new Map(); // key -> due time
  let lastSwitch = 0;
  for (let guard = 0; guard < 400000 && !s.over; guard++) {
    s.tick(16);
    const c = s.activeCtx();
    // steps
    if (c && c.trial && !c.trial.answered && s.t >= c.trial.readyAt) {
      const t = c.trial; const k = 't' + t.id;
      if (!plan.has(k)) {
        let rt, ok;
        if (b.random) { rt = 260 + r() * 120; ok = null; }
        else {
          rt = lognorm(b.rt + EXTRA[t.module], b.sd) + (t.transition === 'switch' ? b.sc : 0) + (t.transition === 'resume' ? b.rc : 0);
          ok = r() < (t.transition === 'switch' ? b.accSw : b.acc) * (t.module === 'aiqc' ? 0.95 : 1);
        }
        plan.set(k, { due: s.t + rt, rt, ok });
      }
      const p = plan.get(k);
      if (s.t >= p.due) {
        const opts = t.options.map((o) => o.id);
        const choice = p.ok == null ? opts[Math.floor(r() * opts.length)] : p.ok ? t.answer : opts.filter((o) => o !== t.answer)[Math.floor(r() * (opts.length - 1))];
        s.answer(t.id, choice, Math.round(p.rt));
      }
    }
    // memory
    if (c && c.vault) {
      const v = c.vault;
      if (v.stage === 'memorize' && !b.random && s.t >= v.showUntil - v.showFor * 0.25) s.lockVault(c.id);
      if (v.stage === 'memorize' && b.random) s.lockVault(c.id);
      if (v.stage === 'recall') {
        const k = 'v' + c.id + ':' + v.input.length;
        if (!plan.has(k)) plan.set(k, { due: s.t + (v.input.length ? 420 : 900) });
        if (s.t >= plan.get(k).due) {
          const want = v.seq[v.input.length];
          const sym = b.random ? v.pad[Math.floor(r() * v.pad.length)] : r() < Math.pow(b.mem, v.len / 3) ? want : v.pad.filter((x) => x !== want)[Math.floor(r() * (v.pad.length - 1))];
          s.vaultTap(c.id, sym);
        }
      }
    }
    // choosing a suspended task to return to
    if (s.choose) {
      const k = 'choose' + s.chooseSince;
      if (!plan.has(k)) plan.set(k, { due: s.t + (b.random ? 200 : 500 + r() * 700) });
      if (s.t >= plan.get(k).due) { const sus = s.open('suspended').sort((a, z) => a.deadline - z.deadline); if (sus.length) s.openTab(sus[0].id); }
    }
    // notifications
    for (const n of s.notes) {
      if (n.state !== 'pending') continue;
      const k = 'n' + n.id;
      if (!plan.has(k)) plan.set(k, { due: s.t + (b.random ? 300 : b.ignore ? 1e12 : lognorm(b.triDelay, 0.3)) });
      if (s.t >= plan.get(k).due) {
        const acts = ['now', 'later', 'dismiss'];
        const choice = b.random ? acts[Math.floor(r() * 3)] : r() < b.tri ? n.action : acts.filter((a) => a !== n.action)[Math.floor(r() * 2)];
        s.triage(n.id, choice);
      }
    }
    if (b.focus && s.focus.charges > 0 && s.snapshotNotes().length >= 2 && !s.focus.until) s.useFocus();
    // bad habits
    if ((b.switcher || b.random) && s.t - lastSwitch > (b.random ? 1500 : 3000)) {
      const tabs = [...s.open('suspended'), ...s.open('waiting')];
      if (tabs.length) { s.openTab(tabs[Math.floor(r() * tabs.length)].id); lastSwitch = s.t; }
    }
  }
  if (!s.over) s.end('guard');
  return s.result;
}

const mode = process.argv[2] || 'rush'; const runs = Number(process.argv[3] || 30);
const med = (a) => { const x = a.slice().sort((p, q) => p - q); return x[x.length >> 1]; };
console.log(`mode=${mode} runs=${runs}`);
console.log('who'.padEnd(9), 'score(p10/med/p90)'.padEnd(22), 'acc', ' sc(ms)', 'recov', 'mem%', 'notif%', 'unnec', 'done', 'dur(s)', 'title(median)');
for (const who of Object.keys(P)) {
  const R = []; for (let i = 0; i < runs; i++) R.push(play(mode, who, i));
  const sc = R.map((x) => x.score).sort((a, b) => a - b);
  const q = (p) => sc[Math.floor(p * (sc.length - 1))];
  const costs = R.map((x) => x.switchCost).filter((x) => x != null);
  const titleMed = R.slice().sort((a, b) => a.score - b.score)[R.length >> 1].title;
  console.log(who.padEnd(9), `${q(0.1)}/${q(0.5)}/${q(0.9)}`.padEnd(22), String(med(R.map((x) => x.accuracy))).padStart(3),
    String(costs.length ? Math.round(med(costs)) : '-').padStart(7) + ` (${costs.length}/${runs})`, String(med(R.map((x) => x.recoveries))).padStart(4),
    String(med(R.map((x) => x.memoryAcc ?? -1))).padStart(5), String(med(R.map((x) => x.notifAcc ?? -1))).padStart(6),
    String(med(R.map((x) => x.unnecessary))).padStart(5), String(med(R.map((x) => x.completed))).padStart(5),
    String(Math.round(med(R.map((x) => x.duration)) / 1000)).padStart(6), titleMed, mode === 'boss' ? `won ${R.filter((x) => x.boss?.won).length}/${runs}` : '');
}
