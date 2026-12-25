'use client';
import { useState } from 'react';
import { STATS, type Kind, type Stat } from '@/lib/content';
import { api } from '@/lib/client';
import { Icon } from './Pix';

const KINDS: { k: Kind; label: string; help: string; icon: string; stat: Stat }[] = [
  { k: 'work', label: 'Work', help: 'A timed focus session on one task', icon: 'focus', stat: 'foc' },
  { k: 'body', label: 'Body', help: 'Walk, run, gym, stretch', icon: 'move', stat: 'str' },
  { k: 'care', label: 'Care', help: 'Water, sleep, reading, rest', icon: 'heart', stat: 'vit' },
];

export default function Quests({ state, setState, toast }: { state: any; setState: (s: any) => void; toast: (m: string) => void }) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<Kind | null>(null);
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState(25);
  const [target, setTarget] = useState(0);
  const [stat, setStat] = useState<Stat>('foc');
  const [busy, setBusy] = useState(false);
  const cap = state.player.questCap;
  const full = state.quests.length >= cap;

  const reset = () => { setAdding(false); setKind(null); setTitle(''); setMinutes(25); setTarget(0); };
  const save = async () => {
    if (!kind) return;
    setBusy(true);
    try {
      const s = await api('/api/quests/manage', { method: 'POST', body: JSON.stringify({ kind, title, stat, minutes: kind === 'care' ? undefined : minutes, target: kind === 'care' && target > 1 ? target : undefined, icon: KINDS.find((x) => x.k === kind)!.icon }) });
      setState(s); reset(); toast('New lantern added for today.');
    } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const remove = async (id: number, t: string) => {
    if (!confirm(`Put out the "${t}" lantern? Past progress stays.`)) return;
    try { setState(await api(`/api/quests/manage?id=${id}`, { method: 'DELETE' })); } catch (e: any) { toast(e.message); }
  };

  return (
    <div className="page">
      <h1 className="h1">Your lanterns</h1>
      <p className="muted" style={{ fontWeight: 700, marginTop: 4 }}>{state.quests.length} of {cap} lit at level {state.player.level}. Levelling up lets you keep more.</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 16 }}>
        {state.quests.map((q: any) => (
          <div key={q.id} className="card quest">
            <div className="ico"><Icon name={q.icon} color="#B84E3E" /></div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800 }}>{q.title}</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--muted)' }}>{q.kind === 'work' ? 'Work · focus timer' : q.kind === 'body' ? 'Body' : 'Care'} · {STATS[q.stat as Stat].name}</div>
            </div>
            <button aria-label={`Remove ${q.title}`} onClick={() => remove(q.id, q.title)} style={{ padding: 8 }}><Icon name="x" color="#7A6A8F" scale={2} /></button>
          </div>
        ))}
      </div>

      {!adding ? (
        <button className="btn ghost" style={{ marginTop: 18 }} disabled={full} onClick={() => setAdding(true)}><Icon name="plus" scale={2} />{full ? `Reach level ${state.player.level + 1} to add more` : 'Add a lantern'}</button>
      ) : (
        <div className="card fade-in" style={{ marginTop: 18, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="h2" style={{ fontSize: 20 }}>{kind ? 'Name it' : 'What kind of quest?'}</div>
          {!kind && KINDS.map((x) => (
            <button key={x.k} className="chip" style={{ display: 'flex', gap: 12, alignItems: 'center' }} onClick={() => { setKind(x.k); setStat(x.stat); setMinutes(x.k === 'work' ? 25 : 20); }}>
              <Icon name={x.icon} color="#B84E3E" /><span><b style={{ fontWeight: 800 }}>{x.label}</b><br /><span className="muted" style={{ fontWeight: 700, fontSize: 13 }}>{x.help}</span></span>
            </button>
          ))}
          {kind && (
            <>
              <label className="field">{kind === 'work' ? 'What is it usually for?' : 'Quest name'}
                <input autoFocus value={title} maxLength={40} placeholder={kind === 'work' ? 'Deep work' : kind === 'body' ? 'Evening run' : 'Drink 8 glasses'} onChange={(e) => setTitle(e.target.value)} />
              </label>
              {kind === 'work' && (
                <div className="field">Session length
                  <div className="seg">{[25, 50].map((m) => <button key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m} min</button>)}</div>
                </div>
              )}
              {kind === 'body' && (
                <div className="field">Minutes
                  <div className="seg">{[5, 20, 45].map((m) => <button key={m} aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m}</button>)}</div>
                </div>
              )}
              {kind === 'care' && (
                <div className="field">Count up during the day? (optional)
                  <div className="seg">{[0, 4, 8].map((m) => <button key={m} aria-pressed={target === m} onClick={() => setTarget(m)}>{m === 0 ? 'Once' : `${m} times`}</button>)}</div>
                </div>
              )}
              <div className="field">It raises
                <div className="seg" style={{ flexWrap: 'wrap' }}>{(Object.keys(STATS) as Stat[]).map((s) => <button key={s} aria-pressed={stat === s} style={{ flex: '1 0 28%' }} onClick={() => setStat(s)}>{STATS[s].code}</button>)}</div>
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button className="btn ghost" onClick={reset}>Cancel</button>
                <button className="btn primary" disabled={!title.trim() || busy} onClick={save}>Add</button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
