// Connected-dot network behind the game. Calm at first; more nodes and motion as phases build.
import React, { useEffect, useRef } from 'react';
export default function Backdrop({ energy = 0, calm }) {
  const ref = useRef(null); const eRef = useRef(energy); eRef.current = energy;
  useEffect(() => {
    const cv = ref.current; const g = cv.getContext('2d'); let raf, w, h, dpr;
    const N = 46; const pts = Array.from({ length: N }, (_, i) => ({ x: Math.random(), y: Math.random(), vx: (Math.random() - 0.5) * 0.00012, vy: (Math.random() - 0.5) * 0.00012, k: i / N }));
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); w = cv.clientWidth; h = cv.clientHeight; cv.width = w * dpr; cv.height = h * dpr; };
    size(); const ro = new ResizeObserver(size); ro.observe(cv);
    let last = performance.now();
    const draw = (now) => {
      const dt = Math.min(64, now - last); last = now; const e = eRef.current;
      const active = Math.round(18 + e * 28); const speed = calm ? 0 : 0.6 + e * 1.8;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      for (let i = 0; i < N; i++) { const p = pts[i]; p.x += p.vx * dt * speed; p.y += p.vy * dt * speed; if (p.x < 0 || p.x > 1) p.vx *= -1; if (p.y < 0 || p.y > 1) p.vy *= -1; }
      const lim = Math.min(w, h) * 0.22;
      for (let i = 0; i < active; i++) for (let j = i + 1; j < active; j++) {
        const a = pts[i], b = pts[j]; const dx = (a.x - b.x) * w, dy = (a.y - b.y) * h; const d = Math.hypot(dx, dy);
        if (d < lim) { g.strokeStyle = `rgba(182,156,255,${(1 - d / lim) * (0.1 + e * 0.1)})`; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x * w, a.y * h); g.lineTo(b.x * w, b.y * h); g.stroke(); }
      }
      for (let i = 0; i < active; i++) { const p = pts[i]; g.fillStyle = i % 5 === 0 ? 'rgba(127,220,255,.55)' : i % 7 === 0 ? 'rgba(111,240,192,.5)' : 'rgba(182,156,255,.4)'; g.beginPath(); g.arc(p.x * w, p.y * h, i % 5 === 0 ? 2.4 : 1.6, 0, 7); g.fill(); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [calm]);
  return <canvas ref={ref} className="backdrop" aria-hidden="true" />;
}
