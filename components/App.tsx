'use client';
import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { api } from '@/lib/client';
import { Icon } from './Pix';
import Onboarding from './Onboarding';
import Village from './Village';
import Quests from './Quests';
import People from './People';
import Me from './Me';
import FocusTimer from './FocusTimer';
import Reward from './Reward';
import Evening from './Evening';

const Explore = dynamic(() => import('./Explore'), { ssr: false, loading: () => <div className="page muted">Loading the map…</div> });

export type Tab = 'village' | 'quests' | 'explore' | 'people' | 'me';
export type State = any;

export default function App() {
  const [state, setState] = useState<State | null>(null);
  const [tab, setTab] = useState<Tab>('village');
  const [focus, setFocus] = useState<any | null>(null);
  const [reward, setReward] = useState<any | null>(null);
  const [cheer, setCheer] = useState<{ who: string; at: number } | null>(null);
  const [evening, setEvening] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setState(await api('/api/state')); setError(null); } catch (e: any) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const t = p.get('tab') as Tab | null;
    if (t) setTab(t);
    if (p.get('evening')) setEvening(true);
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 2600); return () => clearTimeout(t); }, [toast]);

  const complete = async (q: any, note?: string, minutes?: number) => {
    try {
      const r = await api('/api/quests/complete', { method: 'POST', body: JSON.stringify({ id: q.id, note, minutes }) });
      if (r.counted) setToast(`${r.count} of ${r.target}. Keep going.`);
      else if (!r.already) setReward({ ...r, quest: q });
      await load();
    } catch (e: any) { setToast(e.message); }
  };

  if (error && !state) return <div className="shell"><div className="app page"><p className="h2">Lanternvale couldn't load</p><p className="muted" style={{ marginTop: 8 }}>{error}</p><button className="btn primary" style={{ marginTop: 20 }} onClick={load}>Try again</button></div></div>;
  if (!state) return <div className="shell"><div className="app" style={{ background: 'var(--ink)' }} /></div>;
  if (!state.player.onboarded) return <div className="shell"><div className="app"><Onboarding onDone={setState} /></div></div>;

  const dark = tab === 'me' || tab === 'explore';
  return (
    <div className="shell">
      <div className="app" style={{ background: dark ? 'var(--ink)' : 'var(--cream)' }}>
        {tab === 'village' && <Village state={state} cheer={cheer} onComplete={complete} onFocus={setFocus} onEvening={() => setEvening(true)} />}
        {tab === 'quests' && <Quests state={state} setState={setState} toast={setToast} />}
        {tab === 'explore' && <Explore state={state} onDone={async (msg: string) => { setToast(msg); await load(); }} />}
        {tab === 'people' && <People state={state} />}
        {tab === 'me' && <Me state={state} onReset={async () => { await api('/api/reset', { method: 'POST' }); location.href = '/'; }} />}

        <nav className={`nav ${dark ? 'dark' : ''}`} aria-label="Main">
          {([['village', 'house', 'Village'], ['quests', 'scroll', 'Quests'], ['explore', 'compass', 'Explore'], ['people', 'people', 'People'], ['me', 'star', 'Me']] as const).map(([k, ic, label]) => {
            const on = tab === k;
            const c = dark ? (on ? '#FFB38A' : '#9C8BD8') : on ? '#B84E3E' : '#7A6A8F';
            return <button key={k} aria-current={on ? 'page' : undefined} onClick={() => { setTab(k); window.scrollTo(0, 0); }}><Icon name={ic} color={c} /><span>{label}</span></button>;
          })}
        </nav>

        {focus && <FocusTimer quest={focus} onClose={() => setFocus(null)} onFinish={async (note: string, minutes: number) => { const q = focus; setFocus(null); await complete(q, note, minutes); }} />}
        {reward && <Reward r={reward} state={state} onClose={() => { if (reward.villager) setCheer({ who: reward.villager, at: Date.now() }); setReward(null); }} />}
        {evening && state.evening && <Evening state={state} onClose={() => setEvening(false)} onChosen={async (msg) => { setEvening(false); setToast(msg); await load(); }} />}
        {toast && <div className="toast fade-in" role="status">{toast}</div>}
      </div>
    </div>
  );
}
