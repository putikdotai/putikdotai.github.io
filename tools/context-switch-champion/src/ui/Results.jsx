import { T1 } from '../env.js';
import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './glyphs.jsx';
import { drawCard, toBlob, GAME_URL, challengeLine } from '../share/card.js';
import { MODE_NAME } from './Play.jsx';
import { NAMES } from '../tasks/index.js';
import './results.css';
import { env, has, emit } from '../env.js';

const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-US'));
const ms = (x) => (x == null ? '—' : `${Math.round(x)} ms`);
const mmss = (x) => `${Math.floor(x / 60000)}:${String(Math.floor((x % 60000) / 1000)).padStart(2, '0')}`;

export function suggestion(r) {
  const c = [];
  if (r.memoryAcc != null && r.memoryAcc < 80) c.push(['memory', r.memoryAcc, `Your vault recall was ${r.memoryAcc}%. Memory Vault practice adds a short interruption before each recall.`]);
  if (r.notifAcc != null && r.notifAcc < 85) c.push(['notify', r.notifAcc, `${r.notifAcc}% of notification calls were right. Practise Now, Later and Dismiss without the clock.`]);
  if (r.switchAcc != null && r.repeatAcc != null && r.repeatAcc - r.switchAcc >= 8) c.push(['roulette', r.switchAcc, `Accuracy dropped to ${r.switchAcc}% right after rule changes (${r.repeatAcc}% otherwise). Rule Roulette drills exactly that.`]);
  if (r.perseveration >= 2) c.push(['roulette', 50, `${r.perseveration} times you matched by the previous rule. Rule Roulette trains letting go of it.`]);
  if (r.accuracy != null && r.accuracy < 85) c.push(['number', r.accuracy, `Overall accuracy was ${r.accuracy}%. Slow down a touch: accuracy is worth more than speed here.`]);
  c.sort((a, b) => a[1] - b[1]);
  return c[0] || ['roulette', 100, 'Solid round. Rule Roulette at a higher level keeps the switching sharp.'];
}

function Stat({ label, value, note, tone }) {
  return <div className={'stat glass ' + (tone || '')}><span className="lbl">{label}</span><b className="num">{value}</b>{note && <small>{note}</small>}</div>;
}

export default function Results({ r, best, onReplay, onHome, onGym }) {
  const [shown, setShown] = useState(0);
  const [share, setShare] = useState(false);
  useEffect(() => { let raf, t0 = performance.now(); const target = r.mode === 'overload' ? r.duration : r.score; const step = (now) => { const k = Math.min(1, (now - t0) / 900); setShown(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); return () => cancelAnimationFrame(raf); }, []);
  const sug = suggestion(r);
  // On putik.ai the site's share sheet makes the Story image (with Instagram support); standalone uses our own.
  const openShare = () => {
    const extras = { best: best.isBest ? null : best.prev, isBest: best.isBest, modeName: MODE_NAME[r.mode] };
    if (has('data-share-sheet') && emit('putik:share', { game: 'context-switch-champion', results: r, extras, fallback: () => setShare(true) })) return;
    setShare(true);
  };
  const lb = has('data-global-leaderboard') && ['rush', 'daily', 'overload'].includes(r.mode);
  const toBoard = () => { const el = document.getElementById('lb-title'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const sc = r.switchCost;
  const scNote = sc != null
    ? `Rule-switch steps took ${sc >= 0 ? sc + ' ms longer' : -sc + ' ms less'} than repeat steps (medians: ${ms(r.switchRt)} vs ${ms(r.repeatRt)}, ${r.nSwValid} switch and ${r.nRepValid} repeat steps). Accuracy: ${r.switchAcc}% on switches, ${r.repeatAcc}% on repeats.`
    : r.switchCostWhy === 'accuracy' ? 'Not shown: too many wrong answers for a fair timing estimate.' : `Not enough clean switch and repeat steps yet (${r.nSwValid}/8 and ${r.nRepValid}/8). Keep playing.`;
  const ended = { time: 'Time’s up', overload: 'Your brain has requested annual leave.', stress: 'Stress maxed out', boss: 'Boss defeated', guard: 'Run ended' }[r.endedBy] || 'Run ended';
  return (
    <div className="screen results">
      <div className="top"><div className="row left"><button className="btn ghost small" onClick={onHome}><Icon name="home" size={18} />Game menu</button>{has('data-games-url') && <a className="btn ghost small" href={env.root.getAttribute('data-games-url')}>All games</a>}</div><span className="tag">{MODE_NAME[r.mode]}{r.interrupted ? ' · interrupted run' : ''}</span></div>
      <div className="res-grid">
        <section className="res-hero glass">
          <span className="lbl">{ended}</span>
          <T1>{r.title}</T1>
          <p className="muted">{r.titleLine}</p>
          <div className="res-score"><span className="lbl">{r.mode === 'overload' ? 'You lasted' : 'Final score'}</span><b className="num">{r.mode === 'overload' ? mmss(shown) : fmt(shown)}</b>
            {best.isBest ? <span className="pb"><Icon name="trophy" size={16} />New personal best</span> : best.prev != null ? <span className="pbline">Personal best {r.mode === 'overload' ? mmss(best.prev) : fmt(best.prev)}</span> : null}
          </div>
          {r.mode === 'overload' && <p className="muted small">Score {fmt(r.score)}</p>}
          {r.mode === 'daily' && !best.official && <p className="muted small">Practice run: today’s official score was your first complete run.</p>}
          {r.interrupted && <p className="muted small">This run was paused, so it’s kept but not compared with uninterrupted runs{lb || has('data-global-leaderboard') ? ', and it doesn’t go on the leaderboard' : ''}.</p>}
          <div className="row left">
            <button className="btn primary big" data-start onClick={onReplay} autoFocus><Icon name="replay" />Play again</button>
            <button className="btn" onClick={openShare}><Icon name="share" />Share result</button>
            {lb && <button className="btn ghost" onClick={toBoard}><Icon name="trophy" />Leaderboard</button>}
          </div>
          <div className="sug glass">
            <span className="lbl">Suggested practice</span>
            <p>{sug[2]}</p>
            <button className="btn small" onClick={() => onGym(sug[0])}><Icon name="gym" size={18} />Practice Lab: {NAMES[sug[0]]}</button>
          </div>
        </section>
        <section className="stats">
          <Stat label="Accuracy" value={r.accuracy != null ? r.accuracy + '%' : '—'} note={`${r.steps} steps, ${r.timeouts} timed out`} tone="mint" />
          <Stat label="Context recoveries" value={`${r.recoveries}${r.resumes ? ' / ' + r.resumes : ''}`} note={r.resumeTime != null ? `Back on track in ${(r.resumeTime / 1000).toFixed(1)} s (median)` : 'Right first answer after returning'} tone="cyan" />
          <Stat label="Highest streak" value={r.bestStreak} note={`${r.completed} tasks completed`} tone="amber" />
          <div className="stat glass wide2 lav"><span className="lbl">In-game switch cost (estimate)</span><b className="num">{sc != null ? `${sc >= 0 ? '+' : ''}${sc} ms` : '—'}</b><small>{scNote}</small></div>
          <Stat label="Median correct response" value={ms(r.medianRt)} note="Timed steps only: pauses, guesses and timeouts left out" />
          <Stat label="Memory recall" value={r.memoryAcc != null ? r.memoryAcc + '%' : '—'} note={r.vaults ? `${r.vaultsCracked} of ${r.vaults} vaults perfect` : 'No vaults this run'} />
          <Stat label="Notification calls" value={r.notifAcc != null ? r.notifAcc + '%' : '—'} note={r.critical ? `${r.criticalOk} of ${r.critical} urgent items handled in time` : 'No notifications this run'} />
          <Stat label="Unnecessary switches" value={r.unnecessary} note={r.singleTask ? `${r.singleTask} tasks finished without switching away` : 'Leaving unfinished work for no reason'} tone={r.unnecessary ? 'coral' : ''} />
          {r.boss && <Stat label="Boss" value={r.boss.won ? 'Defeated' : `${r.boss.hpLeft}% left`} note={r.boss.won ? 'Every shout read correctly enough' : 'The urgency got to you this time'} tone="lav" />}
          <p className="small muted note-sm">Phase reached: {r.phaseName}. These are in-game measures for this round, not a test of your brain or your work.</p>
        </section>
      </div>
      {share && <ShareSheet r={r} best={best} onClose={() => setShare(false)} />}
    </div>
  );
}

function ShareSheet({ r, best, onClose }) {
  const [img, setImg] = useState(null); const blobRef = useRef(null); const [msg, setMsg] = useState(''); const [full, setFull] = useState(false);
  const link = GAME_URL + '?utm_source=share&utm_medium=social&utm_campaign=game_share&utm_content=context-switch-champion';
  useEffect(() => {
    let url; const cv = document.createElement('canvas');
    drawCard(cv, r, { isBest: best.isBest, modeName: MODE_NAME[r.mode] }).then(toBlob).then((b) => { blobRef.current = b; url = URL.createObjectURL(b); setImg(url); }).catch(() => setMsg('The image couldn’t be made in this browser.'));
    return () => url && setTimeout(() => URL.revokeObjectURL(url), 30000);
  }, []);
  const name = `context-switch-champion-${r.score}.png`;
  const save = async () => {
    const b = blobRef.current; if (!b) return;
    try {
      const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      if (dl) { const res = await dl.save({ filename: name, data: b }); setMsg(res && res.status === 'saved' ? 'Saved.' : 'Handed to your device.'); return; }
    } catch (e) { if (e && e.code === 'declined') { setMsg('Save cancelled.'); return; } }
    setFull(true); setMsg('Press and hold (or right-click) the image to save it.');
  };
  const copy = async () => { try { await navigator.clipboard.writeText(link); setMsg('Game link copied.'); } catch (e) { setMsg('Copying isn’t allowed here. The link is: ' + link); } };
  const native = async () => {
    const b = blobRef.current; const f = b && new File([b], name, { type: 'image/png' });
    try { if (!(f && navigator.canShare && navigator.canShare({ files: [f] }))) throw new Error('no'); await navigator.share({ files: [f] }); setMsg('Share sheet closed. Add a Link sticker in Instagram and paste the game link.'); }
    catch (e) { setMsg(e && e.name === 'AbortError' ? 'Sharing cancelled.' : 'Direct sharing isn’t available here. Save the image and copy the link instead.'); }
  };
  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog glass share" role="dialog" aria-label="Share your result">
        <div className="share-head"><h2>Share your result</h2><button className="iconbtn" onClick={onClose} aria-label="Close"><Icon name="close" /></button></div>
        <div className="share-body">
          <div className="share-img">{img ? <img src={img} alt={`Story image: ${r.title}, ${r.score} points`} onClick={() => setFull(true)} /> : <span className="muted small">Drawing…</span>}</div>
          <div className="share-acts">
            <p className="muted small">{challengeLine(r)}</p>
            <button className="btn primary" onClick={save} disabled={!img}><Icon name="save" />Save image</button>
            <button className="btn" onClick={copy}><Icon name="copy" />Copy game link</button>
            <button className="btn" onClick={native} disabled={!img}><Icon name="share" />Share to Instagram Story</button>
            <p className="small muted">A picture can’t hold a clickable link. In Instagram, add a <b>Link</b> sticker and paste the game link.</p>
            <p className="small status" role="status">{msg}</p>
          </div>
        </div>
      </div>
      {full && img && <div className="fullimg" onClick={() => setFull(false)}><img src={img} alt="Story image, full size" /></div>}
    </div>
  );
}
