'use client';
import { useState } from 'react';
import { Icon, Villager } from './Pix';
import { SHEETS, SpriteSheet } from './SpriteSheet';

function Portrait({ who }: { who: string }) {
  const [anim, setAnim] = useState('idle');
  const [n, setN] = useState(0);
  if (!SHEETS[who]) return <Villager who={who} scale={4} />;
  return <SpriteSheet key={n} who={who} anim={anim} scale={0.75} onTap={() => { setAnim('cheer'); setN(n + 1); }} />;
}

export default function People({ state }: { state: any }) {
  return (
    <div className="page">
      <h1 className="h1">Villagers</h1>
      <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>They remember what you do and what you choose.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 16 }}>
        {state.villagers.map((v: any) => (
          <section key={v.key} className="card" style={{ padding: 14 }} aria-label={v.name}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div style={{ background: 'var(--wall)', borderRadius: 12, padding: 6 }}><Portrait who={v.key} /></div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: 18 }}>{v.name} <span className="muted" style={{ fontWeight: 700, fontSize: 14 }}>· {v.role}</span></div>
                <div style={{ display: 'flex', gap: 3, marginTop: 4 }} aria-label={`Friendship ${Math.min(5, v.affinity)} of 5`}>
                  {Array.from({ length: 5 }, (_, i) => <Icon key={i} name="heart" color={i < v.affinity ? '#E8735A' : '#D8C9B6'} scale={2} />)}
                </div>
              </div>
            </div>
            <p style={{ fontWeight: 600, fontSize: 14, marginTop: 10 }}>{v.blurb}</p>
            {v.project ? (
              <div style={{ marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 14 }}><span>{v.project.name}</span><span className="muted">{v.project.progress} / {v.project.goal}</span></div>
                <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${(v.project.progress / v.project.goal) * 100}%` }} /></div>
              </div>
            ) : <p style={{ marginTop: 12, fontWeight: 800, color: 'var(--teal)' }}>Every project finished. More soon.</p>}
            {v.memories.length > 0 && (
              <div style={{ marginTop: 12, background: 'var(--wall)', borderRadius: 12, padding: '10px 12px' }}>
                <div className="eyebrow" style={{ color: 'var(--coral2)', fontSize: 12 }}>{v.name} remembers</div>
                <ul style={{ listStyle: 'none', marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {v.memories.slice(0, 3).map((m: any, i: number) => <li key={i} style={{ fontWeight: 700, fontSize: 14 }}>· {m.text[0].toUpperCase() + m.text.slice(1)}</li>)}
                </ul>
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
