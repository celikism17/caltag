import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MEALS, isMealType, type Food, type MealType, type Nutrients } from '../types';
import { categoryLabel } from '../data/foods';
import { NutritionLabel } from '../components/NutritionLabel';
import { Ring, TopBar, toast } from '../components/ui';
import { energy, energyUnit, fmtNum, todayISO } from '../lib/format';
import { findFood, localizeServingLabel, mealLabel, useGoals, useT } from '../lib/hooks';
import { foodGrade, macroCaloriePct, nutrientsForFood } from '../lib/nutrition';
import { addFoodEntry, put, remove, toggleFavorite, useStore } from '../lib/store';
import { mealByTime } from './AddFood';

/** Builds a food object from a stored entry (e.g. quick calories) */
function foodFromEntry(e: { food_id: string; food_name: string; brand?: string; serving_label: string; serving_grams: number; quantity: number; nutrients: Nutrients }): Food {
  const grams = e.serving_grams > 0 ? e.serving_grams : 100;
  const total = e.serving_grams > 0 ? e.serving_grams * e.quantity : 100 * e.quantity;
  const per100: Nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };
  for (const [k, v] of Object.entries(e.nutrients)) if (typeof v === 'number') (per100 as unknown as Record<string, number>)[k] = total > 0 ? (v / total) * 100 : 0;
  return { id: e.food_id, name: e.food_name, brand: e.brand, source: 'custom', per100, servings: [{ label: e.serving_label, grams }] };
}

export default function FoodDetail() {
  const t = useT();
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const entryId = params.get('entry');
  const state = useStore((s) => s);
  const entry = entryId ? state.entries[entryId] : undefined;
  const food = useMemo(() => findFood(state, id) ?? (entry ? foodFromEntry(entry) : undefined), [state, id, entry]);
  const profile = state.profile;
  const date = entry?.date ?? params.get('date') ?? todayISO();
  const goals = useGoals(date);

  // Match the saved serving by label, falling back to grams (labels change with the language)
  const initialServing = food && entry
    ? Math.max(0, food.servings.findIndex((s) => s.label === entry.serving_label) >= 0
      ? food.servings.findIndex((s) => s.label === entry.serving_label)
      : food.servings.findIndex((s) => s.grams === entry.serving_grams))
    : 0;
  const [servingIdx, setServingIdx] = useState(initialServing);
  const [qty, setQty] = useState<string>(entry ? String(entry.quantity) : '1');
  const mealParam = params.get('meal');
  const [meal, setMeal] = useState<MealType>(entry?.meal ?? (isMealType(mealParam) ? mealParam : mealByTime()));
  const [entryDate, setEntryDate] = useState(date);

  if (!food) {
    return (
      <>
        <TopBar back title={t('fd.titleFood')} />
        <main className="page no-nav"><div className="empty"><div className="e">🤷</div>{t('fd.notFound')}</div></main>
      </>
    );
  }

  const serving = food.servings[servingIdx] ?? food.servings[0];
  const q = Math.max(0, Number(qty.replace(',', '.')) || 0);
  const n = nutrientsForFood(food, serving.grams, q);
  const pct = macroCaloriePct(n);
  const isFav = !!state.favorites[food.id];
  const grade = foodGrade(food.per100);
  const E = (k: number) => fmtNum(energy(k, profile));

  const save = () => {
    if (q <= 0) { toast(t('fd.qtyError')); return; }
    const base = {
      date: entryDate, meal, food_id: food.id, food_name: food.name, brand: food.brand,
      serving_label: localizeServingLabel(serving.label), serving_grams: entry && entry.serving_grams === 0 ? 0 : serving.grams, quantity: q, nutrients: n,
    };
    if (entry) {
      put('entries', { ...entry, ...base });
      toast(t('fd.updated'));
    } else {
      addFoodEntry(base);
      toast(t('fd.addedName', { name: food.name }));
    }
    nav(`/?date=${entryDate}`);
  };

  return (
    <>
      <TopBar
        back
        title={entry ? t('fd.editTitle') : t('fd.addTitle')}
        right={food.id !== 'quick' && (
          <button className="icon-btn" aria-label={isFav ? t('fd.favRemove') : t('fd.favAdd')} onClick={() => { toggleFavorite(food); toast(isFav ? t('fd.favRemoved') : t('fd.favAdded')); }}>
            {isFav ? '★' : '☆'}
          </button>
        )}
      />
      <main className="page no-nav">
        <div className="card">
          <h2 style={{ fontSize: 20 }}>{food.name}</h2>
          {food.brand && <div className="muted">{food.brand}</div>}
          <div className="row mt" style={{ flexWrap: 'wrap' }}>
            <span className={'grade grade-' + grade} title={t('af.gradeTitle')}>{grade}</span>
            {food.category && <span className="pill">{categoryLabel(food.category)}</span>}
            {food.source === 'off' && <span className="pill">Open Food Facts</span>}
            {food.source === 'recipe' && <span className="pill brand">{t('fd.recipe')}</span>}
            {food.barcode && <span className="pill">▥ {food.barcode}</span>}
          </div>

          <div className="grid-2 mt">
            <label className="field">
              <span>{t('common.amount')}</span>
              <input className="input" type="text" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} aria-label={t('common.amount')} />
            </label>
            <label className="field">
              <span>{t('common.serving')}</span>
              <select className="input" value={servingIdx} onChange={(e) => setServingIdx(Number(e.target.value))} aria-label={t('common.serving')}>
                {food.servings.map((s, i) => <option key={i} value={i}>{localizeServingLabel(s.label)}{s.grams && !/^\d+ ?g$/.test(s.label) && !/\d ?(g|ml)\)$/.test(s.label) ? ` (${fmtNum(s.grams, 1)} g)` : ''}</option>)}
              </select>
            </label>
          </div>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
            {['0.5', '1', '1.5', '2', '3'].map((v) => (
              <button key={v} className={'tab' + (qty === v ? ' on' : '')} onClick={() => setQty(v)}>{fmtNum(Number(v), 1)}</button>
            ))}
          </div>
          <div className="grid-2 mt">
            <label className="field">
              <span>{t('common.meal')}</span>
              <select className="input" value={meal} onChange={(e) => setMeal(e.target.value as MealType)}>
                {MEALS.map((m) => <option key={m.key} value={m.key}>{mealLabel(m.key)}</option>)}
              </select>
            </label>
            <label className="field">
              <span>{t('common.date')}</span>
              <input className="input" type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
            </label>
          </div>
        </div>

        <div className="card">
          <div className="summary">
            <Ring value={n.calories} max={goals.calories} size={104} stroke={10}>
              <div><div className="big" style={{ fontSize: 20 }}>{E(n.calories)}</div><div className="small">{energyUnit(profile)}</div></div>
            </Ring>
            <div className="grid-3" style={{ flex: 1 }}>
              <div><div className="muted small">{t('common.carbs')}</div><b>{fmtNum(n.carbs, 1)} g</b><div className="small" style={{ color: 'var(--carbs)' }}>{pct.carbs}%</div></div>
              <div><div className="muted small">{t('common.protein')}</div><b>{fmtNum(n.protein, 1)} g</b><div className="small" style={{ color: 'var(--protein)' }}>{pct.protein}%</div></div>
              <div><div className="muted small">{t('common.fat')}</div><b>{fmtNum(n.fat, 1)} g</b><div className="small" style={{ color: 'var(--fat)' }}>{pct.fat}%</div></div>
            </div>
          </div>
          <p className="small muted" style={{ margin: '10px 0 0' }}>
            {t('fd.pctGoal', { n: goals.calories ? Math.round((n.calories / goals.calories) * 100) : 0 })}
          </p>
        </div>

        <div className="btn-row mb">
          <button className="btn" onClick={save}>{entry ? t('common.save') : t('fd.addBtn')}</button>
          {entry && <button className="btn danger" style={{ flex: 'none' }} onClick={() => { remove('entries', entry.id); toast(t('fd.entryDeleted')); nav(`/?date=${entry.date}`); }}>{t('common.delete')}</button>}
        </div>

        <div className="card">
          <NutritionLabel n={n} profile={profile} servingText={`${fmtNum(q, 2)} × ${localizeServingLabel(serving.label)}`} />
        </div>
        {food.source === 'custom' && food.id.startsWith('c-') && (
          <button className="btn ghost block" onClick={() => nav(`/custom-food/${food.id}`)}>{t('fd.editFood')}</button>
        )}
        {food.source === 'recipe' && (
          <button className="btn ghost block" onClick={() => nav(`/recipe/${food.id.replace(/^r-/, '')}`)}>{t('fd.editRecipe')}</button>
        )}
      </main>
    </>
  );
}
