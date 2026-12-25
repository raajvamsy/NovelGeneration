// Living things in Afterfall: evolving critters, the player, meteors and awakenings.
// Critters get a tiny brain whose weights are their genes (a genetic algorithm: eat, breed, mutate),
// plus a small resonance memory in the spirit of rv: the scene around them is superposed into one
// phase wave, and they recall how similar-feeling places went (hurt or fed) by how strongly it rings.

import { W, H, M, World, idx, inb, get, set, ignite, SOLID } from './world';

// ---------- resonance memory (rv-style) ----------
const WAVE = 16;
// each material gets a fixed phase pattern; a scene is the weighted sum of its materials' patterns
const PHASES: Float32Array[] = Array.from({ length: 16 }, (_, m) => {
  const a = new Float32Array(WAVE);
  let s = (m + 1) * 2654435761 % 4294967296;
  for (let i = 0; i < WAVE; i++) { s = (s * 1103515245 + 12345) % 2147483648; a[i] = (s / 2147483648) * Math.PI * 2; }
  return a;
});
export type Wave = { re: Float32Array; im: Float32Array };
export function senseWave(w: World, cx: number, cy: number): Wave {
  const counts = new Float32Array(16);
  for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = cx + dx, y = cy + dy; if (inb(x, y)) counts[w.cell[idx(x, y)]]++; }
  const re = new Float32Array(WAVE), im = new Float32Array(WAVE);
  for (let m = 1; m < 16; m++) {
    if (!counts[m]) continue;
    const wt = Math.log(1 + counts[m]);
    for (let i = 0; i < WAVE; i++) { re[i] += wt * Math.cos(PHASES[m][i]); im[i] += wt * Math.sin(PHASES[m][i]); }
  }
  let n = 0; for (let i = 0; i < WAVE; i++) n += re[i] * re[i] + im[i] * im[i];
  n = Math.sqrt(n) || 1; for (let i = 0; i < WAVE; i++) { re[i] /= n; im[i] /= n; }
  return { re, im };
}
export function ring(a: Wave, b: Wave) {
  let r = 0, i2 = 0;
  for (let i = 0; i < WAVE; i++) { r += a.re[i] * b.re[i] + a.im[i] * b.im[i]; i2 += a.im[i] * b.re[i] - a.re[i] * b.im[i]; }
  return Math.sqrt(r * r + i2 * i2);
}

// ---------- critters ----------
const IN = 8, HID = 6, OUT = 3;
const NW = IN * HID + HID * OUT;
export type Genes = { w: Float32Array; speed: number; heat: number; hue: number; mutant: number };
export type Critter = {
  id: number; x: number; y: number; vy: number; dir: number; energy: number; age: number; gen: number;
  genes: Genes; mem: { wave: Wave; v: number }[]; under: number; hurt: number; alive: boolean; feel: number;
};

let nextId = 1;
const randn = () => Math.sqrt(-2 * Math.log(Math.random() || 1e-9)) * Math.cos(2 * Math.PI * Math.random());
export function randomGenes(): Genes {
  const w = new Float32Array(NW); for (let i = 0; i < NW; i++) w[i] = randn() * 0.8;
  return { w, speed: 0.7 + Math.random() * 0.6, heat: Math.random() * 0.2, hue: Math.random(), mutant: 0 };
}
export function mutate(g: Genes, rate: number): Genes {
  const w = new Float32Array(g.w); for (let i = 0; i < NW; i++) if (Math.random() < 0.3) w[i] += randn() * 0.25 * rate;
  const c: Genes = {
    w, speed: Math.max(0.3, Math.min(2.2, g.speed + randn() * 0.08 * rate)), heat: Math.max(0, Math.min(1, g.heat + randn() * 0.05 * rate)),
    hue: (g.hue + randn() * 0.03 * rate + 1) % 1, mutant: g.mutant,
  };
  return c;
}
export function makeCritter(x: number, y: number, genes = randomGenes(), gen = 1): Critter {
  return { id: nextId++, x, y, vy: 0, dir: Math.random() < 0.5 ? -1 : 1, energy: 60, age: 0, gen, genes, mem: [], under: 0, hurt: 0, alive: true, feel: 0 };
}

function think(c: Critter, inputs: number[]) {
  const g = c.genes.w; const h = new Array(HID).fill(0);
  for (let j = 0; j < HID; j++) { let s = 0; for (let i = 0; i < IN; i++) s += inputs[i] * g[i * HID + j]; h[j] = Math.tanh(s); }
  const o = new Array(OUT).fill(0);
  for (let k = 0; k < OUT; k++) { let s = 0; for (let j = 0; j < HID; j++) s += h[j] * g[IN * HID + j * OUT + k]; o[k] = Math.tanh(s); }
  return o; // [move, jump, eat]
}

function nearest(w: World, cx: number, cy: number, m: number, dirSign: number, range = 14) {
  for (let d = 1; d <= range; d++) {
    const x = cx + d * dirSign; if (x < 0 || x >= W) return 0;
    for (let dy = -4; dy <= 2; dy++) { const y = cy + dy; if (inb(x, y) && w.cell[idx(x, y)] === m) return 1 / d; }
  }
  return 0;
}

function standing(w: World, x: number, y: number) { return SOLID[get(w, Math.round(x), Math.floor(y) + 1)] === 1; }

export type Stats = { str: number; def: number; atk: number; spd: number; sta: number; mana: number };
export type Power = { key: string; name: string; text: string; cost: number; mana: boolean } | null;
export const POWERS: { key: string; name: string; text: string; cost: number; mana: boolean; odds: number }[] = [
  { key: 'flame', name: 'Ember Hand', text: 'Throw fire where you point.', cost: 8, mana: true, odds: 0.14 },
  { key: 'tide', name: 'Tide Call', text: 'Pour water from nothing.', cost: 6, mana: true, odds: 0.14 },
  { key: 'stone', name: 'Earthshaper', text: 'Raise a stone pillar.', cost: 10, mana: true, odds: 0.12 },
  { key: 'bloom', name: 'Greenwake', text: 'Grow leaves around a spot.', cost: 6, mana: true, odds: 0.12 },
  { key: 'gale', name: 'Gale Step', text: 'Blast smoke, fire and water away.', cost: 5, mana: true, odds: 0.1 },
  { key: 'frost', name: 'Hoarfrost', text: 'Freeze water, snuff out fire.', cost: 7, mana: true, odds: 0.1 },
  { key: 'iron', name: 'Iron Skin', text: 'Fire and falls hurt you far less. Always on.', cost: 0, mana: false, odds: 0.1 },
  { key: 'swift', name: 'Quickfoot', text: 'Run and jump much further. Always on.', cost: 0, mana: false, odds: 0.08 },
];
export const NO_POWER_ODDS = 0.1;

export type Player = {
  name: string; life: number; x: number; y: number; vx: number; vy: number; dir: number; hp: number; breath: number; food: number; mana: number;
  awakened: boolean; stats: Stats; power: Power; alive: boolean; cause: string; born: number; bornDay: number; eaten: number; evolved: number; made: number; anim: 'idle' | 'walk' | 'cheer'; cheerT: number;
};

export function newPlayer(life: number, x = 12): Player {
  return {
    name: `Life ${life}`, life, x, y: 20, vx: 0, vy: 0, dir: 1, hp: 100, breath: 100, food: 80, mana: 0,
    awakened: false, stats: { str: 3, def: 3, atk: 3, spd: 3, sta: 3, mana: 0 }, power: null, alive: true, cause: '', born: 0, bornDay: 1, eaten: 0, evolved: 0, made: 0, anim: 'idle', cheerT: 0,
  };
}

export function rollAwakening(): { stats: Stats; power: Power } {
  const r = () => 1 + Math.floor(Math.random() ** 1.6 * 10);
  const stats: Stats = { str: r(), def: r(), atk: r(), spd: r(), sta: r(), mana: Math.random() < 0.4 ? 0 : r() };
  let pick = Math.random(), power: Power = null;
  const pool = POWERS.filter((p) => (stats.mana > 0 ? true : !p.mana));
  const total = pool.reduce((a, p) => a + p.odds, 0) + NO_POWER_ODDS;
  pick *= total;
  for (const p of pool) { if (pick < p.odds) { power = { key: p.key, name: p.name, text: p.text, cost: p.cost, mana: p.mana }; break; } pick -= p.odds; }
  return { stats, power };
}

export type Meteor = { x: number; y: number; vx: number; vy: number; alive: boolean };
export type Shard = { x: number; y: number; vy: number; alive: boolean };
export type Grave = { x: number; y: number; name: string };

export type Game = {
  w: World; critters: Critter[]; player: Player; meteors: Meteor[]; shards: Shard[]; graves: Grave[];
  t: number; maxGen: number; births: number; deaths: number; log: string[]; lives: number; mutants: number;
};

export function newGame(): Game {
  return { w: null as any, critters: [], player: newPlayer(1), meteors: [], shards: [], graves: [], t: 0, maxGen: 1, births: 0, deaths: 0, log: [], lives: 1, mutants: 0 };
}

export function spawnCritters(g: Game, n: number) {
  for (let i = 0; i < n; i++) {
    const x = 6 + Math.floor(Math.random() * (W - 12));
    let y = 2; while (y < H - 2 && !SOLID[get(g.w, x, y + 1)] && get(g.w, x, y + 1) !== M.WATER) y++;
    g.critters.push(makeCritter(x, y - 1));
  }
}

export function startStorm(g: Game) {
  g.w.storm = 9;
  g.log.unshift('An asteroid storm is falling.');
}

function critterStep(g: Game, c: Critter, dt: number) {
  const w = g.w;
  const cx = Math.round(c.x), cy = Math.round(c.y);
  c.age += dt; c.energy -= dt * (0.8 + c.genes.speed * 0.4);
  // senses
  if ((g.w.frame + c.id) % 6 === 0) {
    const wave = senseWave(w, cx, cy);
    let num = 0, den = 0;
    for (const m of c.mem) { const r = ring(wave, m.wave) ** 4; num += r * m.v; den += r; }
    c.feel = den > 0 ? num / den : 0;
    (c as any)._wave = wave;
  }
  const here = get(w, cx, cy);
  const inputs = [
    nearest(w, cx, cy, M.LEAF, -1), nearest(w, cx, cy, M.LEAF, 1),
    nearest(w, cx, cy, M.FIRE, -1, 8), nearest(w, cx, cy, M.FIRE, 1, 8),
    here === M.WATER ? 1 : 0, 1 - c.energy / 100, c.feel, 1,
  ];
  const [move, jump, eat] = think(c, inputs);
  const speed = 7 * c.genes.speed;
  // instinct: keep wandering unless the brain clearly says which way; the genes decide the turns
  const C = c as any;
  if (C._turn > 0) C._turn -= dt;
  const drive = C._turn > 0 || Math.abs(move) < 0.35 ? c.dir * 0.6 : move;
  c.dir = drive >= 0 ? 1 : -1;
  const dx = drive * speed * dt;
  // walk, stepping up one cell; turn round at a wall
  const nx = c.x + dx, nxi = Math.round(nx);
  if (!SOLID[get(w, nxi, cy)]) c.x = nx;
  else if (!SOLID[get(w, nxi, cy - 1)] && standing(w, c.x, c.y)) { c.x = nx; c.y -= 1; }
  else {
    C._stuck = (C._stuck || 0) + dt;
    if (standing(w, c.x, c.y) && jump > 0) c.vy = -18;
    if (C._stuck > 0.5) { c.dir = -c.dir; C._turn = 1.5; C._stuck = 0; }
  }
  if (c.x <= 1 || c.x >= W - 2) { c.dir = c.x <= 1 ? 1 : -1; C._turn = 1.5; }
  c.x = Math.max(1, Math.min(W - 2, c.x));
  // gravity and jumps
  if (standing(w, c.x, c.y)) { c.vy = 0; if (jump > 0.6) c.vy = -18; }
  c.vy += 50 * dt; if (here === M.WATER) c.vy = get(w, cx, cy - 1) === M.WATER ? -8 : Math.min(c.vy, 0); // they swim up and paddle at the surface
  const ny = c.y + c.vy * dt;
  if (c.vy > 0) { let y = c.y; while (y < ny && !SOLID[get(w, Math.round(c.x), Math.floor(y) + 1)]) y += 0.5; c.y = Math.min(ny, y); if (c.y < ny) c.vy = 0; }
  else if (!SOLID[get(w, Math.round(c.x), Math.floor(ny))]) c.y = ny; else c.vy = 0;
  if (c.y > H - 2) c.y = H - 2;
  // eat one leaf within reach, then digest for a moment
  if ((c as any)._chew > 0) (c as any)._chew -= dt;
  else if (c.energy < 140 && eat > -2) {
    let done = false;
    for (let dy = -2; dy <= 1 && !done; dy++) for (let ddx = -2; ddx <= 2 && !done; ddx++) {
      const x = cx + ddx, y = cy + dy;
      if (inb(x, y) && w.cell[idx(x, y)] === M.LEAF) {
        w.cell[idx(x, y)] = M.EMPTY; c.energy += 12; (c as any)._chew = 0.6; done = true;
        if ((c as any)._wave) remember(c, (c as any)._wave, +1);
      }
    }
  }
  // dangers
  const hot = get(w, cx, cy) === M.FIRE || get(w, cx, cy - 1) === M.FIRE || (get(w, cx, cy + 1) === M.METEOR && w.life[idx(cx, cy + 1)] > 0);
  if (hot) { C._last = 'fire'; c.energy -= dt * 60 * (1 - c.genes.heat); c.hurt = 0.3; if ((c as any)._wave) remember(c, (c as any)._wave, -1); }
  if (get(w, cx, cy - 1) === M.WATER) { c.under += dt; if (c.under > 4) { c.energy -= dt * 25; C._last = 'water'; } } else c.under = 0;
  if (SOLID[get(w, cx, cy)] && SOLID[get(w, cx, cy - 1)]) c.energy -= dt * 20; // buried
  // radiation near hot meteor rock: mutation
  let rad = 0;
  for (let dy = -4; dy <= 4; dy += 2) for (let ddx = -4; ddx <= 4; ddx += 2) { const x = cx + ddx, y = cy + dy; if (inb(x, y) && w.cell[idx(x, y)] === M.METEOR) rad++; }
  (c as any)._rad = rad;
  if (c.hurt > 0) c.hurt -= dt;
  if (c.energy <= 0) { c.alive = false; g.deaths++; const why = C._last || 'hunger'; (g as any).why = (g as any).why || {}; (g as any).why[why] = ((g as any).why[why] || 0) + 1; }
  // breed
  if (c.energy > 85 && g.critters.length < 40) {
    c.energy -= 40;
    const rate = rad > 0 ? 4 : 1;
    const genes = mutate(c.genes, rate);
    if (rad > 0 && Math.random() < 0.35) { genes.mutant = 1; genes.heat = Math.min(1, genes.heat + 0.5); }
    const kid = makeCritter(c.x - c.dir, c.y, genes, c.gen + 1);
    kid.mem = c.mem.slice(0, 2); // a little of what the parent learned
    g.critters.push(kid); g.births++;
    if (kid.gen > g.maxGen) g.maxGen = kid.gen;
    if (genes.mutant && !c.genes.mutant) { g.mutants++; g.log.unshift(`A critter was born changed by the meteor (gen ${kid.gen}).`); }
  }
}
function remember(c: Critter, wave: Wave, v: number) {
  for (const m of c.mem) if (ring(m.wave, wave) > 0.92) { m.v = m.v * 0.6 + v * 0.4; return; }
  c.mem.unshift({ wave, v }); if (c.mem.length > 6) c.mem.pop();
}

// ---------- player ----------
export type Input = { left: boolean; right: boolean; jump: boolean };

function boxSolid(w: World, x: number, y: number) {
  // player box: 4 wide, 10 tall, feet at (x, y)
  for (let yy = Math.floor(y) - 9; yy <= Math.floor(y); yy++) for (let xx = Math.round(x) - 2; xx <= Math.round(x) + 1; xx++) { if (!inb(xx, yy)) continue; const k = idx(xx, yy), m = w.cell[k]; if (SOLID[m] && !(m === M.WOOD && w.aux[k] === 1)) return true; }
  return false;
}

export function playerStep(g: Game, inp: Input, dt: number) {
  const p = g.player, w = g.w;
  if (!p.alive) return;
  const s = p.stats;
  const swift = p.power?.key === 'swift' ? 1.6 : 1;
  const speed = (9 + s.spd * 1.3) * swift;
  const target = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  p.vx = target * speed;
  if (target) p.dir = target;
  const feetCell = get(w, Math.round(p.x), Math.floor(p.y));
  const headCell = get(w, Math.round(p.x), Math.floor(p.y) - 8);
  const inWater = feetCell === M.WATER || get(w, Math.round(p.x), Math.floor(p.y) - 4) === M.WATER;
  if (inWater) p.vx *= 0.55;
  // horizontal with a 2-cell step up
  const nx = p.x + p.vx * dt;
  if (!boxSolid(w, nx, p.y)) p.x = nx;
  else if (!boxSolid(w, nx, p.y - 1)) { p.x = nx; p.y -= 1; }
  else if (!boxSolid(w, nx, p.y - 2)) { p.x = nx; p.y -= 2; }
  p.x = Math.max(3, Math.min(W - 3, p.x));
  const onGround = boxSolid(w, p.x, p.y + 1);
  if (onGround && inp.jump) p.vy = -(20 + s.str * 1.4) * (swift > 1 ? 1.25 : 1);
  if (inWater && inp.jump) p.vy = -10;
  p.vy += (inWater ? 18 : 60) * dt;
  if (inWater) p.vy = Math.min(p.vy, 8);
  const ny = p.y + p.vy * dt;
  if (p.vy > 0) {
    let y = p.y; const stepY = 0.25;
    while (y < ny && !boxSolid(w, p.x, y + stepY)) y += stepY;
    const fell = p.vy;
    if (y < ny) { if (fell > 46 && p.power?.key !== 'iron') hurt(p, (fell - 46) * 1.5 * (1 - s.def * 0.05), 'fell too far'); p.vy = 0; }
    p.y = Math.min(ny, y);
  } else {
    if (!boxSolid(w, p.x, ny)) p.y = ny; else p.vy = 0;
  }
  // pushed up out of sand that falls on you; buried if it can't
  if (boxSolid(w, p.x, p.y)) { if (!boxSolid(w, p.x, p.y - 1)) p.y -= 1; else hurt(p, 25 * dt, 'were buried'); }
  if (p.y > H - 1) p.y = H - 1;
  p.anim = p.cheerT > 0 ? 'cheer' : target && onGround ? 'walk' : 'idle';
  if (p.cheerT > 0) p.cheerT -= dt;

  // survival
  const iron = p.power?.key === 'iron' ? 0.25 : 1;
  let fire = 0;
  for (let yy = Math.floor(p.y) - 9; yy <= Math.floor(p.y); yy += 2) for (let xx = Math.round(p.x) - 2; xx <= Math.round(p.x) + 1; xx++) { const m = get(w, xx, yy); if (m === M.FIRE) fire++; else if (m === M.METEOR && w.life[idx(xx, yy)] > 0) fire += 0.5; }
  if (fire) hurt(p, fire * 9 * dt * iron * (1 - s.def * 0.05), 'burned');
  if (headCell === M.WATER) { p.breath = Math.max(0, p.breath - dt * (22 - s.sta)); if (p.breath <= 0) hurt(p, 18 * dt, 'drowned'); }
  else p.breath = Math.min(100, p.breath + dt * 40);
  p.food = Math.max(0, p.food - dt * 0.25);
  if (p.food <= 0) hurt(p, 2.5 * dt, 'starved');
  if (p.awakened && s.mana > 0) p.mana = Math.min(s.mana * 10, p.mana + dt * (1.5 + s.mana * 0.3));
  if (p.hp < 100 && p.food > 30 && !fire && headCell !== M.WATER) p.hp = Math.min(100, p.hp + dt * (0.6 + s.sta * 0.15));

  // touching a meteor shard: awaken, or grow
  for (const sh of g.shards) {
    if (!sh.alive) continue;
    if (Math.abs(sh.x - p.x) < 4 && sh.y > p.y - 11 && sh.y < p.y + 2) {
      sh.alive = false;
      if (!p.awakened) {
        const r = rollAwakening(); p.awakened = true; p.stats = r.stats; p.power = r.power; p.mana = r.stats.mana * 10; p.cheerT = 1.2;
        (g as any).pendingAwaken = true;
      } else {
        const keys = ['str', 'def', 'atk', 'spd', 'sta', 'mana'] as const;
        const k = p.stats.mana === 0 ? keys[Math.floor(Math.random() * 5)] : keys[Math.floor(Math.random() * 6)];
        p.stats[k] = Math.min(10, p.stats[k] + 1); p.evolved++; p.cheerT = 1;
        g.log.unshift(`${k.toUpperCase()} rose to ${p.stats[k]}.`);
      }
    }
  }
}
function hurt(p: Player, amount: number, cause: string) {
  p.hp -= amount;
  if (p.hp <= 0 && p.alive) { p.hp = 0; p.alive = false; p.cause = cause; }
}

export function eatNearby(g: Game) {
  const p = g.player; let n = 0;
  for (let dy = -12; dy <= 2 && n < 6; dy++) for (let dx = -6; dx <= 6 && n < 6; dx++) {
    const x = Math.round(p.x) + dx, y = Math.floor(p.y) + dy;
    if (inb(x, y) && g.w.cell[idx(x, y)] === M.LEAF) { g.w.cell[idx(x, y)] = M.EMPTY; n++; }
  }
  if (n) { p.food = Math.min(100, p.food + n * 5); p.eaten += n; }
  return n;
}

// Use the player's power at a world cell.
export function usePower(g: Game, tx: number, ty: number) {
  const p = g.player, w = g.w;
  if (!p.alive || !p.power || !p.power.mana) return false;
  if (p.mana < p.power.cost) return false;
  p.mana -= p.power.cost;
  const atk = p.stats.atk;
  const R = 2 + Math.round(atk / 3);
  const k = p.power.key;
  if (k === 'stone') {
    let y = ty; while (y < H - 1 && !SOLID[get(w, tx, y + 1)]) y++;
    const hgt = 6 + atk;
    for (let i = 0; i < hgt; i++) for (let dx = -1; dx <= 1; dx++) if (get(w, tx + dx, y - i) !== M.STONE) set(w, tx + dx, y - i, M.STONE);
  } else {
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R * R) continue;
      const x = tx + dx, y = ty + dy; if (!inb(x, y)) continue;
      const kk = idx(x, y), m = w.cell[kk];
      if (k === 'flame') { if (m === M.EMPTY || m === M.LEAF || m === M.WOOD) { if (m === M.EMPTY && Math.random() < 0.6) ignite(w, kk, 30 + atk * 6, 0); else if (m !== M.EMPTY) ignite(w, kk, 80, m === M.WOOD ? 1 : 0); } }
      else if (k === 'tide') { if (m === M.EMPTY && Math.random() < 0.8) set(w, x, y, M.WATER); if (m === M.FIRE) set(w, x, y, M.STEAM, 60); }
      else if (k === 'bloom') { if (m === M.EMPTY && Math.random() < 0.5) set(w, x, y, M.LEAF); }
      else if (k === 'frost') { if (m === M.WATER) set(w, x, y, M.ICE); else if (m === M.FIRE || m === M.STEAM) set(w, x, y, M.EMPTY); }
      else if (k === 'gale') {
        if (m === M.SMOKE || m === M.STEAM || m === M.FIRE || m === M.WATER || m === M.SAND || m === M.ASH) {
          const push = Math.sign(dx || p.dir) * (R + 2);
          const nx = x + push; if (inb(nx, y) && w.cell[idx(nx, y)] === M.EMPTY) { w.cell[idx(nx, y)] = m; w.life[idx(nx, y)] = w.life[kk]; w.cell[kk] = M.EMPTY; }
          else if (m === M.FIRE) w.cell[kk] = M.EMPTY;
        }
      }
    }
  }
  w.changed++; p.made += 1;
  return true;
}

// Dig or place by hand within reach.
export function digAt(g: Game, tx: number, ty: number, inv: Record<number, number>) {
  const p = g.player, w = g.w;
  if (Math.hypot(tx - p.x, ty - (p.y - 5)) > 18) return 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = tx + dx, y = ty + dy; if (!inb(x, y)) continue;
    const m = w.cell[idx(x, y)];
    if (m === M.EMPTY || m === M.FIRE || m === M.SMOKE || m === M.STEAM) continue;
    if (m === M.STONE && p.stats.str < 6) continue;
    if (m === M.METEOR && w.life[idx(x, y)] > 0) continue;
    inv[m] = (inv[m] || 0) + 1; set(w, x, y, M.EMPTY); n++;
  }
  w.changed += n; p.made += n; return n;
}
export function placeAt(g: Game, tx: number, ty: number, m: number, inv: Record<number, number>) {
  const p = g.player, w = g.w;
  if (Math.hypot(tx - p.x, ty - (p.y - 5)) > 18) return 0;
  let n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!(inv[m] > 0)) break;
    const x = tx + dx, y = ty + dy; if (!inb(x, y) || w.cell[idx(x, y)] !== M.EMPTY) continue;
    // keep the player's own box clear
    if (Math.abs(x - p.x) <= 2 && y >= p.y - 9 && y <= p.y) continue;
    set(w, x, y, m); inv[m]--; n++;
  }
  w.changed += n; p.made += n; return n;
}
export function brushAt(g: Game, tx: number, ty: number, m: number, r = 2) {
  const w = g.w;
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (dx * dx + dy * dy > r * r) continue;
    const x = tx + dx, y = ty + dy; if (!inb(x, y)) continue;
    if (m === M.EMPTY) { set(w, x, y, M.EMPTY); continue; }
    if (w.cell[idx(x, y)] !== M.EMPTY && m !== M.FIRE) continue;
    if (Math.random() < 0.7) { if (m === M.FIRE) { const c = w.cell[idx(x, y)]; ignite(w, idx(x, y), 60, c === M.WOOD ? 1 : 0); } else set(w, x, y, m); }
  }
}

// ---------- the whole tick ----------
export function tick(g: Game, inp: Input, dt: number) {
  g.t += dt;
  const w = g.w;
  // the first night brings the storm on its own
  if (w.day === 1 && w.time > 0.82 && !(g as any).stormed) { (g as any).stormed = true; startStorm(g); }
  if (w.storm > 0) {
    w.storm -= dt;
    if (Math.random() < dt * 1.3) g.meteors.push({ x: 20 + Math.random() * (W - 40), y: -4, vx: (Math.random() - 0.5) * 30, vy: 40 + Math.random() * 20, alive: true });
  }
  for (const m of g.meteors) {
    if (!m.alive) continue;
    const px = m.x, py = m.y;
    m.x += m.vx * dt; m.y += m.vy * dt;
    // trail
    const tx = Math.round(px), ty = Math.round(py);
    if (inb(tx, ty) && w.cell[idx(tx, ty)] === M.EMPTY) ignite(w, idx(tx, ty), 10, 0);
    const cx = Math.round(m.x), cy = Math.round(m.y);
    if (cy >= H - 1 || (cy >= 0 && SOLID[get(w, cx, cy + 1)]) || (cy >= 0 && get(w, cx, cy) === M.WATER)) {
      m.alive = false; impact(g, cx, Math.min(H - 2, Math.max(2, cy)));
    }
  }
  g.meteors = g.meteors.filter((m) => m.alive);
  for (const s of g.shards) {
    if (!s.alive) continue;
    if (!SOLID[get(w, Math.round(s.x), Math.floor(s.y) + 1)] && s.y < H - 1) { s.vy += 40 * dt; s.y += s.vy * dt; } else s.vy = 0;
  }
  // critters
  for (const c of g.critters) if (c.alive) critterStep(g, c, dt);
  g.critters = g.critters.filter((c) => c.alive);
  if (g.critters.length < 4) spawnCritters(g, 4);
  playerStep(g, inp, dt);
  if (g.log.length > 6) g.log.length = 6;
}

function impact(g: Game, cx: number, cy: number) {
  const w = g.w; const R = 3 + Math.floor(Math.random() * 2);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const d = Math.sqrt(dx * dx + dy * dy); if (d > R) continue;
    const x = cx + dx, y = cy + dy; if (!inb(x, y)) continue;
    const k = idx(x, y);
    if (d < R - 1.5) { w.cell[k] = M.EMPTY; }
    else if (w.cell[k] === M.EMPTY && Math.random() < 0.5) ignite(w, k, 40 + Math.random() * 40, 0);
  }
  for (let dy = 0; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
    const x = cx + dx, y = cy + R - 2 + dy; if (!inb(x, y)) continue;
    if (Math.abs(dx) + dy <= 3) { set(w, x, y, M.METEOR, 300 + Math.random() * 200); }
  }
  if (g.shards.filter((s) => s.alive).length < 5 && Math.random() < 0.45) g.shards.push({ x: cx, y: cy + R - 4, vy: 0, alive: true });
  // critters caught in the blast
  for (const c of g.critters) if (Math.hypot(c.x - cx, c.y - cy) < R) { c.alive = false; g.deaths++; }
  const p = g.player; if (p.alive && Math.hypot(p.x - cx, p.y - 5 - cy) < R) hurt(p, 45 * (1 - p.stats.def * 0.05), 'were hit by a meteor');
}
