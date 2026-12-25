'use client';
import { useState } from 'react';
import { VILLAGERS } from '@/lib/content';
import { api } from '@/lib/client';
import { Icon, Scene, Villager } from './Pix';
import { sceneOpts } from './Village';

export default function Evening({ state, onClose, onChosen }: { state: any; onClose: () => void; onChosen: (msg: string) => void }) {
  const ev = state.evening;
  const v = VILLAGERS[ev.villager as keyof typeof VILLAGERS];
  const [busy, setBusy] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const dayNo = state.last14.filter((d: any) => d.lit).length;

  const pick = async (i: number) => {
    setBusy(i); setErr('');
    try {
      const r = await api('/api/evening', { method: 'POST', body: JSON.stringify({ index: i }) });
      onChosen(r.already ? 'You already chose tonight.' : `${v.name} will remember that ${r.memory}.`);
    } catch (e: any) { setErr(e.message); setBusy(null); }
  };

  return (
    <div className="overlay fade-in" role="dialog" aria-label={`Evening with ${v.name}`}>
      <div className="inner" style={{ minHeight: '100dvh', background: 'var(--ink)' }}>
        <div style={{ position: 'absolute', inset: '0 0 auto 0', height: 520, background: 'linear-gradient(var(--ink), var(--plum2) 60%, var(--plum))' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: 290, height: 230 }}><Scene opts={{ ...sceneOpts(state), people: [] }} h={60} /></div>
        {Array.from({ length: 22 }, (_, i) => <i key={i} aria-hidden style={{ position: 'absolute', left: `${(i * 61) % 98}%`, top: (i * 29) % 190 + 100, width: 3, height: 3, background: '#C9BEF0', opacity: 0.3 + (i % 4) * 0.18 }} />)}
        <div style={{ position: 'relative', padding: '18px 16px 30px', display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button aria-label="Later" onClick={onClose}><Icon name="x" color="#9C8BD8" /></button></div>
          <div className="eyebrow" style={{ color: 'var(--lav2)', textAlign: 'center' }}>Evening · day <span className="n">{Math.max(1, dayNo)}</span></div>
          <div className="h1" style={{ color: 'var(--cream)', textAlign: 'center', marginTop: 2 }}>{v.name} comes by</div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 18 }}><Villager who={ev.villager} scale={13} className="bob" /></div>
          <div className="card" style={{ position: 'relative', marginTop: 26 }}>
            <div className="px" style={{ position: 'absolute', top: -18, left: 16, background: 'var(--coral)', color: '#fff', border: '3px solid var(--ink)', borderRadius: 10, padding: '2px 10px' }}>{v.name} · {v.role}</div>
            <p style={{ padding: '22px 16px 16px', fontWeight: 700, fontSize: 16, lineHeight: 1.45 }}>{ev.line}</p>
          </div>
          <div style={{ flex: 1, minHeight: 16 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {ev.options.map((o: any, i: number) => (
              <button key={i} className="btn ghost" disabled={busy !== null} style={{ justifyContent: 'space-between', minHeight: 62, gap: 12 }} onClick={() => pick(i)}>
                <span style={{ textAlign: 'left' }}>{busy === i ? 'Telling them…' : o.label}</span>
                <span style={{ fontFamily: 'var(--body)', fontSize: 13, fontWeight: 800, color: 'var(--teal)', whiteSpace: 'nowrap' }}>{o.hint}</span>
              </button>
            ))}
            {err && <p role="alert" style={{ color: 'var(--peach)', fontWeight: 800 }}>{err}</p>}
            <div style={{ textAlign: 'center', color: 'var(--lav2)', fontWeight: 700, fontSize: 13 }}>{v.name} will remember what you choose.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
