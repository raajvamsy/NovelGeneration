'use client';
import { useState } from 'react';
import { PRESETS, STATS } from '@/lib/content';
import { api } from '@/lib/client';
import { Icon, Villager } from './Pix';

const LINES = [
  'Welcome, traveller. The lanterns of this village went dark a long time ago. What should we call you?',
  'Every lantern here is lit by something you do in your real life. Pick three to start.',
  'Bram, Juno and Pip are waiting to meet you. Each lantern you light helps one of them.',
];

export default function Onboarding({ onDone }: { onDone: (s: any) => void }) {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [picks, setPicks] = useState<string[]>(['move', 'work', 'water']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const toggle = (k: string) => setPicks((p) => (p.includes(k) ? p.filter((x) => x !== k) : p.length >= 3 ? p : [...p, k]));
  const finish = async () => {
    setBusy(true); setErr('');
    try { onDone(await api('/api/onboard', { method: 'POST', body: JSON.stringify({ name, picks }) })); }
    catch (e: any) { setErr(e.message); setBusy(false); }
  };

  return (
    <div style={{ minHeight: '100dvh', background: 'linear-gradient(var(--plum) 0, var(--plum2) 260px, var(--cream) 260px)', paddingBottom: 120 }}>
      <div style={{ display: 'flex', gap: 6, padding: '20px 22px 0' }} aria-label={`Step ${step + 1} of 3`}>
        {[0, 1, 2].map((i) => <i key={i} style={{ flex: 1, height: 6, borderRadius: 3, background: i <= step ? 'var(--peach)' : 'rgba(255,255,255,.25)' }} />)}
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, padding: '14px 20px 0', height: 230 }}>
        <Villager who="mira" scale={8} className="bob" />
        <div className="card fade-in" key={step} style={{ padding: '12px 14px', marginBottom: 34, fontWeight: 700, fontSize: 16, lineHeight: 1.35 }}>
          <div className="eyebrow" style={{ color: 'var(--coral2)', marginBottom: 4 }}>Mira · Lantern keeper</div>
          {LINES[step]}
        </div>
      </div>

      <div style={{ padding: '24px 20px 0' }}>
        {step === 0 && (
          <div className="fade-in">
            <label className="field">Your name
              <input autoFocus value={name} maxLength={24} placeholder="Raaj" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && setStep(1)} />
            </label>
            <p className="muted" style={{ fontWeight: 700, fontSize: 14, marginTop: 10 }}>Villagers will call you this.</p>
          </div>
        )}

        {step === 1 && (
          <div className="fade-in">
            <div className="h1" style={{ fontSize: 26 }}>Choose 3 habits</div>
            <div className="muted" style={{ fontWeight: 700, fontSize: 15, margin: '4px 0 14px' }}>{picks.length} of 3 picked · you can change them later</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              {PRESETS.map((p) => {
                const on = picks.includes(p.key);
                return (
                  <button key={p.key} className="chip" aria-pressed={on} onClick={() => toggle(p.key)}>
                    <Icon name={p.icon} color={on ? '#B84E3E' : '#9A8AAE'} scale={2} />
                    <div style={{ fontWeight: 800, fontSize: 15, marginTop: 4 }}>{p.title}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: on ? 'var(--teal)' : '#9A8AAE' }}>+ {STATS[p.stat].name}</div>
                    {on && <span className="badge"><Icon name="check" color="#fff" scale={2} /></span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {[['bram', 'Bram', 'Builder', 'Your movement brings him stone for the bridge.'], ['juno', 'Juno', 'Baker', 'Water, sleep and rest fill her bakery.'], ['pip', 'Pip', 'Apprentice', 'Your focus and reading stock his books.']].map(([k, n, r, t]) => (
              <div key={k} className="card" style={{ display: 'flex', gap: 12, alignItems: 'center', padding: 12 }}>
                <Villager who={k} scale={3} />
                <div><div style={{ fontWeight: 800 }}>{n} <span className="muted" style={{ fontWeight: 700 }}>· {r}</span></div><div style={{ fontWeight: 600, fontSize: 14 }}>{t}</div></div>
              </div>
            ))}
            <p className="muted" style={{ fontWeight: 700, fontSize: 14 }}>Each evening one of them will bring you a choice. They remember what you pick.</p>
          </div>
        )}
        {err && <p role="alert" style={{ color: 'var(--coral2)', fontWeight: 800, marginTop: 12 }}>{err}</p>}
      </div>

      <div style={{ position: 'fixed', left: '50%', transform: 'translateX(-50%)', bottom: 24, width: 'calc(min(440px, 100%) - 40px)' }}>
        {step === 0 && <button className="btn primary" disabled={!name.trim()} onClick={() => setStep(1)}>Continue</button>}
        {step === 1 && <button className="btn primary" disabled={picks.length !== 3} onClick={() => setStep(2)}>Light my first lanterns</button>}
        {step === 2 && <button className="btn primary" disabled={busy} onClick={finish}>{busy ? 'Lighting…' : 'Enter the village'}</button>}
      </div>
    </div>
  );
}
