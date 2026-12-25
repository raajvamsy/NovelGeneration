'use client';
import { useEffect, useRef } from 'react';
import { SHEETS } from './SpriteSheet';

// Villagers stroll along the village's main path on the home scene.
// Positions are in the scene's own units (viewBox 0 -8 96 80, drawn with "slice").
const VB = { x: 0, y: -8, w: 96, h: 80 };
const PATH = { x0: 12, x1: 84 };          // the stone path between the houses
const CELL = 21;                          // sprite cell size in scene units
const SPEED = 7;                          // scene units per second
const HOME: Record<string, [number, number]> = { juno: [16, 37.8], mira: [30, 38.8], you: [44, 39.4], bram: [60, 38.4], pip: [76, 39] };

type W = { who: string; x: number; y: number; tx: number; dir: 1 | -1; wait: number; mode: 'idle' | 'walk' | 'cheer'; t0: number; el?: HTMLDivElement };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export default function Strollers({ who, cheer }: { who: string[]; cheer?: { who: string; at: number } | null }) {
  const box = useRef<HTMLDivElement>(null);
  const walkers = useRef<W[]>([]);
  const layout = useRef({ s: 1, ox: 0, oy: 0 });

  if (walkers.current.length !== who.length) {
    walkers.current = who.filter((w) => SHEETS[w]).map((w) => {
      const [x, y] = HOME[w] || [48, 38.5];
      return { who: w, x, y, tx: x, dir: Math.random() < 0.5 ? 1 : -1, wait: rand(0.5, 4), mode: 'idle', t0: 0 };
    });
  }

  useEffect(() => {
    if (!cheer) return;
    const w = walkers.current.find((v) => v.who === cheer.who);
    if (w) { w.mode = 'cheer'; w.t0 = performance.now(); w.tx = w.x; }
  }, [cheer]);

  useEffect(() => {
    const el = box.current!;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const s = Math.max(r.width / VB.w, r.height / VB.h);
      layout.current = { s, ox: (r.width - VB.w * s) / 2 - VB.x * s, oy: (r.height - VB.h * s) / 2 - VB.y * s };
    };
    measure();
    const ro = new ResizeObserver(measure); ro.observe(el);
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let raf = 0, last = performance.now();
    const pickTarget = (w: W) => {
      // No one walks through anyone: each villager strolls only within the gap between its two neighbours,
      // keeping a body's width from where they stand and where they are heading.
      const GAP = 10;
      let lo = PATH.x0, hi = PATH.x1;
      for (const o of walkers.current) {
        if (o === w) continue;
        const a = Math.min(o.x, o.tx), b = Math.max(o.x, o.tx);
        if (o.x <= w.x) lo = Math.max(lo, b + GAP); else hi = Math.min(hi, a - GAP);
      }
      const free: number[] = [];
      for (let x = Math.ceil(lo); x <= hi; x += 1) if (Math.abs(x - w.x) >= 5) free.push(x);
      return free.length ? free[Math.floor(Math.random() * free.length)] : w.x;
    };
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      const { s, ox, oy } = layout.current;
      const size = CELL * s;
      for (const w of walkers.current) {
        if (!w.el) continue;
        const sheet = SHEETS[w.who];
        let row = 0, frames = sheet.anims.idle.frames;
        if (!still) {
          if (w.mode === 'cheer') {
            row = sheet.anims.cheer.row; frames = sheet.anims.cheer.frames;
            if ((t - w.t0) / 1000 > (frames * 2) / sheet.fps) { w.mode = 'idle'; w.wait = rand(1, 3); }
          } else if (w.mode === 'idle') {
            w.wait -= dt;
            if (w.wait <= 0) { const tx = pickTarget(w); if (tx !== w.x) { w.tx = tx; w.dir = tx > w.x ? 1 : -1; w.mode = 'walk'; } else w.wait = rand(1, 3); }
          } else {
            row = sheet.anims.walk.row; frames = sheet.anims.walk.frames;
            const step = SPEED * dt * w.dir;
            if (Math.abs(w.tx - w.x) <= Math.abs(step)) { w.x = w.tx; w.mode = 'idle'; w.wait = rand(2.5, 7); }
            else w.x += step;
          }
        }
        const f = still ? 0 : Math.floor((t / 1000) * sheet.fps) % frames;
        const px = ox + w.x * s - size / 2, py = oy + w.y * s - size * 0.96;
        w.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) scaleX(${w.dir})`;
        w.el.style.width = w.el.style.height = `${size}px`;
        w.el.style.backgroundSize = `${8 * size}px auto`;
        w.el.style.backgroundPosition = `${-f * size}px ${-row * size}px`;
        w.el.style.zIndex = String(Math.round(w.y * 10));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return (
    <div ref={box} aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {walkers.current.map((w) => (
        <div key={w.who} ref={(el) => { w.el = el || undefined; }}
          style={{ position: 'absolute', left: 0, top: 0, transformOrigin: 'center', backgroundImage: `url(${SHEETS[w.who].src})`, backgroundRepeat: 'no-repeat', willChange: 'transform' }} />
      ))}
    </div>
  );
}
