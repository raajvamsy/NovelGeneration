'use client';
import { STATS } from '@/lib/content';
import { Icon, Scene, Villager } from './Pix';
import { sceneOpts } from './Village';

const COLORS = ['#FFB38A', '#9C8BD8', '#8CC7C4', '#E8735A', '#F7EBDD'];

export default function Reward({ r, state, onClose }: { r: any; state: any; onClose: () => void }) {
  const st = STATS[r.stat as keyof typeof STATS];
  return (
    <div className="overlay fade-in" role="dialog" aria-label="Quest complete">
      <div className="inner" style={{ minHeight: '100dvh' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(var(--ink), var(--plum2) 30%, var(--teal) 30%)' }} />
        <div style={{ position: 'absolute', left: 0, right: 0, top: '28%', height: 300 }}><Scene opts={{ ...sceneOpts(state), people: [] }} /></div>
        <div style={{ position: 'absolute', inset: 0, background: 'rgba(43,30,63,.74)' }} />
        <div className="confetti" aria-hidden>
          {Array.from({ length: 36 }, (_, i) => <i key={i} style={{ position: 'absolute', left: `${(i * 53) % 100}%`, top: -20, width: i % 3 ? 8 : 12, height: i % 3 ? 8 : 12, background: COLORS[i % 5], animation: `fall ${2.2 + (i % 5) * 0.4}s ${(i % 7) * 0.15}s linear both` }} />)}
        </div>
        <div style={{ position: 'relative', padding: '90px 20px 30px', display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
          <div className="card pop">
            <div style={{ background: 'var(--plum2)', borderBottom: '3px solid var(--ink)', borderRadius: '12px 12px 0 0', padding: 16, textAlign: 'center', color: 'var(--cream)' }}>
              <Icon name="flame" color="#FFB38A" accent="#FFD9B8" scale={6} />
              <div className="eyebrow" style={{ color: 'var(--lav2)', marginTop: 8 }}>Lantern lit · {r.quest.title}</div>
              <div className="px" style={{ fontSize: 56, fontWeight: 700, lineHeight: 1, marginTop: 4, color: 'var(--peach)' }}><span className="n">+{r.xp}</span> XP</div>
            </div>
            <div style={{ padding: '18px 18px 20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}><span>{st.name}</span><span className="n">{r.statFrom} → {r.statTo}</span></div>
              <div className="bar" style={{ margin: '8px 0 16px', height: 14 }}><i style={{ width: `${Math.min(100, r.statTo * 5)}%`, background: st.color }} /></div>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center', background: 'var(--wall)', borderRadius: 12, padding: '10px 12px' }}>
                <Villager who={r.villager} scale={3} anim="cheer" />
                <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.35 }}>{r.villagerLine}</div>
              </div>
              {r.leveled ? (
                <div className="pop" style={{ marginTop: 16, textAlign: 'center', background: 'var(--coral)', color: '#fff', borderRadius: 12, padding: 12, border: '3px solid var(--ink)' }}>
                  <div className="px" style={{ fontSize: 24, fontWeight: 700 }}>Level <span className="n">{r.level}</span>!</div>
                  <div style={{ fontWeight: 800 }}>New title: {r.title}</div>
                </div>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 14, color: 'var(--muted)', marginTop: 16 }}><span>Level {r.level}</span><span>{r.levelXp} / {r.levelNeeded} XP</span></div>
                  <div className="bar" style={{ marginTop: 6 }}><i style={{ width: `${(r.levelXp / r.levelNeeded) * 100}%`, background: 'var(--coral)' }} /></div>
                </>
              )}
            </div>
          </div>
          <div style={{ flex: 1, minHeight: 24 }} />
          <button className="btn primary" autoFocus onClick={onClose}>Back to the village</button>
        </div>
      </div>
    </div>
  );
}
