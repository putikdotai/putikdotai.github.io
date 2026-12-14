import { T1 } from '../env.js';
import React, { useState } from 'react';
import { Icon, Mark, Card, Symbol } from './glyphs.jsx';
import { today } from '../engine/storage.js';
import { env } from '../env.js';
import './home.css';

const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
const mmss = (ms) => (ms == null ? '—' : `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`);

export default function Home({ data, go, setSettings }) {
  const b = data.best; const dailyDone = data.daily[today()];
  const modes = [
    { id: 'overload', icon: 'infinite', name: 'AI Overload', line: 'Endless. Agents, pings and pending reviews pile up. Keep the load meter out of the red.', best: b.overload != null ? 'Best ' + mmss(b.overload) : null },
    { id: 'boss', icon: 'swords', name: 'Boss: Everything Is Urgent', line: '75 seconds. Every sender shouts URGENT. Only the tag tells the truth.', best: b.boss != null ? 'Best ' + fmt(b.boss) : null },
    { id: 'daily', icon: 'calendar', name: 'Daily Brain Challenge', line: 'Same tasks, schedule and scoring for everyone today. First complete run counts.', best: dailyDone ? 'Today ' + fmt(dailyDone.score) : 'Not played today' },
    { id: 'gym', icon: 'gym', name: 'Practice Lab', line: 'Untimed practice on one challenge. Adapts to you, explains every miss.', best: null },
  ];
  return (
    <div className="screen home">
      <div className="top">
        <span className="brand">{env.embedded ? <span className="muted small">Too many tabs. One brain.</span> : <><Mark />putik.ai games</>}</span>
        <div className="row">
          <button className="iconbtn" onClick={() => go('profile')} aria-label="Brain Profile"><Icon name="chart" /></button>
          <button className="iconbtn" onClick={() => go('science')} aria-label="Science behind the game"><Icon name="book" /></button>
          <button className="iconbtn" onClick={() => go('settings')} aria-label="Settings"><Icon name="gear" /></button>
        </div>
      </div>
      <section className="hero">
        <div className="hero-copy">
          <T1>Context Switch Champion</T1>
          <p className="tagline">Too many tabs. One brain.</p>
          <p className="muted lede">Easy tasks with changing rules, interruptions that steal your place, and notifications that all claim to be urgent. Switch cleanly, come back to what you were doing, and ignore what doesn’t matter.</p>
          <div className="row left">
            <button className="btn primary big" data-start onClick={() => go('brief', 'rush')}><Icon name="play" />Play Switch Rush<span className="pill">2 min</span></button>
            {b.rush != null && <span className="best"><Icon name="trophy" size={16} />Best {fmt(b.rush)}</span>}
          </div>
        </div>
        <div className="hero-art" aria-hidden="true">
          <div className="fw w1"><span className="fw-bar"><i /><i /><i /></span><span className="fw-rule tone-cyan">Odd or even?</span><b className="fw-digit">7</b></div>
          <div className="fw w2"><span className="fw-bar"><i /><i /><i /></span><span className="fw-rule tone-lav">Match the shape</span><span className="fw-cards"><Card card={{ shape: 'triangle', fill: 'mint', n: 2 }} /><Card card={{ shape: 'circle', fill: 'amber', n: 1 }} /></span></div>
          <div className="fw w3"><span className="fw-bar"><i /><i /><i /></span><span className="fw-rule tone-mint">Remember this</span><span className="fw-syms"><Symbol name="star" size={26} /><Symbol name="hex" size={26} /><Symbol name="bolt" size={26} /></span></div>
          <div className="fw w4"><span className="fw-note"><b>Agent: Scribe</b>Your AI agent has finished. Your other AI agent has also finished.</span></div>
          <div className="fw w5"><span className="fw-note crit"><b>Incident</b>Checkout errors are spiking.</span></div>
        </div>
      </section>
      <section className="modes">
        {modes.map((m) => (
          <button key={m.id} className="mode glass" onClick={() => (m.id === 'gym' ? go('gym') : go('brief', m.id))}>
            <span className="mode-ico"><Icon name={m.icon} size={22} /></span>
            <span className="mode-txt"><b>{m.name}</b><span>{m.line}</span>{m.best && <small>{m.best}</small>}</span>
          </button>
        ))}
      </section>
      <section className="foot">
        <button className="link" onClick={() => go('profile')}><Icon name="chart" size={18} />Brain Profile and benchmark</button>
        <button className="link" onClick={() => go('science')}><Icon name="book" size={18} />Science behind the game</button>
      </section>
      <p className="small muted fine">Science-inspired practice for specific in-game tasks. It doesn’t measure or improve intelligence, productivity, attention disorders or real-world multitasking. All notifications and messages are fictional.</p>
    </div>
  );
}

const BRIEF = {
  rush: { title: 'Switch Rush', time: '2 minutes', steps: [
    ['bolt', 'Follow the rule banner', 'Tasks are easy. The rule above them changes. Answer by the rule you see now, not the one you just used.'],
    ['replay', 'Finish, then come back', 'Interruptions park your task in a tab. Finish the interruption, then return. Leaving work for no reason costs points.'],
    ['notify', 'Triage, don’t react', 'Incidents and urgent approvals: Now. Asks without a rush: Later. Everything else: Dismiss. Focus Mode holds the noise for 12 s.'],
  ] },
  daily: { title: 'Daily Brain Challenge', time: '2 minutes', steps: [
    ['calendar', 'Same for everyone today', 'Every player gets the same tasks, interruption schedule and scoring. Difficulty never adapts.'],
    ['trophy', 'First full run counts', 'Your first complete run today is your official score. Replays are practice. A paused run is marked as interrupted.'],
    ['bolt', 'Same rules as Switch Rush', 'Follow the rule banner, come back to parked tasks, triage notifications.'],
  ] },
  bench: { title: 'Benchmark', time: '2 minutes', steps: [
    ['chart', 'Identical every time', 'The same fixed run every time, so you can compare yourself across sessions on this game version.'],
    ['pause', 'Don’t pause', 'Paused runs are kept but not compared, because breaks change response times.'],
    ['bolt', 'Same rules as Switch Rush', 'Follow the rule banner, come back to parked tasks, triage notifications.'],
  ] },
  overload: { title: 'AI Overload', time: 'Endless', steps: [
    ['inbox', 'Work keeps arriving', 'Agent drafts, tickets and reviews queue up as tabs. Finish the one in front of you; the next opens automatically.'],
    ['notify', 'Ignored work comes back', 'Missed asks and incidents return as extra work. Sloppy work goes back in the queue.'],
    ['focus', 'Watch the load meter', 'It counts what’s waiting, parked and unanswered. It’s a game meter, not a measure of your brain. Red for too long ends the run.'],
  ] },
  boss: { title: 'Boss: Everything Is Urgent', time: '75 seconds', steps: [
    ['swords', 'Every message shouts', 'Each notification arrives stamped URGENT. Ignore the shouting; the grey tag says what it really is.'],
    ['notify', 'Correct calls hurt the boss', 'Right decisions drain the boss bar. Wrong ones, or ignored asks, raise your stress.'],
    ['shape', 'Keep sorting', 'Meanwhile, match cards by shape, colour or number as the rule keeps changing.'],
  ] },
};
export function Brief({ mode, onStart, onBack }) {
  const b = BRIEF[mode];
  return (
    <div className="screen brief">
      <div className="top"><button className="btn ghost small" onClick={onBack}><Icon name="home" size={18} />Home</button><span className="tag">{b.time}</span></div>
      <T1>{b.title}</T1>
      <ol className="brief-steps">{b.steps.map(([ic, h, p], i) => <li key={i} className="glass"><span className="bi"><Icon name={ic} size={22} /></span><div><b>{h}</b><p>{p}</p></div></li>)}</ol>
      <p className="muted small">Keyboard: 1–5 or ← → to answer, N / L / D for the top notification, F for Focus, Space to lock the vault, Esc to pause. The game pauses itself if you leave the tab.</p>
      <button className="btn primary big" data-start onClick={onStart} autoFocus><Icon name="play" />Start</button>
    </div>
  );
}

export function Settings({ settings, setSettings, onBack, onReset }) {
  const T = ({ k, title, line }) => (
    <label className="set glass"><span><b>{title}</b><small>{line}</small></span>
      <input type="checkbox" checked={!!settings[k]} onChange={(e) => setSettings({ ...settings, [k]: e.target.checked })} /><i className="sw" aria-hidden="true" /></label>
  );
  return (
    <div className="screen narrow">
      <div className="top"><button className="btn ghost small" onClick={onBack}><Icon name="home" size={18} />Home</button></div>
      <T1>Settings</T1>
      <div className="sets">
        <T k="sound" title="Sound effects" line="Short tones for right, wrong, rule changes and notifications." />
        <T k="access" title="Colour-free mode" line="Color Conflict uses the word’s position instead of ink colour; Rule Roulette uses patterns instead of colours. Rules and buttons never rely on colour alone." />
        <T k="calm" title="Calm visuals" line="Stops background motion and animations. Also follows your system’s reduced-motion setting." />
      </div>
      <p className="muted small">Your scores and history stay in this browser. Nothing about you is collected or sent anywhere.</p>
      <button className="btn small" onClick={() => { if (window.__cscConfirm) { onReset(); window.__cscConfirm = false; } else { window.__cscConfirm = true; setTimeout(() => (window.__cscConfirm = false), 4000); } }}>Clear my history (tap twice)</button>
    </div>
  );
}
