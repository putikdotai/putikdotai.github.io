import { T1 } from '../env.js';
import React, { useEffect, useMemo, useState } from 'react';
import { Icon, Symbol } from './glyphs.jsx';
import { Gym, GYM_INFO } from '../engine/gym.js';
import { NAMES } from '../tasks/index.js';
import { RULE_CARD } from '../tasks/notify.js';
import { RuleBanner, Stimulus, Options } from './Task.jsx';
import { NAMES as SYM } from '../tasks/memory.js';
import { sfx } from './audio.js';
import './task.css';
import './gym.css';

const LIST = ['roulette', 'number', 'stroop', 'memory', 'notify', 'aiqc'];
const ICON = { roulette: 'roulette', number: 'number', stroop: 'stroop', memory: 'memory', notify: 'notify', aiqc: 'aiqc' };

export function GymPick({ onPick, onBack }) {
  return (
    <div className="screen narrow">
      <div className="top"><button className="btn ghost small" onClick={onBack}><Icon name="home" size={18} />Home</button></div>
      <T1>Practice Lab</T1>
      <p className="muted">Untimed practice on one challenge. Difficulty adapts to your recent accuracy, and every miss explains itself.</p>
      <div className="gym-list">{LIST.map((m) => <button key={m} className="mode glass" onClick={() => onPick(m)}><span className="mode-ico"><Icon name={ICON[m]} size={22} /></span><span className="mode-txt"><b>{NAMES[m]}</b><span>{GYM_INFO[m]}</span></span></button>)}</div>
    </div>
  );
}

const SET = 10; // questions per set; the player can always keep going

export default function GymView({ module, settings, onBack, onHome }) {
  const g = useMemo(() => new Gym(module, { access: settings.access }), []);
  const [, force] = useState(0); const up = () => force((x) => x + 1);
  const [setEnd, setSetEnd] = useState(SET);
  const [done, setDone] = useState(false);
  const fb = g.feedback;
  const after = (r) => { if (r) (r.correct ? sfx.right : sfx.wrong)(); up(); };
  const advance = () => { if (g.n >= setEnd) setDone(true); else g.next(); up(); };
  const end = () => { if (g.n) setDone(true); else onBack(); };
  useEffect(() => {
    if (!fb || !fb.correct || done) return; const id = setTimeout(advance, 650); return () => clearTimeout(id);
  }, [fb, done]);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') end(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  if (done) {
    const S = g.summary();
    return (
      <div className="screen gym">
        <div className="top"><button className="btn ghost small" onClick={onBack}><Icon name="gym" size={18} />Practice Lab</button></div>
        <T1 className="gtitle">Practice done</T1>
        <p className="muted">{NAMES[module]} · untimed practice, so these numbers aren’t compared with your rounds.</p>
        <div className="gsum">
          <div className="stat glass mint"><span className="lbl">Accuracy</span><b className="num">{S.accuracy == null ? '—' : S.accuracy + '%'}</b><small>{S.right} of {S.answered} right first time</small></div>
          <div className="stat glass amber"><span className="lbl">Best streak</span><b className="num">{S.best}</b></div>
          <div className="stat glass lav"><span className="lbl">Level reached</span><b className="num">{S.level} / {S.levels}</b><small>{S.level > 1 ? 'Harder levels unlock as your accuracy holds up.' : 'Get about 9 in 10 right to move up a level.'}</small></div>
        </div>
        {S.rows.length > 1 && (
          <div className="glass gbreak">
            <span className="lbl">By rule</span>
            {S.rows.map((x) => <div key={x.k} className="grow"><span>{x.k}</span><span className="gbar"><i style={{ width: 100 * x.rate + '%' }} /></span><b className="num">{x.r}/{x.n}</b></div>)}
            {S.hard && <p className="small muted">Worth another look: <b>{S.hard.k}</b>.</p>}
          </div>
        )}
        <div className="row left">
          <button className="btn primary" onClick={() => { setSetEnd(g.n + SET); setDone(false); g.next(); up(); }}><Icon name="replay" />Another {SET}</button>
          <button className="btn" onClick={onBack}><Icon name="gym" size={18} />Another challenge</button>
          <button className="btn ghost" onClick={onHome}><Icon name="home" size={18} />Game menu</button>
        </div>
      </div>
    );
  }
  const qNo = Math.min(setEnd, g.n + (fb && !fb.retry ? 0 : 1)) - (setEnd - SET);
  const acc = g.n ? Math.round((100 * g.right) / g.n) : null;
  let body;
  if (module === 'notify') {
    const n = g.note;
    body = (
      <>
        <div className="rules glass">{RULE_CARD.map((r) => <div key={r.action} className={'rc ' + r.action}><Icon name={r.action} size={15} /><b>{r.label}</b><span>{r.what}</span></div>)}</div>
        <div className={'note glass big' + (n.critical ? ' crit' : '')}>{n.shout && <span className="shout">{n.shout}</span>}<div className="note-top"><span className="sender">{n.sender}</span><span className="note-tag">{n.tag}</span></div><p>{n.text}</p>
          <div className="note-acts">{['now', 'later', 'dismiss'].map((a) => <button key={a} className={'na ' + a} disabled={!!fb} onClick={() => after(g.triage(a))}><Icon name={a} size={16} />{a[0].toUpperCase() + a.slice(1)}</button>)}</div></div>
      </>
    );
  } else if (module === 'memory') {
    const v = g.vault;
    if (g.stage === 'memorize') body = (<><div className="rule tone-mint"><span className="rule-ico"><Icon name="memory" size={26} /></span><span className="rule-text">Memorise this order</span></div>
      <div className="vault"><div className="seq">{v.seq.map((x, i) => <span key={i} className="sym"><Symbol name={x} size={44} /><small>{i + 1}</small></span>)}</div></div>
      <button className="btn primary wide" onClick={() => { g.lockVault(); up(); }}>Got it</button></>);
    else if (g.stage === 'between') body = (<><p className="muted center">Quick interruption first:</p><RuleBanner module="number" rule="parity" small /><div className="stage"><Stimulus t={g.trial} /></div><Options t={g.trial} onPick={() => { g.answer(); up(); }} /></>);
    else body = (<><div className="rule tone-mint"><span className="rule-ico"><Icon name="memory" size={26} /></span><span className="rule-text">Rebuild the sequence</span></div>
      <div className="slots">{Array.from({ length: v.len }, (_, i) => <span key={i} className={'slot' + (i < g.input.length ? ' filled' : i === g.input.length ? ' next' : '')}>{i < g.input.length ? <Symbol name={g.input[i]} size={30} /> : i + 1}</span>)}</div>
      <div className="pad">{v.pad.map((x) => <button key={x} className="opt sym-btn" disabled={!!fb} onClick={() => { g.tap(x); after(g.feedback); }} aria-label={SYM[x]}><Symbol name={x} size={34} /></button>)}</div>
      {!fb && <button className="btn ghost small" onClick={() => { g.undo(); up(); }}><Icon name="undo" size={18} />Undo</button>}
      {fb && !fb.correct && <p className="muted small center">The order was: {v.seq.map((x) => SYM[x]).join(', ')}.</p>}</>);
  } else {
    const t = g.trial;
    body = (<><RuleBanner module={t.module} rule={t.rule} access={settings.access} switched={t.switched} />
      <div className="stage"><Stimulus t={t} /></div>
      <Options t={t} onPick={(id) => after(g.answer(id))} disabled={!!fb} /></>);
  }
  return (
    <div className="screen gym">
      <div className="top"><button className="btn small" onClick={end}><Icon name="close" size={18} />End practice</button>
        <div className="gstats"><span className="tag">Untimed</span><span>Level <b>{g.level + 1}</b>/{g.levels.length}</span><span>Accuracy <b className="num">{acc == null ? '—' : acc + '%'}</b></span><span>Streak <b className="num">{g.streak}</b></span></div></div>
      <div className="gtop"><h2 className="gtitle">{NAMES[module]}</h2><span className="gq num">Question {qNo} of {SET}</span></div>
      <span className="gprog"><i style={{ width: (100 * (qNo - (fb && !fb.retry ? 0 : 1))) / SET + '%' }} /></span>
      <div className="window gymwin">{body}
        {fb && (
          <div className={'gfb ' + (fb.correct ? 'ok' : 'no')} role="status">
            <Icon name={fb.correct ? 'check' : 'info'} size={22} />
            <div><b>{fb.correct ? 'Right.' : 'Not quite.'}</b> {fb.explanation}{fb.moved === 1 ? ' Level up.' : fb.moved === -1 ? ' Easing off a level.' : ''}{fb.retry ? ' (Retries are practice and don’t change your score.)' : ''}</div>
            {!fb.correct && <div className="row"><button className="btn small" onClick={() => { g.retry(); up(); }}><Icon name="replay" size={18} />Try again</button><button className="btn small primary" onClick={advance}>{g.n >= setEnd ? 'See results' : 'Next'}</button></div>}
          </div>
        )}
      </div>
    </div>
  );
}
