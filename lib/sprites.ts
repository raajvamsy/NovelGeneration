// Original pixel art, drawn as code. Every sprite is a char-map plus a palette,
// rendered to crisp SVG rects. No third-party art.
export const PAL: Record<string,string> = {
  ink: '#2B1E3F', plum: '#3D2C5C', plum2: '#55407A', lav: '#9C8BD8', lav2: '#C9BEF0',
  teal: '#2F5D6B', teal2: '#3E7480', teal3: '#5A9AA3', teal4: '#8CC7C4',
  stone: '#D9CBB8', stone2: '#B8A795', stone3: '#8F7F70',
  cream: '#F7EBDD', cream2: '#EADBC6', wall: '#F4E6D0', wall2: '#D8C3A5',
  coral: '#E8735A', coral2: '#B84E3E', coral3: '#F39A84',
  peach: '#FFB38A', glow: '#FFD9B8', wood: '#6B4A5E', wood2: '#4E3446',
  skin: '#F2C7A5', skin2: '#D9A07F', skinB: '#B9805E', skinB2: '#8E5C40',
  white: '#FFFFFF', water: '#4C6FA8', water2: '#6F92C9', water3: '#A8C3EA',
};

export function mapToRects(rows: string[], colors: Record<string,string>, x0 = 0, y0 = 0) {
  let out = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === '.' || !colors[ch]) { x++; continue; }
      let w = 1;
      while (x + w < row.length && row[x + w] === ch) w++;
      out += `<rect x="${x0 + x}" y="${y0 + y}" width="${w}" height="1" fill="${colors[ch]}"/>`;
      x += w;
    }
  });
  return out;
}

export const VILLAGER = [
  '................',
  '.....kkkkkk.....',
  '....khhhhhhk....',
  '...khhhhhhhhk...',
  '...khhhhhhhhk...',
  '...khsssssshk...',
  '...kskssssksk...',
  '...kssbssbssk...',
  '....kssSSssk....',
  '....kccccccк....',
  '...kccaaaacck...',
  '...kscaaaacsk...',
  '....kCaaaaCk....',
  '....kCCkkCCk....',
  '....kddk.kddk...',
  '....kkkk.kkkk...',
].map(r => r.replace('к', 'k'));

export function villagerColors(o: Record<string,string> = {}) {
  return {
    k: PAL.ink, h: o.hair || PAL.wood, s: o.skin || PAL.skin, S: o.skin2 || PAL.skin2,
    b: o.blush || PAL.coral3, c: o.cloth || PAL.lav, C: o.cloth2 || PAL.plum2,
    a: o.apron || o.cloth || PAL.lav, d: PAL.wood2,
  };
}

export function svgSprite(rows: string[], colors: Record<string,string>, scale: number, extra = '') {
  const w = rows[0].length, h = rows.length;
  return `<svg width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" ${extra}>${mapToRects(rows, colors)}</svg>`;
}

export const LOOKS: Record<string, Record<string,string>> = {
  mira: { hair: '#E7E2EF', cloth: PAL.lav, cloth2: PAL.plum2, apron: PAL.lav },          // elder lantern keeper
  bram: { hair: PAL.coral2, cloth: PAL.teal3, cloth2: PAL.teal, apron: PAL.stone, skin: PAL.skinB, skin2: PAL.skinB2 }, // builder
  juno: { hair: PAL.ink, cloth: PAL.coral, cloth2: PAL.coral2, apron: PAL.cream },        // baker
  pip:  { hair: PAL.peach, cloth: PAL.water2, cloth2: PAL.water, apron: PAL.water2 },     // kid
  you:  { hair: PAL.wood2, cloth: PAL.coral, cloth2: PAL.wood, apron: PAL.coral, skin: PAL.skinB, skin2: PAL.skinB2 },
};

export const ICONS: Record<string,string[]> = {
  compass: ['..kkkk..','.k....k.','k...kk.k','k..kwk.k','k.kwk..k','k.kk...k','.k....k.','..kkkk..'],
  pin: ['..kkkk..','.kkwwkk.','.kwwwwk.','.kkwwkk.','..kkkk..','...kk...','...kk...','........'],
  x: ['........','.k....k.','..k..k..','...kk...','...kk...','..k..k..','.k....k.','........'],
  plus: ['........','...kk...','...kk...','.kkkkkk.','.kkkkkk.','...kk...','...kk...','........'],
  pause: ['........','.kk..kk.','.kk..kk.','.kk..kk.','.kk..kk.','.kk..kk.','.kk..kk.','........'],
  play: ['........','.kk.....','.kkkk...','.kkkkkk.','.kkkkkk.','.kkkk...','.kk.....','........'],
  move: ['........','.k....k.','kkk..kkk','kkkkkkkk','kkkkkkkk','kkk..kkk','.k....k.','........'],
  focus: ['........','.kkkkkk.','.kwwwwk.','.kwwwwk.','.kkkkkk.','kkkkkkkk','kkkkkkkk','........'],
  water: ['...k....','...kk...','..kkkk..','.kkkkkk.','.kwkkkk.','.kkkkkk.','..kkkk..','........'],
  read: ['........','kkk..kkk','kwwkkwwk','kwwkkwwk','kwwkkwwk','kkkkkkkk','...kk...','........'],
  sleep: ['..kkk...','.kkk....','kkk.....','kkk.....','kkk.....','.kkk...k','..kkkkk.','........'],
  stretch: ['...kk...','...kk...','kkkkkkkk','...kk...','...kk...','..k..k..','.k....k.','........'],
  flame: ['...k....','..kk....','..kkk...','.kkkkk..','.kkwkk..','.kkwkk..','..kkk...','........'],
  star: ['...kk...','...kk...','kkkkkkkk','.kkkkkk.','..kkkk..','.kk..kk.','.k....k.','........'],
  coin: ['..kkkk..','.kwwwwk.','kwwkkwwk','kwkwwkwk','kwkwwkwk','kwwkkwwk','.kwwwwk.','..kkkk..'],
  check: ['........','.......k','......kk','k....kk.','kk..kk..','.kkkk...','..kk....','........'],
  heart: ['........','.kk.kk..','kkkkkkk.','kkkkkkk.','.kkkkk..','..kkk...','...k....','........'],
  house: ['...kk...','..kkkk..','.kkkkkk.','kkkkkkkk','.kwkkwk.','.kkkkkk.','.kkwwkk.','........'],
  people: ['.kk..kk.','.kk..kk.','........','kkkk.kkk','kkkk.kkk','kkkk.kkk','........','........'],
  scroll: ['.kkkkkk.','kwwwwwwk','.kwkkwk.','.kwwwwk.','.kwkkwk.','.kwwwwk.','kwwwwwwk','.kkkkkk.'],
};
export function icon(name: string, color: string, scale = 3, accent = '#fff') {
  if (!ICONS[name]) name = 'star';
  return svgSprite(ICONS[name], { k: color, w: accent }, scale);
}

// ---------- scene builder (procedural pixel world) ----------
function rect(x: number, y: number, w: number, h: number, c: string) { return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`; }

function pixelCircle(cx: number, cy: number, r: number, colorFn: (x: number, y: number) => string) {
  let out = '';
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (x * x + y * y <= r * r + r * 0.6) out += rect(cx + x, cy + y, 1, 1, colorFn(x, y));
  }
  return out;
}

function tree(x: number, y: number, kind = 'lav') {
  const leaf = kind === 'lav' ? [PAL.plum2, PAL.lav, PAL.lav2] : [PAL.teal, PAL.teal3, PAL.teal4];
  let s = rect(x - 1, y + 3, 3, 6, PAL.wood) + rect(x - 1, y + 8, 3, 1, PAL.wood2);
  s += pixelCircle(x, y, 5, (dx, dy) => (dx + dy > 3 ? leaf[0] : dx + dy < -4 ? leaf[2] : leaf[1]));
  s += rect(x - 6, y + 9, 13, 1, 'rgba(43,30,63,.25)');
  return s;
}

function house(x: number, y: number, roof = PAL.coral, roof2 = PAL.coral2, lit = true, w = 18) {
  let s = '';
  s += rect(x + 1, y + 16, w, 2, 'rgba(43,30,63,.3)');
  s += rect(x + 1, y + 7, w - 2, 10, PAL.wall) + rect(x + 1, y + 15, w - 2, 2, PAL.wall2);
  // stepped roof
  const half = Math.ceil(w / 2);
  for (let i = 0; i < 8; i++) {
    const rw = Math.max(2, w + 2 - i * 2.4);
    const rx = x + (w - rw) / 2;
    s += rect(Math.round(rx), y + 7 - i, Math.round(rw), 1, i === 0 ? roof2 : roof);
    if (i > 0) s += rect(Math.round(rx), y + 7 - i, 1, 1, roof2);
  }
  s += rect(x + w - 6, y - 2, 2, 4, PAL.stone3);
  // door + windows
  s += rect(x + half - 2, y + 11, 4, 6, PAL.wood) + rect(x + half + 1, y + 14, 1, 1, PAL.peach);
  const win = lit ? PAL.glow : PAL.plum2;
  s += rect(x + 3, y + 10, 3, 3, win) + rect(x + w - 6, y + 10, 3, 3, win);
  if (lit) s += rect(x + 2, y + 9, 5, 5, 'rgba(255,179,138,.18)') + rect(x + w - 7, y + 9, 5, 5, 'rgba(255,179,138,.18)');
  return s;
}

function lantern(x: number, y: number, on = true) {
  let s = rect(x, y, 1, 8, PAL.ink) + rect(x - 1, y - 3, 3, 3, on ? PAL.peach : PAL.plum2) + rect(x - 1, y - 4, 3, 1, PAL.ink);
  if (on) s += `<circle cx="${x + 0.5}" cy="${y - 1.5}" r="5" fill="rgba(255,179,138,.22)"/>`;
  return s;
}

function villagerAt(name: string, x: number, y: number) {
  return `<g transform="translate(${x} ${y})">${mapToRects(VILLAGER, villagerColors(LOOKS[name]))}</g>`;
}

export type SceneOpts = {
  lit?: number;            // lanterns lit, 0-4
  bridge?: 'broken' | 'built' | 'market' | 'herons';
  people?: [string, number, number][];
  tint?: number;
};

export function villageScene(W = 96, H = 72, opts: SceneOpts = {}) {
  const lit = opts.lit ?? 4;
  const bridge = opts.bridge ?? 'built';
  let s = rect(0, -10, W, H + 10, PAL.teal2);
  for (let i = 0; i < 140; i++) {
    const x = (i * 37) % W, y = (i * 53) % H;
    s += rect(x, y, 1, 1, i % 3 ? PAL.teal : PAL.teal3);
  }
  // river
  s += rect(0, 46, W, 7, PAL.water) + rect(0, 47, W, 1, PAL.water2) + rect(0, 52, W, 1, PAL.water3);
  for (let i = 0; i < 12; i++) s += rect((i * 9 + 3) % W, 49 + (i % 3), 3, 1, PAL.water2);
  // bridge
  if (bridge === 'broken') {
    s += rect(40, 44, 4, 3, PAL.wood) + rect(50, 53, 4, 2, PAL.wood) + rect(42, 49, 2, 1, PAL.wood2) + rect(48, 50, 3, 1, PAL.wood2);
    s += rect(36, 40, 3, 3, PAL.stone2) + rect(55, 40, 4, 3, PAL.stone2);
  } else {
    s += rect(40, 44, 14, 11, PAL.wood) + rect(40, 44, 14, 1, PAL.wood2) + rect(40, 54, 14, 1, PAL.wood2);
    for (let i = 0; i < 7; i++) s += rect(41 + i * 2, 45, 1, 9, PAL.wood2);
    if (bridge === 'market') {
      s += rect(30, 41, 8, 4, PAL.coral) + rect(30, 41, 8, 1, PAL.coral2) + rect(31, 45, 6, 2, PAL.wall2);
      s += rect(56, 41, 8, 4, PAL.lav) + rect(56, 41, 8, 1, PAL.plum2) + rect(57, 45, 6, 2, PAL.wall2);
    }
    if (bridge === 'herons') {
      s += rect(22, 48, 2, 3, PAL.cream) + rect(23, 46, 1, 2, PAL.cream) + rect(24, 46, 2, 1, PAL.peach) + rect(22, 51, 1, 2, PAL.ink);
      s += rect(70, 49, 2, 3, PAL.cream) + rect(70, 47, 1, 2, PAL.cream) + rect(68, 47, 2, 1, PAL.peach) + rect(71, 52, 1, 2, PAL.ink);
    }
  }
  // paths
  s += rect(44, 20, 6, 26, PAL.stone) + rect(44, 20, 1, 26, PAL.stone2) + rect(10, 34, 76, 5, PAL.stone) + rect(10, 38, 76, 1, PAL.stone2);
  s += rect(44, 55, 6, 17, PAL.stone) + rect(44, 55, 1, 17, PAL.stone2);
  // houses (windows glow with lit lanterns)
  s += house(6, 12, PAL.coral, PAL.coral2, lit >= 1);
  s += house(64, 10, PAL.lav, PAL.plum2, lit >= 2, 20);
  s += house(24, 4, PAL.water2, PAL.water, lit >= 3, 14);
  s += tree(88, 22, 'lav') + tree(4, 58, 'teal') + tree(30, 62, 'lav') + tree(80, 60, 'teal') + tree(58, 2, 'teal');
  s += lantern(40, 26, lit >= 1) + lantern(54, 26, lit >= 2) + lantern(20, 28, lit >= 3) + lantern(76, 28, lit >= 4);
  // well
  s += rect(62, 60, 8, 6, PAL.stone2) + rect(62, 60, 8, 1, PAL.stone) + rect(63, 61, 6, 2, PAL.water) + rect(61, 55, 1, 6, PAL.wood) + rect(70, 55, 1, 6, PAL.wood) + rect(60, 54, 12, 2, PAL.coral2);
  (opts.people || [['bram', 50, 28], ['juno', 14, 37], ['pip', 70, 34], ['you', 38, 34]]).forEach(([n, x, y]) => {
    s += rect(x + 4, y + 15, 8, 1, 'rgba(43,30,63,.3)') + villagerAt(n, x, y);
  });
  s += rect(0, -10, W, H + 10, `rgba(61,44,92,${opts.tint ?? (0.18 + (4 - lit) * 0.06)})`);
  return `<svg viewBox="0 -8 ${W} ${H + 8}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" style="width:100%;height:100%;display:block">${s}</svg>`;
}
