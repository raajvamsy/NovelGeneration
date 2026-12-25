'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon, Villager } from './Pix';

// The deep work quest: name what the session is for, pick a length, and it counts only when the timer finishes.
export default function FocusTimer({ quest, onClose, onFinish }: { quest: any; onClose: () => void; onFinish: (note: string, minutes: number) => void }) {
  const [purpose, setPurpose] = useState('');
  const [minutes, setMinutes] = useState<number>(quest.minutes && quest.minutes <= 25 ? 25 : 50);
  const [phase, setPhase] = useState<'setup' | 'running' | 'paused' | 'done'>('setup');
  const [left, setLeft] = useState(minutes * 60);
  const [autoPaused, setAutoPaused] = useState(false);
  const speed = useRef(1);
  const last = useRef(0);

  useEffect(() => { const s = Number(new URLSearchParams(location.search).get('speed')); if (s > 0) speed.current = s; }, []);
  useEffect(() => { if (phase === 'setup') setLeft(minutes * 60); }, [minutes, phase]);

  useEffect(() => {
    if (phase !== 'running') return;
    last.current = Date.now();
    const t = setInterval(() => {
      const now = Date.now();
      const dt = ((now - last.current) / 1000) * speed.current;
      last.current = now;
      setLeft((l) => {
        const n = Math.max(0, l - dt);
        if (n === 0) setPhase('done');
        return n;
      });
    }, 250);
    return () => clearInterval(t);
  }, [phase]);

  // Leaving the app pauses the session, so it only counts focused time.
  useEffect(() => {
    const onVis = () => { if (document.hidden && phase === 'running') { setPhase('paused'); setAutoPaused(true); } };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [phase]);

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(Math.floor(left % 60)).padStart(2, '0');
  const pct = 1 - left / (minutes * 60);

  return (
    <div className="overlay fade-in" style={{ background: 'var(--ink)' }} role="dialog" aria-label="Focus session">
      <div className="inner" style={{ color: 'var(--cream)', padding: '22px 20px 40px', display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div className="eyebrow" style={{ color: 'var(--lav)' }}>Focus quest</div>
          {phase !== 'done' && <button aria-label="Close" onClick={onClose}><Icon name="x" color="#9C8BD8" /></button>}
        </div>

        {phase === 'setup' && (
          <div className="fade-in" style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 18, flex: 1 }}>
            <div className="h1">What is this session for?</div>
            <label className="field" style={{ color: 'var(--lav2)' }}>One task, in a few words
              <input style={{ color: 'var(--ink)' }} autoFocus value={purpose} maxLength={80} placeholder="Write the Q1 report" onChange={(e) => setPurpose(e.target.value)} />
            </label>
            <div className="field" style={{ color: 'var(--lav2)' }}>Length
              <div className="seg" role="group">
                {[25, 50].map((m) => <button key={m} aria-pressed={minutes === m} style={{ color: 'var(--ink)' }} onClick={() => setMinutes(m)}>{m} min</button>)}
              </div>
            </div>
            <p style={{ color: 'var(--lav2)', fontWeight: 700, fontSize: 14, lineHeight: 1.4 }}>It counts when the timer finishes. Leaving the app pauses it. Put your phone face down.</p>
            <div style={{ flex: 1 }} />
            <button className="btn primary" disabled={!purpose.trim()} onClick={() => setPhase('running')}>Start <span className="n">{minutes}</span> minutes</button>
          </div>
        )}

        {(phase === 'running' || phase === 'paused') && (
          <div className="fade-in" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 22, textAlign: 'center' }}>
            <div style={{ fontWeight: 800, color: 'var(--lav2)', fontSize: 17 }}>{purpose}</div>
            <div className="n" style={{ fontSize: 84, lineHeight: 1, color: phase === 'paused' ? 'var(--lav)' : 'var(--peach)' }} aria-live="off">{mm}:{ss}</div>
            <div className="bar" style={{ width: '80%', height: 16, background: 'var(--plum)' }}><i style={{ width: `${pct * 100}%`, background: 'var(--peach)' }} /></div>
            <Villager who="pip" scale={5} className={phase === 'running' ? 'bob' : ''} />
            <div style={{ color: 'var(--lav2)', fontWeight: 700, fontSize: 14 }}>{phase === 'paused' ? (autoPaused ? 'Paused while you were away.' : 'Paused.') : 'Pip is reading quietly beside you.'}</div>
            <div style={{ display: 'flex', gap: 12, width: '100%' }}>
              <button className="btn ghost" style={{ color: 'var(--ink)' }} onClick={() => { setAutoPaused(false); setPhase(phase === 'running' ? 'paused' : 'running'); }}>
                <Icon name={phase === 'running' ? 'pause' : 'play'} color="#2B1E3F" scale={2} />{phase === 'running' ? 'Pause' : 'Resume'}
              </button>
              <button className="btn ghost" style={{ color: 'var(--ink)' }} onClick={onClose}>Stop</button>
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--lav)', fontWeight: 700 }}>Stopping early doesn't light the lantern.</div>
          </div>
        )}

        {phase === 'done' && (
          <div className="pop" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 18, textAlign: 'center' }}>
            <Icon name="flame" color="#FFB38A" accent="#FFD9B8" scale={8} />
            <div className="h1"><span className="n">{minutes}</span> focused minutes</div>
            <div style={{ color: 'var(--lav2)', fontWeight: 700 }}>on "{purpose}"</div>
            <div style={{ flex: 1 }} />
            <button className="btn primary" onClick={() => onFinish(purpose.trim(), minutes)}>Light the lantern</button>
          </div>
        )}
      </div>
    </div>
  );
}
