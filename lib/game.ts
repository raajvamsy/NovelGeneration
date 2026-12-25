import 'server-only';
import { q, q1 } from './db';
import {
  PRESETS, STATS, VILLAGERS, RESOURCE_TO_VILLAGER, questCap, titleFor, xpFor, xpNeeded,
  type Kind, type Stat, type VillagerKey,
} from './content';
import { pickEvent, PROJECT_EVENTS, DAILY_EVENTS, type Facts, type Option } from './events';
import { voiceLine } from './ai';

export type Ctx = { playerId: string; day: string }; // day = player's local YYYY-MM-DD

const VKEYS = Object.keys(VILLAGERS) as VillagerKey[];

function shiftDay(day: string, delta: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

export async function ensurePlayer(id: string) {
  await q(`insert into players (id) values ($1) on conflict (id) do nothing`, [id]);
  for (const k of VKEYS) await q(`insert into villagers (player_id, key) values ($1,$2) on conflict do nothing`, [id, k]);
}

export async function onboard(ctx: Ctx, name: string, presetKeys: string[]) {
  await ensurePlayer(ctx.playerId);
  const picks = PRESETS.filter((p) => presetKeys.includes(p.key)).slice(0, 3);
  await q(`delete from habits where player_id=$1`, [ctx.playerId]);
  let i = 0;
  for (const p of picks) {
    await q(`insert into habits (player_id, kind, title, stat, minutes, target, icon, sort) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [ctx.playerId, p.kind, p.title, p.stat, p.minutes ?? null, p.target ?? null, p.icon, i++]);
  }
  await q(`update players set name=$2, onboarded=true where id=$1`, [ctx.playerId, (name || 'Traveller').slice(0, 24)]);
  await remember(ctx, 'mira', `you arrived and promised to keep ${picks.length} lanterns`);
}

async function remember(ctx: Ctx, v: VillagerKey, text: string) {
  await q(`insert into memories (player_id, villager_key, day, text) values ($1,$2,$3,$4)`, [ctx.playerId, v, ctx.day, text]);
}

async function streakInfo(ctx: Ctx) {
  const rows = await q<{ day: string }>(`select distinct day from logs where player_id=$1 and done=true and day >= $2 order by day desc`,
    [ctx.playerId, shiftDay(ctx.day, -60)]);
  const days = new Set(rows.map((r) => r.day));
  let streak = 0, cursor = days.has(ctx.day) ? ctx.day : shiftDay(ctx.day, -1), restUsed = -99, i = 0;
  while (i < 60) {
    if (days.has(cursor)) streak++;
    else if (i - restUsed >= 7 && days.has(shiftDay(cursor, -1)) && streak > 0) restUsed = i; // one rest day a week keeps it
    else break;
    cursor = shiftDay(cursor, -1); i++;
  }
  const last14 = Array.from({ length: 14 }, (_, k) => {
    const d = shiftDay(ctx.day, k - 13);
    return { day: d, lit: days.has(d) };
  });
  return { streak, last14, missedYesterday: !days.has(shiftDay(ctx.day, -1)) && rows.length > 0 };
}

async function facts(ctx: Ctx, projectDone: Facts['projectDone'] = null): Promise<Facts> {
  const p = await q1<any>(`select * from players where id=$1`, [ctx.playerId]);
  const s = await streakInfo(ctx);
  const weekStart = shiftDay(ctx.day, -6);
  const body = await q1<any>(`select count(distinct l.day)::int n from logs l join habits h on h.id=l.habit_id where l.player_id=$1 and h.kind='body' and l.done and l.day>=$2`, [ctx.playerId, weekStart]);
  const focus = await q1<any>(`select coalesce(sum(coalesce(l.minutes,h.minutes)),0)::int n from logs l join habits h on h.id=l.habit_id where l.player_id=$1 and h.kind='work' and l.done and l.day>=$2`, [ctx.playerId, weekStart]);
  const note = await q1<any>(`select note from logs where player_id=$1 and note is not null and note<>'' order by created_at desc limit 1`, [ctx.playerId]);
  const today = await todayQuests(ctx);
  const vs = await q<any>(`select key, affinity, stage from villagers where player_id=$1`, [ctx.playerId]);
  const fl = await q<any>(`select key, value from flags where player_id=$1`, [ctx.playerId]);
  return {
    name: p?.name || 'Traveller',
    streak: s.streak,
    missedYesterday: s.missedYesterday,
    bodyDaysWeek: body?.n || 0,
    focusMinutesWeek: focus?.n || 0,
    lastNote: note?.note || null,
    doneToday: today.filter((t) => t.done).length,
    questsToday: today.length,
    affinity: Object.fromEntries(vs.map((v) => [v.key, v.affinity])) as any,
    flags: Object.fromEntries(fl.map((f) => [f.key, f.value])),
    projects: Object.fromEntries(vs.map((v) => [v.key, VILLAGERS[v.key as VillagerKey].projects[v.stage]?.short ?? null])) as any,
    projectDone,
  };
}

async function todayQuests(ctx: Ctx) {
  const habits = await q<any>(`select * from habits where player_id=$1 and active order by sort, id`, [ctx.playerId]);
  const logs = await q<any>(`select habit_id, sum(count)::int c, bool_or(done) d from logs where player_id=$1 and day=$2 group by habit_id`, [ctx.playerId, ctx.day]);
  const byHabit = new Map(logs.map((l) => [l.habit_id, l]));
  return habits.map((h) => {
    const l = byHabit.get(h.id);
    const count = l?.c || 0;
    const done = h.target ? count >= h.target : !!l?.d;
    return { id: h.id, kind: h.kind as Kind, title: h.title, stat: h.stat as Stat, minutes: h.minutes, target: h.target, icon: h.icon, count, done, xp: xpFor(h.kind, h.minutes) };
  });
}

export async function getState(ctx: Ctx) {
  await ensurePlayer(ctx.playerId);
  const p = await q1<any>(`select * from players where id=$1`, [ctx.playerId]);
  const quests = await todayQuests(ctx);
  const s = await streakInfo(ctx);
  const villagers = await q<any>(`select * from villagers where player_id=$1`, [ctx.playerId]);
  const mems = await q<any>(`select villager_key, day, text from memories where player_id=$1 order by id desc limit 60`, [ctx.playerId]);
  const ev = await q1<any>(`select * from events where player_id=$1 and day=$2`, [ctx.playerId, ctx.day]);
  const fl = await q<any>(`select key, value from flags where player_id=$1`, [ctx.playerId]);
  const choices = await q1<any>(`select count(*)::int n from events where player_id=$1 and chosen is not null`, [ctx.playerId]);
  const weekKey = isoWeek(ctx.day);
  const explored = await q<any>(`select place_kind, place_name from explore_log where player_id=$1 and week=$2`, [ctx.playerId, weekKey]);
  return {
    day: ctx.day,
    player: {
      name: p.name, level: p.level, xp: p.xp, xpNeeded: xpNeeded(p.level), title: titleFor(p.level), coins: p.coins,
      stats: { str: p.str, foc: p.foc, vit: p.vit, wis: p.wis, spi: p.spi },
      resources: { stone: p.stone, books: p.books, bread: p.bread, oil: p.oil, glass: p.glass },
      onboarded: p.onboarded, questCap: questCap(p.level),
    },
    quests,
    streak: s.streak,
    last14: s.last14,
    villagers: villagers.map((v) => {
      const def = VILLAGERS[v.key as VillagerKey];
      const project = def.projects[Math.min(v.stage, def.projects.length - 1)];
      return {
        key: v.key, name: def.name, role: def.role, blurb: def.blurb, affinity: v.affinity,
        project: v.stage >= def.projects.length ? null : { name: project.name, progress: v.progress, goal: project.goal },
        finished: def.projects.slice(0, v.stage).map((pr) => pr.name),
        memories: mems.filter((m) => m.villager_key === v.key).filter((m, i, a) => a.findIndex((x) => x.text === m.text) === i).slice(0, 6).map((m) => ({ day: m.day, text: m.text })),
      };
    }),
    evening: ev ? { id: ev.id, villager: ev.villager_key, line: ev.line, options: JSON.parse(ev.options) as Option[], chosen: ev.chosen } : null,
    flags: Object.fromEntries(fl.map((f) => [f.key, f.value])),
    choicesMade: choices?.n || 0,
    explore: { week: weekKey, done: explored },
  };
}

function isoWeek(day: string) {
  const d = new Date(day + 'T12:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3);
  const firstThu = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const wk = 1 + Math.round(((d.getTime() - firstThu.getTime()) / 864e5 - 3 + ((firstThu.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(wk).padStart(2, '0')}`;
}

async function gainXp(ctx: Ctx, xp: number) {
  const p = await q1<any>(`select level, xp from players where id=$1`, [ctx.playerId]);
  let level = p.level, total = p.xp + xp, leveled = false;
  while (total >= xpNeeded(level)) { total -= xpNeeded(level); level++; leveled = true; }
  await q(`update players set level=$2, xp=$3 where id=$1`, [ctx.playerId, level, total]);
  return { level, xp: total, leveled, title: titleFor(level) };
}

/** Log progress on a quest. For count quests (water) each call adds one. */
export async function completeQuest(ctx: Ctx, habitId: number, note?: string, minutesOverride?: number) {
  const quests = await todayQuests(ctx);
  const qd = quests.find((x) => x.id === habitId);
  if (!qd) throw new Error('Quest not found');
  if (qd.done) return { already: true };

  const finishes = qd.target ? qd.count + 1 >= qd.target : true;
  const minutes = qd.kind === 'work' && minutesOverride ? Math.max(5, Math.min(180, minutesOverride)) : qd.minutes;
  const xp = finishes ? xpFor(qd.kind, minutes) : 0;
  await q(`insert into logs (player_id, habit_id, day, count, minutes, done, note, xp) values ($1,$2,$3,1,$4,$5,$6,$7)`,
    [ctx.playerId, habitId, ctx.day, minutes ?? null, finishes && !qd.target, note ? note.slice(0, 140) : null, xp]);
  if (!finishes) return { counted: true, count: qd.count + 1, target: qd.target };
  if (qd.target) await q(`update logs set done=true where id=(select max(id) from logs where player_id=$1 and habit_id=$2 and day=$3)`, [ctx.playerId, habitId, ctx.day]);

  // stat + resource
  const stat = qd.stat;
  const before = (await q1<any>(`select ${stat} v from players where id=$1`, [ctx.playerId]))!.v as number;
  const statGain = qd.kind === 'work' ? (minutes && minutes >= 50 ? 3 : 2) : qd.kind === 'body' ? 2 : 1;
  const resource = STATS[stat].resource;
  await q(`update players set ${stat}=${stat}+$2, ${resource}=${resource}+1, coins=coins+5 where id=$1`, [ctx.playerId, statGain]);

  // the villager who needs this resource makes progress
  const vk = RESOURCE_TO_VILLAGER[resource];
  const v = await q1<any>(`select * from villagers where player_id=$1 and key=$2`, [ctx.playerId, vk]);
  const def = VILLAGERS[vk];
  let projectDone: Facts['projectDone'] = null;
  let villagerLine = '';
  if (v.stage < def.projects.length) {
    const project = def.projects[v.stage];
    const prog = v.progress + 1;
    if (prog >= project.goal) {
      await q(`update villagers set stage=stage+1, progress=0, affinity=affinity+1 where player_id=$1 and key=$2`, [ctx.playerId, vk]);
      projectDone = { villager: vk, project: project.name, done: project.done };
      await remember(ctx, vk, `your ${STATS[stat].name.toLowerCase()} quests finished "${project.name}"`);
      villagerLine = `${def.name} finished "${project.name}". Come and see tonight.`;
    } else {
      await q(`update villagers set progress=$3 where player_id=$1 and key=$2`, [ctx.playerId, vk, prog]);
      villagerLine = `${def.name} got ${STATS[stat].resource === 'books' ? 'books' : STATS[stat].resource === 'oil' ? 'lantern oil' : STATS[stat].resource} for "${project.name}" (${prog} of ${project.goal}).`;
    }
  } else {
    villagerLine = `${def.name} put your ${resource} in the store room.`;
  }
  if (qd.kind === 'work' && note) await remember(ctx, 'pip', `you spent a focus session on "${note.slice(0, 60)}"`);

  const lvl = await gainXp(ctx, xp);
  await ensureEvening(ctx, projectDone);

  return {
    xp, stat, statFrom: before, statTo: before + statGain, villager: vk, villagerLine,
    level: lvl.level, levelXp: lvl.xp, levelNeeded: xpNeeded(lvl.level), leveled: lvl.leveled, title: lvl.title,
    projectDone,
  };
}

/** Create tonight's event the first time a quest is done; a finished project replaces an unanswered daily event. */
async function ensureEvening(ctx: Ctx, projectDone: Facts['projectDone']) {
  const existing = await q1<any>(`select * from events where player_id=$1 and day=$2`, [ctx.playerId, ctx.day]);
  if (existing && (existing.chosen !== null || !projectDone)) return;
  const f = await facts(ctx, projectDone);
  const recent = (await q<any>(`select event_key from events where player_id=$1 and day<$2 order by day desc limit 3`, [ctx.playerId, ctx.day])).map((r) => r.event_key);
  const def = pickEvent(f, ctx.day + ctx.playerId, recent);
  const line = await voiceLine(def.villager, def.line(f));
  const options = def.options(f);
  if (existing) await q(`update events set villager_key=$3, event_key=$4, line=$5, options=$6 where player_id=$1 and day=$2`, [ctx.playerId, ctx.day, def.villager, def.key, line, JSON.stringify(options)]);
  else await q(`insert into events (player_id, day, villager_key, event_key, line, options) values ($1,$2,$3,$4,$5,$6) on conflict (player_id, day) do nothing`,
    [ctx.playerId, ctx.day, def.villager, def.key, line, JSON.stringify(options)]);
}

export async function choose(ctx: Ctx, index: 0 | 1) {
  const ev = await q1<any>(`select * from events where player_id=$1 and day=$2`, [ctx.playerId, ctx.day]);
  if (!ev) throw new Error('No event tonight');
  if (ev.chosen !== null) return { already: true };
  const opt: Option = JSON.parse(ev.options)[index];
  const e = opt.effects;
  if (e.coins) await q(`update players set coins=coins+$2 where id=$1`, [ctx.playerId, e.coins]);
  if (e.stat) await q(`update players set ${e.stat}=${e.stat}+$2 where id=$1`, [ctx.playerId, e.statAmount || 1]);
  if (e.affinity) await q(`update villagers set affinity=affinity+$3 where player_id=$1 and key=$2`, [ctx.playerId, ev.villager_key, e.affinity]);
  if (e.flag) await q(`insert into flags (player_id, key, value) values ($1,$2,$3) on conflict (player_id, key) do update set value=excluded.value`, [ctx.playerId, e.flag[0], e.flag[1]]);
  await q(`update events set chosen=$3 where player_id=$1 and day=$2`, [ctx.playerId, ctx.day, index]);
  await remember(ctx, ev.villager_key, opt.memory);
  const lvl = await gainXp(ctx, 15);
  return { ok: true, villager: ev.villager_key, memory: opt.memory, leveled: lvl.leveled, level: lvl.level };
}

export async function addHabit(ctx: Ctx, h: { kind: Kind; title: string; stat: Stat; minutes?: number; target?: number; icon?: string }) {
  const p = await q1<any>(`select level from players where id=$1`, [ctx.playerId]);
  const n = await q1<any>(`select count(*)::int n from habits where player_id=$1 and active`, [ctx.playerId]);
  if ((n?.n || 0) >= questCap(p.level)) throw new Error(`You can keep ${questCap(p.level)} lanterns at level ${p.level}. Level up to light more.`);
  const icon = h.icon || (h.kind === 'work' ? 'focus' : h.kind === 'body' ? 'move' : 'star');
  await q(`insert into habits (player_id, kind, title, stat, minutes, target, icon, sort) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [ctx.playerId, h.kind, h.title.slice(0, 40), h.stat, h.minutes ?? null, h.target ?? null, icon, 99]);
}

export async function removeHabit(ctx: Ctx, id: number) {
  await q(`update habits set active=false where player_id=$1 and id=$2`, [ctx.playerId, id]);
}

export async function exploreDone(ctx: Ctx, kind: string, name: string) {
  const allowed = ['park', 'library', 'cafe', 'gym', 'viewpoint'];
  if (!allowed.includes(kind)) throw new Error('Not a quest place');
  const week = isoWeek(ctx.day);
  const n = await q1<any>(`select count(*)::int n from explore_log where player_id=$1 and week=$2`, [ctx.playerId, week]);
  if ((n?.n || 0) >= 2) return { limit: true };
  await q(`insert into explore_log (player_id, week, place_kind, place_name) values ($1,$2,$3,$4)`, [ctx.playerId, week, kind, name.slice(0, 60)]);
  await q(`update players set glass=glass+1, coins=coins+20 where id=$1`, [ctx.playerId]);
  await remember(ctx, 'mira', `you brought lantern glass back from ${kind === 'park' ? 'a walk to' : 'a visit to'} ${name.slice(0, 40)}`);
  const lvl = await gainXp(ctx, 50);
  return { ok: true, xp: 50, level: lvl.level, leveled: lvl.leveled };
}

export async function resetPlayer(ctx: Ctx) {
  await q(`delete from players where id=$1`, [ctx.playerId]);
}

export { PROJECT_EVENTS, DAILY_EVENTS };
