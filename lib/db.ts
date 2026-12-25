// One tiny query layer, two drivers:
// - no DATABASE_URL: PGlite (Postgres in WebAssembly), stored in ./.data/pglite (or /tmp on Vercel)
// - DATABASE_URL set: a real Postgres (Neon, Supabase...) through postgres.js
// The SQL is the same for both, so moving to a hosted database is a config change.
import 'server-only';

type Row = Record<string, any>;
type Driver = { query: (sql: string, params?: unknown[]) => Promise<Row[]>; exec: (sql: string) => Promise<void> };

const SCHEMA = `
create table if not exists players (
  id text primary key,
  name text not null default 'Traveller',
  level int not null default 1,
  xp int not null default 0,
  str int not null default 5, foc int not null default 5, vit int not null default 5, wis int not null default 5, spi int not null default 5,
  coins int not null default 20,
  stone int not null default 0, books int not null default 0, bread int not null default 0, oil int not null default 0, glass int not null default 0,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists habits (
  id serial primary key,
  player_id text not null references players(id) on delete cascade,
  kind text not null,            -- work | body | care
  title text not null,
  stat text not null,            -- str | foc | vit | wis | spi
  minutes int,                   -- work and body quests
  target int,                    -- care quests that count up (glasses of water)
  icon text not null default 'star',
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists logs (
  id serial primary key,
  player_id text not null references players(id) on delete cascade,
  habit_id int references habits(id) on delete set null,
  day text not null,             -- player's local date, YYYY-MM-DD
  count int not null default 1,
  minutes int,
  done boolean not null default true,
  note text,
  xp int not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists villagers (
  player_id text not null references players(id) on delete cascade,
  key text not null,
  affinity int not null default 0,
  progress int not null default 0,
  stage int not null default 0,
  primary key (player_id, key)
);
create table if not exists memories (
  id serial primary key,
  player_id text not null references players(id) on delete cascade,
  villager_key text not null,
  day text not null,
  text text not null,
  created_at timestamptz not null default now()
);
create table if not exists events (
  id serial primary key,
  player_id text not null references players(id) on delete cascade,
  day text not null,
  villager_key text not null,
  event_key text not null,
  line text not null,
  options text not null,         -- JSON
  chosen int,
  created_at timestamptz not null default now(),
  unique (player_id, day)
);
create table if not exists flags (
  player_id text not null references players(id) on delete cascade,
  key text not null,
  value text not null,
  primary key (player_id, key)
);
create table if not exists explore_log (
  id serial primary key,
  player_id text not null references players(id) on delete cascade,
  week text not null,
  place_kind text not null,      -- park | library | cafe | gym | viewpoint (never coordinates)
  place_name text not null,
  created_at timestamptz not null default now()
);
`;

let driverPromise: Promise<Driver> | null = null;

async function makeDriver(): Promise<Driver> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import('postgres');
    const sql = postgres(url, { prepare: false, max: 3 });
    const d: Driver = {
      query: async (q, p = []) => (await sql.unsafe(q, p as any[])) as unknown as Row[],
      exec: async (q) => { await sql.unsafe(q); },
    };
    await d.exec(SCHEMA);
    return d;
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = process.env.VERCEL ? '/tmp/lanternvale-pglite' : `${process.cwd()}/.data/pglite`;
  const { mkdirSync } = await import('node:fs');
  mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir);
  await db.waitReady;
  await db.exec(SCHEMA);
  return {
    query: async (q, p = []) => (await db.query(q, p as any[])).rows as Row[],
    exec: async (q) => { await db.exec(q); },
  };
}

function driver() {
  const g = globalThis as any;
  if (!g.__lvDriver) g.__lvDriver = makeDriver();
  driverPromise = g.__lvDriver;
  return driverPromise!;
}

export async function q<T = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await (await driver()).query(sql, params)) as T[];
}
export async function q1<T = Row>(sql: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(sql, params))[0];
}
