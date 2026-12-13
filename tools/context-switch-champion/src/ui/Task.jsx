// The active task window. Stimuli and answers for every module, the Memory Vault stages,
// the "pick up where you left off" prompt and brief right/wrong feedback between steps.
import React, { useLayoutEffect, useRef } from 'react';
import { Card, Symbol, Icon } from './glyphs.jsx';
import { ruleInfo, NAMES } from '../tasks/index.js';
import { INKS } from '../tasks/stroop.js';
import { NAMES as SYM } from '../tasks/memory.js';
import './task.css';

export const RULE_TONE = { parity: 'cyan', magnitude: 'amber', shape: 'lav', color: 'mint', count: 'amber', word: 'cyan', ink: 'lav', review: 'mint', sum: 'mint', sequence: 'lav', largest: 'cyan' };

export function RuleBanner({ module, rule, access, switched, small }) {
  const info = ruleInfo(module, rule, access);
  return (
    <div className={`rule tone-${RULE_TONE[rule] || 'lav'}${switched ? ' switched' : ''}${small ? ' small' : ''}`} key={rule + (switched ? 's' : '')} role="status" aria-live="polite">
      <span className="rule-ico"><Icon name={info.icon} size={small ? 20 : 26} /></span>
      <span className="rule-text">{info.label}</span>
      {switched && <span className="rule-chip"><Icon name="bolt" size={14} />Rule changed</span>}
    </div>
  );
}

export function Stimulus({ t }) {
  const s = t.stim;
  if (s.kind === 'digit') return <div className="stim digit num">{s.value}</div>;
  if (s.kind === 'text') return <div className="stim text num">{s.value}</div>;
  if (s.kind === 'none') return null;
  if (s.kind === 'card') return <div className="stim"><span className="target-label">Target</span><Card card={s.target} big /></div>;
  if (s.kind === 'stroop') return <div className="stim stroop" style={{ color: INKS[s.ink] }}>{s.word.toUpperCase()}</div>;
  if (s.kind === 'side') return <div className={'stim sideword ' + s.side}><span>{s.word.toUpperCase()}</span></div>;
  if (s.kind === 'aiqc') return (
    <div className="aiqc">
      <div className="ask"><span className="who">You asked</span>{s.ask}</div>
      <div className="out"><span className="who"><Icon name="aiqc" size={16} />Agent replied</span>{s.out.map((l, i) => <div key={i}>{l}</div>)}</div>
    </div>
  );
  return null;
}

export function Options({ t, onPick, disabled }) {
  const grid = t.module === 'aiqc' ? 'opts aiqc-opts' : t.options.length === 2 ? 'opts two' : t.options.length === 4 ? 'opts four' : 'opts three';
  return (
    <div className={grid}>
      {t.options.map((o, i) => (
        <button key={o.id} className={'opt' + (o.id === 'ok' ? ' approve' : '')} disabled={disabled} onPointerDown={(e) => { if (e.button === 0 || e.pointerType !== 'mouse') onPick(o.id, e.timeStamp); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(o.id, e.timeStamp); } }} aria-label={o.card ? `Card ${i + 1}: ${o.card.n} ${o.card.fill} ${o.card.shape}` : o.label}>
          {o.card ? <Card card={o.card} /> : <>{o.swatch && <i className="sw" style={{ background: o.swatch }} />}<span>{o.label}</span></>}
          <kbd>{i + 1}</kbd>
        </button>
      ))}
    </div>
  );
}

/** Marks when a step actually appears on screen, for response timing (performance.now). */
function useOnset(id, visible, onset) {
  useLayoutEffect(() => {
    if (!visible || onset.current.id === id) return;
    const want = id; let raf = requestAnimationFrame(() => { onset.current = { id: want, at: performance.now() }; });
    return () => cancelAnimationFrame(raf);
  }, [id, visible]);
}

export default function TaskWindow({ s, access, onAnswer, onLock, onTap, onUndo, onset, last }) {
  const c = s.choose ? null : s.activeCtx();
  const t = c && c.trial; const visible = !!(t && s.t >= t.readyAt);
  useOnset(t ? t.id : null, visible, onset);
  if (s.choose) {
    const n = s.open('suspended').length;
    return (
      <div className="window choose">
        <Icon name="replay" size={34} />
        <h2>Pick up where you left off</h2>
        <p className="muted">{n === 1 ? 'One task is waiting in your tabs.' : `${n} tasks are waiting in your tabs. The one with the least time left first?`}</p>
      </div>
    );
  }
  if (!c) return <div className="window empty" />;
  const head = (
    <div className="win-head">
      <span className={'win-ico m-' + c.module}><Icon name={c.module} size={18} /></span>
      <span className="win-title">{c.title}</span>
      {c.urgent && <span className="tag urgent"><Icon name="bolt" size={13} />Urgent</span>}
      {c.interrupter && <span className="tag">Interruption</span>}
      {!c.vault && <span className="steps" aria-label={`Step ${Math.min(c.done + 1, c.steps)} of ${c.steps}`}>{Array.from({ length: c.steps }, (_, i) => <i key={i} className={i < c.done ? 'd' : i === c.done ? 'n' : ''} />)}</span>}
    </div>
  );
  if (c.vault) {
    const v = c.vault;
    if (v.stage === 'memorize') {
      const left = Math.max(0, v.showUntil - s.t);
      return (
        <div className="window vault" key={'v' + c.id}>
          {head}
          <div className="rule tone-mint"><span className="rule-ico"><Icon name="memory" size={26} /></span><span className="rule-text">Memorise this order</span></div>
          <div className="seq" aria-label={'Sequence: ' + v.seq.map((x) => SYM[x]).join(', ')}>{v.seq.map((x, i) => <span key={i} className="sym" style={{ animationDelay: i * 0.12 + 's' }}><Symbol name={x} size={44} /><small>{i + 1}</small></span>)}</div>
          <div className="bar"><i style={{ width: (100 * left) / v.showFor + '%' }} /></div>
          <button className="btn primary wide" onClick={onLock}>Got it, lock the vault<kbd>Space</kbd></button>
          <p className="muted small center">You’ll be interrupted. Then you’ll need this.</p>
        </div>
      );
    }
    // recall: the pad never shows which symbols or order were right
    return (
      <div className="window vault" key={'r' + c.id}>
        {head}
        <div className="rule tone-mint"><span className="rule-ico"><Icon name="memory" size={26} /></span><span className="rule-text">Rebuild the sequence, in order</span></div>
        <div className="slots">{Array.from({ length: v.len }, (_, i) => <span key={i} className={'slot' + (i < v.input.length ? ' filled' : i === v.input.length ? ' next' : '')}>{i < v.input.length ? <Symbol name={v.input[i]} size={30} /> : i + 1}</span>)}</div>
        <div className="pad">{v.pad.map((x, i) => <button key={x} className="opt sym-btn" onPointerDown={() => onTap(x)} aria-label={SYM[x]}><Symbol name={x} size={34} /><kbd>{i + 1}</kbd></button>)}</div>
        <button className="btn ghost small" onClick={onUndo} disabled={!v.input.length}><Icon name="undo" size={18} />Undo</button>
      </div>
    );
  }
  const fb = last && last.ctx === c.id && !visible ? last : null;
  return (
    <div className={'window' + (c.urgent ? ' urgent' : '')} key={'c' + c.id}>
      {head}
      {t && <RuleBanner module={c.module} rule={t.rule} access={access} switched={t.transition === 'switch'} />}
      <div className="stage">
        {visible ? <Stimulus t={t} /> : fb ? (
          <div className={'stamp ' + (fb.correct ? 'ok' : 'no')}>
            <Icon name={fb.correct ? 'check' : 'dismiss'} size={40} />
            {!fb.correct && <span>{fb.timeout ? 'Out of time.' : 'It was'} {!fb.timeout && <b>{fb.answerLabel}</b>}</span>}
          </div>
        ) : <div className="stage-wait" />}
      </div>
      {t && <Options t={t} onPick={(id, ts) => onAnswer(t, id, ts)} disabled={!visible} />}
      {t && t.transition === 'resume' && visible && <p className="resume-note"><Icon name="replay" size={16} />Back in {NAMES[c.module]}. Same rules as before.</p>}
    </div>
  );
}
