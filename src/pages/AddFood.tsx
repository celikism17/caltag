import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { MEALS, isMealType, type Food, type MealType } from '../types';
import { builtinFoods, builtinSearchText } from '../data/foods';
import { BarcodeScanner } from '../components/BarcodeScanner';
import { Empty, Sheet, TopBar, toast } from '../components/ui';
import { energy, energyUnit, fmtNum, normalize, todayISO } from '../lib/format';
import { entryName, entryServing, findFood, localizeServingLabel, mealLabel, recipeToFood, useOnline, useT } from '../lib/hooks';
import { foodGrade, scaleNutrients } from '../lib/nutrition';
import { lookupBarcode, searchOFF } from '../lib/openfoodfacts';
import { addFoodEntry, cacheFood, getState, useStore } from '../lib/store';
import type { TKey } from '../i18n';

type Tab = 'search' | 'recent' | 'favorites' | 'mine' | 'recipes' | 'meals';
const TABS: { key: Tab; label: TKey }[] = [
  { key: 'search', label: 'af.tabSearch' },
  { key: 'recent', label: 'af.tabRecent' },
  { key: 'favorites', label: 'af.tabFav' },
  { key: 'mine', label: 'af.tabMine' },
  { key: 'recipes', label: 'af.tabRecipes' },
  { key: 'meals', label: 'af.tabMeals' },
];

/** Picks the most likely meal for the current time of day (including snack slots). */
export function mealByTime(d = new Date()): MealType {
  const h = d.getHours() + d.getMinutes() / 60;
  if (h < 10) return 'breakfast';
  if (h < 12) return 'snack_am';
  if (h < 15) return 'lunch';
  if (h < 18) return 'snack';
  if (h < 21) return 'dinner';
  return 'snack_pm';
}

function scoreMatch(text: string, q: string): number {
  const n = normalize(text);
  if (n === q) return 0;
  if (n.startsWith(q)) return 1;
  if (n.split(/[\s,()/-]+/).some((w) => w.startsWith(q))) return 2;
  if (n.includes(q)) return 3;
  const words = q.split(/\s+/).filter(Boolean);
  if (words.length > 1 && words.every((w) => n.includes(w))) return 4;
  return 99;
}

export default function AddFood() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const nav = useNavigate();
  const date = params.get('date') || todayISO();
  const mealParam = params.get('meal');
  const meal: MealType = isMealType(mealParam) ? mealParam : mealByTime();
  const tab = (params.get('tab') as Tab) || 'search';
  const setTab = (tb: Tab) => { const p = new URLSearchParams(params); p.set('tab', tb); setParams(p, { replace: true }); };
  const setMeal = (m: MealType) => { const p = new URLSearchParams(params); p.set('meal', m); setParams(p, { replace: true }); };

  const profile = useStore((s) => s.profile);
  const entries = useStore((s) => s.entries);
  const favorites = useStore((s) => s.favorites);
  const customFoods = useStore((s) => s.customFoods);
  const recipes = useStore((s) => s.recipes);
  const savedMeals = useStore((s) => s.savedMeals);
  const online = useOnline();

  const [q, setQ] = useState(params.get('q') || '');
  const [remote, setRemote] = useState<Food[]>([]);
  const [loading, setLoading] = useState(false);
  const [remoteError, setRemoteError] = useState(false);
  const [scan, setScan] = useState(false);
  const [quick, setQuick] = useState(false);

  const nq = normalize(q);
  const local = useMemo(() => {
    if (nq.length < 2) return [];
    const builtins = builtinFoods();
    const pool: { f: Food; text: string }[] = [
      ...Object.values(customFoods).map((f) => ({ f, text: f.name + ' ' + (f.brand ?? '') })),
      ...Object.values(recipes).map((r) => ({ f: recipeToFood(r), text: r.name })),
      // Built-ins match on the current-language name first, then on other languages
      ...builtins.map((f) => ({ f, text: f.name })),
      ...builtins.map((f) => ({ f, text: builtinSearchText(f.id) })),
      ...Object.values(favorites).map((x) => ({ f: x.food, text: x.food.name + ' ' + (x.food.brand ?? '') })),
    ];
    const best = new Map<string, { f: Food; s: number }>();
    for (const { f, text } of pool) {
      const sc = scoreMatch(text, nq);
      if (sc === 99) continue;
      const prev = best.get(f.id);
      if (!prev || sc < prev.s) best.set(f.id, { f, s: sc });
    }
    return [...best.values()].sort((a, b) => a.s - b.s || a.f.name.length - b.f.name.length).slice(0, 40).map((x) => x.f);
  }, [nq, customFoods, recipes, favorites]);

  useEffect(() => {
    if (tab !== 'search' || nq.length < 3 || !online) { setRemote([]); return; }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setRemoteError(false);
      try {
        setRemote(await searchOFF(q.trim(), ctrl.signal));
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setRemoteError(true);
      } finally {
        setLoading(false);
      }
    }, 450);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [nq, q, tab, online]);

  const recent = useMemo(() => {
    const byFood = new Map<string, { id: string; name: string; brand?: string; kcal: number; serving: string }>();
    for (const e of Object.values(entries).sort((a, b) => b.created_at.localeCompare(a.created_at))) {
      if (!byFood.has(e.food_id)) byFood.set(e.food_id, { id: e.food_id, name: entryName(e), brand: e.brand, kcal: e.nutrients.calories, serving: `${fmtNum(e.quantity, 2)} × ${entryServing(e)}` });
      if (byFood.size >= 50) break;
    }
    return [...byFood.values()];
    // profile.language: re-localize names when the language changes
  }, [entries, profile.language]);

  const open = (f: Food) => {
    cacheFood(f);
    nav(`/food/${encodeURIComponent(f.id)}?meal=${meal}&date=${date}`);
  };

  const onBarcode = useCallback(async (code: string) => {
    setScan(false);
    const st = getState();
    const existing = Object.values(st.customFoods).find((f) => f.barcode === code) ?? Object.values(st.foodCache).find((f) => f.barcode === code);
    if (existing) { open(existing); return; }
    toast(t('af.lookingUp'));
    try {
      const f = await lookupBarcode(code);
      if (f) open(f);
      else {
        toast(t('af.notFoundCreate'));
        nav(`/custom-food?barcode=${encodeURIComponent(code)}&meal=${meal}&date=${date}`);
      }
    } catch {
      toast(t('af.connError'));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meal, date]);

  const FoodRow = ({ f }: { f: Food }) => {
    const def = f.servings[0];
    const n = scaleNutrients(f.per100, def.grams);
    const g = foodGrade(f.per100);
    return (
      <li>
        <button className="list-item" onClick={() => open(f)}>
          <span className={'grade grade-' + g} title={t('af.gradeTitle')}>{g}</span>
          <div className="grow">
            <div className="title">{f.name}</div>
            <div className="sub">
              {f.brand ? f.brand + ' · ' : ''}{localizeServingLabel(def.label)} · {fmtNum(energy(n.calories, profile))} {energyUnit(profile)}
              {f.source === 'recipe' ? t('af.recipeTag') : f.source === 'custom' ? t('af.mineTag') : ''}
            </div>
          </div>
          <span className="chev">›</span>
        </button>
      </li>
    );
  };

  const note = (text: string) => <p className="muted small" style={{ padding: 16, margin: 0 }}>{text}</p>;

  return (
    <>
      <TopBar back title={t('af.title')} right={<button className="icon-btn" aria-label={t('af.scanAria')} onClick={() => setScan(true)}>▥</button>} />
      <main className="page no-nav">
        <div className="grid-2 mb">
          <select className="input" value={meal} onChange={(e) => setMeal(e.target.value as MealType)} aria-label={t('common.meal')}>
            {MEALS.map((m) => <option key={m.key} value={m.key}>{m.icon} {mealLabel(m.key)}</option>)}
          </select>
          <input className="input" type="date" value={date} aria-label={t('common.date')} onChange={(e) => { const p = new URLSearchParams(params); p.set('date', e.target.value); setParams(p, { replace: true }); }} />
        </div>

        <div className="tabs" role="tablist">
          {TABS.map((tb) => (
            <button key={tb.key} role="tab" aria-selected={tab === tb.key} className={'tab' + (tab === tb.key ? ' on' : '')} onClick={() => setTab(tb.key)}>{t(tb.label)}</button>
          ))}
        </div>

        {tab === 'search' && (
          <>
            <input className="input mb" type="search" autoFocus placeholder={t('af.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('af.searchAria')} />
            <div className="btn-row mb">
              <Link className="btn soft small" to={`/photo?meal=${meal}&date=${date}`}>{t('ph.btn')}</Link>
              <button className="btn soft small" onClick={() => setScan(true)}>{t('af.scanBtn')}</button>
              <button className="btn soft small" onClick={() => setQuick(true)}>{t('af.quickBtn')}</button>
              <Link className="btn soft small" to={`/custom-food?meal=${meal}&date=${date}`}>{t('af.newFood')}</Link>
            </div>
            {nq.length < 2 ? (
              <Empty icon="🔎">{t('af.minChars')}</Empty>
            ) : (
              <>
                <div className="section-label">{t('af.generic')}</div>
                <div className="card flush">
                  {local.length ? <ul className="list">{local.map((f) => <FoodRow key={f.id} f={f} />)}</ul> : note(t('af.noGeneric'))}
                </div>
                <div className="section-label">{t('af.branded')}</div>
                <div className="card flush">
                  {!online && note(t('common.offline'))}
                  {online && nq.length < 3 && note(t('af.min3'))}
                  {loading && note(t('af.searching'))}
                  {remoteError && note(t('af.onlineError'))}
                  {!loading && !remoteError && online && nq.length >= 3 && remote.length === 0 && note(t('af.noResults'))}
                  {remote.length > 0 && <ul className="list">{remote.map((f) => <FoodRow key={f.id} f={f} />)}</ul>}
                </div>
              </>
            )}
          </>
        )}

        {tab === 'recent' && (
          <div className="card flush">
            {recent.length === 0 ? <Empty icon="🕘">{t('af.recentEmpty')}</Empty> : (
              <ul className="list">
                {recent.map((r) => (
                  <li key={r.id}>
                    <button className="list-item" onClick={() => {
                      const f = findFood(getState(), r.id);
                      if (f) open(f); else toast(t('af.notAvailable'));
                    }}>
                      <div className="grow">
                        <div className="title">{r.name}</div>
                        <div className="sub">{r.brand ? r.brand + ' · ' : ''}{r.serving}</div>
                      </div>
                      <span className="value">{fmtNum(energy(r.kcal, profile))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === 'favorites' && (
          <div className="card flush">
            {Object.keys(favorites).length === 0 ? <Empty icon="⭐">{t('af.favEmpty')}</Empty> : (
              <ul className="list">{Object.values(favorites).map((f) => <FoodRow key={f.id} f={findFood(getState(), f.id) ?? f.food} />)}</ul>
            )}
          </div>
        )}

        {tab === 'mine' && (
          <>
            <Link className="btn block soft mb" to={`/custom-food?meal=${meal}&date=${date}`}>{t('af.createFood')}</Link>
            <div className="card flush">
              {Object.keys(customFoods).length === 0 ? <Empty icon="🥫">{t('af.mineEmpty')}</Empty> : (
                <ul className="list">{Object.values(customFoods).sort((a, b) => a.name.localeCompare(b.name)).map((f) => <FoodRow key={f.id} f={f} />)}</ul>
              )}
            </div>
          </>
        )}

        {tab === 'recipes' && (
          <>
            <Link className="btn block soft mb" to="/recipe">{t('af.createRecipe')}</Link>
            <div className="card flush">
              {Object.keys(recipes).length === 0 ? <Empty icon="📖">{t('af.recipesEmpty')}</Empty> : (
                <ul className="list">{Object.values(recipes).map((r) => <FoodRow key={r.id} f={recipeToFood(r)} />)}</ul>
              )}
            </div>
          </>
        )}

        {tab === 'meals' && (
          <div className="card flush">
            {Object.keys(savedMeals).length === 0 ? <Empty icon="🍱">{t('af.mealsEmpty')}</Empty> : (
              <ul className="list">
                {Object.values(savedMeals).map((m) => {
                  const kcal = m.items.reduce((a, i) => a + i.nutrients.calories, 0);
                  return (
                    <li key={m.id} className="list-item" style={{ cursor: 'default' }}>
                      <div className="grow">
                        <div className="title">{m.name}</div>
                        <div className="sub">{m.items.map((i) => entryName(i)).join(', ')}</div>
                      </div>
                      <span className="value">{fmtNum(energy(kcal, profile))}</span>
                      <button className="btn small" onClick={() => {
                        m.items.forEach((i) => addFoodEntry({ ...i, date, meal }));
                        toast(t('af.mealAdded', { name: m.name }));
                        nav(`/?date=${date}`);
                      }}>{t('common.add')}</button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </main>

      <Sheet open={scan} onClose={() => setScan(false)} title={t('af.scanTitle')}>
        {scan && <BarcodeScanner onDetected={onBarcode} />}
      </Sheet>

      <QuickAdd open={quick} onClose={() => setQuick(false)} onSave={(name, kcal, c, p, f) => {
        addFoodEntry({
          date, meal, food_id: 'quick', food_name: name || t('af.quickDefault'), serving_label: t('common.servingWord'), serving_grams: 0, quantity: 1,
          nutrients: { calories: kcal, carbs: c, protein: p, fat: f },
        });
        toast(t('af.added'));
        nav(`/?date=${date}`);
      }} />
    </>
  );
}

function QuickAdd({ open, onClose, onSave }: { open: boolean; onClose: () => void; onSave: (name: string, kcal: number, c: number, p: number, f: number) => void }) {
  const t = useT();
  const [name, setName] = useState('');
  const [kcal, setKcal] = useState('');
  const [c, setC] = useState('');
  const [p, setP] = useState('');
  const [f, setF] = useState('');
  return (
    <Sheet open={open} onClose={onClose} title={t('af.quickTitle')}>
      <label className="field"><span>{t('af.quickDesc')}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('af.quickPh')} /></label>
      <label className="field"><span>{t('af.quickKcal')}</span><input className="input" type="number" inputMode="decimal" value={kcal} onChange={(e) => setKcal(e.target.value)} /></label>
      <div className="grid-3">
        <label className="field"><span>{t('af.carbsG')}</span><input className="input" type="number" inputMode="decimal" value={c} onChange={(e) => setC(e.target.value)} /></label>
        <label className="field"><span>{t('af.proteinG')}</span><input className="input" type="number" inputMode="decimal" value={p} onChange={(e) => setP(e.target.value)} /></label>
        <label className="field"><span>{t('af.fatG')}</span><input className="input" type="number" inputMode="decimal" value={f} onChange={(e) => setF(e.target.value)} /></label>
      </div>
      <button className="btn block" disabled={!(Number(kcal) > 0)} onClick={() => onSave(name.trim(), Number(kcal), Number(c) || 0, Number(p) || 0, Number(f) || 0)}>{t('common.add')}</button>
    </Sheet>
  );
}
