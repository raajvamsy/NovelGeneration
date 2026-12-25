'use client';
import { STATS, nextTitle, type Stat } from '@/lib/content';
import { Icon, Villager } from './Pix';

export default function Me({ state, onReset }: { state: any; onReset: () => void }) {
  const p = state.player;
  const nt = nextTitle(p.level);
  const max = Math.max(20, ...Object.values(p.stats as Record<string, number>));
  const dow = (d: string) => 'SMTWTFS'[new Date(d + 'T12:00:00').getDay()];
  return (
    <div className="page" style={{ color: 'var(--cream)' }}>
      <div className="eyebrow" style={{ color: 'var(--lav)', letterSpacing: 2 }}>Status</div>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center', marginTop: 10 }}>
        <div style={{ background: 'var(--plum)', border: '3px solid var(--lav)', borderRadius: 16, padding: 8 }}><Villager who="you" scale={5} /></div>
        <div>
          <div className="px" style={{ fontSize: 44, fontWeight: 700, lineHeight: 1 }}>Lv <span className="n">{p.level}</span></div>
          <div style={{ fontWeight: 800, color: 'var(--peach)', marginTop: 4 }}>{p.title}</div>
          {nt && <div style={{ fontWeight: 700, color: 'var(--lav2)', fontSize: 13, marginTop: 2 }}>Next title at Lv {nt[0]}: {nt[1]}</div>}
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13, color: 'var(--lav2)' }}><span>{p.name}</span><span>{p.xp} / {p.xpNeeded} XP</span></div>
        <div className="bar" style={{ marginTop: 6, background: 'var(--ink)', borderColor: 'var(--plum2)' }}><i style={{ width: `${(p.xp / p.xpNeeded) * 100}%`, background: 'var(--coral)' }} /></div>
      </div>

      <div style={{ marginTop: 20, background: 'var(--plum)', border: '3px solid var(--plum2)', borderRadius: 16, padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {(Object.keys(STATS) as Stat[]).map((k) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 12 }} title={STATS[k].name}>
            <span style={{ width: 42, fontWeight: 800, color: STATS[k].color, fontSize: 15, letterSpacing: 0.5 }}>{STATS[k].code}</span>
            <div style={{ flex: 1, height: 12, borderRadius: 6, background: 'var(--ink)', overflow: 'hidden' }}><i style={{ display: 'block', height: '100%', width: `${(p.stats[k] / max) * 100}%`, background: STATS[k].color }} /></div>
            <span style={{ width: 28, textAlign: 'right', fontWeight: 800, fontSize: 17 }}>{p.stats[k]}</span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24 }}>
        <div className="h2" style={{ fontSize: 20 }}>Lantern streak</div>
        <div style={{ fontWeight: 800, color: 'var(--peach)' }}>{state.streak} day{state.streak === 1 ? '' : 's'}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 8, marginTop: 12 }}>
        {state.last14.slice(7).map((d: any) => <div key={'h' + d.day} style={{ textAlign: 'center', fontSize: 12, fontWeight: 800, color: 'var(--lav)' }}>{dow(d.day)}</div>)}
        {state.last14.map((d: any) => (
          <div key={d.day} title={d.day} style={{ height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: d.lit ? 'var(--plum2)' : 'var(--plum)', border: `2px solid ${d.day === state.day ? 'var(--peach)' : 'var(--plum2)'}` }}>
            {d.lit && <Icon name="flame" color="#FFB38A" accent="#FFD9B8" scale={2} />}
          </div>
        ))}
      </div>
      <p style={{ color: 'var(--lav2)', fontWeight: 700, fontSize: 13, marginTop: 8 }}>One quiet day a week keeps your streak.</p>

      <div style={{ marginTop: 20, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        {[['coin', p.coins, 'coins'], ['heart', state.choicesMade, 'choices'], ['pin', p.resources.glass, 'lantern glass']].map(([ic, n, l]) => (
          <div key={String(l)} style={{ background: 'var(--plum)', borderRadius: 14, padding: 12, textAlign: 'center' }}>
            <Icon name={String(ic)} color="#FFB38A" accent="#2B1E3F" />
            <div style={{ fontSize: 22, fontWeight: 800 }}>{n}</div>
            <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--lav2)' }}>{l}</div>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 20, background: 'var(--plum)', borderRadius: 14, padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="px" style={{ background: 'var(--coral)', borderRadius: 8, padding: '2px 8px', fontWeight: 700 }}>Plus</span>
          <span style={{ fontWeight: 800 }}>More villagers, seasons and voices</span>
        </div>
        <p style={{ color: 'var(--lav2)', fontWeight: 700, fontSize: 13, marginTop: 6 }}>Coming soon, about Rs 149 or $4.99 a month. Everything here stays free.</p>
      </div>

      <button className="linkbtn" style={{ color: 'var(--lav)', marginTop: 24, fontSize: 13 }} onClick={() => confirm('Start over? This clears your village on this device.') && onReset()}>Start over</button>
    </div>
  );
}
