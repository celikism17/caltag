import { useMemo, useState } from 'react';
import type { Activity, Goal, Profile, Sex } from '../types';
import { ACTIVITY_KEYS, GOAL_KEYS, activityDesc, activityLabel, ageFromBirthDate, bmi, bmiCategory, goalLabel, macroGoals, recommendedCalories } from '../lib/nutrition';
import { cmToFtIn, fmtNum, ftInToCm, todayISO, weightIn, weightOut } from '../lib/format';
import { useT } from '../lib/hooks';
import { getState, setWeight, updateProfile, useStore } from '../lib/store';
import { Seg } from '../components/ui';
import { LanguagePicker } from '../components/LanguagePicker';
import { PRICE_LABEL, TRIAL_DAYS } from '../lib/subscription';

const STEPS = 7;

export default function Onboarding() {
  const t = useT();
  const initial = useStore((s) => s.profile);
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>({ ...initial });
  const [weight, setW] = useState<number | ''>(initial.start_weight_kg);
  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const u = p.units;

  const kcal = useMemo(() => recommendedCalories(p, Number(weight) || p.start_weight_kg), [p, weight]);
  const age = ageFromBirthDate(p.birth_date);
  const valid = [
    true,
    true,
    !!p.sex && age >= 13 && age <= 100,
    p.height_cm >= 100 && p.height_cm <= 250 && Number(weight) >= 30 && Number(weight) <= 350,
    p.goal === 'maintain' || (p.goal_weight_kg >= 30 && p.goal_weight_kg <= 350),
    true,
    true,
  ][step];

  const finish = () => {
    const w = Number(weight);
    // If the goal weight contradicts the goal direction, fall back to maintaining
    let goal: Goal = p.goal;
    if (goal === 'lose' && p.goal_weight_kg >= w) goal = 'maintain';
    if (goal === 'gain' && p.goal_weight_kg <= w) goal = 'maintain';
    updateProfile({ ...p, language: getState().profile.language, goal, start_weight_kg: w, goal_weight_kg: goal === 'maintain' ? w : p.goal_weight_kg, onboarded: true });
    if (!getState().weights[todayISO()]) setWeight(todayISO(), w);
  };

  const next = () => (step < STEPS - 1 ? setStep(step + 1) : finish());
  const ftin = cmToFtIn(p.height_cm);
  const months = Math.round(TRIAL_DAYS / 30);

  return (
    <div className="onb">
      <div className="steps" aria-hidden>
        {Array.from({ length: STEPS }).map((_, i) => <div key={i} className={i <= step ? 'on' : ''} />)}
      </div>

      {step === 0 && (
        <>
          <div className="row between" style={{ marginBottom: 12 }}>
            <div className="logo" style={{ fontSize: 40 }}>Cal<span>tag</span></div>
            <LanguagePicker compact />
          </div>
          <h1>{t('onb.welcomeTitle')}</h1>
          <p className="lead">{t('onb.welcomeLead')}</p>
          <div className="card">
            <ul className="check-list">
              <li>{t('onb.feat1')}</li>
              <li>{t('onb.feat2')}</li>
              <li>{t('onb.feat3')}</li>
              <li>{t('onb.feat4')}</li>
            </ul>
          </div>
          <div className="banner">{t('onb.trialBanner', { months, price: PRICE_LABEL, period: t('pr.period') })}</div>
          <label className="field">
            <span>{t('onb.yourName')}</span>
            <input className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} placeholder={t('onb.namePh')} />
          </label>
        </>
      )}

      {step === 1 && (
        <>
          <h1>{t('onb.goalTitle')}</h1>
          <p className="lead">{t('onb.goalLead')}</p>
          {GOAL_KEYS.map((g) => (
            <button key={g} className={'choice' + (p.goal === g ? ' on' : '')} onClick={() => set({ goal: g })}>
              <span style={{ fontSize: 26 }}>{g === 'lose' ? '📉' : g === 'maintain' ? '⚖️' : '📈'}</span>
              <span><div className="t">{goalLabel(g)}</div></span>
            </button>
          ))}
        </>
      )}

      {step === 2 && (
        <>
          <h1>{t('onb.aboutTitle')}</h1>
          <p className="lead">{t('onb.aboutLead')}</p>
          <div className="field">
            <span>{t('onb.sex')}</span>
            <Seg<Sex> value={p.sex} onChange={(sex) => set({ sex })} options={[{ value: 'female', label: t('onb.female') }, { value: 'male', label: t('onb.male') }]} />
          </div>
          <label className="field">
            <span>{t('onb.birthDate', { age })}</span>
            <input className="input" type="date" value={p.birth_date} max={todayISO()} onChange={(e) => set({ birth_date: e.target.value })} />
          </label>
          {(age < 13 || age > 100) && <div className="banner warn">{t('onb.ageWarn')}</div>}
        </>
      )}

      {step === 3 && (
        <>
          <h1>{t('onb.bodyTitle')}</h1>
          <p className="lead">{t('onb.bodyLead')}</p>
          <div className="grid-2 mb">
            <Seg value={u.weight} onChange={(w) => set({ units: { ...u, weight: w } })} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
            <Seg value={u.height} onChange={(height) => set({ units: { ...u, height } })} options={[{ value: 'cm', label: 'cm' }, { value: 'ft', label: 'ft/in' }]} />
          </div>
          <div className="field">
            <span>{t('onb.height')}</span>
            {u.height === 'cm' ? (
              <div className="input-group">
                <input className="input" type="number" inputMode="numeric" aria-label={t('onb.heightCm')} value={p.height_cm} onChange={(e) => set({ height_cm: Number(e.target.value) })} />
                <span className="suffix">cm</span>
              </div>
            ) : (
              <div className="input-group">
                <input className="input" type="number" aria-label={t('onb.heightFt')} value={ftin.ft} onChange={(e) => set({ height_cm: ftInToCm(Number(e.target.value), ftin.inch) })} />
                <span className="suffix">ft</span>
                <input className="input" type="number" aria-label={t('onb.heightIn')} value={ftin.inch} onChange={(e) => set({ height_cm: ftInToCm(ftin.ft, Number(e.target.value)) })} />
                <span className="suffix">in</span>
              </div>
            )}
          </div>
          <label className="field">
            <span>{t('onb.currentWeight')}</span>
            <div className="input-group">
              <input
                className="input" type="number" inputMode="decimal" step="0.1" aria-label={t('onb.currentWeight')}
                value={weight === '' ? '' : weightOut(weight, p)}
                onChange={(e) => setW(e.target.value === '' ? '' : weightIn(Number(e.target.value), p))}
              />
              <span className="suffix">{u.weight}</span>
            </div>
          </label>
          {Number(weight) > 0 && p.height_cm > 0 && (
            <p className="muted small">{t('onb.bmiInfo', { bmi: fmtNum(bmi(Number(weight), p.height_cm), 1), cat: bmiCategory(bmi(Number(weight), p.height_cm)) })}</p>
          )}
        </>
      )}

      {step === 4 && (
        <>
          <h1>{p.goal === 'maintain' ? t('onb.rateTitleMaintain') : t('onb.rateTitle')}</h1>
          <p className="lead">{t('onb.rateLead')}</p>
          {p.goal !== 'maintain' && (
            <>
              <label className="field">
                <span>{t('onb.goalWeight')}</span>
                <div className="input-group">
                  <input
                    className="input" type="number" inputMode="decimal" step="0.1" aria-label={t('onb.goalWeight')}
                    value={weightOut(p.goal_weight_kg, p)} onChange={(e) => set({ goal_weight_kg: weightIn(Number(e.target.value), p) })}
                  />
                  <span className="suffix">{u.weight}</span>
                </div>
              </label>
              <div className="field">
                <span>{t('onb.weeklyGoal')}</span>
                {[0.25, 0.5, 0.75, 1].map((r) => (
                  <button key={r} className={'choice' + (p.weekly_rate_kg === r ? ' on' : '')} onClick={() => set({ weekly_rate_kg: r })}>
                    <span className="t">{t('onb.perWeek', { n: fmtNum(weightOut(r, p), 2), unit: u.weight })}</span>
                    <span className="d" style={{ marginLeft: 'auto' }}>{r <= 0.5 ? t('onb.recommended') : r === 0.75 ? t('onb.fast') : t('onb.veryFast')}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {p.goal === 'maintain' && <div className="card">{t('onb.maintainInfo')}</div>}
        </>
      )}

      {step === 5 && (
        <>
          <h1>{t('onb.activityTitle')}</h1>
          <p className="lead">{t('onb.activityLead')}</p>
          {ACTIVITY_KEYS.map((a: Activity) => (
            <button key={a} className={'choice' + (p.activity === a ? ' on' : '')} onClick={() => set({ activity: a })}>
              <span>
                <div className="t">{activityLabel(a)}</div>
                <div className="d">{activityDesc(a)}</div>
              </span>
            </button>
          ))}
        </>
      )}

      {step === 6 && (
        <>
          <h1>{t('onb.readyTitle', { name: p.name ? `, ${p.name}` : '' })}</h1>
          <p className="lead">{t('onb.readyLead')}</p>
          <div className="card center">
            <div className="muted small">{t('onb.dailyCal')}</div>
            <div className="price" style={{ color: 'var(--brand)' }}>{fmtNum(kcal)} <span style={{ fontSize: 18 }}>kcal</span></div>
            <div className="grid-3 mt">
              {(() => {
                const m = macroGoals(kcal, p.macro_pct);
                return (
                  <>
                    <div><div className="muted small">{t('common.carbs')}</div><b>{m.carbs} g</b></div>
                    <div><div className="muted small">{t('common.protein')}</div><b>{m.protein} g</b></div>
                    <div><div className="muted small">{t('common.fat')}</div><b>{m.fat} g</b></div>
                  </>
                );
              })()}
            </div>
          </div>
          {p.goal !== 'maintain' && Number(weight) > 0 && (
            <p className="muted small center">
              {t('onb.weeksToGoal', { n: Math.max(1, Math.ceil(Math.abs(Number(weight) - p.goal_weight_kg) / (p.weekly_rate_kg || 0.5))) })}
            </p>
          )}
          <p className="muted small center">{t('onb.changeLater')}</p>
        </>
      )}

      <div className="spacer" />
      <div className="btn-row mt">
        {step > 0 && <button className="btn ghost" onClick={() => setStep(step - 1)}>{t('common.back')}</button>}
        <button className="btn" disabled={!valid} onClick={next}>{step === STEPS - 1 ? t('onb.start') : t('common.continue')}</button>
      </div>
    </div>
  );
}
