// 1080 × 1920 Story image. Only measured numbers appear; the challenge line is built from them.
// Text stays between y 250 and 1660 (Instagram's safe area); the URL pill sits in the band
// where a Link sticker usually goes, so the sticker can cover it.
export const GAME_URL = 'https://putik.ai/games/context-switch-champion/';
export const W = 1080, H = 1920;

export function challengeLine(r) {
  const bits = [];
  if (r.recoveries >= 2) bits.push(`recovered ${r.recoveries} interrupted tasks`);
  else if (r.mode === 'overload') bits.push(`lasted ${Math.floor(r.duration / 60000)}:${String(Math.floor((r.duration % 60000) / 1000)).padStart(2, '0')} in AI Overload`);
  if (r.boss && r.boss.won) bits.unshift('beat Everything Is Urgent');
  const an = /^[aeiou]/i.test(r.title) ? 'an' : 'a';
  const lead = bits.length ? `I ${bits.join(' and ')} and became ${an} ${r.title}.` : `I became ${an} ${r.title}.`;
  return lead + ' Think your brain can handle it?';
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = ''; let yy = y;
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  if (line) g.fillText(line, x, yy); return yy;
}

export async function drawCard(cv, r, extras = {}) {
  try { await Promise.all(['600 64px Lexend', '500 40px Lexend', '700 160px Lexend'].map((f) => document.fonts.load(f))); } catch (e) { /* system font */ }
  cv.width = W; cv.height = H; const g = cv.getContext('2d');
  // night sky
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#141a4d'); bg.addColorStop(0.55, '#090c24'); bg.addColorStop(1, '#06081a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = (x, y, rad, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  glow(180, 220, 700, 'rgba(182,156,255,.32)'); glow(980, 1500, 700, 'rgba(127,220,255,.18)');
  // connected dots (seeded by score, so the same result draws the same picture)
  let a = (r.score * 2654435761) >>> 0; const rnd = () => ((a = (a * 1664525 + 1013904223) >>> 0) / 4294967296);
  // dots only above the title and below the footer, never behind text
  const pts = Array.from({ length: 34 }, (_, i) => [rnd() * W, i % 2 ? rnd() * 300 : 1680 + rnd() * 240]);
  g.lineWidth = 2;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d < 230) { g.strokeStyle = `rgba(182,156,255,${0.16 * (1 - d / 230)})`; g.beginPath(); g.moveTo(...pts[i]); g.lineTo(...pts[j]); g.stroke(); } }
  pts.forEach(([x, y], i) => { g.fillStyle = i % 4 ? 'rgba(182,156,255,.5)' : 'rgba(127,220,255,.7)'; g.beginPath(); g.arc(x, y, i % 4 ? 4 : 6, 0, 7); g.fill(); });
  // floating tab windows (decor)
  const tab = (x, y, w, h, rot, label, tone) => {
    g.save(); g.translate(x, y); g.rotate(rot); rr(g, 0, 0, w, h, 26); g.fillStyle = 'rgba(255,255,255,.07)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2; g.stroke();
    [0, 1, 2].forEach((k) => { g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.arc(30 + k * 22, 28, 7, 0, 7); g.fill(); });
    rr(g, 24, 54, g.measureText(label).width + 40, 40, 20); g.fillStyle = tone; g.font = '600 24px Lexend, sans-serif'; const tw = g.measureText(label).width; rr(g, 24, 54, tw + 40, 40, 20); g.fill(); g.fillStyle = '#0b0d24'; g.fillText(label, 44, 82); g.restore();
  };
  tab(70, 120, 330, 150, -0.06, 'Odd or even?', '#7fdcff');
  tab(690, 95, 330, 150, 0.07, 'Match the shape', '#b69cff');
  // header
  g.fillStyle = '#eef0ff'; g.textAlign = 'left';
  g.font = '500 34px Lexend, sans-serif'; g.fillStyle = '#aab1d6'; g.fillText(extras.modeName || 'Switch Rush', 90, 340);
  g.font = '600 92px Lexend, sans-serif'; g.fillStyle = '#eef0ff'; g.fillText('Context Switch', 90, 440); g.fillText('Champion', 90, 540);
  // main glass panel
  // the panel is drawn after measuring its contents, so it ends where they do
  g.font = '600 72px Lexend, sans-serif';
  const titleEnd = (() => { const words = r.title.split(' '); let line = '', n = 1; for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > W - 260 && line) { n++; line = w; } else line = t; } return 750 + (n - 1) * 80; })();
  const scoreY = titleEnd + 190;
  const panelEnd = scoreY + 250;
  rr(g, 70, 600, W - 140, panelEnd - 600, 44); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 2; g.stroke();
  g.font = '500 32px Lexend, sans-serif'; g.fillStyle = '#7fdcff'; g.fillText('Performance title', 120, 670);
  g.font = '600 72px Lexend, sans-serif'; g.fillStyle = '#eef0ff'; wrap(g, r.title, 120, 750, W - 260, 80);
  g.font = '500 32px Lexend, sans-serif'; g.fillStyle = '#aab1d6'; g.fillText(r.mode === 'overload' ? 'Lasted' : 'Score', 120, scoreY - 100);
  g.font = '700 132px Lexend, sans-serif'; const sg = g.createLinearGradient(120, 0, 800, 0); sg.addColorStop(0, '#eef0ff'); sg.addColorStop(1, '#b69cff'); g.fillStyle = sg;
  const big = r.mode === 'overload' ? `${Math.floor(r.duration / 60000)}:${String(Math.floor((r.duration % 60000) / 1000)).padStart(2, '0')}` : r.score.toLocaleString('en-US');
  g.fillText(big, 120, scoreY + 10);
  if (extras.isBest) { const bw = 330; rr(g, W - 120 - bw, scoreY - 82, bw, 64, 32); g.fillStyle = '#ffc46b'; g.fill(); g.fillStyle = '#1a1200'; g.font = '700 30px Lexend, sans-serif'; g.textAlign = 'center'; g.fillText('New personal best', W - 120 - bw / 2, scoreY - 40); g.textAlign = 'left'; }
  // three measured stats
  const stats = [[r.accuracy != null ? r.accuracy + '%' : '—', 'accuracy'], [String(r.recoveries), r.recoveries === 1 ? 'task recovered' : 'tasks recovered'], [String(r.bestStreak), 'best streak']];
  const sw = (W - 240 - 40) / 3;
  stats.forEach(([v, l], i) => { const x = 120 + i * (sw + 20); rr(g, x, scoreY + 60, sw, 150, 26); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill(); g.fillStyle = ['#6ff0c0', '#7fdcff', '#ffc46b'][i]; g.font = '600 56px Lexend, sans-serif'; g.fillText(v, x + 26, scoreY + 135); g.fillStyle = '#aab1d6'; g.font = '500 26px Lexend, sans-serif'; g.fillText(l, x + 26, scoreY + 180); });
  // challenge line
  g.font = '500 40px Lexend, sans-serif'; g.fillStyle = '#eef0ff'; wrap(g, challengeLine(r), 90, Math.max(1300, panelEnd + 80), W - 180, 54);
  // link sticker band: putik.ai pill, centred so a Link sticker can sit on it
  const pill = 'Play at putik.ai/games'; g.font = '600 34px Lexend, sans-serif'; const pw = g.measureText(pill).width + 120;
  rr(g, (W - pw) / 2, 1500, pw, 84, 42); g.fillStyle = 'rgba(255,255,255,.1)'; g.fill(); g.strokeStyle = 'rgba(182,156,255,.6)'; g.stroke();
  g.fillStyle = '#b69cff'; g.beginPath(); g.arc((W - pw) / 2 + 48, 1542, 10, 0, 7); g.fill();
  g.fillStyle = '#eef0ff'; g.fillText(pill, (W - pw) / 2 + 78, 1554);
  g.font = '500 26px Lexend, sans-serif'; g.fillStyle = '#8189b3'; g.textAlign = 'center'; g.fillText('putik.ai · an original game by Putik', W / 2, 1640); g.textAlign = 'left';
  return cv;
}
export const toBlob = (cv) => new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('no image'))), 'image/png'));
