// Versioned game configuration. Daily and Benchmark results are only compared within the
// same CONFIG_VERSION, so changing any number here means bumping it.
export const CONFIG_VERSION = 'csc-1';

export const SCORE = {
  correct: 100,          // a correct step
  switchBonus: 50,       // correct right after a genuine rule switch in the same task
  speedMax: 20,          // speed bonus cap (20% of a base answer), full at <= 700 ms, none from 2 s
  wrong: -60,            // wrong step (and the streak resets)
  recovery: 150,         // Context Recovery Bonus: first answer after resuming a task is right
  multiStage: 200,       // finishing a task of 3+ steps (scaled by how many steps were right)
  memoryItem: 40,        // each symbol recalled in the right place
  triage: 100,           // a correct notification decision
  triageWrong: -50,      // a wrong one
  criticalMissed: -250,  // an incident or urgent approval left to expire, or deferred
  askLost: -75,          // a 'later' notification left to expire
  unnecessary: -30,      // leaving unfinished work for no reason
  singleTask: 50,        // finished a 3+ step task without switching away from it
  anticipationMs: 150,   // answers faster than this are guesses: wrong, and excluded from timing
};
export const COMBO = [[0, 1], [5, 1.5], [10, 2], [20, 2.5]];
export const comboFor = (streak) => { let m = 1; for (const [s, x] of COMBO) if (streak >= s) m = x; return m; };
export const ITI = 380;                // gap between steps (ms of game time)
export const RESUME_DEADLINE = 40000;  // a suspended task you never return to is dropped
export const NOTE_LIFE = { now: 8000, other: 7000 };
export const FOCUS_MS = 12000;

const R2 = { number: ['parity', 'magnitude'], roulette: ['shape', 'color'], stroop: ['word', 'ink'], aiqc: ['review'] };
const R3 = { ...R2, roulette: ['shape', 'color', 'count'] };

// Switch Rush: two minutes, five phases. Tasks stay easy; switching, remembering and
// prioritising carry the difficulty. Response windows never drop below 4.2 s.
export const RUSH = {
  id: 'rush', duration: 120000, focusCharges: 2,
  phases: [
    { id: 'deep', name: 'Deep Work', start: 0, quip: 'One task. Total focus. Savour it.', modules: ['number'], rules: { number: ['parity'] }, switchP: 0, window: 7000, steps: [6, 6], maxSuspended: 0 },
    { id: 'normal', name: 'A Normal Working Day', start: 20000, quip: 'Two rules now. Read the banner.', modules: ['number', 'roulette'], rules: R2, switchP: 0.35, window: 5500, steps: [5, 7], maxSuspended: 0 },
    { id: 'ai', name: 'AI Era Begins', start: 45000, quip: 'Your AI agent has finished. Your other AI agent has also finished.', modules: ['number', 'roulette', 'stroop'], rules: R2, switchP: 0.4, window: 5000, steps: [4, 6], maxSuspended: 1,
      notify: { gap: [8000, 11000], mix: { now: 0.25, later: 0.45, dismiss: 0.3 } }, memory: { every: 2, len: 3, deadline: 30000 } },
    { id: 'tabs', name: 'Too Many Tabs', start: 75000, quip: 'You opened another tab. Bold decision.', modules: ['number', 'roulette', 'stroop'], rules: R3, switchP: 0.5, window: 4500, steps: [4, 6], maxSuspended: 2,
      notify: { gap: [6000, 8500], mix: { now: 0.25, later: 0.45, dismiss: 0.3 } }, memory: { every: 2, len: 4, deadline: 35000 }, interrupt: { gap: [9000, 12000] }, aiDrafts: true },
    { id: 'chaos', name: 'Absolute Cognitive Chaos', start: 105000, quip: 'Everything is urgent. Apparently. Points ×1.5.', modules: ['number', 'roulette', 'stroop'], rules: R3, switchP: 0.5, window: 4200, steps: [4, 5], maxSuspended: 3, mult: 1.5,
      notify: { gap: [4500, 6500], mix: { now: 0.3, later: 0.4, dismiss: 0.3 } }, memory: { every: 2, len: 4, deadline: 30000 }, interrupt: { gap: [7000, 9000] }, aiDrafts: true },
  ],
};

// AI Overload: endless. Work arrives faster than it can be done unless you triage well.
const ov = (start, name, quip, spawn, notifyGap, extra = {}) => ({
  id: 'ov' + start, name, start: start * 1000, quip, modules: ['number', 'roulette', 'stroop'], rules: R3, switchP: 0.45, window: 5000, steps: [3, 4], maxSuspended: 2,
  notify: { gap: notifyGap, mix: { now: 0.25, later: 0.45, dismiss: 0.3 } }, spawn: { gap: spawn }, memory: { every: 3, len: 4, deadline: 35000 }, aiDrafts: true, ...extra,
});
export const OVERLOAD = {
  id: 'overload', duration: 0, focusCharges: 3, load: { max: 100, waiting: 11, suspended: 7, note: 5, decay: 2 },
  phases: [
    ov(0, 'Morning coffee', 'Inbox zero. Enjoy it while it lasts.', [8000, 11000], [9000, 12000], { memory: null, interrupt: null }),
    ov(25, 'Agents online', 'Three agents, one of you.', [6000, 8500], [7000, 9000], { interrupt: { gap: [12000, 16000] } }),
    ov(55, 'Standup overran', 'Quick question. It’s never a quick question.', [5000, 6800], [5500, 7500], { interrupt: { gap: [10000, 13000] } }),
    ov(90, 'Everything everywhere', 'Please review ASAP.', [4000, 5500], [4500, 6000], { interrupt: { gap: [8000, 11000] } }),
    ov(140, 'Agent swarm', 'Your agents have started delegating to each other.', [3200, 4500], [3800, 5000], { interrupt: { gap: [7000, 9000] }, mult: 1.25 }),
    ov(200, 'Heat death of the inbox', 'Powered by coffee. Tested by chaos.', [2600, 3600], [3200, 4200], { interrupt: { gap: [6000, 8000] }, mult: 1.5 }),
  ],
};

// Boss: Everything Is Urgent. Every sender shouts URGENT; only the tag tells the truth.
export const BOSS = {
  id: 'boss', duration: 75000, focusCharges: 0, boss: { name: 'Everything Is Urgent', hp: 220, hitStep: 1, hitTriage: 10, stressWrong: 14, stressMissed: 20 },
  phases: [
    { id: 'boss', name: 'Everything Is Urgent', start: 0, quip: 'Every message says URGENT. Read the tag, not the tone.', modules: ['roulette'], rules: { roulette: ['shape', 'color', 'count'] }, switchP: 0.55, window: 5000, steps: [5, 6], maxSuspended: 1,
      notify: { gap: [2600, 3800], mix: { now: 0.3, later: 0.35, dismiss: 0.35 }, fake: true } },
  ],
};

export const PLANS = { rush: RUSH, daily: RUSH, bench: RUSH, overload: OVERLOAD, boss: BOSS };
export const TITLES = [
  // [minimum score, title, line]. Calibrated with simulated players; see tools/bots.mjs.
  [0, 'One Tab Wonder', 'Every legend starts with a single tab.'],
  [3500, 'Tab Collector', 'You hoard tabs like they’re limited edition.'],
  [7000, 'Context Navigator', 'You can find your way back. Mostly.'],
  [10500, 'Notification Ninja', 'Interruptions fear you a little.'],
  [14000, 'Mental Acrobat', 'Switching rules mid-air, landing most of them.'],
  [17500, 'AI Wrangler', 'Agents finish, you review, nothing escapes.'],
  [21000, 'Context Switch Master', 'Rule changes don’t even slow you down.'],
  [25000, 'Cognitive Chaos Survivor', 'Chaos tried. Chaos failed.'],
  [30000, 'Context Switch Champion', 'Too many tabs. One brain. Yours.'],
];
// AI Overload ranks by how long you lasted (seconds), on the same title ladder.
export const OVERLOAD_TITLES = [0, 45, 75, 100, 120, 140, 160, 180, 205];
export const titleFor = (score, mode, seconds) => {
  let i = 0;
  if (mode === 'overload') OVERLOAD_TITLES.forEach((s, k) => { if (seconds >= s) i = k; });
  else TITLES.forEach((x, k) => { if (score >= x[0]) i = k; });
  return { title: TITLES[i][1], line: TITLES[i][2], rank: i };
};

export const CONTEXT_TITLES = {
  number: ['Budget sanity check', 'Invoice triage', 'Sprint points', 'Expense report'],
  roulette: ['Sort the design assets', 'Label the dataset', 'Tidy the shared drive', 'Group the sticky notes'],
  stroop: ['Fix the colour tokens', 'Proofread the chart legend', 'Check the brand palette'],
  aiqc: ['Review agent output', 'Check the AI summary', 'Approve the draft'],
  memory: ['Remember the access code', 'Hold the ticket IDs', 'Keep the meeting room code'],
};
export const INTERRUPT_TITLES = ['Quick question', 'Can you just…', 'Got a sec?', 'Tiny favour', 'Urgent-ish'];
