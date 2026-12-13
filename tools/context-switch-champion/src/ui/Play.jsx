// The game screen: loop, HUD, tabs, notifications, Focus Mode, pause and keyboard controls.
// Timing: the game clock only advances while the tab is visible and the game isn't paused.
// Response times use performance.now()-based event timestamps from stimulus onset.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Session } from '../engine/session.js';
import TaskWindow from './Task.jsx';
import { Icon } from './glyphs.jsx';
import { RULE_CARD } from '../tasks/notify.js';
import { NAMES } from '../tasks/index.js';
import { sfx } from './audio.js';
import { emit } from '../env.js';
import './play.css';

const MODE_NAME = { rush: 'Switch Rush', daily: 'Daily Brain Challenge', bench: 'Benchmark', overload: 'AI Overload', boss: 'Boss: Everything Is Urgent' };

export default function Play({ mode, seed, settings, onEnd, onQuit, setEnergy }) {
  const s = useMemo(() => new Session({ mode, seed, access: settings.access }), []);
  const [, force] = useState(0);
  const onset = useRef({ id: null, at: 0 });
  const [last, setLast] = useState(null);
  const seen = useRef({ fx: 0, notes: new Set(), phase: -1, trial: null });
  const ended = useRef(false);
  useEffect(() => { window.__cscSession = s; }, []); // read-only hook for automated play-tests
  // putik.ai global leaderboards: Switch Rush, Daily and AI Overload. Paused runs are never submitted.
  const board = { rush: 'rush', daily: 'daily', overload: 'overload' }[mode];
  useEffect(() => { if (board) emit('putik:run', { phase: 'start', board }); }, []);

  // game loop
  useEffect(() => {
    let raf, prev = performance.now();
    const loop = (now) => {
      const dt = now - prev; prev = now;
      s.tick(dt);
      // side effects of what happened this frame
      if (s.phaseIdx !== seen.current.phase) {
        seen.current.phase = s.phaseIdx;
        setEnergy(s.plan.phases.length > 1 ? s.phaseIdx / (s.plan.phases.length - 1) : 0.7);
        if (s.phaseIdx > 0) sfx.phase();
      }
      for (const n of s.notes) if (n.state === 'pending' && !seen.current.notes.has(n.id)) { seen.current.notes.add(n.id); n.critical ? sfx.urgent() : sfx.note(); }
      const c = s.activeCtx(); const t = c && c.trial;
      if (t && t.id !== seen.current.trial && s.t >= t.readyAt) { seen.current.trial = t.id; if (t.transition === 'switch') sfx.switch(); if (t.transition === 'resume') sfx.resume(); }
      if (s.over && !ended.current) {
        ended.current = true; sfx.end();
        const r = s.result;
        if (board && !r.interrupted) emit('putik:run', { phase: 'end', board, score: r.score, stats: { accuracy: r.accuracy, steps: r.steps, recoveries: r.recoveries, seconds: Math.round(r.duration / 1000) } });
        setTimeout(() => onEnd(r, s), 700);
      }
      force((x) => (x + 1) % 1e6);
      if (!s.over) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // auto-pause when the tab or window loses focus
  useEffect(() => {
    const hide = () => { if (document.hidden) s.pause(); };
    const blur = () => s.pause();
    document.addEventListener('visibilitychange', hide); window.addEventListener('blur', blur);
    return () => { document.removeEventListener('visibilitychange', hide); window.removeEventListener('blur', blur); };
  }, []);

  const answer = (t, id, ts) => {
    if (s.paused) return;
    const base = onset.current.id === t.id ? onset.current.at : null;
    const now = typeof ts === 'number' && ts > 0 && Math.abs(ts - performance.now()) < 5000 ? ts : performance.now();
    const rt = base == null ? null : now - base;
    const r = s.answer(t.id, id, rt);
    if (!r) return;
    const label = t.options.find((o) => o.id === t.answer);
    setLast({ ctx: t.ctx, correct: r.correct, answerLabel: label ? (label.label || 'the highlighted card') : '' });
    r.correct ? sfx.right() : sfx.wrong();
  };
  const lock = () => { const c = s.activeCtx(); if (c && c.vault) { s.lockVault(c.id); sfx.lock(); } };
  const tap = (x) => { const c = s.activeCtx(); if (c) { s.vaultTap(c.id, x); sfx.tick(); } };
  const undo = () => { const c = s.activeCtx(); if (c) s.vaultUndo(c.id); };
  const triage = (id, a) => { const n = s.notes.find((x) => x.id === id); s.triage(id, a); if (n) (a === n.action ? sfx.right : sfx.wrong)(); };
  const openTab = (id) => { s.openTab(id); };

  // keyboard: 1–5 answer, ←/→ two-choice, N/L/D triage the oldest notification, F focus, Space lock vault, Esc pause
  useEffect(() => {
    const key = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { s.paused ? s.resume() : s.pause(); force((x) => x + 1); return; }
      if (s.paused || s.over) return;
      const c = s.activeCtx();
      if (e.key === ' ' && c && c.vault && c.vault.stage === 'memorize') { e.preventDefault(); lock(); return; }
      const num = Number(e.key);
      if (c && c.vault && c.vault.stage === 'recall' && num >= 1 && num <= c.vault.pad.length) { tap(c.vault.pad[num - 1]); return; }
      if (c && c.vault && c.vault.stage === 'recall' && e.key === 'Backspace') { undo(); return; }
      const t = c && c.trial;
      if (t && s.t >= t.readyAt && !t.answered) {
        let i = num >= 1 ? num - 1 : null;
        if (t.options.length === 2 && e.key === 'ArrowLeft') i = 0;
        if (t.options.length === 2 && e.key === 'ArrowRight') i = 1;
        if (i != null && t.options[i]) { e.preventDefault(); answer(t, t.options[i].id, e.timeStamp); return; }
      }
      const pend = s.notes.filter((n) => n.state === 'pending');
      const m = { n: 'now', l: 'later', d: 'dismiss' }[e.key.toLowerCase()];
      if (m && pend.length) { triage(pend[0].id, m); return; }
      if (e.key.toLowerCase() === 'f') s.useFocus();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const tabs = s.contexts.filter((c) => ['active', 'suspended', 'waiting'].includes(c.state));
  const notes = s.snapshotNotes();
  const fx = s.fx.filter((f) => s.t - f.t < (f.kind === 'phase' ? 2800 : 1500));
  const phaseFx = fx.filter((f) => f.kind === 'phase').slice(-1)[0];
  const left = s.plan.duration ? Math.max(0, s.plan.duration - s.t) : null;
  const focusOn = s.focus.until > s.t;

  return (
    <div className={'play' + (s.phaseIdx >= 3 ? ' busy' : '') + (s.paused && !s.over ? ' paused-blur' : '')}>
      <header className="hud">
        <button className="iconbtn" onClick={() => { s.pause(); force((x) => x + 1); }} aria-label="Pause"><Icon name="pause" /></button>
        <div className="hud-score"><span className="lbl">Score</span><b className="num">{s.score.toLocaleString('en-US')}</b></div>
        <div className="hud-streak"><span className="lbl">Streak</span><span className="sv"><b className="num">{s.streak}</b>{s.mult() > 1 && <span className="mult num">×{s.mult()}</span>}</span></div>
        {left != null && <div className={'hud-time' + (left < 15000 ? ' end' : '')}><span className="lbl">{s.boss ? 'Boss leaves in' : 'Time'}</span><b className="num">{Math.ceil(left / 1000)}s</b></div>}
        {s.plan.load && <div className="hud-load"><span className="lbl">Mental load <small>(game meter)</small></span><span className={'meter' + (s.load > 75 ? ' hot' : '')}><i style={{ width: s.load + '%' }} /></span></div>}
        <div className="hud-phase"><span className="lbl">{MODE_NAME[mode]}</span><b key={s.phaseIdx} className="flash">{s.phase.name}</b></div>
        {s.plan.focusCharges > 0 && (
          <button className={'focus' + (focusOn ? ' on' : '')} onClick={() => s.useFocus()} disabled={!s.focus.charges && !focusOn} aria-label={`Focus Mode, ${s.focus.charges} left`}>
            <Icon name="focus" size={18} /><span className="ftxt">{focusOn ? `Focus ${Math.ceil((s.focus.until - s.t) / 1000)}s` : 'Focus'}</span><span className="charges">{Array.from({ length: Math.max(s.focus.charges, 0) }, (_, i) => <i key={i} />)}</span>
          </button>
        )}
      </header>
      {s.boss && (
        <div className="boss glass">
          <div><span className="lbl">Everything Is Urgent</span><span className="meter boss-hp"><i style={{ width: (100 * s.boss.hpLeft) / s.boss.hp + '%' }} /></span></div>
          <div><span className="lbl">Your stress</span><span className={'meter' + (s.stress > 70 ? ' hot' : '')}><i style={{ width: Math.min(100, s.stress) + '%' }} /></span></div>
        </div>
      )}
      <div className="grid">
        <aside className="tabs" aria-label="Open tasks">
          <span className="lbl rail">Open tasks</span>
          {tabs.map((c) => {
            const isActive = c.state === 'active';
            const time = c.state === 'suspended' && c.deadline ? Math.max(0, c.deadline - s.t) : null;
            return (
              <button key={c.id} className={`tab ${c.state}${s.choose && c.state === 'suspended' ? ' pick' : ''}`} onClick={() => openTab(c.id)} disabled={isActive} aria-label={`${c.title}, ${c.state}`}>
                <span className="tab-ico"><Icon name={c.vault ? 'lock' : c.state === 'waiting' ? 'inbox' : c.module} size={16} /></span>
                <span className="tab-txt"><b>{c.title}</b><small>{isActive ? 'Working on it' : c.state === 'waiting' ? 'Waiting' : c.vault ? 'Vault locked' : `Paused at ${c.done}/${c.steps}`}</small></span>
                {time != null && <span className="ring" style={{ '--p': time / (c.vault ? c.memoryDeadline : 40000) }} aria-label={`${Math.ceil(time / 1000)} seconds left`}><span className="num">{Math.ceil(time / 1000)}</span></span>}
              </button>
            );
          })}
        </aside>
        <main className="center">
          <TaskWindow s={s} access={settings.access} onAnswer={answer} onLock={lock} onTap={tap} onUndo={undo} onset={onset} last={last} />
          <div className="toasts" aria-live="polite">
            {phaseFx ? <div key={phaseFx.id} className="toast phase"><span className="lbl">{s.phaseIdx === 0 ? MODE_NAME[mode] : 'New phase'}</span><b>{phaseFx.text}</b><span className="q">{s.phase.quip}</span></div>
              : fx.filter((f) => f.kind !== 'phase').slice(-2).map((f) => <div key={f.id} className={'toast ' + f.kind}>{f.pts ? <b className="num">{f.pts > 0 ? '+' : ''}{f.pts}</b> : null}{f.text}</div>)}
          </div>
        </main>
        <aside className={'tray' + (notes.length ? ' has' : '')} aria-label="Notifications">
          {!notes.length && !s.phase.notify && s.plan.phases.some((p) => p.notify) && <div className="quiet glass small"><Icon name="notify" size={16} />Quiet for now. Notifications start in {s.plan.phases.find((p) => p.notify).name}.</div>}
          {(notes.length > 0 || s.phase.notify || s.plan.phases.some((p) => p.notify)) && (
            <div className="rules glass">
              <span className="lbl">Notification rules</span>
              {RULE_CARD.map((r) => <div key={r.action} className={'rc ' + r.action}><Icon name={r.action} size={15} /><b>{r.label}</b><span>{r.what}</span></div>)}
            </div>
          )}
          {focusOn && <div className="held glass small"><Icon name="focus" size={16} />Focus Mode: {notes.filter((n) => n.state === 'held').length} held. Critical ones still get through.</div>}
          {notes.filter((n) => n.state === 'pending').slice(0, 3).map((n) => (
            <div key={n.id} className={'note glass' + (n.critical ? ' crit' : '')}>
              {n.shout && <span className="shout">{n.shout}</span>}
              <div className="note-top"><span className="sender">{n.sender}</span><span className="note-tag">{n.tag}</span></div>
              <p>{n.text}</p>
              <span className="life"><i style={{ width: Math.max(0, (100 * (n.exp - s.t)) / (n.exp - n.at)) + '%' }} /></span>
              <div className="note-acts">{['now', 'later', 'dismiss'].map((a) => <button key={a} className={'na ' + a} onClick={() => triage(n.id, a)}><Icon name={a} size={16} />{a === 'now' ? 'Now' : a === 'later' ? 'Later' : 'Dismiss'}</button>)}</div>
            </div>
          ))}
        </aside>
      </div>
      {s.paused && !s.over && (
        <div className="overlay">
          <div className="dialog glass">
            <Icon name="pause" size={30} />
            <h2>Paused</h2>
            <p className="muted">Your tasks are waiting exactly where you left them. The clock stopped too.{(mode === 'daily' || mode === 'bench') ? ' Paused runs are kept, but marked as interrupted and not compared.' : ''}{board ? ' Paused runs don’t go on the leaderboard.' : ''}</p>
            <div className="row"><button className="btn primary" onClick={() => { s.resume(); force((x) => x + 1); }}><Icon name="play" />Back to work</button><button className="btn" onClick={onQuit}><Icon name="home" />Quit</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
export { MODE_NAME };
