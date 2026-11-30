import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { Food, Recipe, RecipeIngredient } from '../types';
import { builtinFoods, builtinSearchText } from '../data/foods';
import { Sheet, TopBar, toast } from '../components/ui';
import { energy, energyUnit, fmtNum, normalize, nowISO, uid } from '../lib/format';
import { recipeToFood, useT } from '../lib/hooks';
import { nutrientsForFood, scaleNutrients } from '../lib/nutrition';
import { searchOFF } from '../lib/openfoodfacts';
import { put, remove, useStore } from '../lib/store';

export default function RecipeEdit() {
  const t = useT();
  const { id } = useParams();
  const nav = useNavigate();
  const existing = useStore((s) => (id ? s.recipes[id] : undefined));
  const customFoods = useStore((s) => s.customFoods);
  const profile = useStore((s) => s.profile);

  const [name, setName] = useState(existing?.name ?? '');
  const [servings, setServings] = useState(String(existing?.servings ?? 4));
  const [prep, setPrep] = useState(existing?.prep_minutes ? String(existing.prep_minutes) : '');
  const [instructions, setInstructions] = useState(existing?.instructions ?? '');
  const [ings, setIngs] = useState<RecipeIngredient[]>(existing?.ingredients ?? []);
  const [picker, setPicker] = useState(false);
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState<Food[]>([]);
  const [chosen, setChosen] = useState<Food | null>(null);
  const [cServing, setCServing] = useState(0);
  const [cQty, setCQty] = useState('1');

  const nq = normalize(q);
  const results = useMemo(() => {
    if (nq.length < 2) return [];
    return [
      ...Object.values(customFoods).filter((f) => normalize(f.name).includes(nq)),
      ...builtinFoods().filter((f) => normalize(f.name).includes(nq) || normalize(builtinSearchText(f.id)).includes(nq)),
    ].slice(0, 30);
  }, [nq, customFoods]);

  const draft: Recipe = {
    id: existing?.id ?? 'draft', name, servings: Math.max(1, Number(servings) || 1), ingredients: ings,
    instructions, prep_minutes: Number(prep) || undefined, created_at: existing?.created_at ?? nowISO(), updated_at: nowISO(),
  };
  const asFood = recipeToFood(draft);
  const perServing = scaleNutrients(asFood.per100, asFood.servings[0].grams);

  const save = () => {
    const now = nowISO();
    const r: Recipe = { ...draft, id: existing?.id ?? uid(), created_at: existing?.created_at ?? now, updated_at: now };
    put('recipes', r);
    toast(t('rc.saved'));
    nav('/recipes', { replace: true });
  };

  return (
    <>
      <TopBar back title={existing ? t('rc.editTitle') : t('rc.newTitle')} />
      <main className="page no-nav">
        <div className="card">
          <label className="field"><span>{t('rc.name')}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('rc.namePh')} /></label>
          <div className="grid-2">
            <label className="field"><span>{t('rc.servings')}</span><input className="input" type="number" min={1} value={servings} onChange={(e) => setServings(e.target.value)} /></label>
            <label className="field"><span>{t('rc.prep')}</span><input className="input" type="number" min={0} value={prep} onChange={(e) => setPrep(e.target.value)} /></label>
          </div>
        </div>

        <div className="card">
          <div className="card-title"><h3>{t('rc.perServing')}</h3><span className="pill brand">{fmtNum(energy(perServing.calories, profile))} {energyUnit(profile)}</span></div>
          <div className="grid-3">
            <div><div className="muted small">{t('common.carbs')}</div><b>{fmtNum(perServing.carbs, 1)} g</b></div>
            <div><div className="muted small">{t('common.protein')}</div><b>{fmtNum(perServing.protein, 1)} g</b></div>
            <div><div className="muted small">{t('common.fat')}</div><b>{fmtNum(perServing.fat, 1)} g</b></div>
          </div>
        </div>

        <div className="section-label">{t('rc.ingredients')}</div>
        <div className="card flush">
          <ul className="list">
            {ings.map((ing, i) => (
              <li key={i} className="list-item" style={{ cursor: 'default' }}>
                <div className="grow">
                  <div className="title">{ing.food.name}</div>
                  <div className="sub">{fmtNum(ing.quantity, 2)} × {ing.serving_label}</div>
                </div>
                <span className="value">{fmtNum(energy(nutrientsForFood(ing.food, ing.serving_grams, ing.quantity).calories, profile))}</span>
                <button className="icon-btn" aria-label={t('rc.remove')} onClick={() => setIngs(ings.filter((_, j) => j !== i))}>✕</button>
              </li>
            ))}
          </ul>
          <div className="meal-actions"><button className="add-btn" onClick={() => { setPicker(true); setChosen(null); setQ(''); setRemote([]); }}>{t('rc.addIng')}</button></div>
        </div>

        <label className="field mt"><span>{t('rc.instructions')}</span><textarea className="input" rows={5} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></label>

        <div className="btn-row">
          <button className="btn" disabled={!name.trim() || ings.length === 0} onClick={save}>{t('rc.save')}</button>
          {existing && (
            <button className="btn danger" style={{ flex: 'none' }} onClick={() => {
              if (!confirm(t('rc.deleteConfirm'))) return;
              remove('recipes', existing.id);
              nav('/recipes', { replace: true });
            }}>{t('common.delete')}</button>
          )}
        </div>
      </main>

      <Sheet open={picker} onClose={() => setPicker(false)} title={chosen ? chosen.name : t('rc.pick')}>
        {!chosen ? (
          <>
            <div className="input-group mb">
              <input className="input" autoFocus placeholder={t('rc.searchPh')} value={q} onChange={(e) => setQ(e.target.value)} />
              <button className="btn small" disabled={q.trim().length < 3} onClick={async () => {
                try { setRemote(await searchOFF(q.trim())); } catch { toast(t('rc.searchFail')); }
              }}>{t('rc.branded')}</button>
            </div>
            <ul className="list">
              {[...results, ...remote].map((f) => (
                <li key={f.id}><button className="list-item" onClick={() => { setChosen(f); setCServing(0); setCQty('1'); }}>
                  <div className="grow"><div className="title">{f.name}</div><div className="sub">{f.brand ? f.brand + ' · ' : ''}{f.servings[0].label}</div></div>
                </button></li>
              ))}
            </ul>
          </>
        ) : (
          <>
            <div className="grid-2">
              <label className="field"><span>{t('common.amount')}</span><input className="input" inputMode="decimal" value={cQty} onChange={(e) => setCQty(e.target.value)} /></label>
              <label className="field"><span>{t('common.serving')}</span>
                <select className="input" value={cServing} onChange={(e) => setCServing(Number(e.target.value))}>
                  {chosen.servings.map((s, i) => <option key={i} value={i}>{s.label}</option>)}
                </select>
              </label>
            </div>
            <div className="btn-row">
              <button className="btn ghost" onClick={() => setChosen(null)}>{t('common.back')}</button>
              <button className="btn" disabled={!(Number(cQty.replace(',', '.')) > 0)} onClick={() => {
                const s = chosen.servings[cServing];
                setIngs([...ings, { food: chosen, serving_label: s.label, serving_grams: s.grams, quantity: Number(cQty.replace(',', '.')) }]);
                setPicker(false);
              }}>{t('common.add')}</button>
            </div>
          </>
        )}
      </Sheet>
    </>
  );
}
