import { T1 } from '../env.js';
import React from 'react';
import { Icon } from './glyphs.jsx';
import './science.css';

// Plain-language summaries in our own words. Every reference was checked against the
// publisher, PubMed or the journal's record on 13 December 2026.
const SECTIONS = [
  { h: 'Switching rules costs time', ico: 'bolt', p: 'When people alternate between two simple tasks, the first response after a change of task is slower than a response that repeats the task, even when the change is fully predictable. Time to prepare shrinks this switch cost but doesn’t remove it. Number Cruncher, Rule Roulette and Color Conflict use the same stimuli and buttons for both rules, so the game can compare switch steps with repeat steps fairly.', refs: [1, 2, 3] },
  { h: 'Words are hard to ignore', ico: 'read', p: 'Naming the ink colour of a colour word is slower when the word names a different colour. Reading is so practised that it competes with the task. Color Conflict alternates between reading the word and naming the ink, so you have to hold back whichever one isn’t asked for.', refs: [4, 5] },
  { h: 'Working memory is small', ico: 'memory', p: 'A widely cited review argues that people can hold only around three to five meaningful chunks at once when they can’t rehearse or group them. That’s why Memory Vault starts with three symbols and stays short.', refs: [6] },
  { h: 'Interruptions make you lose your place', ico: 'replay', p: 'Research on interruptions models a suspended goal as fading from memory while you deal with something else. Getting back to it takes time, and longer or more demanding interruptions make resuming slower. The game measures how often your first answer after returning is right, and how long it takes you to get going again.', refs: [7, 8] },
  { h: 'Faster isn’t always better', ico: 'scale', p: 'Across many kinds of decisions, people can trade accuracy for speed. A score that only rewarded speed would reward guessing. Here, accuracy carries most of the points, the speed bonus is capped at a fifth of an answer, answers under 150 ms count as guesses, and results always show accuracy next to response times.', refs: [9] },
  { h: 'What this game can’t do', ico: 'info', p: 'A major review of brain-training studies found that people get better at the tasks they practise, but that evidence for wider benefits in daily life was weak. So this game makes no such claim: it’s practice for these specific in-game tasks, not a way to raise intelligence, productivity or real-world multitasking, and it isn’t a treatment for anything.', refs: [10] },
];
const REFS = [
  ['Rogers, R. D., & Monsell, S. (1995). Costs of a predictable switch between simple cognitive tasks. Journal of Experimental Psychology: General, 124(2), 207–231.', 'https://doi.org/10.1037/0096-3445.124.2.207'],
  ['Monsell, S. (2003). Task switching. Trends in Cognitive Sciences, 7(3), 134–140.', 'https://doi.org/10.1016/S1364-6613(03)00028-7'],
  ['Kiesel, A., Steinhauser, M., Wendt, M., Falkenstein, M., Jost, K., Philipp, A. M., & Koch, I. (2010). Control and interference in task switching: A review. Psychological Bulletin, 136(5), 849–874.', 'https://doi.org/10.1037/a0019842'],
  ['Stroop, J. R. (1935). Studies of interference in serial verbal reactions. Journal of Experimental Psychology, 18(6), 643–662.', 'https://psychclassics.yorku.ca/Stroop/'],
  ['MacLeod, C. M. (1991). Half a century of research on the Stroop effect: An integrative review. Psychological Bulletin, 109(2), 163–203.', 'https://doi.org/10.1037/0033-2909.109.2.163'],
  ['Cowan, N. (2001). The magical number 4 in short-term memory: A reconsideration of mental storage capacity. Behavioral and Brain Sciences, 24(1), 87–114.', 'https://doi.org/10.1017/S0140525X01003922'],
  ['Altmann, E. M., & Trafton, J. G. (2002). Memory for goals: An activation-based model. Cognitive Science, 26(1), 39–83.', 'https://doi.org/10.1016/S0364-0213(01)00058-1'],
  ['Monk, C. A., Trafton, J. G., & Boehm-Davis, D. A. (2008). The effect of interruption duration and demand on resuming suspended goals. Journal of Experimental Psychology: Applied, 14(4), 299–313.', 'https://doi.org/10.1037/a0014402'],
  ['Heitz, R. P. (2014). The speed-accuracy tradeoff: History, physiology, methodology, and behavior. Frontiers in Neuroscience, 8, 150.', 'https://doi.org/10.3389/fnins.2014.00150'],
  ['Simons, D. J., Boot, W. R., Charness, N., Gathercole, S. E., Chabris, C. F., Hambrick, D. Z., & Stine-Morrow, E. A. L. (2016). Do “brain-training” programs work? Psychological Science in the Public Interest, 17(3), 103–186.', 'https://doi.org/10.1177/1529100616661983'],
];

export default function Science({ onBack }) {
  return (
    <div className="screen science">
      <div className="top"><button className="btn ghost small" onClick={onBack}><Icon name="home" size={18} />Home</button></div>
      <T1>The science behind the game</T1>
      <p className="muted lede2">Context Switch Champion is science-inspired: its tasks borrow from classic cognitive psychology experiments. It’s a game designed to make practising these specific tasks fun, not a research instrument.</p>
      <div className="sci-grid">
        {SECTIONS.map((s) => (
          <article key={s.h} className="glass sci">
            <span className="sci-ico"><Icon name={s.ico} size={22} /></span>
            <h3>{s.h}</h3>
            <p>{s.p}</p>
            <small className="refs">{s.refs.map((n) => <a key={n} href={'#ref' + n}>[{n}]</a>)}</small>
          </article>
        ))}
      </div>
      <section className="glass how">
        <h3>How the game measures you</h3>
        <ul>
          <li><b>In-game switch cost</b>: the median time of correct answers right after a rule change, minus the median for correct answers that repeat the rule, within the same task and the same kind of stimulus. Changes between different tasks, returns from a tab, timeouts, guesses and steps interrupted by a pause or a notification decision are left out. It’s only shown once there are at least 8 clean switch steps and 8 clean repeat steps, and never when accuracy is below 70%.</li>
          <li><b>Context recovery</b>: whether your first answer after returning to a task you were pulled away from is right, and how long that took. Tasks you left by choice don’t count.</li>
          <li><b>Timing</b>: from the frame a step appears to the moment your finger or key goes down, using the browser’s high-resolution clock. The game pauses itself when you leave the tab.</li>
          <li><b>Comparisons</b>: the Benchmark is the same fixed run every time, and only uninterrupted runs on the same game version are compared.</li>
        </ul>
      </section>
      <section className="reflist">
        <h3>References</h3>
        <ol>{REFS.map(([t, u], i) => <li key={i} id={'ref' + (i + 1)}>{t} <a href={u} target="_blank" rel="noopener">{u.replace('https://', '')}</a></li>)}</ol>
      </section>
    </div>
  );
}
