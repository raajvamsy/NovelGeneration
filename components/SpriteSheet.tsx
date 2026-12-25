'use client';
import { useEffect, useRef, useState } from 'react';

// Same method as the fox on the personal site: one sheet per character, a row per animation,
// frames drawn cell by cell at 8 fps, standing on the cell's bottom edge.
export type Anim = { row: number; frames: number; loop?: boolean };
export type Sheet = { src: string; cell: number; fps: number; smooth?: boolean; anims: Record<string, Anim> };

export const SHEETS: Record<string, Sheet> = {
  // Generated once in Flow, sliced, feet aligned and cleaned by scripts/sprites. Walks pass legcheck.py.
  bram: { src: '/sprites/bram.png', cell: 128, fps: 8, smooth: true, anims: { idle: { row: 0, frames: 4 }, walk: { row: 1, frames: 8 }, cheer: { row: 2, frames: 4, loop: false } } },
  mira: { src: '/sprites/mira.png', cell: 128, fps: 8, smooth: true, anims: { idle: { row: 0, frames: 4 }, walk: { row: 1, frames: 8 }, cheer: { row: 2, frames: 4, loop: false } } },
  juno: { src: '/sprites/juno.png', cell: 128, fps: 8, smooth: true, anims: { idle: { row: 0, frames: 4 }, walk: { row: 1, frames: 8 }, cheer: { row: 2, frames: 4, loop: false } } },
  pip: { src: '/sprites/pip.png', cell: 128, fps: 8, smooth: true, anims: { idle: { row: 0, frames: 4 }, walk: { row: 1, frames: 8 }, cheer: { row: 2, frames: 4, loop: false } } },
  you: { src: '/sprites/you.png', cell: 128, fps: 8, smooth: true, anims: { idle: { row: 0, frames: 4 }, walk: { row: 1, frames: 8 }, cheer: { row: 2, frames: 4, loop: false } } },
};

export function SpriteSheet({ who, anim = 'idle', scale = 4, then = 'idle', onTap }: {
  who: string; anim?: string; scale?: number; then?: string; onTap?: () => void;
}) {
  const sheet = SHEETS[who];
  const [cur, setCur] = useState(anim);
  const [i, setI] = useState(0);
  const start = useRef(0);
  useEffect(() => { setCur(anim); setI(0); }, [anim]);
  useEffect(() => {
    if (!sheet) return;
    const a = sheet.anims[cur] || sheet.anims.idle;
    const still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (still) { setI(0); return; }
    let raf = 0;
    start.current = performance.now();
    const tick = (t: number) => {
      const n = Math.floor(((t - start.current) / 1000) * sheet.fps);
      if (a.loop === false && n >= a.frames) { setCur(then); setI(0); return; }
      setI(n % a.frames);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cur, sheet, then]);
  if (!sheet) return null;
  const a = sheet.anims[cur] || sheet.anims.idle;
  const s = sheet.cell * scale;
  return (
    <span
      aria-hidden
      onClick={onTap}
      style={{
        display: 'inline-block', flexShrink: 0, width: s, height: s, imageRendering: sheet.smooth ? 'auto' : 'pixelated', cursor: onTap ? 'pointer' : undefined,
        backgroundImage: `url(${sheet.src})`,
        backgroundSize: `${8 * s}px auto`,
        backgroundPosition: `${-i * s}px ${-a.row * s}px`,
      }}
    />
  );
}
