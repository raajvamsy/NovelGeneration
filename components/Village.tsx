'use client';
import { STATS, VILLAGERS } from '@/lib/content';
import { Icon, Scene, Villager } from './Pix';
import Strollers from './Strollers';

export function sceneOpts(state: any) {
  const bram = state.villagers.find((v: any) => v.key === 'bram');
  const built = bram && bram.finished.length > 0;
  const total = state.quests.length || 1;
  const done = state.quests.filter((q: any) => q.done).length;
  return {
    lit: Math.round((done / total) * 4),
    bridge: !built ? 'broken' : state.flags.bridge === 'market' ? 'market' : state.flags.bridge === 'herons' ? 'herons' : 'built',
  } as const;
}

export default function Village({ state, onComplete, onFocus, onEvening, cheer }: any) {
  const p = state.player;
  const done = state.quests.filter((q: any) => q.done).length;
  const allDone = state.quests.length > 0 && done === state.quests.length;
  const ev = state.evening;
  const evReady = ev && ev.chosen === null && (new Date().getHours() >= 17 || allDone);
  const latest = state.villagers.flatMap((v: any) => v.memories.slice(0, 1).map((m: any) => ({ v, m }))).sort((a: any, b: any) => (a.m.day < b.m.day ? 1 : -1))[0];

  return (
    <div>
      <div style={{ position: 'relative', background: 'linear-gradient(var(--ink), var(--plum2))', paddingBottom: 0 }}>
        {Array.from({ length: 16 }, (_, i) => <i key={i} aria-hidden style={{ position: 'absolute', left: `${(i * 67) % 96}%`, top: (i * 23) % 120 + 70, width: 3, height: 3, background: '#C9BEF0', opacity: 0.55 }} />)}
        <div style={{ padding: '14px 14px 10px', position: 'relative', zIndex: 2 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'rgba(43,30,63,.85)', border: '3px solid var(--ink)', borderRadius: 16, padding: '8px 12px', color: 'var(--cream)' }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--coral)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--peach)' }}>
              <span className="n" style={{ fontSize: 20 }}>{p.level}</span>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 14, gap: 8 }}>
                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name} · {p.title}</span>
                <span style={{ color: 'var(--lav2)', whiteSpace: 'nowrap' }}>{p.xp} / {p.xpNeeded} XP</span>
              </div>
              <div className="bar" style={{ marginTop: 6, background: 'var(--plum2)' }}><i style={{ width: `${(p.xp / p.xpNeeded) * 100}%`, background: 'var(--teal4)' }} /></div>
            </div>
            <div title="Lantern streak" style={{ display: 'flex', alignItems: 'center', gap: 4, fontFamily: 'var(--pix)', fontWeight: 600, fontSize: 18 }}>
              <Icon name="flame" color="#FFB38A" accent="#FFD9B8" /><span className="n">{state.streak}</span>
            </div>
          </div>
        </div>
        <div style={{ height: 'min(82vw, 330px)', position: 'relative' }}>
          <Scene opts={{ ...sceneOpts(state), people: [] }} />
          <Strollers who={['juno', 'mira', 'you', 'bram', 'pip']} cheer={cheer} />
          {latest && (
            <div className="card fade-in" style={{ position: 'absolute', top: 18, right: 12, zIndex: 1000, padding: '8px 10px', fontSize: 13, fontWeight: 800, maxWidth: 190, lineHeight: 1.3 }}>
              {VILLAGERS[latest.v.key as keyof typeof VILLAGERS].name} remembers {latest.m.text}.
            </div>
          )}
        </div>
      </div>

      <div className="sheet">
        {ev && ev.chosen === null && (
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 12, marginBottom: 16, background: 'var(--plum)', color: 'var(--cream)', borderColor: 'var(--ink)' }}>
            <Villager who={ev.villager} scale={3} />
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800 }}>{VILLAGERS[ev.villager as keyof typeof VILLAGERS].name} has a question for you</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--lav2)' }}>{evReady ? 'It\'s evening. They\'re waiting by the well.' : 'Tonight after 5 pm, or once all lanterns are lit.'}</div>
            </div>
            {evReady ? <button className="btn primary small" onClick={onEvening}>Listen</button> : <button className="linkbtn" style={{ color: 'var(--peach)', fontSize: 13 }} onClick={onEvening}>Open now</button>}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h1 className="h2" style={{ fontSize: 24 }}>Today</h1>
          <div style={{ fontWeight: 800, color: 'var(--teal)', fontSize: 15 }}>{allDone ? 'All lanterns lit' : `${done} of ${state.quests.length} lanterns lit`}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 12 }}>
          {state.quests.map((q: any) => (
            <div key={q.id} className={`card quest ${q.done ? 'done' : ''}`}>
              <div className="ico" style={{ background: q.done ? 'var(--cream2)' : 'var(--wall)' }}><Icon name={q.icon} color={q.done ? '#8F7F70' : '#B84E3E'} /></div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: 16, textDecoration: q.done ? 'line-through' : undefined }}>{q.title}</div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>
                  {q.kind === 'work' ? `${q.minutes} min focus` : q.target ? `${q.count} / ${q.target}` : q.minutes ? `${q.minutes} min` : 'once today'} · <span style={{ color: 'var(--teal)' }}>{STATS[q.stat as keyof typeof STATS].code} +{q.xp} XP</span>
                </div>
              </div>
              {q.done ? <span className="tick on" aria-label="Done"><Icon name="check" color="#fff" scale={2} /></span>
                : q.kind === 'work' ? <button className="btn primary small" onClick={() => onFocus(q)}>Start</button>
                : q.target ? <button className="btn ghost small" aria-label={`Add one to ${q.title}`} onClick={() => onComplete(q)}>+1</button>
                : <button className="tick" aria-label={`Mark ${q.title} done`} onClick={() => onComplete(q)} />}
            </div>
          ))}
          {state.quests.length === 0 && <p className="muted" style={{ fontWeight: 700 }}>No lanterns yet. Add a quest in the Quests tab.</p>}
        </div>
        {allDone && <p style={{ marginTop: 16, fontWeight: 700, color: 'var(--muted)', textAlign: 'center' }}>Every lantern is lit. The village sleeps well tonight.</p>}
      </div>
    </div>
  );
}
