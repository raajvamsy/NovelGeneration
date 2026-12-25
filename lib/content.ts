// Game content shared by server and client: stats, villagers, presets, titles.
export type Stat = 'str' | 'foc' | 'vit' | 'wis' | 'spi';
export type Kind = 'work' | 'body' | 'care';

export const STATS: Record<Stat, { code: string; name: string; color: string; resource: Resource }> = {
  str: { code: 'STR', name: 'Strength', color: '#E8735A', resource: 'stone' },
  foc: { code: 'FOC', name: 'Focus', color: '#9C8BD8', resource: 'books' },
  vit: { code: 'VIT', name: 'Vitality', color: '#5A9AA3', resource: 'bread' },
  wis: { code: 'WIS', name: 'Wisdom', color: '#FFB38A', resource: 'books' },
  spi: { code: 'SPI', name: 'Spirit', color: '#C9BEF0', resource: 'oil' },
};

export type Resource = 'stone' | 'books' | 'bread' | 'oil' | 'glass';
export const RESOURCES: Record<Resource, string> = {
  stone: 'stone', books: 'books', bread: 'bread', oil: 'lantern oil', glass: 'lantern glass',
};

export type VillagerKey = 'mira' | 'bram' | 'juno' | 'pip';
export type Project = { name: string; short: string; goal: number; done: string };
export const VILLAGERS: Record<VillagerKey, {
  name: string; role: string; resource: Resource; blurb: string; projects: Project[];
}> = {
  mira: {
    name: 'Mira', role: 'Lantern keeper', resource: 'oil',
    blurb: 'Has looked after the lanterns for forty winters. Notices everything.',
    projects: [
      { name: 'Relight the square lanterns', short: 'the square lanterns', goal: 5, done: 'The square glows every night now.' },
      { name: 'Build the lantern tower', short: 'the lantern tower', goal: 10, done: 'The tower can be seen from the hills.' },
    ],
  },
  bram: {
    name: 'Bram', role: 'Builder', resource: 'stone',
    blurb: 'Big hands, soft heart. Measures twice, worries three times.',
    projects: [
      { name: 'Rebuild the river bridge', short: 'the bridge', goal: 6, done: 'The bridge stands, wide enough for two carts.' },
      { name: 'Raise the market hall', short: 'the market hall', goal: 12, done: 'The market hall has a roof and a bell.' },
    ],
  },
  juno: {
    name: 'Juno', role: 'Baker', resource: 'bread',
    blurb: 'Up before the sun. Feeds the whole village and remembers who skipped breakfast.',
    projects: [
      { name: 'Fill the bakery shelves', short: 'the bakery', goal: 6, done: 'The bakery smells like cardamom again.' },
      { name: 'Hold a harvest feast', short: 'the feast', goal: 12, done: 'The whole village ate together under the lanterns.' },
    ],
  },
  pip: {
    name: 'Pip', role: 'Apprentice', resource: 'books',
    blurb: 'Asks a hundred questions a day and writes the answers in a crooked notebook.',
    projects: [
      { name: 'Stock the reading nook', short: 'the reading nook', goal: 6, done: 'The reading nook has three full shelves.' },
      { name: 'Open the little school', short: 'the school', goal: 12, done: 'Six children now read under the old oak.' },
    ],
  },
};

export const RESOURCE_TO_VILLAGER: Record<Resource, VillagerKey> = {
  oil: 'mira', stone: 'bram', bread: 'juno', books: 'pip', glass: 'mira',
};

export type Preset = { key: string; kind: Kind; title: string; stat: Stat; minutes?: number; target?: number; icon: string; label: string };
export const PRESETS: Preset[] = [
  { key: 'move', kind: 'body', title: 'Move 20 min', stat: 'str', minutes: 20, icon: 'move', label: 'Walk, run or gym' },
  { key: 'work', kind: 'work', title: 'Deep work', stat: 'foc', minutes: 50, icon: 'focus', label: 'A focused session on one task' },
  { key: 'water', kind: 'care', title: 'Drink 8 glasses', stat: 'vit', target: 8, icon: 'water', label: 'Tap once per glass' },
  { key: 'read', kind: 'care', title: 'Read 15 pages', stat: 'wis', icon: 'read', label: 'Any book counts' },
  { key: 'sleep', kind: 'care', title: 'Lights out by 11 pm', stat: 'spi', icon: 'sleep', label: 'Tick it in the morning' },
  { key: 'stretch', kind: 'body', title: 'Stretch 5 min', stat: 'vit', minutes: 5, icon: 'stretch', label: 'A short reset' },
];

export const TITLES: [number, string][] = [
  [1, 'Newcomer'], [2, 'Early Riser'], [3, 'Lantern Bearer'], [4, 'Steady Walker'], [5, 'Lamplighter'],
  [7, 'Keeper of Embers'], [10, 'Village Pillar'], [15, 'Light of the Vale'],
];
export function titleFor(level: number) {
  let t = TITLES[0][1];
  for (const [l, name] of TITLES) if (level >= l) t = name;
  return t;
}
export function nextTitle(level: number) {
  return TITLES.find(([l]) => l > level);
}
export const xpNeeded = (level: number) => 100 * (level + 1);

// How many quests can be active: progressive disclosure, more unlock as you level.
export const questCap = (level: number) => (level < 2 ? 3 : level < 3 ? 5 : 8);

export function xpFor(kind: Kind, minutes?: number | null) {
  if (kind === 'work') return Math.round((minutes || 25) * 1.2);
  if (kind === 'body') return Math.max(20, Math.min(60, (minutes || 15) * 2));
  return 20;
}
