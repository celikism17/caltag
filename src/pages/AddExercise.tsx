import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ACTIVITY_CATEGORY_KEYS, activities, activityCategoryLabel, activitySearchText, type Activity } from '../data/exercises';
import { Sheet, TopBar, toast } from '../components/ui';
import { energy, energyUnit, fmtNum, normalize, nowISO, todayISO, uid } from '../lib/format';
import { useT } from '../lib/hooks';
import { exerciseCalories } from '../lib/nutrition';
import { currentWeightKg, put, useStore } from '../lib/store';

export default function AddExercise() {
  const t = useT();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const date = params.get('date') || todayISO();
  const profile = useStore((s) => s.profile);
  const weightKg = useStore((s) => currentWeightKg(s, date));
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<Activity | null>(null);
  const [minutes, setMinutes] = useState('30');
  const [custom, setCustom] = useState(false);
  const [cName, setCName] = useState('');
  const [cKcal, setCKcal] = useState('');

  const list = useMemo(() => {
    const all = activities();
    const nq = normalize(q);
    return nq ? all.filter((a) => normalize(a.name).includes(nq) || normalize(activitySearchText(a.id)).includes(nq)) : all;
  }, [q, profile.language]);

  const mins = Math.max(0, Number(minutes) || 0);
  const kcal = sel ? exerciseCalories(sel.met, weightKg, mins) : 0;

  const add = (name: string, activity_id: string, m: number, calories: number) => {
    const now = nowISO();
    put('exercises', { id: uid(), date, activity_id, name, minutes: m, calories, created_at: now, updated_at: now });
    toast(t('ex.added'));
    nav(`/?date=${date}`);
  };

  return (
    <>
      <TopBar back title={t('ex.title')} />
      <main className="page no-nav">
        <input className="input mb" type="search" placeholder={t('ex.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('ex.searchAria')} />
        <button className="btn soft block mb" onClick={() => setCustom(true)}>{t('ex.custom')}</button>
        {ACTIVITY_CATEGORY_KEYS.map((cat) => {
          const items = list.filter((a) => a.category === cat);
          if (!items.length) return null;
          return (
            <div key={cat}>
              <div className="section-label">{activityCategoryLabel(cat)}</div>
              <div className="card flush">
                <ul className="list">
                  {items.map((a) => (
                    <li key={a.id}>
                      <button className="list-item" onClick={() => setSel(a)}>
                        <div className="grow">
                          <div className="title">{a.name}</div>
                          <div className="sub">{t('ex.per30', { n: fmtNum(energy(exerciseCalories(a.met, weightKg, 30), profile)), unit: energyUnit(profile) })}</div>
                        </div>
                        <span className="chev">›</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </main>

      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel?.name}>
        {sel && (
          <>
            <label className="field">
              <span>{t('ex.duration')}</span>
              <input className="input" type="number" inputMode="numeric" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
            </label>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
              {[15, 30, 45, 60, 90].map((m) => <button key={m} className={'tab' + (mins === m ? ' on' : '')} onClick={() => setMinutes(String(m))}>{t('ex.minN', { n: m })}</button>)}
            </div>
            <div className="card center" style={{ boxShadow: 'none', background: 'var(--bg)' }}>
              <div className="muted small">{t('ex.burned')}</div>
              <div className="price" style={{ color: 'var(--ok)' }}>{fmtNum(energy(kcal, profile))} <span style={{ fontSize: 16 }}>{energyUnit(profile)}</span></div>
              <div className="muted small">{t('ex.metInfo', { met: fmtNum(sel.met, 1), w: fmtNum(weightKg, 1) })}</div>
            </div>
            <button className="btn block" disabled={mins <= 0} onClick={() => add(sel.name, sel.id, mins, kcal)}>{t('ex.addBtn')}</button>
          </>
        )}
      </Sheet>

      <Sheet open={custom} onClose={() => setCustom(false)} title={t('ex.customTitle')}>
        <label className="field"><span>{t('ex.name')}</span><input className="input" value={cName} onChange={(e) => setCName(e.target.value)} placeholder={t('ex.namePh')} /></label>
        <div className="grid-2">
          <label className="field"><span>{t('ex.durShort')}</span><input className="input" type="number" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
          <label className="field"><span>{t('ex.kcal')}</span><input className="input" type="number" value={cKcal} onChange={(e) => setCKcal(e.target.value)} /></label>
        </div>
        <button className="btn block" disabled={!cName.trim() || !(Number(cKcal) > 0)} onClick={() => add(cName.trim(), 'custom', mins, Math.round(Number(cKcal)))}>{t('common.add')}</button>
      </Sheet>
    </>
  );
}
