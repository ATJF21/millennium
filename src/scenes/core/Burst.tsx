// A short celebratory burst of palette-colored sparks, drawn on a canvas that
// overlays its positioned parent. Purely decorative: aria-hidden, and it
// renders nothing under prefers-reduced-motion.

import { useEffect, useRef } from 'react';
import { useReducedMotion } from './hooks.ts';
import { theme } from './theme.ts';

export function Burst({ onDone }: { onDone?: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const cv = ref.current;
    const g = cv?.getContext('2d');
    if (!cv || !g || reduced) {
      onDone?.();
      return;
    }
    const th = theme();
    const cols = [th.gold, th.teal, th.blue, th.gold, th.ink];
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = r.width * dpr;
    cv.height = r.height * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ox = r.width / 2;
    const oy = Math.min(r.height * 0.35, 260);
    const parts = Array.from({ length: 90 }, (_, i) => {
      const a = (i / 90) * Math.PI * 2 + Math.random() * 0.2;
      const s = 3 + Math.random() * 6;
      return { x: ox, y: oy, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, c: cols[i % cols.length], r: 1.5 + Math.random() * 2 };
    });
    let raf = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const u = (now - t0) / 1400;
      g.clearRect(0, 0, r.width, r.height);
      if (u >= 1) {
        onDone?.();
        return;
      }
      g.globalAlpha = 1 - u * u;
      for (const p of parts) {
        p.vx *= 0.97;
        p.vy = p.vy * 0.97 + 0.18;
        p.x += p.vx;
        p.y += p.vy;
        g.fillStyle = p.c;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
  return <canvas ref={ref} className="challenge-burst" aria-hidden="true" />;
}
