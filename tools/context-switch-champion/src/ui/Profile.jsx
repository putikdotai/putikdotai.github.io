import { T1 } from '../env.js';
import React from 'react';
import { Icon } from './glyphs.jsx';
import { profile } from '../engine/analytics.js';
import { CONFIG_VERSION } from '../engine/config.js';
import { NAMES } from '../tasks/index.js';
import { MODE_NAME } from './Play.jsx';
import './profile.css';

const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
const mmss = (x) => `${Math.floor(x / 60000)}:${String(Math.floor((x % 60000) / 1000)).padStart(2, '0')}`;

function Spark({ values, label, unit = '', invert }) {
  const v = values.filter((x) => x != null);
  if (v.length < 2) return <div className="spark empty"><span className="lbl">{label}</span><small className="muted">Needs two uninterrupted benchmark runs.</small></div>;
  const w = 260, h = 64, min = Math.min(...v), max = Math.max(...v), span = max - min || 1;
  const pts = v.map((x, i) => [(i / (v.length - 1)) * (w - 12) + 6, h - 8 - ((x - min) / span) * (h - 16)]);
  const delta = v[v.length - 1] - v[0]; const better = invert ? delta < 0 : delta > 0;
  return (
    <div className="spark"><span className="lbl">{label}</span>
      <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} aria-hidden="true"><polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--lav)" strokeWidth="2.5" strokeLinejoin="round" />{pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={i === pts.length - 1 ? 4.5 : 3} fill={i === pts.length - 1 ? 'var(--cyan)' : 'var(--lav)'} />)}</svg>
      <small className="num">Latest {fmt(v[v.length - 1])}{unit} · <span className={better ? 'up' : 'down'}>{delta > 0 ? '+' : ''}{fmt(Math.round(delta))}{unit} since your first</span></small>
    </div>
  );
}

export default function Profile({ data, onBack, onBench, onGym }) {
  const P = profile(data.history);
  const bench = data.history.filter((h) => h.mode === 'bench' && h.comparable && h.version === CONFIG_VERSION);
  const recent = data.history.slice(-12).reverse();
  const lows = P ? P.filter((x) => x.value != null && x.value < 85).sort((a, b) => a.value - b.value).slice(0, 2) : [];
  const b = data.best;
  return (
    <div className="screen profile">
      <div className="top"><button className="btn ghost small" onClick={onBack}><Icon name="home" size={18} />Home</button></div>
      <T1>Brain Profile</T1>
      <p className="muted lede2">How you play this game, from your last 10 rounds. These are game skill indicators: not a clinical assessment, an IQ score or a comparison with other people.</p>
      {!P ? (
        <div className="glass emptyp"><Icon name="chart" size={30} /><p>Play a round of Switch Rush and your profile starts here.</p></div>
      ) : (
        <div className="pgrid">
          <section className="glass skills">
            {P.map((x) => (
              <div key={x.id} className="skill">
                <div className="sk-top"><b>{x.label}</b><span className="num">{x.value == null ? 'Not enough data' : x.value}</span></div>
                <span className="sk-bar"><i style={{ width: (x.value || 0) + '%' }} /></span>
                <small>{x.note}</small>
              </div>
            ))}
          </section>
          <section className="side">
            <div className="glass card">
              <h3>Personal bests</h3>
              <ul className="pbs">
                <li><span>Switch Rush</span><b className="num">{fmt(b.rush)}</b></li>
                <li><span>AI Overload</span><b className="num">{b.overload != null ? mmss(b.overload) : '—'}</b></li>
                <li><span>Boss</span><b className="num">{fmt(b.boss)}</b></li>
                <li><span>Benchmark</span><b className="num">{fmt(b.bench)}</b></li>
              </ul>
            </div>
            {lows.length > 0 && <div className="glass card"><h3>Worth practising</h3>{lows.map((x) => <button key={x.id} className="btn small practice" onClick={() => onGym(x.gym)}><Icon name="gym" size={18} />{x.label}: Practice Lab {NAMES[x.gym]}</button>)}</div>}
          </section>
        </div>
      )}
      <section className="glass bench">
        <div className="bench-head"><div><h3>Benchmark</h3><p className="muted small">The same fixed two-minute run every time (game version {CONFIG_VERSION}), so changes reflect you, not the luck of the draw. Paused runs aren’t compared.</p></div><button className="btn primary" onClick={onBench}><Icon name="play" />Take the benchmark</button></div>
        <div className="sparks">
          <Spark values={bench.map((h) => h.score)} label="Score" />
          <Spark values={bench.map((h) => h.accuracy)} label="Accuracy" unit="%" />
          <Spark values={bench.map((h) => h.switchCost)} label="In-game switch cost" unit=" ms" invert />
        </div>
      </section>
      <section className="glass hist">
        <h3>Recent sessions</h3>
        {!recent.length ? <p className="muted">No sessions yet.</p> : (
          <div className="scroll"><table><thead><tr><th>When</th><th>Mode</th><th>Score</th><th>Accuracy</th><th>Switch cost</th><th>Recoveries</th><th>Title</th></tr></thead>
            <tbody>{recent.map((h, i) => <tr key={i}><td>{new Date(h.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</td><td>{MODE_NAME[h.mode]}{h.interrupted ? ' (paused)' : ''}</td><td className="num">{fmt(h.score)}</td><td className="num">{h.accuracy != null ? h.accuracy + '%' : '—'}</td><td className="num">{h.switchCost != null ? h.switchCost + ' ms' : '—'}</td><td className="num">{h.recoveries}</td><td>{h.title}</td></tr>)}</tbody></table></div>
        )}
      </section>
    </div>
  );
}
