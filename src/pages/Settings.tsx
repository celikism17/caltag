import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { Activity, Goal, Profile, Sex } from '../types';
import { Seg, Switch, TopBar, toast } from '../components/ui';
import { LanguagePicker } from '../components/LanguagePicker';
import { signOut } from '../lib/auth';
import { cmToFtIn, fmtDateTime, fmtNum, ftInToCm, todayISO, weightIn, weightOut } from '../lib/format';
import { entryName, mealLabel, reminderLabel, useGoals, useT } from '../lib/hooks';
import { ACTIVITY_KEYS, GOAL_KEYS, activityDesc, activityLabel, goalLabel, macroGoals, recommendedCalories } from '../lib/nutrition';
import { requestNotificationPermission } from '../lib/reminders';
import { deleteCloudData, getState, resetAllLocalData, updateProfile, useStore } from '../lib/store';
import { isCloudEnabled } from '../lib/firebase';

function download(name: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(v: unknown) {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Fields applied immediately (not part of the "Save" form): language and theme */
const strip = (x: Profile) => JSON.stringify({ ...x, theme: '', language: '', updated_at: '' });

export default function Settings() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const cloud = useStore((s) => s.cloud);
  const lastSyncAt = useStore((s) => s.lastSyncAt);
  const goals = useGoals();
  const nav = useNavigate();
  const loc = useLocation();
  const [p, setP] = useState<Profile>(profile);
  const lastProfile = useRef(profile);
  // If the profile changes from outside (e.g. cloud sync), don't overwrite unsaved edits
  useEffect(() => {
    setP((cur) => (strip(cur) === strip(lastProfile.current) ? profile : { ...cur, theme: profile.theme, language: profile.language }));
    lastProfile.current = profile;
  }, [profile]);
  useEffect(() => {
    if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView();
  }, [loc.hash]);

  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const auto = recommendedCalories(p, goals.weightKg);
  const macroSum = p.macro_pct.carbs + p.macro_pct.protein + p.macro_pct.fat;
  const kcal = p.custom_calorie_goal || auto;
  const mg = macroGoals(kcal, p.macro_pct);
  const ftin = cmToFtIn(p.height_cm);
  const dirty = strip(p) !== strip(profile);

  const save = () => {
    if (macroSum !== 100) { toast(t('st.macroError')); return; }
    updateProfile({ ...p, theme: profile.theme, language: profile.language, glass_ml: Math.max(50, Math.round(p.glass_ml) || 250) });
    toast(t('st.saved'));
  };

  const exportCSV = () => {
    const s = getState();
    const rows = [['date', 'meal', 'food', 'brand', 'quantity', 'serving', 'kcal', 'carbs_g', 'protein_g', 'fat_g', 'fiber_g', 'sugar_g', 'sat_fat_g', 'sodium_mg']];
    for (const e of Object.values(s.entries).sort((a, b) => a.date.localeCompare(b.date))) {
      const n = e.nutrients;
      rows.push([e.date, mealLabel(e.meal), entryName(e), e.brand ?? '', String(e.quantity), e.serving_label, String(n.calories), String(n.carbs), String(n.protein), String(n.fat), String(n.fiber ?? ''), String(n.sugar ?? ''), String(n.sat_fat ?? ''), String(n.sodium ?? '')]);
    }
    download(`caltag-diary-${todayISO()}.csv`, '﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\n'), 'text/csv;charset=utf-8');
  };

  const exportJSON = () => {
    const { cloud: _c, syncing: _s, foodCache: _f, ...rest } = getState();
    download(`caltag-backup-${todayISO()}.json`, JSON.stringify(rest, null, 2), 'application/json');
  };

  return (
    <>
      <TopBar back title={t('st.title')} right={dirty ? <button className="btn small" onClick={save}>{t('common.save')}</button> : undefined} />
      <main className="page no-nav">
        <div className="section-label">{t('st.unitsLook')}</div>
        <div className="card">
          <LanguagePicker />
          <div className="field"><span>{t('st.weight')}</span><Seg value={p.units.weight} onChange={(weight) => set({ units: { ...p.units, weight } })} options={[{ value: 'kg', label: t('st.kg') }, { value: 'lb', label: t('st.lb') }]} /></div>
          <div className="field"><span>{t('st.energy')}</span><Seg value={p.units.energy} onChange={(energy) => set({ units: { ...p.units, energy } })} options={[{ value: 'kcal', label: t('st.kcal') }, { value: 'kJ', label: t('st.kj') }]} /></div>
          <div className="field"><span>{t('st.height')}</span><Seg value={p.units.height} onChange={(height) => set({ units: { ...p.units, height } })} options={[{ value: 'cm', label: 'cm' }, { value: 'ft', label: 'ft / in' }]} /></div>
          <div className="field"><span>{t('st.theme')}</span><Seg value={profile.theme} onChange={(theme) => updateProfile({ theme })} options={[{ value: 'system', label: t('st.system') }, { value: 'light', label: t('st.light') }, { value: 'dark', label: t('st.dark') }]} /></div>
        </div>

        <div className="section-label">{t('st.profile')}</div>
        <div className="card">
          <label className="field"><span>{t('st.name')}</span><input className="input" value={p.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <div className="field"><span>{t('onb.sex')}</span><Seg<Sex> value={p.sex} onChange={(sex) => set({ sex })} options={[{ value: 'female', label: t('onb.female') }, { value: 'male', label: t('onb.male') }]} /></div>
          <div className="grid-2">
            <label className="field"><span>{t('st.birth')}</span><input className="input" type="date" value={p.birth_date} onChange={(e) => set({ birth_date: e.target.value })} /></label>
            {p.units.height === 'cm' ? (
              <label className="field"><span>{t('st.heightCm')}</span><input className="input" type="number" value={p.height_cm} onChange={(e) => set({ height_cm: Number(e.target.value) })} /></label>
            ) : (
              <div className="field"><span>{t('st.heightFtIn')}</span>
                <div className="input-group">
                  <input className="input" type="number" aria-label={t('onb.heightFt')} value={ftin.ft} onChange={(e) => set({ height_cm: ftInToCm(Number(e.target.value), ftin.inch) })} />
                  <input className="input" type="number" aria-label={t('onb.heightIn')} value={ftin.inch} onChange={(e) => set({ height_cm: ftInToCm(ftin.ft, Number(e.target.value)) })} />
                </div>
              </div>
            )}
          </div>
          <div className="field">
            <span>{t('st.activity')}</span>
            <select className="input" value={p.activity} onChange={(e) => set({ activity: e.target.value as Activity })}>
              {ACTIVITY_KEYS.map((a) => <option key={a} value={a}>{activityLabel(a)} — {activityDesc(a)}</option>)}
            </select>
          </div>
        </div>

        <div className="section-label" id="goals">{t('st.goals')}</div>
        <div className="card">
          <div className="field">
            <span>{t('st.goal')}</span>
            <Seg<Goal> value={p.goal} onChange={(goal) => set({ goal })} options={GOAL_KEYS.map((g) => ({ value: g, label: goalLabel(g) }))} />
          </div>
          <div className="grid-2">
            <label className="field"><span>{t('st.startWeight', { unit: p.units.weight })}</span><input className="input" type="number" step="0.1" value={weightOut(p.start_weight_kg, p)} onChange={(e) => set({ start_weight_kg: weightIn(Number(e.target.value), p) })} /></label>
            <label className="field"><span>{t('st.goalWeight', { unit: p.units.weight })}</span><input className="input" type="number" step="0.1" value={weightOut(p.goal_weight_kg, p)} onChange={(e) => set({ goal_weight_kg: weightIn(Number(e.target.value), p) })} /></label>
          </div>
          {p.goal !== 'maintain' && (
            <label className="field"><span>{t('st.weekly', { unit: p.units.weight })}</span>
              <select className="input" value={p.weekly_rate_kg} onChange={(e) => set({ weekly_rate_kg: Number(e.target.value) })}>
                {[0.25, 0.5, 0.75, 1].map((r) => <option key={r} value={r}>{t('st.perWeek', { n: fmtNum(weightOut(r, p), 2), unit: p.units.weight })}</option>)}
              </select>
            </label>
          )}
          <div className="row between mb">
            <div><b>{t('st.manualCal')}</b><div className="small muted">{t('st.recommendedCal', { n: fmtNum(auto) })}</div></div>
            <Switch label={t('st.manualCal')} checked={p.custom_calorie_goal !== null} onChange={(v) => set({ custom_calorie_goal: v ? auto : null })} />
          </div>
          {p.custom_calorie_goal !== null && (
            <label className="field"><span>{t('st.calGoal')}</span><input className="input" type="number" value={p.custom_calorie_goal} onChange={(e) => set({ custom_calorie_goal: Number(e.target.value) || 0 })} /></label>
          )}
          <div className="field">
            <span>{t('st.macros', { n: macroSum })}{macroSum !== 100 && <b style={{ color: 'var(--bad)' }}> — {t('st.macroWarn')}</b>}</span>
            <div className="grid-3">
              <label><div className="small muted">{t('st.carbsPct')}</div><input className="input" type="number" value={p.macro_pct.carbs} onChange={(e) => set({ macro_pct: { ...p.macro_pct, carbs: Number(e.target.value) } })} /><div className="small">{mg.carbs} g</div></label>
              <label><div className="small muted">{t('st.proteinPct')}</div><input className="input" type="number" value={p.macro_pct.protein} onChange={(e) => set({ macro_pct: { ...p.macro_pct, protein: Number(e.target.value) } })} /><div className="small">{mg.protein} g</div></label>
              <label><div className="small muted">{t('st.fatPct')}</div><input className="input" type="number" value={p.macro_pct.fat} onChange={(e) => set({ macro_pct: { ...p.macro_pct, fat: Number(e.target.value) } })} /><div className="small">{mg.fat} g</div></label>
            </div>
            <div className="row mt" style={{ gap: 6, flexWrap: 'wrap' }}>
              <button className="tab" onClick={() => set({ macro_pct: { carbs: 50, protein: 20, fat: 30 } })}>{t('st.balanced')}</button>
              <button className="tab" onClick={() => set({ macro_pct: { carbs: 40, protein: 30, fat: 30 } })}>{t('st.highProtein')}</button>
              <button className="tab" onClick={() => set({ macro_pct: { carbs: 10, protein: 25, fat: 65 } })}>{t('st.keto')}</button>
              <button className="tab" onClick={() => set({ macro_pct: { carbs: 30, protein: 30, fat: 40 } })}>{t('st.lowCarb')}</button>
            </div>
          </div>
          <div className="grid-2">
            <label className="field"><span>{t('st.waterGoal')}</span><input className="input" type="number" step={250} min={250} value={p.water_goal_ml} onChange={(e) => set({ water_goal_ml: Number(e.target.value) })} /></label>
            <label className="field"><span>{t('st.glassSize')}</span><input className="input" type="number" step={50} min={50} value={p.glass_ml} onChange={(e) => set({ glass_ml: Number(e.target.value) })} /></label>
          </div>
          <div className="row between">
            <div><b>{t('st.addEx')}</b><div className="small muted">{t('st.addExDesc')}</div></div>
            <Switch label={t('st.addEx')} checked={p.add_exercise_calories} onChange={(v) => set({ add_exercise_calories: v })} />
          </div>
        </div>

        <div className="section-label">{t('st.reminders')}</div>
        <div className="card flush">
          <ul className="list">
            {p.reminders.map((r, i) => (
              <li key={r.id} className="list-item" style={{ cursor: 'default' }}>
                <div className="grow"><div className="title">{reminderLabel(r)}</div></div>
                <input className="input" style={{ width: 110 }} type="time" value={r.time} aria-label={t('st.timeAria', { label: reminderLabel(r) })} onChange={(e) => {
                  const reminders = [...p.reminders];
                  reminders[i] = { ...r, time: e.target.value };
                  set({ reminders });
                }} />
                <Switch label={reminderLabel(r)} checked={r.enabled} onChange={async (v) => {
                  if (v && !(await requestNotificationPermission())) { toast(t('st.notifDenied')); return; }
                  const reminders = [...p.reminders];
                  reminders[i] = { ...r, enabled: v };
                  set({ reminders });
                }} />
              </li>
            ))}
          </ul>
        </div>
        <p className="small muted" style={{ margin: '0 4px 12px' }}>{t('st.remindersNote')}</p>

        {dirty && <button className="btn block mb" onClick={save}>{t('st.saveChanges')}</button>}

        <div className="section-label">{t('st.data')}</div>
        <div className="card flush">
          <ul className="list">
            <li><button className="list-item" onClick={exportCSV}>{t('st.csv')}</button></li>
            <li><button className="list-item" onClick={exportJSON}>{t('st.json')}</button></li>
            <li><button className="list-item" style={{ color: 'var(--bad)' }} onClick={async () => {
              if (!confirm(t('st.deleteAllConfirm'))) return;
              await deleteCloudData();
              resetAllLocalData();
              toast(t('st.allDeleted'));
              nav('/', { replace: true });
            }}>{t('st.deleteAll')}</button></li>
          </ul>
        </div>

        <div className="section-label">{t('st.account')}</div>
        <div className="card flush">
          <ul className="list">
            <li><Link className="list-item" style={{ color: 'inherit' }} to="/premium">{t('st.subscription')}</Link></li>
            {cloud ? (
              <>
                <li className="list-item" style={{ cursor: 'default' }}><div className="grow"><div className="title">{cloud.email}</div><div className="sub">{t('st.lastSync', { d: lastSyncAt ? fmtDateTime(new Date(lastSyncAt)) : '-' })}</div></div></li>
                <li><button className="list-item" onClick={async () => { await signOut(); }}>{t('st.signOut')}</button></li>
              </>
            ) : (
              <li className="list-item" style={{ cursor: 'default' }}>
                <div className="grow"><div className="title">{t('st.localMode')}</div><div className="sub">{isCloudEnabled ? t('st.notSignedIn') : t('st.localDesc')}</div></div>
              </li>
            )}
          </ul>
        </div>
        <p className="center small muted">{t('st.footer')}</p>
      </main>
    </>
  );
}
