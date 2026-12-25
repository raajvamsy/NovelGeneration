// Afterfall proof of concept: a rule-based element world.
// Materials follow simple local rules (no real physics), each on its own clock, so it stays cheap on phones.

export const W = 160;
export const H = 96;

export const M = {
  EMPTY: 0, SAND: 1, WATER: 2, STONE: 3, WOOD: 4, LEAF: 5, FIRE: 6, SMOKE: 7, STEAM: 8, ASH: 9, METEOR: 10, ICE: 11, SOIL: 12,
} as const;
export type Mat = (typeof M)[keyof typeof M];
export const NAMES = ['empty', 'sand', 'water', 'stone', 'wood', 'leaves', 'fire', 'smoke', 'steam', 'ash', 'meteor rock', 'ice', 'soil'];

// Solid for walking on.
export const SOLID = new Uint8Array(16);
[M.SAND, M.STONE, M.WOOD, M.ASH, M.METEOR, M.ICE, M.SOIL].forEach((m) => (SOLID[m] = 1));

// Base colours [r,g,b] and how much each cell varies.
const BASE: [number, number, number, number][] = [
  [0, 0, 0, 0],
  [222, 190, 128, 14], // sand
  [76, 128, 196, 8],   // water
  [118, 112, 128, 10], // stone
  [124, 82, 60, 10],   // wood
  [92, 168, 96, 18],   // leaves
  [255, 140, 60, 40],  // fire
  [90, 84, 100, 10],   // smoke
  [200, 214, 232, 10], // steam
  [150, 146, 150, 12], // ash
  [96, 64, 110, 12],   // meteor rock
  [190, 230, 246, 8],  // ice
  [120, 86, 66, 12],   // soil
];

export type World = {
  cell: Uint8Array; life: Uint16Array; aux: Uint8Array; tone: Int8Array; stamp: Uint32Array;
  frame: number;
  time: number;      // 0..1 through the day
  day: number;
  rain: number;      // 0..1
  wind: number;      // -1..1
  storm: number;     // seconds of asteroid storm left
  changed: number;   // cells changed by the player this life
};

export function makeWorld(seed = 1): World {
  const n = W * H;
  const w: World = {
    cell: new Uint8Array(n), life: new Uint16Array(n), aux: new Uint8Array(n), tone: new Int8Array(n), stamp: new Uint32Array(n),
    frame: 1, time: 0.3, day: 1, rain: 0, wind: 0.2, storm: 0, changed: 0,
  };
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < n; i++) w.tone[i] = Math.round((rnd() - 0.5) * 2 * 100);
  // ground: rolling hills, stone below, soil, then a sand dune on the right
  const ground: number[] = [];
  for (let x = 0; x < W; x++) {
    const g = Math.round(70 + Math.sin(x / 17) * 4 + Math.sin(x / 7 + 1) * 2 - (x > 110 ? (x - 110) * 0.18 : 0));
    ground.push(g);
    for (let y = g; y < H; y++) set(w, x, y, y > g + 6 ? M.STONE : M.SOIL);
    if (x > 112) for (let y = g - Math.round((x - 112) * 0.12); y < g; y++) set(w, x, y, M.SAND);
  }
  // a pond
  for (let x = 58; x < 80; x++) {
    const d = Math.round(Math.sqrt(Math.max(0, 1 - ((x - 69) / 11) ** 2)) * 7);
    for (let y = ground[x]; y < ground[x] + d; y++) set(w, x, y, M.WATER);
  }
  // trees
  for (const tx of [22, 40, 92]) {
    const g = ground[tx];
    for (let y = g - 12; y < g; y++) { set(w, tx, y, M.WOOD); set(w, tx + 1, y, M.WOOD); w.aux[idx(tx, y)] = 1; w.aux[idx(tx + 1, y)] = 1; } // trunks: aux 1, you walk in front of them
    for (let dy = -6; dy <= 4; dy++) for (let dx = -6; dx <= 7; dx++) {
      if (dx * dx + dy * dy * 1.6 < 34 && rnd() < 0.9) { const x = tx + dx, y = g - 14 + dy; if (get(w, x, y) === M.EMPTY) set(w, x, y, M.LEAF); }
    }
  }
  // a ruined stone house
  const hx = 124, hg = ground[hx];
  for (let y = hg - 14; y < hg; y++) { set(w, hx, y, M.STONE); set(w, hx + 1, y, M.STONE); if (y < hg - 8 || y > hg - 3) { set(w, hx + 16, y, M.STONE); set(w, hx + 17, y, M.STONE); } }
  for (let x = hx; x < hx + 18; x++) if (x < hx + 7 || x > hx + 11) set(w, x, hg - 15, M.STONE);
  for (let x = hx + 3; x < hx + 9; x++) set(w, x, hg - 1, M.WOOD); // a wooden floor patch
  // a smouldering campfire near the house
  for (let x = 106; x < 110; x++) { set(w, x, ground[x] - 1, M.WOOD); }
  ignite(w, idx(107, ground[107] - 2), 400, 1);
  return w;
}

export const idx = (x: number, y: number) => y * W + x;
export const inb = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < H;
export function get(w: World, x: number, y: number) { return inb(x, y) ? w.cell[idx(x, y)] : M.STONE; }
export function set(w: World, x: number, y: number, m: number, life = 0) {
  if (!inb(x, y)) return;
  const k = idx(x, y); w.cell[k] = m; w.life[k] = life; w.aux[k] = 0;
}
export function ignite(w: World, k: number, life: number, ash: number) {
  w.cell[k] = M.FIRE; w.life[k] = life; w.aux[k] = ash;
}

export function daylight(w: World) {
  const t = w.time;
  const s = Math.max(0, Math.sin(((t - 0.2) / 0.6) * Math.PI));
  return t < 0.2 || t > 0.8 ? 0 : s;
}

function swap(w: World, a: number, b: number) {
  const c = w.cell[a], l = w.life[a], x = w.aux[a];
  w.cell[a] = w.cell[b]; w.life[a] = w.life[b]; w.aux[a] = w.aux[b];
  w.cell[b] = c; w.life[b] = l; w.aux[b] = x;
  w.stamp[b] = w.frame; w.stamp[a] = w.frame;
}

const isFluidOrGas = (m: number) => m === M.EMPTY || m === M.WATER || m === M.SMOKE || m === M.STEAM;
const isGasOrEmpty = (m: number) => m === M.EMPTY || m === M.SMOKE || m === M.STEAM;

// One step of the world. dt in seconds; the world clock runs ~1 day per 150 s.
export function step(w: World, dt: number) {
  w.frame++;
  w.time += dt / 150;
  if (w.time >= 1) { w.time -= 1; w.day++; }
  // weather drifts slowly
  if (Math.random() < dt * (w.rain > 0 ? 0.07 : 0.015)) w.rain = w.rain > 0 ? 0 : 0.6 + Math.random() * 0.4;
  w.wind += (Math.random() - 0.5) * dt * 0.3; w.wind = Math.max(-1, Math.min(1, w.wind));
  if (w.rain > 0) {
    const drops = Math.random() < w.rain * 0.45 ? 1 : 0;
    for (let i = 0; i < drops; i++) { const x = (Math.random() * W) | 0; if (w.cell[x] === M.EMPTY) { w.cell[x] = M.WATER; w.life[x] = 0; } }
  }
  const light = daylight(w);
  const f = w.frame;
  // plants come back: grass sprouts on open soil, trees regrow leaves (faster after rain)
  for (let n = 0; n < 60; n++) {
    const k = (Math.random() * W * H) | 0, m = w.cell[k], y = (k / W) | 0;
    if (y < 1) continue;
    const up = k - W;
    if ((m === M.SOIL || m === M.ASH) && w.cell[up] === M.EMPTY && Math.random() < 0.6 * light * (w.rain > 0 ? 2 : 1)) { w.cell[up] = M.LEAF; w.life[up] = 0; if (m === M.ASH) w.cell[k] = M.SOIL; }
    else if (m === M.WOOD && Math.random() < 0.05 * light) {
      const x = k % W, d = [up, x > 0 ? k - 1 : up, x < W - 1 ? k + 1 : up][(Math.random() * 3) | 0];
      if (w.cell[d] === M.EMPTY) { w.cell[d] = M.LEAF; w.life[d] = 0; }
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    const ltr = ((f + y) & 1) === 0;
    for (let i = 0; i < W; i++) {
      const x = ltr ? i : W - 1 - i;
      const k = y * W + x;
      if (w.stamp[k] === f) continue;
      const m = w.cell[k];
      if (m === M.EMPTY || m === M.STONE || m === M.WOOD || m === M.SOIL) continue;
      const dir = Math.random() < 0.5 ? -1 : 1;
      switch (m) {
        case M.SAND: case M.ASH: {
          if (y + 1 < H) {
            const b = k + W;
            if (isFluidOrGas(w.cell[b]) && (m === M.SAND || w.cell[b] !== M.WATER || Math.random() < 0.3)) { swap(w, k, b); break; }
            const x1 = x + dir, x2 = x - dir;
            if (x1 >= 0 && x1 < W && isFluidOrGas(w.cell[b + dir]) && isFluidOrGas(w.cell[k + dir])) { swap(w, k, b + dir); break; }
            if (x2 >= 0 && x2 < W && isFluidOrGas(w.cell[b - dir]) && isFluidOrGas(w.cell[k - dir])) { swap(w, k, b - dir); break; }
          }
          break;
        }
        case M.WATER: {
          if (y + 1 < H && isGasOrEmpty(w.cell[k + W])) { swap(w, k, k + W); break; }
          if (y + 1 < H && x + dir >= 0 && x + dir < W && isGasOrEmpty(w.cell[k + W + dir])) { swap(w, k, k + W + dir); break; }
          // spread sideways a few cells
          let moved = false;
          for (let d = 1; d <= 3; d++) {
            const xx = x + dir * d; if (xx < 0 || xx >= W) break;
            const kk = y * W + xx;
            if (!isGasOrEmpty(w.cell[kk])) break;
            if (d === 3 || (y + 1 < H && isGasOrEmpty(w.cell[kk + W]))) { swap(w, k, kk); moved = true; break; }
          }
          if (moved) break;
          // freezing at night with strong wind is too much for a test; water cools fire instead (handled by fire)
          break;
        }
        case M.FIRE: {
          let life = w.life[k] - 1;
          // touch neighbours
          const nb = [k - 1, k + 1, k - W, k + W];
          for (let j = 0; j < 4; j++) {
            const kk = nb[j]; if (kk < 0 || kk >= W * H || (j < 2 && Math.abs((kk % W) - x) > 1)) continue;
            const t = w.cell[kk];
            if (t === M.WOOD && Math.random() < 0.025) ignite(w, kk, 90 + ((Math.random() * 80) | 0), 1);
            else if (t === M.LEAF && Math.random() < 0.18) ignite(w, kk, 20 + ((Math.random() * 25) | 0), 0);
            else if (t === M.WATER) { w.cell[k] = M.STEAM; w.life[k] = 80 + ((Math.random() * 60) | 0); if (Math.random() < 0.5) w.cell[kk] = M.EMPTY; life = -1; break; }
            else if (t === M.ICE && Math.random() < 0.08) { w.cell[kk] = M.WATER; }
          }
          if (life < 0) break;
          if (w.rain > 0 && y > 0 && w.cell[k - W] === M.EMPTY && Math.random() < 0.01 * w.rain) life = 0;
          if (y > 0 && w.cell[k - W] === M.EMPTY && Math.random() < 0.06) { w.cell[k - W] = M.SMOKE; w.life[k - W] = 60 + ((Math.random() * 60) | 0); w.stamp[k - W] = f; }
          if (life <= 0) {
            if (w.aux[k] === 1 && Math.random() < 0.6) { w.cell[k] = M.ASH; w.life[k] = 0; }
            else if (Math.random() < 0.4) { w.cell[k] = M.SMOKE; w.life[k] = 50; }
            else w.cell[k] = M.EMPTY;
            break;
          }
          w.life[k] = life;
          // loose flames lick upwards; fuel fires stay where the wood was
          if (w.aux[k] === 0 && y > 0 && w.cell[k - W] === M.EMPTY && Math.random() < 0.2) swap(w, k, k - W);
          break;
        }
        case M.SMOKE: case M.STEAM: {
          let life = w.life[k] - 1;
          if (life <= 0) {
            if (m === M.STEAM && Math.random() < 0.25) { w.cell[k] = M.WATER; w.life[k] = 0; } else w.cell[k] = M.EMPTY;
            break;
          }
          w.life[k] = life;
          const side = Math.random() < 0.5 + w.wind * 0.4 ? 1 : -1;
          if (y > 0) {
            const up = k - W;
            if (w.cell[up] === M.EMPTY || (w.cell[up] === M.WATER && m === M.STEAM)) { swap(w, k, up); break; }
            const xs = x + side;
            if (xs >= 0 && xs < W && w.cell[up + side] === M.EMPTY) { swap(w, k, up + side); break; }
          }
          const xs = x + side;
          if (xs >= 0 && xs < W && w.cell[k + side] === M.EMPTY && Math.random() < 0.5) swap(w, k, k + side);
          break;
        }
        case M.LEAF: {
          // leaves keep slow time: they only act now and then
          if ((f + k) % 24 !== 0) break;
          if (light > 0.4 && Math.random() < 0.35) {
            // drink one nearby water cell and grow into a free neighbour
            let water = -1;
            for (let dy = -1; dy <= 2 && water < 0; dy++) for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx, yy = y + dy; if (!inb(xx, yy)) continue;
              if (w.cell[idx(xx, yy)] === M.WATER) { water = idx(xx, yy); break; }
            }
            if (water >= 0) {
              const opts = [[0, -1], [-1, -1], [1, -1], [-1, 0], [1, 0]];
              const [dx, dy] = opts[(Math.random() * opts.length) | 0];
              const xx = x + dx, yy = y + dy;
              if (inb(xx, yy) && w.cell[idx(xx, yy)] === M.EMPTY) { w.cell[water] = M.EMPTY; w.cell[idx(xx, yy)] = M.LEAF; w.life[idx(xx, yy)] = 0; }
            }
          }
          break;
        }
        case M.METEOR: {
          // meteor rock is hot for a while: it lights what it touches and boils water
          if (w.life[k] > 0) {
            w.life[k]--;
            const nb = [k - 1, k + 1, k - W, k + W];
            for (const kk of nb) {
              if (kk < 0 || kk >= W * H) continue;
              const t = w.cell[kk];
              if ((t === M.WOOD || t === M.LEAF) && Math.random() < 0.05) ignite(w, kk, 80, t === M.WOOD ? 1 : 0);
              else if (t === M.WATER && Math.random() < 0.1) { w.cell[kk] = M.STEAM; w.life[kk] = 90; w.life[k] = Math.max(0, w.life[k] - 6); }
            }
          }
          break;
        }
        case M.ICE: {
          if ((f + k) % 12 === 0 && light > 0.7 && Math.random() < 0.02) { w.cell[k] = M.WATER; }
          break;
        }
      }
    }
  }
}

// Draw into an RGBA buffer, darkened at night, with fire and hot meteor rock glowing.
export function paint(w: World, buf: Uint8ClampedArray) {
  const L = 0.32 + 0.68 * daylight(w);
  const sky = skyColour(w);
  for (let k = 0; k < W * H; k++) {
    const m = w.cell[k], o = k * 4;
    if (m === M.EMPTY) { buf[o] = sky[0]; buf[o + 1] = sky[1]; buf[o + 2] = sky[2]; buf[o + 3] = 255; continue; }
    const b = BASE[m]; const v = (w.tone[k] / 100) * b[3];
    let r = b[0] + v, g = b[1] + v, bl = b[2] + v;
    let lit = L;
    if (m === M.FIRE) { const t = w.life[k] % 7; r = 255; g = 120 + t * 18; bl = 40 + t * 6; lit = 1; }
    else if (m === M.METEOR && w.life[k] > 0) { const h = Math.min(1, w.life[k] / 300); r = r + (255 - r) * h; g = g + (90 - g) * h; bl = bl + (200 - bl) * h; lit = Math.max(L, h); }
    else if (m === M.WATER) { const d = (k >= W && w.cell[k - W] !== M.WATER) ? 30 : 0; r += d; g += d; bl += d; }
    buf[o] = r * lit; buf[o + 1] = g * lit; buf[o + 2] = bl * lit; buf[o + 3] = 255;
  }
}

export function skyColour(w: World): [number, number, number] {
  const d = daylight(w);
  const night = [22, 18, 40], day = [132, 172, 214], dusk = [214, 120, 110];
  const t = w.time;
  const duskAmt = Math.max(0, 1 - Math.abs(t - 0.8) / 0.08) + Math.max(0, 1 - Math.abs(t - 0.2) / 0.08);
  const base = night.map((n, i) => n + (day[i] - n) * d);
  const storm = w.storm > 0 ? 0.35 : 0;
  return base.map((c, i) => {
    let v = c + (dusk[i] - c) * Math.min(1, duskAmt) * 0.6;
    if (w.rain > 0) v = v * 0.75 + 30 * 0.25;
    if (storm) v = v * (1 - storm) + [120, 40, 80][i] * storm;
    return v;
  }) as [number, number, number];
}
