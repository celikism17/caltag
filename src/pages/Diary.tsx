import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MEALS, type MealType } from '../types';
import { DateNav, MacroBar, Ring, Sheet, TopBar, toast } from '../components/ui';
import { entryName, entryServing, exerciseName, mealLabel, useAccess, useDayEntries, useGoals, useT } from '../lib/hooks';
import { addDays, energy, energyUnit, fmtNum, fmtWeight, nowISO, todayISO, uid } from '../lib/format';
import { KCAL_PER_KG, ageFromBirthDate, emptyNutrients, macroCaloriePct, sumNutrients, tdee } from '../lib/nutrition';
import { addWater, copyMeal, put, remove, useStore } from '../lib/store';

export default function Diary() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') || todayISO();
  const setDate = (d: string) => setParams(d === todayISO() ? {} : { date: d }, { replace: true });
  const nav = useNavigate();
  const profile = useStore((s) => s.profile);
  const exercisesMap = useStore((s) => s.exercises);
  const water = useStore((s) => s.water[date]?.ml ?? 0);
  const journal = useStore((s) => s.journal);
  const entries = useDayEntries(date);
  const goals = useGoals(date);
  const access = useAccess();
  const [menuMeal, setMenuMeal] = useState<MealType | null>(null);
  const [copyFrom, setCopyFrom] = useState<{ meal: MealType; date: string; target: MealType } | null>(null);
  const [saveName, setSaveName] = useState('');
  const [waterSheet, setWaterSheet] = useState(false);
  const [customMl, setCustomMl] = useState('');

  const exercises = useMemo(() => Object.values(exercisesMap).filter((e) => e.date === date), [exercisesMap, date]);
  const totals = useMemo(() => (entries.length ? sumNutrients(entries.map((e) => e.nutrients)) : emptyNutrients()), [entries]);
  const exerciseKcal = exercises.reduce((a, e) => a + e.calories, 0);
  const budget = goals.calories + (profile.add_exercise_calories ? exerciseKcal : 0);
  const remaining = budget - totals.calories;
  const notes = Object.values(journal).filter((j) => j.date === date);
  const pct = macroCaloriePct(totals);
  const E = (k: number) => fmtNum(energy(k, profile));

  const mealEntries = (m: MealType) => entries.filter((e) => e.meal === m);
  const mealKcal = (m: MealType) => mealEntries(m).reduce((a, e) => a + e.nutrients.calories, 0);

  const glassMl = profile.glass_ml > 0 ? profile.glass_ml : 250;
  const glasses = Math.max(1, Math.ceil(profile.water_goal_ml / glassMl));
  const filled = Math.floor(water / glassMl);
  const waterLeft = Math.max(0, profile.water_goal_ml - water);

  const changeWater = (delta: number) => {
    const before = water;
    addWater(date, delta);
    if (delta > 0 && before < profile.water_goal_ml && before + delta >= profile.water_goal_ml) toast(t('water.goalReached'));
  };

  return (
    <>
      <TopBar logo right={<Link className="icon-btn" to="/settings" aria-label={t('common.settings')}>⚙️</Link>} />
      <main className="page">
        {access.inTrial && !access.isPremium && access.daysLeft <= 14 && (
          <Link to="/premium" className="banner">{t('diary.trialEnding', { n: access.daysLeft })}</Link>
        )}
        <DateNav date={date} onChange={setDate} />

        <section className="card" aria-label={t('diary.summary')}>
          <div className="summary">
            <Ring value={totals.calories} max={budget} size={124}>
              <div>
                <div className="big" style={{ color: remaining < 0 ? 'var(--bad)' : undefined }}>{E(Math.abs(remaining))}</div>
                <div className="small">{energyUnit(profile)} {remaining < 0 ? t('diary.over') : t('diary.remaining')}</div>
              </div>
            </Ring>
            <div className="eq">
              <div><div className="n">{E(goals.calories)}</div><div className="l">{t('diary.goal')}</div></div>
              <div><div className="n">−{E(totals.calories)}</div><div className="l">{t('diary.food')}</div></div>
              <div><div className="n">+{E(profile.add_exercise_calories ? exerciseKcal : 0)}</div><div className="l">{t('diary.exercise')}</div></div>
              <div><div className="n">={E(remaining)}</div><div className="l">{t('diary.remainingCap')}</div></div>
            </div>
          </div>
          <div className="macro-row">
            <MacroBar name={t('common.carbs')} value={totals.carbs} goal={goals.macros.carbs} color="var(--carbs)" />
            <MacroBar name={t('common.protein')} value={totals.protein} goal={goals.macros.protein} color="var(--protein)" />
            <MacroBar name={t('common.fat')} value={totals.fat} goal={goals.macros.fat} color="var(--fat)" />
          </div>
          {totals.calories > 0 && (
            <p className="small muted" style={{ margin: '10px 0 0' }}>
              {t('diary.macroSplit', { c: pct.carbs, p: pct.protein, f: pct.fat })}
              {totals.fiber !== undefined && t('diary.fiberPart', { n: fmtNum(totals.fiber, 1) })}
              {totals.sodium !== undefined && t('diary.sodiumPart', { n: fmtNum(totals.sodium) })}
            </p>
          )}
        </section>

        {MEALS.map((m) => {
          const items = mealEntries(m.key);
          const label = mealLabel(m.key);
          return (
            <section key={m.key} className={'card flush' + (m.isSnack ? ' snack' : '')} aria-label={label}>
              <div className="meal-head">
                <span style={{ fontSize: m.isSnack ? 18 : 22 }}>{m.icon}</span>
                <span className="name">{label}</span>
                <span className="kcal">{items.length ? `${E(mealKcal(m.key))} ${energyUnit(profile)}` : ''}</span>
                <button className="icon-btn" aria-label={t('diary.mealOptions', { meal: label })} onClick={() => setMenuMeal(m.key)}>⋯</button>
              </div>
              {items.length > 0 && (
                <ul className="list">
                  {items.map((e) => (
                    <li key={e.id}>
                      <button className="list-item" onClick={() => nav(`/food/${encodeURIComponent(e.food_id)}?entry=${e.id}`)}>
                        <div className="grow">
                          <div className="title">{entryName(e)}</div>
                          <div className="sub">
                            {e.brand ? e.brand + ' · ' : ''}{fmtNum(e.quantity, 2)} × {entryServing(e)} · {t('common.carbs')} {fmtNum(e.nutrients.carbs, 1)} · {t('common.protein')} {fmtNum(e.nutrients.protein, 1)} · {t('common.fat')} {fmtNum(e.nutrients.fat, 1)}
                          </div>
                        </div>
                        <span className="value">{E(e.nutrients.calories)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="meal-actions">
                <button className="add-btn" onClick={() => nav(`/add?meal=${m.key}&date=${date}`)}>{t('diary.addFood')}</button>
              </div>
            </section>
          );
        })}

        <section className="card flush" aria-label={t('diary.exercise')}>
          <div className="meal-head">
            <span style={{ fontSize: 22 }}>🏃</span>
            <span className="name">{t('diary.exercise')}</span>
            <span className="kcal">{exercises.length ? `${E(exerciseKcal)} ${energyUnit(profile)}` : ''}</span>
          </div>
          {exercises.length > 0 && (
            <ul className="list">
              {exercises.map((x) => (
                <li key={x.id} className="list-item" style={{ cursor: 'default' }}>
                  <div className="grow">
                    <div className="title">{exerciseName(x)}</div>
                    <div className="sub">{t('diary.minutesN', { n: x.minutes })}</div>
                  </div>
                  <span className="value">{E(x.calories)}</span>
                  <button className="icon-btn" aria-label={t('diary.deleteExercise')} onClick={() => { remove('exercises', x.id); toast(t('diary.exerciseDeleted')); }}>🗑️</button>
                </li>
              ))}
            </ul>
          )}
          <div className="meal-actions">
            <button className="add-btn" onClick={() => nav(`/exercise?date=${date}`)}>{t('diary.addExercise')}</button>
          </div>
        </section>

        <section className="card" aria-label={t('water.aria')}>
          <div className="card-title">
            <h3>{t('water.title')}</h3>
            <span className="muted small" data-testid="water-total">{fmtNum(water / 1000, 2)} / {fmtNum(profile.water_goal_ml / 1000, 2)} L</span>
          </div>
          <div className="macro" style={{ marginBottom: 10 }}>
            <div className="bar" style={{ height: 8 }}>
              <div style={{ width: Math.min(100, (water / Math.max(1, profile.water_goal_ml)) * 100) + '%', background: 'var(--water)' }} />
            </div>
            <div className="small muted">{waterLeft > 0 ? t('water.remaining', { n: fmtNum(waterLeft) }) : t('water.goalReached')}</div>
          </div>
          <div className="glasses">
            {Array.from({ length: Math.max(glasses, filled) }).map((_, i) => (
              <button
                key={i} className={'glass' + (i < filled ? ' full' : '')} aria-label={t('water.glassN', { n: i + 1 })}
                onClick={() => changeWater((i < filled ? i : i + 1) * glassMl - water)}
              />
            ))}
          </div>
          <div className="btn-row mt">
            <button className="btn soft small" onClick={() => changeWater(-Math.min(glassMl, water))} disabled={water <= 0}>− {glassMl} ml</button>
            <button className="btn soft small" onClick={() => changeWater(glassMl)}>+ {glassMl} ml</button>
            <button className="btn soft small" onClick={() => { setCustomMl(''); setWaterSheet(true); }}>{t('water.custom')}</button>
          </div>
        </section>

        <section className="card" aria-label={t('diary.notes')}>
          <div className="card-title">
            <h3>{t('diary.notes')}</h3>
            <Link to={`/journal?date=${date}`} className="link-btn">{t('diary.addNote')}</Link>
          </div>
          {notes.length === 0 ? <p className="muted small" style={{ margin: 0 }}>{t('diary.notesEmpty')}</p> : notes.map((n) => (
            <p key={n.id} style={{ margin: '6px 0' }}>{n.mood} {n.text}</p>
          ))}
        </section>

        {entries.length > 0 && (
          <div className="card">
            <div className="muted small">{t('diary.projection')}</div>
            <b style={{ fontSize: 20 }}>
              {(() => {
                const maintenance = tdee(profile.sex, goals.weightKg, profile.height_cm, ageFromBirthDate(profile.birth_date), profile.activity);
                const dailyBalance = totals.calories - maintenance - exerciseKcal;
                return fmtWeight(goals.weightKg + (dailyBalance * 35) / KCAL_PER_KG, profile);
              })()}
            </b>
          </div>
        )}
      </main>

      <Sheet open={waterSheet} onClose={() => setWaterSheet(false)} title={t('water.sheetTitle')}>
        <label className="field">
          <span>{t('water.amount')}</span>
          <input className="input" type="number" inputMode="numeric" min={1} autoFocus value={customMl} onChange={(e) => setCustomMl(e.target.value)} />
        </label>
        <div className="row mb" style={{ gap: 6, flexWrap: 'wrap' }}>
          {[100, 200, 330, 500, 750, 1000].map((v) => (
            <button key={v} className={'tab' + (Number(customMl) === v ? ' on' : '')} onClick={() => setCustomMl(String(v))}>{v} ml</button>
          ))}
        </div>
        <button className="btn block" disabled={!(Number(customMl) > 0)} onClick={() => {
          const ml = Math.round(Number(customMl));
          changeWater(ml);
          toast(t('water.added', { n: ml }));
          setWaterSheet(false);
        }}>{t('common.add')}</button>
      </Sheet>

      <Sheet open={menuMeal !== null} onClose={() => setMenuMeal(null)} title={menuMeal ? mealLabel(menuMeal) : undefined}>
        {menuMeal && (
          <ul className="list">
            <li><button className="list-item" onClick={() => { setCopyFrom({ meal: menuMeal, date: addDays(date, -1), target: menuMeal }); setMenuMeal(null); }}>{t('diary.copyFromDay')}</button></li>
            <li><button className="list-item" onClick={() => {
              const n = copyMeal(date, menuMeal, addDays(date, 1), menuMeal);
              toast(n ? t('diary.copiedToTomorrow', { n }) : t('diary.nothingToCopy'));
              setMenuMeal(null);
            }}>{t('diary.copyToTomorrow')}</button></li>
            <li><button className="list-item" onClick={() => nav(`/add?meal=${menuMeal}&date=${date}&tab=meals`)}>{t('diary.addSavedMeal')}</button></li>
            <li>
              <div className="list-item" style={{ cursor: 'default' }}>
                <input className="input" placeholder={t('diary.savedMealPh')} value={saveName} onChange={(e) => setSaveName(e.target.value)} aria-label={t('diary.savedMealAria')} />
                <button className="btn small" disabled={!saveName.trim() || mealEntries(menuMeal).length === 0} onClick={() => {
                  const now = nowISO();
                  put('savedMeals', {
                    id: uid(), name: saveName.trim(), created_at: now, updated_at: now,
                    items: mealEntries(menuMeal).map(({ food_id, food_name, brand, serving_label, serving_grams, quantity, nutrients }) => ({ food_id, food_name, brand, serving_label, serving_grams, quantity, nutrients })),
                  });
                  setSaveName('');
                  setMenuMeal(null);
                  toast(t('diary.mealSaved'));
                }}>{t('common.save')}</button>
              </div>
            </li>
            <li><button className="list-item" style={{ color: 'var(--bad)' }} disabled={mealEntries(menuMeal).length === 0} onClick={() => {
              if (!confirm(t('diary.clearMealConfirm'))) return;
              mealEntries(menuMeal).forEach((e) => remove('entries', e.id));
              setMenuMeal(null);
              toast(t('diary.mealCleared'));
            }}>{t('diary.clearMeal')}</button></li>
          </ul>
        )}
      </Sheet>

      <Sheet open={copyFrom !== null} onClose={() => setCopyFrom(null)} title={t('diary.copyMeal')}>
        {copyFrom && (
          <>
            <label className="field">
              <span>{t('diary.whichDay')}</span>
              <input className="input" type="date" value={copyFrom.date} onChange={(e) => setCopyFrom({ ...copyFrom, date: e.target.value })} />
            </label>
            <label className="field">
              <span>{t('diary.whichMeal', { target: mealLabel(copyFrom.target) })}</span>
              <select className="input" value={copyFrom.meal} onChange={(e) => setCopyFrom({ ...copyFrom, meal: e.target.value as MealType })}>
                {MEALS.map((m) => <option key={m.key} value={m.key}>{mealLabel(m.key)}</option>)}
              </select>
            </label>
            <button className="btn block" onClick={() => {
              const n = copyMeal(copyFrom.date, copyFrom.meal, date, copyFrom.target);
              toast(n ? t('diary.copied', { n }) : t('diary.notFoundInMeal'));
              setCopyFrom(null);
            }}>{t('diary.copyHere')}</button>
          </>
        )}
      </Sheet>
    </>
  );
}
