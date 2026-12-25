# Lanternvale

Your real habits light the lanterns of a small pixel village. Its people remember what you did, level you up, and bring you one choice each evening.

Lanternvale is the rebuild of **NovelGeneration**. The original Python world simulation (characters with goals, memory and relationships, in `backend/`) is the idea behind the villagers. Here it's a small, deterministic engine, so the story never contradicts what you actually did.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000
```

No setup is needed. The database is [PGlite](https://pglite.dev) (Postgres in WebAssembly), stored in `./.data/pglite`. Delete that folder to start fresh.

Testing helpers:
- `?speed=600` runs the focus timer 600x faster.
- `?evening=1` opens tonight's choice.
- `?tab=me` (or `quests`, `explore`, `people`) opens a tab.

## Optional settings (`.env.local`, see `.env.example`)

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | Use a hosted Postgres (Neon, Supabase…) instead of PGlite. Same SQL, so no code changes. |
| `GROQ_API_KEY` | Villagers' lines are rephrased in their own voice by a free hosted model. Without it, the written lines are used. |
| `NEXT_PUBLIC_MAP_TILES_URL` | Vector tiles (OpenMapTiles schema) for Explore. Defaults to the free OpenFreeMap planet tiles. |

## Deploying to Vercel

It deploys as is. Without `DATABASE_URL`, PGlite runs in `/tmp` on each server instance, so data does **not** persist between deploys or instances. That's fine for a preview. Set `DATABASE_URL` for real use.

## How it works

- **Quests** come in three kinds.
  - Work: a focus timer. You name the task, pick 25 or 50 minutes, and it counts only when the timer finishes. Leaving the app pauses it.
  - Body: walk, run, stretch.
  - Care: water, sleep, reading. These can count up.
- Each finished quest gives **XP**, a **stat** (STR, FOC, VIT, WIS, SPI) and a **resource** that a villager needs for their project (Bram's bridge, Juno's bakery, Pip's reading nook, Mira's lanterns).
- **Evening:** one villager brings a choice built from facts (your streak, your movement days, your focus note). They remember your answer, and some choices change the village (a market on the bridge, or herons under it).
- **Progressive disclosure:** 3 quests at level 1, 5 at level 2, 8 from level 3.
- **Explore** (optional): your area as a pixel map (MapLibre rendered at low resolution), with up to 2 place quests a week at public parks, libraries, cafes, gyms and viewpoints. The map uncovers as you walk.
  - The server only stores the place's kind and name, never coordinates.
  - The place search sends a rounded (~1 km) area to the Overpass API.
  - The map tiles come from OpenFreeMap, with OpenStreetMap data.
- **Art:** original pixel art drawn in code (`lib/sprites.ts`), with no third-party art.

## Structure

```
app/            Next.js app router, API routes under app/api
components/     screens: Onboarding, Village, FocusTimer, Reward, Evening, Quests, People, Me, Explore
lib/db.ts       PGlite or Postgres, schema
lib/game.ts     game rules (quests, XP, streaks, villager projects, evening events)
lib/events.ts   evening events, written from world facts
lib/content.ts  stats, villagers, presets, titles
lib/sprites.ts  pixel art as code
backend/        the original NovelGeneration simulation (Python), kept for reference
```
