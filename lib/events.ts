// Evening events: each villager brings one choice, written from what the player actually did.
// This is the NovelGeneration world engine idea (characters with goals, memory and relationships),
// reduced to a small, deterministic core so the story never contradicts the world state.
import type { Stat, VillagerKey } from './content';

export type Facts = {
  name: string;
  streak: number;
  missedYesterday: boolean;
  bodyDaysWeek: number;
  focusMinutesWeek: number;
  lastNote: string | null;
  doneToday: number;
  questsToday: number;
  affinity: Record<VillagerKey, number>;
  flags: Record<string, string>;
  projects: Record<VillagerKey, string | null>; // short name of each villager's current project
  projectDone?: { villager: VillagerKey; project: string; done: string } | null;
};

export type Effects = { coins?: number; stat?: Stat; statAmount?: number; affinity?: number; flag?: [string, string] };
export type Option = { label: string; hint: string; effects: Effects; memory: string };
export type EventDef = {
  key: string;
  villager: VillagerKey;
  when: (f: Facts) => boolean;
  line: (f: Facts) => string;
  options: (f: Facts) => [Option, Option];
};

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export const PROJECT_EVENTS: Record<VillagerKey, EventDef> = {
  bram: {
    key: 'bram-project', villager: 'bram', when: (f) => f.projectDone?.villager === 'bram',
    line: (f) => `${f.bodyDaysWeek >= 3 ? `You moved on ${plural(f.bodyDaysWeek, 'day')} this week, and every one of them brought me stone. ` : 'Your stone kept coming, a little at a time. '}${f.projectDone!.done} Traders from the river want to set up stalls on it. Or we keep it quiet for the herons nesting below. Your call.`,
    options: () => [
      { label: 'Open the market', hint: '+15 coins · busier', effects: { coins: 15, flag: ['bridge', 'market'], affinity: 1 }, memory: 'you opened the bridge to the river traders' },
      { label: 'Keep it quiet', hint: '+1 Spirit · herons stay', effects: { stat: 'spi', flag: ['bridge', 'herons'], affinity: 1 }, memory: 'you kept the bridge quiet for the herons' },
    ],
  },
  juno: {
    key: 'juno-project', villager: 'juno', when: (f) => f.projectDone?.villager === 'juno',
    line: (f) => `${f.projectDone!.done} I baked more than we can eat, and I'd rather it didn't go stale. Do we give the extra away at the gate, or save it for the cold weeks?`,
    options: () => [
      { label: 'Give it away', hint: '+2 Juno · travellers talk', effects: { affinity: 2, flag: ['bread', 'shared'] }, memory: 'you gave the extra bread to travellers' },
      { label: 'Save it for winter', hint: '+1 Vitality · +10 coins', effects: { stat: 'vit', coins: 10, flag: ['bread', 'stored'] }, memory: 'you stored bread for the winter' },
    ],
  },
  pip: {
    key: 'pip-project', villager: 'pip', when: (f) => f.projectDone?.villager === 'pip',
    line: (f) => `${f.projectDone!.done} ${f.lastNote ? `I heard you worked on "${f.lastNote}". ` : ''}Should I sort the books by colour, because it's pretty, or by topic, because it's useful?`,
    options: () => [
      { label: 'By colour', hint: '+2 Pip · a happy kid', effects: { affinity: 2, flag: ['books', 'colour'] }, memory: 'you let them sort the books by colour' },
      { label: 'By topic', hint: '+1 Wisdom', effects: { stat: 'wis', flag: ['books', 'topic'] }, memory: 'you had the books sorted by topic' },
    ],
  },
  mira: {
    key: 'mira-project', villager: 'mira', when: (f) => f.projectDone?.villager === 'mira',
    line: (f) => `${f.projectDone!.done} ${f.streak >= 3 ? `Your lanterns have been lit ${plural(f.streak, 'day')} in a row. ` : ''}The light reaches the forest edge now. Shall we leave it bright for travellers, or dim it so the fireflies come back?`,
    options: () => [
      { label: 'Keep it bright', hint: '+10 coins · more visitors', effects: { coins: 10, flag: ['light', 'bright'], affinity: 1 }, memory: 'you kept the lanterns bright for travellers' },
      { label: 'Dim for fireflies', hint: '+1 Spirit', effects: { stat: 'spi', flag: ['light', 'fireflies'], affinity: 1 }, memory: 'you dimmed the lanterns for the fireflies' },
    ],
  },
};

export const DAILY_EVENTS: EventDef[] = [
  {
    key: 'juno-breakfast', villager: 'juno', when: (f) => f.doneToday >= 1,
    line: (f) => `${f.streak >= 2 ? `That's ${plural(f.streak, 'day')} of lit lanterns. ` : 'A good start today. '}I've a warm loaf left. Take it home, or leave it on the step for whoever comes by late?`,
    options: () => [
      { label: 'Take it home', hint: '+1 Vitality', effects: { stat: 'vit' }, memory: 'you took a warm loaf home' },
      { label: 'Leave it on the step', hint: '+1 Juno', effects: { affinity: 1 }, memory: 'you left bread on the step for a stranger' },
    ],
  },
  {
    key: 'pip-question', villager: 'pip', when: (f) => f.focusMinutesWeek >= 25,
    line: (f) => `You did ${f.focusMinutesWeek} minutes of focused work this week${f.lastNote ? `, on "${f.lastNote}"` : ''}. How do you keep going when it gets boring? Should I try it your way, or just play outside today?`,
    options: () => [
      { label: '"Try it my way"', hint: '+1 Focus · Pip learns', effects: { stat: 'foc', affinity: 1 }, memory: 'you taught them how to keep going when it gets boring' },
      { label: '"Go play outside"', hint: '+2 Pip', effects: { affinity: 2 }, memory: 'you told them to go and play outside' },
    ],
  },
  {
    key: 'bram-help', villager: 'bram', when: () => true,
    line: (f) => `${f.bodyDaysWeek ? `You've been moving ${plural(f.bodyDaysWeek, 'day')} this week. ` : ''}Old Teo's fence fell in the wind. I can fix it tonight, but then ${f.projects.bram ?? 'my own work'} waits a day. What would you do?`,
    options: () => [
      { label: 'Fix the fence', hint: '+2 Bram · Teo is grateful', effects: { affinity: 2 }, memory: 'you sent help to fix old Teo\'s fence' },
      { label: 'Keep building', hint: '+1 Strength', effects: { stat: 'str' }, memory: 'you kept the building work going' },
    ],
  },
  {
    key: 'mira-story', villager: 'mira', when: () => true,
    line: (f) => `${f.streak >= 2 ? `Lit ${plural(f.streak, 'day')} running. ` : ''}The children want a story by the lanterns tonight. A brave one, or a quiet one?`,
    options: () => [
      { label: 'A brave one', hint: '+1 Strength', effects: { stat: 'str' }, memory: 'you asked for a brave story by the lanterns' },
      { label: 'A quiet one', hint: '+1 Spirit', effects: { stat: 'spi' }, memory: 'you asked for a quiet story by the lanterns' },
    ],
  },
  {
    key: 'mira-missed', villager: 'mira', when: (f) => f.missedYesterday,
    line: () => `The lanterns were dim yesterday. Nobody minds, we all need a quiet day. Shall I light one for you to start again, or let you light it yourself?`,
    options: () => [
      { label: 'Light one for me', hint: '+1 Mira', effects: { affinity: 1 }, memory: 'you let them light a lantern for you after a quiet day' },
      { label: 'I\'ll light it', hint: '+1 Spirit', effects: { stat: 'spi' }, memory: 'you chose to light your own lantern after a quiet day' },
    ],
  },
];

export function pickEvent(f: Facts, day: string, recent: string[] = []): EventDef {
  if (f.projectDone) return PROJECT_EVENTS[f.projectDone.villager];
  const fits = DAILY_EVENTS.filter((e) => e.when(f));
  // don't bring the same question back within three days
  const fresh = fits.filter((e) => !recent.includes(e.key));
  const ok = fresh.length ? fresh : fits;
  // deterministic per day, so a reload never changes tonight's choice
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return ok[h % ok.length];
}
