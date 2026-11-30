import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { Food, Nutrients } from '../types';
import { TopBar, toast } from '../components/ui';
import { nowISO, uid } from '../lib/format';
import { NUTRIENT_LABELS, nutrientLabel } from '../lib/nutrition';
import { useT } from '../lib/hooks';
import { put, remove, useStore } from '../lib/store';

const FIELDS: (keyof Nutrients)[] = ['calories', 'carbs', 'protein', 'fat', 'sat_fat', 'trans_fat', 'sugar', 'fiber', 'sodium', 'cholesterol', 'potassium', 'calcium', 'iron'];

export default function CustomFood() {
  const t = useT();
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const existing = useStore((s) => (id ? s.customFoods[id] : undefined));

  const [name, setName] = useState(existing?.name ?? '');
  const [brand, setBrand] = useState(existing?.brand ?? '');
  const [barcode, setBarcode] = useState(existing?.barcode ?? params.get('barcode') ?? '');
  const [servingLabel, setServingLabel] = useState(existing?.servings[0]?.label ?? t('cf.defaultServing'));
  const [servingGrams, setServingGrams] = useState(String(existing?.servings[0]?.grams ?? 100));
  // Kullanıcı değerleri porsiyon başına girer (etiketlerde olduğu gibi)
  const initialVals: Record<string, string> = {};
  if (existing) {
    const g = existing.servings[0]?.grams ?? 100;
    for (const k of FIELDS) {
      const v = existing.per100[k];
      if (typeof v === 'number') initialVals[k] = String(Math.round((v * g) / 100 * 100) / 100);
    }
  }
  const [vals, setVals] = useState<Record<string, string>>(initialVals);

  const grams = Number(servingGrams.replace(',', '.'));
  const ok = name.trim() && grams > 0 && Number(vals.calories) >= 0 && vals.calories !== undefined && vals.calories !== '';

  const save = () => {
    const per100: Nutrients = { calories: 0, protein: 0, carbs: 0, fat: 0 };
    for (const k of FIELDS) {
      const raw = vals[k];
      if (raw !== undefined && raw !== '') (per100 as unknown as Record<string, number>)[k] = Math.round((Number(raw.replace(',', '.')) / grams) * 100 * 100) / 100;
    }
    const servings = [{ label: servingLabel.trim() || t('cf.defaultServing'), grams }];
    if (grams !== 100) servings.push({ label: '100 g', grams: 100 });
    servings.push({ label: '1 g', grams: 1 });
    const food: Food = {
      id: existing?.id ?? 'c-' + uid(),
      name: name.trim(),
      brand: brand.trim() || undefined,
      barcode: barcode.trim() || undefined,
      source: 'custom',
      per100,
      servings,
      updated_at: nowISO(),
    };
    put('customFoods', food);
    toast(t('cf.saved'));
    const meal = params.get('meal');
    if (meal) nav(`/food/${encodeURIComponent(food.id)}?meal=${meal}&date=${params.get('date') ?? ''}`, { replace: true });
    else nav(-1);
  };

  return (
    <>
      <TopBar back title={existing ? t('cf.editTitle') : t('cf.newTitle')} />
      <main className="page no-nav">
        <div className="card">
          <label className="field"><span>{t('cf.name')}</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('cf.namePh')} /></label>
          <label className="field"><span>{t('cf.brand')}</span><input className="input" value={brand} onChange={(e) => setBrand(e.target.value)} /></label>
          <label className="field"><span>{t('cf.barcode')}</span><input className="input" inputMode="numeric" value={barcode} onChange={(e) => setBarcode(e.target.value)} /></label>
          <div className="grid-2">
            <label className="field"><span>{t('cf.servingName')}</span><input className="input" value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} /></label>
            <label className="field"><span>{t('cf.servingSize')}</span><input className="input" inputMode="decimal" value={servingGrams} onChange={(e) => setServingGrams(e.target.value)} /></label>
          </div>
        </div>
        <div className="section-label">{t('cf.perServing')}</div>
        <div className="card">
          <div className="grid-2">
            {FIELDS.map((k) => (
              <label key={k} className="field">
                <span>{nutrientLabel(k)} ({NUTRIENT_LABELS[k].unit}){k === 'calories' ? ' *' : ''}</span>
                <input className="input" inputMode="decimal" value={vals[k] ?? ''} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} />
              </label>
            ))}
          </div>
        </div>
        <div className="btn-row">
          <button className="btn" disabled={!ok} onClick={save}>{t('common.save')}</button>
          {existing && (
            <button className="btn danger" style={{ flex: 'none' }} onClick={() => {
              if (!confirm(t('cf.deleteConfirm'))) return;
              remove('customFoods', existing.id);
              toast(t('common.deleted'));
              nav(-1);
            }}>{t('common.delete')}</button>
          )}
        </div>
      </main>
    </>
  );
}
