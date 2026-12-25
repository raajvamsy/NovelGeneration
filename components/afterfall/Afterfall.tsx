'use client';
import { useEffect, useRef, useState } from 'react';
import { W, H, M, NAMES, makeWorld, step, paint, daylight } from '@/lib/afterfall/world';
import { newGame, newPlayer, tick, spawnCritters, startStorm, eatNearby, usePower, digAt, placeAt, brushAt, POWERS, NO_POWER_ODDS, type Game } from '@/lib/afterfall/life';

type Mode = 'dig' | 'place' | 'power' | 'brush';
const BRUSHES = [M.SAND, M.WATER, M.WOOD, M.LEAF, M.FIRE, M.STONE, M.EMPTY];
const SPRITE = { src: '/sprites/you.png', cell: 128 };
const STAT_KEYS = ['str', 'def', 'atk', 'spd', 'sta', 'mana'] as const;
const STAT_NAMES: Record<string, string> = { str: 'STR', def: 'DEF', atk: 'ATK', spd: 'SPD', sta: 'STA', mana: 'MANA' };

export default function Afterfall() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const keys = useRef({ left: false, right: false, jump: false });
  const pointer = useRef<{ down: boolean; x: number; y: number }>({ down: false, x: 0, y: 0 });
  const inv = useRef<Record<number, number>>({});
  const cam = useRef({ x: 0, y: 0, vw: W, vh: H });
  const [mode, setMode] = useState<Mode>('dig');
  const modeRef = useRef<Mode>('dig');
  const [brush, setBrush] = useState<number>(M.SAND);
  const brushRef = useRef<number>(M.SAND);
  const [placeMat, setPlaceMat] = useState<number>(M.SAND);
  const placeRef = useRef<number>(M.SAND);
  const [hud, setHud] = useState<any>(null);
  const [awaken, setAwaken] = useState<any>(null);
  const paused = useRef(false);
  useEffect(() => { paused.current = !!awaken; }, [awaken]);
  const [dead, setDead] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { brushRef.current = brush; }, [brush]);
  useEffect(() => { placeRef.current = placeMat; }, [placeMat]);

  useEffect(() => {
    const g = newGame(); g.w = makeWorld(Math.floor(Math.random() * 1000)); spawnCritters(g, 10);
    game.current = g;
    const off = document.createElement('canvas'); off.width = W; off.height = H;
    const octx = off.getContext('2d')!; const img = octx.createImageData(W, H);
    const sprite = new Image(); sprite.src = SPRITE.src;
    // a soft aura behind an awakened player, drawn once
    const glow = document.createElement('canvas'); glow.width = 64; glow.height = 84;
    { const gx = glow.getContext('2d')!; const gr = gx.createRadialGradient(32, 46, 4, 32, 46, 34); gr.addColorStop(0, 'rgba(210,160,255,0.45)'); gr.addColorStop(1, 'rgba(210,160,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 84); }
    const cv = canvas.current!; const ctx = cv.getContext('2d')!;
    let raf = 0, last = performance.now(), acc = 0, hudT = 0;
    const STEP = 1 / 30;

    const resize = () => {
      const r = cv.getBoundingClientRect(); const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
      // the camera shows at least ~70 cells across and never more than the whole world
      let vw = Math.max(70, Math.min(W, r.width / 4.5)); let vh = vw * (r.height / r.width);
      if (vh > H) { vh = H; vw = Math.min(W, H * (r.width / r.height)); }
      cam.current.vw = vw; cam.current.vh = vh;
    };
    resize(); const ro = new ResizeObserver(resize); ro.observe(cv);

    const act = () => {
      const p = pointer.current; if (!p.down) return;
      const m = modeRef.current, gx = Math.floor(p.x), gy = Math.floor(p.y);
      if (m === 'dig') digAt(g, gx, gy, inv.current);
      else if (m === 'place') placeAt(g, gx, gy, placeRef.current, inv.current);
      else if (m === 'brush') brushAt(g, gx, gy, brushRef.current, 2);
      else if (m === 'power') { if (usePower(g, gx, gy)) g.player.cheerT = 0.4; pointer.current.down = false; }
    };

    const perf = { sim: 0, draw: 0 };
    const loop = (t: number) => {
      const a0 = performance.now();
      const dt = Math.min(0.1, (t - last) / 1000); last = t; acc += dt;
      if (paused.current) acc = 0;
      while (acc >= STEP) {
        acc -= STEP;
        act();
        step(g.w, STEP);
        const wasAlive = g.player.alive;
        tick(g, keys.current, STEP);
        keys.current.jump = keys.current.jump && false;
        if ((g as any).pendingAwaken) { (g as any).pendingAwaken = false; paused.current = true; setAwaken({ stats: { ...g.player.stats }, power: g.player.power }); }
        if (wasAlive && !g.player.alive) {
          const p = g.player;
          g.graves.push({ x: p.x, y: p.y, name: p.name });
          setDead({ name: p.name, cause: p.cause, days: g.w.day - p.bornDay + 1, power: p.power, stats: p.awakened ? { ...p.stats } : null, eaten: p.eaten, evolved: p.evolved, changed: p.made });
        }
      }
      const a1 = performance.now(); draw(); const a2 = performance.now();
      perf.sim = perf.sim * 0.95 + (a1 - a0) * 0.05; perf.draw = perf.draw * 0.95 + (a2 - a1) * 0.05;
      hudT += dt;
      if (hudT > 0.15) {
        hudT = 0; const p = g.player;
        setHud({
          hp: p.hp, breath: p.breath, food: p.food, mana: p.mana, maxMana: p.stats.mana * 10, awakened: p.awakened, power: p.power, stats: { ...p.stats },
          day: g.w.day, time: g.w.time, rain: g.w.rain > 0, wind: g.w.wind, storm: g.w.storm > 0, critters: g.critters.length, gen: g.maxGen, mutants: g.critters.filter((c) => c.genes.mutant).length,
          births: g.births, log: g.log.slice(0, 2), inv: { ...inv.current }, name: p.name, shards: g.shards.filter((s) => s.alive).length,
        });
      }
      raf = requestAnimationFrame(loop);
    };

    const draw = () => {
      const w = g.w, buf = img.data;
      paint(w, buf);
      const L = 0.4 + 0.6 * daylight(w);
      // critters: 3x2 pixels, coloured by their genes
      for (const c of g.critters) {
        const hue = c.genes.hue; const base = c.genes.mutant ? [190, 110, 255] : [200 + 50 * Math.sin(hue * 6.28), 150 + 60 * Math.sin(hue * 6.28 + 2), 110 + 60 * Math.sin(hue * 6.28 + 4)];
        const x0 = Math.round(c.x) - 1, y0 = Math.round(c.y) - 1;
        for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 3; dx++) {
          const x = x0 + dx, y = y0 + dy; if (x < 0 || x >= W || y < 0 || y >= H) continue;
          const o = (y * W + x) * 4; const eye = dy === 0 && dx === (c.dir > 0 ? 2 : 0);
          const lit = c.genes.mutant ? 1 : L;
          buf[o] = eye ? 30 : base[0] * lit; buf[o + 1] = eye ? 20 : base[1] * lit; buf[o + 2] = eye ? 40 : base[2] * lit;
        }
      }
      octx.putImageData(img, 0, 0);
      // follow the player
      const c = cam.current, pl = g.player;
      const tx = Math.max(0, Math.min(W - c.vw, pl.x - c.vw / 2)), ty = Math.max(0, Math.min(H - c.vh, pl.y - 5 - c.vh * 0.55));
      c.x += (tx - c.x) * 0.12; c.y += (ty - c.y) * 0.12;
      const s = cv.width / c.vw;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(off, c.x, c.y, c.vw, c.vh, 0, 0, cv.width, cv.height);
      ctx.setTransform(1, 0, 0, 1, -c.x * s, -c.y * s);
      // glow around fire and hot rock at night
      // meteor shards waiting to be touched
      const tt = performance.now() / 1000;
      for (const sh of g.shards) {
        if (!sh.alive) continue;
        const r = (1.6 + Math.sin(tt * 5) * 0.4) * s;
        ctx.fillStyle = 'rgba(200,140,255,0.28)'; ctx.beginPath(); ctx.arc(sh.x * s, (sh.y - 1) * s, r * 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#E9D6FF'; ctx.fillRect(sh.x * s - s, (sh.y - 2) * s, 2 * s, 2 * s);
      }
      for (const m of g.meteors) {
        ctx.fillStyle = 'rgba(255,170,90,0.35)'; ctx.beginPath(); ctx.arc(m.x * s, m.y * s, 3.5 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#FFE2B0'; ctx.beginPath(); ctx.arc(m.x * s, m.y * s, 1.6 * s, 0, Math.PI * 2); ctx.fill();
      }
      for (const gr of g.graves) {
        ctx.fillStyle = '#B8A795'; ctx.fillRect((gr.x - 0.5) * s, (gr.y - 5) * s, 1 * s, 5 * s); ctx.fillRect((gr.x - 1.5) * s, (gr.y - 4) * s, 3 * s, 1 * s);
      }
      // the player, from the Flow sprite sheet
      const p = g.player;
      if (p.alive && sprite.complete && sprite.naturalWidth) {
        const row = p.anim === 'walk' ? 1 : p.anim === 'cheer' ? 2 : 0;
        const frames = row === 1 ? 8 : 4;
        const f = Math.floor(tt * 8) % frames;
        const size = 14 * s;
        ctx.save();
        ctx.translate(p.x * s, (p.y + 1) * s);
        ctx.scale(p.dir, 1);
        ctx.imageSmoothingEnabled = true;
        if (p.awakened) ctx.drawImage(glow, -size * 0.42, -size, size * 0.84, size * 1.1);
        ctx.drawImage(sprite, f * SPRITE.cell, row * SPRITE.cell, SPRITE.cell, SPRITE.cell, -size / 2, -size * 0.96, size, size);
        ctx.restore();
      }
      // reach ring for hand tools
      if (pointer.current.down && (modeRef.current === 'dig' || modeRef.current === 'place')) {
        ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x * s, (p.y - 5) * s, 18 * s, 0, Math.PI * 2); ctx.stroke();
      }
    };
    raf = requestAnimationFrame(loop);

    const onKey = (e: KeyboardEvent, down: boolean) => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') keys.current.left = down;
      else if (k === 'd' || k === 'arrowright') keys.current.right = down;
      else if ((k === 'w' || k === ' ' || k === 'arrowup') && down) keys.current.jump = true;
      else if (k === 'e' && down) { const n = eatNearby(g); setToast(n ? `Ate ${n} leaves` : 'No leaves within reach'); }
      else return;
      e.preventDefault();
    };
    const kd = (e: KeyboardEvent) => onKey(e, true), ku = (e: KeyboardEvent) => onKey(e, false);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

    (window as any).__af = {
      g, storm: () => startStorm(g), setTime: (t: number) => { g.w.time = t; }, brush: (m: number, x: number, y: number, r = 3) => brushAt(g, x, y, m, r),
      keys: keys.current, mode: (m: Mode) => setMode(m), point: (x: number, y: number, down: boolean) => { pointer.current = { down, x, y }; },
      perf, shard: (x: number) => { g.shards.push({ x, y: 10, vy: 0, alive: true }); }, M, setPointerMode: (m: Mode) => { modeRef.current = m; setMode(m); },
    };
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); };
  }, []);

  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 1600); return () => clearTimeout(t); }, [toast]);

  const toWorld = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const c = cam.current;
    return { x: c.x + ((e.clientX - r.left) / r.width) * c.vw, y: c.y + ((e.clientY - r.top) / r.height) * c.vh };
  };
  const press = (k: 'left' | 'right' | 'jump', v: boolean) => { if (k === 'jump') { if (v) keys.current.jump = true; } else keys.current[k] = v; };
  const newLife = () => {
    const g = game.current!; g.lives++; g.player = newPlayer(g.lives); g.player.bornDay = g.w.day; inv.current = {}; setDead(null);
  };
  const clock = hud ? `${String(Math.floor(hud.time * 24)).padStart(2, '0')}:${String(Math.floor((hud.time * 24 * 60) % 60)).padStart(2, '0')}` : '';

  return (
    <div className="af">
      <style>{CSS}</style>
      <div className="af-top">
        <div className="af-title">AFTERFALL <span>proof of concept</span></div>
        {hud && <div className="af-env">Day {hud.day} · <span className="n">{clock}</span>{hud.rain ? ' · rain' : ''}{hud.storm ? ' · asteroid storm' : ''} · wind {hud.wind > 0.15 ? '→' : hud.wind < -0.15 ? '←' : '·'}</div>}
      </div>
      {hud && (
        <div className="af-bars">
          <Bar label={hud.name} v={hud.hp} color="#E8735A" />
          <Bar label="Food" v={hud.food} color="#8CC77A" />
          {hud.breath < 99 && <Bar label="Breath" v={hud.breath} color="#7FB2E8" />}
          {hud.awakened && hud.maxMana > 0 && <Bar label="Mana" v={(hud.mana / hud.maxMana) * 100} color="#B48CF0" />}
        </div>
      )}
      <div className="af-stage">
        <canvas ref={canvas} className="af-canvas"
          onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); pointer.current = { down: true, ...toWorld(e) }; }}
          onPointerMove={(e) => { if (pointer.current.down) pointer.current = { down: true, ...toWorld(e) }; }}
          onPointerUp={() => { pointer.current.down = false; }} />
        {hud && (
          <div className="af-life">
            <div>Critters {hud.critters} · newest generation {hud.gen}{hud.mutants ? ` · ${hud.mutants} changed by meteors` : ''}</div>
            {hud.log[0] && <div className="af-log">{hud.log[0]}</div>}
          </div>
        )}
        {toast && <div className="af-toast">{toast}</div>}
      </div>

      <div className="af-tools">
        <div className="af-modes">
          {(['dig', 'place', 'power', 'brush'] as Mode[]).map((m) => (
            <button key={m} className={`af-chip ${mode === m ? 'on' : ''}`} disabled={m === 'power' && !(hud?.power?.mana)} onClick={() => setMode(m)}>
              {m === 'dig' ? 'Dig' : m === 'place' ? 'Place' : m === 'power' ? (hud?.power?.mana ? hud.power.name : 'Power') : 'Elements'}
            </button>
          ))}
          <button className="af-chip" onClick={() => { const n = eatNearby(game.current!); setToast(n ? `Ate ${n} leaves` : 'No leaves within reach'); }}>Eat</button>
        </div>
        {mode === 'place' && (
          <div className="af-sub">
            {Object.entries(hud?.inv || {}).filter(([, n]) => (n as number) > 0).map(([m, n]) => (
              <button key={m} className={`af-chip small ${placeMat === +m ? 'on' : ''}`} onClick={() => setPlaceMat(+m)}>{NAMES[+m]} {n as number}</button>
            ))}
            {!Object.values(hud?.inv || {}).some((n) => (n as number) > 0) && <span className="af-hint">Dig something first, then place it.</span>}
          </div>
        )}
        {mode === 'brush' && (
          <div className="af-sub">
            {BRUSHES.map((m) => <button key={m} className={`af-chip small ${brush === m ? 'on' : ''}`} onClick={() => setBrush(m)}>{m === M.EMPTY ? 'erase' : NAMES[m]}</button>)}
            <button className="af-chip small" onClick={() => startStorm(game.current!)}>Asteroid storm</button>
          </div>
        )}
        <div className="af-pad">
          <button onPointerDown={() => press('left', true)} onPointerUp={() => press('left', false)} onPointerLeave={() => press('left', false)} aria-label="Move left">◀</button>
          <button onPointerDown={() => press('jump', true)} aria-label="Jump">▲</button>
          <button onPointerDown={() => press('right', true)} onPointerUp={() => press('right', false)} onPointerLeave={() => press('right', false)} aria-label="Move right">▶</button>
        </div>
        <div className="af-hint">Keys: A/D or arrows to move, W or space to jump, E to eat. Tap the world to dig, place or use your power.</div>
      </div>

      {awaken && (
        <div className="af-modal" role="dialog" aria-label="Awakening">
          <div className="af-card">
            <div className="af-eyebrow">The shard sinks into your hand</div>
            <h2>You have awakened</h2>
            <div className="af-stats">
              {STAT_KEYS.map((k) => (
                <div key={k} className="af-stat"><span>{STAT_NAMES[k]}</span><i><b style={{ width: `${awaken.stats[k] * 10}%`, background: k === 'mana' ? '#B48CF0' : '#E8735A' }} /></i><span className="n">{awaken.stats[k]}</span></div>
              ))}
            </div>
            {awaken.stats.mana === 0 && <p className="af-note">No mana flows in you. Powers that need mana are closed to this life.</p>}
            <div className="af-power">{awaken.power ? <><b>{awaken.power.name}</b><span>{awaken.power.text}</span></> : <><b>No power</b><span>Your body changed, but no power woke. Shards can still make you stronger.</span></>}</div>
            <details className="af-odds"><summary>Chances of each power</summary>
              {POWERS.map((p) => <div key={p.key}>{p.name}: {Math.round(p.odds * 100)}%{p.mana ? ' (needs mana)' : ''}</div>)}
              <div>No power: {Math.round(NO_POWER_ODDS * 100)}%</div>
            </details>
            <button className="af-btn" onClick={() => setAwaken(null)}>Go on</button>
          </div>
        </div>
      )}
      {dead && (
        <div className="af-modal" role="dialog" aria-label="This life has ended">
          <div className="af-card">
            <div className="af-eyebrow">{dead.name}</div>
            <h2>This life has ended</h2>
            <p className="af-note">You {dead.cause} on day {dead.days} of this life.</p>
            <div className="af-sum">
              <div><span>Power</span><b>{dead.power ? dead.power.name : dead.stats ? 'none' : 'never awakened'}</b></div>
              <div><span>Leaves eaten</span><b className="n">{dead.eaten}</b></div>
              <div><span>Times grown stronger</span><b className="n">{dead.evolved}</b></div>
              <div><span>Things you changed</span><b className="n">{dead.changed}</b></div>
            </div>
            <p className="af-note">A grave marks where you fell. The world, its fires and its critters go on without you.</p>
            <button className="af-btn" onClick={newLife}>Begin a new life</button>
            <p className="af-small">In this test a new life is free.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Bar({ label, v, color }: { label: string; v: number; color: string }) {
  return <div className="af-bar"><span>{label}</span><i><b style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: color }} /></i></div>;
}

const CSS = `
.af{min-height:100dvh;background:#15111F;color:#F2EADF;font-family:var(--font-body),system-ui,sans-serif;display:flex;flex-direction:column;max-width:960px;margin:0 auto}
.af .n{font-variant-numeric:tabular-nums}
.af-top{display:flex;justify-content:space-between;align-items:baseline;padding:12px 14px 6px;gap:10px;flex-wrap:wrap}
.af-title{font-family:var(--font-pix),monospace;font-size:20px;letter-spacing:1px;color:#FFB38A}
.af-title span{font-family:var(--font-body);font-size:12px;color:#9C8BD8;letter-spacing:0;margin-left:6px}
.af-env{font-size:13px;font-weight:700;color:#C9BEF0}
.af-bars{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px 12px;padding:0 14px 8px}
.af-bar{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:800}
.af-bar span{width:62px;color:#C9BEF0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.af-bar i{flex:1;height:8px;border-radius:4px;background:#2B2240;overflow:hidden}
.af-bar b{display:block;height:100%}
.af-stage{position:relative}
.af-canvas{width:100%;height:min(62vh,600px);display:block;touch-action:none;image-rendering:pixelated;background:#000}
.af-life{position:absolute;left:8px;bottom:8px;background:rgba(21,17,31,.72);padding:6px 9px;border-radius:8px;font-size:12px;font-weight:700;max-width:70%}
.af-log{color:#FFB38A;margin-top:2px}
.af-toast{position:absolute;top:10px;left:50%;transform:translateX(-50%);background:#2B2240;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:800}
.af-tools{padding:10px 14px 18px;display:flex;flex-direction:column;gap:8px}
.af-modes,.af-sub{display:flex;gap:6px;flex-wrap:wrap}
.af-chip{background:#2B2240;color:#F2EADF;border:2px solid #3D2F5C;border-radius:999px;padding:8px 14px;font-weight:800;font-size:14px;cursor:pointer}
.af-chip.small{padding:5px 10px;font-size:12px}
.af-chip.on{background:#FFB38A;color:#2B1E3F;border-color:#FFB38A}
.af-chip:disabled{opacity:.4}
.af-pad{display:flex;gap:10px;justify-content:center;margin-top:4px}
.af-pad button{width:64px;height:52px;border-radius:14px;border:2px solid #3D2F5C;background:#221B33;color:#F2EADF;font-size:20px;touch-action:none;user-select:none}
.af-hint{font-size:12px;color:#9C8BD8;font-weight:600}
.af-modal{position:fixed;inset:0;background:rgba(10,8,16,.7);display:flex;align-items:center;justify-content:center;padding:18px;z-index:10}
.af-card{background:#1E1830;border:2px solid #55407A;border-radius:18px;padding:18px;max-width:380px;width:100%;box-shadow:0 0 40px rgba(180,140,240,.25)}
.af-card h2{font-family:var(--font-pix),monospace;font-size:24px;margin:4px 0 12px;color:#E9D6FF}
.af-eyebrow{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#FFB38A}
.af-stats{display:flex;flex-direction:column;gap:6px}
.af-stat{display:grid;grid-template-columns:44px 1fr 22px;gap:8px;align-items:center;font-size:13px;font-weight:800}
.af-stat i{height:9px;border-radius:5px;background:#2B2240;overflow:hidden}.af-stat b{display:block;height:100%}
.af-power{margin-top:12px;background:#2B2240;border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:2px}
.af-power b{color:#E9D6FF;font-size:16px}.af-power span{font-size:13px;color:#C9BEF0;font-weight:600}
.af-note{font-size:13px;color:#C9BEF0;font-weight:600;margin:8px 0}
.af-small{font-size:11px;color:#9C8BD8;text-align:center;margin-top:6px}
.af-odds{margin-top:10px;font-size:12px;color:#9C8BD8}.af-odds summary{cursor:pointer;font-weight:800}
.af-sum{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0}
.af-sum div{background:#2B2240;border-radius:10px;padding:8px 10px;display:flex;flex-direction:column}
.af-sum span{font-size:11px;color:#9C8BD8;font-weight:700}.af-sum b{font-size:15px}
.af-btn{margin-top:12px;width:100%;background:#FFB38A;color:#2B1E3F;border:none;border-radius:12px;padding:12px;font-weight:900;font-size:15px;cursor:pointer}
`;
