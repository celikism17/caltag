import { useEffect, useMemo, useState } from 'react';
import { Empty, Ring, TopBar, toast } from '../components/ui';
import { fmtDateTime, fmtDuration, fmtNum, nowISO, uid } from '../lib/format';
import { useT } from '../lib/hooks';
import type { TKey } from '../i18n';
import { put, remove, useStore } from '../lib/store';

const PLANS: { h: number; label: string | null; d: TKey }[] = [
  { h: 12, label: '12:12', d: 'fs.p.beginner' },
  { h: 14, label: '14:10', d: 'fs.p.easy' },
  { h: 16, label: '16:8', d: 'fs.p.popular' },
  { h: 18, label: '18:6', d: 'fs.p.advanced' },
  { h: 20, label: '20:4', d: 'fs.p.warrior' },
  { h: 24, label: null, d: 'fs.p.full' },
];

export default function Fasting() {
  const t = useT();
  const fasts = useStore((s) => s.fasts);
  const [target, setTarget] = useState(16);
  const [now, setNow] = useState(Date.now());
  const active = useMemo(() => Object.values(fasts).find((f) => !f.end), [fasts]);
  const history = useMemo(() => Object.values(fasts).filter((f) => f.end).sort((a, b) => b.start.localeCompare(a.start)), [fasts]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);

  const elapsed = active ? now - new Date(active.start).getTime() : 0;
  const goalMs = (active?.target_hours ?? target) * 3600000;
  const done = elapsed >= goalMs;

  return (
    <>
      <TopBar back title={t('fs.title')} />
      <main className="page no-nav">
        <div className="card center">
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Ring value={elapsed} max={goalMs} size={220} stroke={16} color={done ? 'var(--ok)' : 'var(--brand)'}>
              <div>
                <div className="small">{active ? (done ? t('fs.reached') : t('fs.elapsed')) : t('fs.ready')}</div>
                <div className="timer">{fmtDuration(elapsed)}</div>
                <div className="small">{t('fs.goalH', { h: active?.target_hours ?? target })}</div>
              </div>
            </Ring>
          </div>
          {active ? (
            <>
              <p className="muted small">{t('fs.started', { d: fmtDateTime(new Date(active.start)) })}<br />{t('fs.endGoal', { d: fmtDateTime(new Date(new Date(active.start).getTime() + goalMs)) })}</p>
              <div className="btn-row">
                <button className="btn" onClick={() => { put('fasts', { ...active, end: nowISO() }); toast(t('fs.ended')); }}>{t('fs.end')}</button>
                <button className="btn ghost" style={{ flex: 'none' }} onClick={() => { if (confirm(t('fs.cancelConfirm'))) remove('fasts', active.id); }}>{t('common.cancel')}</button>
              </div>
            </>
          ) : (
            <>
              <div className="grid-3 mt mb">
                {PLANS.map((p) => (
                  <button key={p.h} className={'choice' + (target === p.h ? ' on' : '')} style={{ display: 'block', margin: 0, textAlign: 'center' }} onClick={() => setTarget(p.h)}>
                    <div className="t">{p.label ?? t('fs.p.24')}</div><div className="d">{t(p.d)}</div>
                  </button>
                ))}
              </div>
              <button className="btn block" onClick={() => put('fasts', { id: uid(), start: nowISO(), target_hours: target, updated_at: nowISO() })}>{t('fs.start')}</button>
            </>
          )}
        </div>
        <div className="section-label">{t('fs.history')}</div>
        <div className="card flush">
          {history.length === 0 ? <Empty icon="⏱️">{t('fs.empty')}</Empty> : (
            <ul className="list">
              {history.map((f) => {
                const hrs = (new Date(f.end!).getTime() - new Date(f.start).getTime()) / 3600000;
                return (
                  <li key={f.id} className="list-item" style={{ cursor: 'default' }}>
                    <div className="grow">
                      <div className="title">{t('fs.hoursN', { n: fmtNum(hrs, 1) })}</div>
                      <div className="sub">{fmtDateTime(new Date(f.start))} · {t('fs.goalShort', { h: f.target_hours })}</div>
                    </div>
                    <span className={'pill ' + (hrs >= f.target_hours ? 'ok' : '')}>{hrs >= f.target_hours ? t('fs.success') : t('fs.early')}</span>
                    <button className="icon-btn" aria-label={t('fs.deleteAria')} onClick={() => remove('fasts', f.id)}>🗑️</button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}
