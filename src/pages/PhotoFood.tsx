import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { isMealType, type MealType } from '../types';
import { builtinFood } from '../data/foods';
import { TopBar, toast } from '../components/ui';
import { energy, energyUnit, fmtNum, todayISO } from '../lib/format';
import { mealLabel, useT } from '../lib/hooks';
import { nutrientsForFood } from '../lib/nutrition';
import { addFoodEntry, useStore } from '../lib/store';
import { DOWNLOAD_MB, loadRecognizer } from '../lib/recognizer';
import type { RecognitionResult } from '../lib/recognizer/score';
import { mealByTime } from './AddFood';

type Phase = 'idle' | 'loading' | 'analyzing' | 'done' | 'error';

interface Pick {
  checked: boolean;
  servingIdx: number;
  qty: string;
}

/**
 * Thresholds measured on held-out test photos (scripts/eval-*, see README):
 * - top score ≥ 0.7 → shown as "Best match" and preselected; correct 91% (Turkish dishes) / 98% (other foods)
 * - top score < 0.3 → "not sure" warning; correct only 17% (Turkish) / 62% (other)
 * Scores are not calibrated probabilities, so no percentage is shown to the user.
 */
const CONFIDENT = 0.7;
const UNSURE = 0.3;

export default function PhotoFood() {
  const t = useT();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const date = params.get('date') || todayISO();
  const mealParam = params.get('meal');
  const meal: MealType = isMealType(mealParam) ? mealParam : mealByTime();
  const profile = useStore((s) => s.profile);

  const [phase, setPhase] = useState<Phase>('idle');
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<RecognitionResult | null>(null);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const analyze = async (file: File | undefined) => {
    if (!file) return;
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(file); });
    setResult(null);
    setPhase('loading');
    try {
      const rec = await loadRecognizer((p) => setProgress({ loaded: p.loadedMB, total: p.totalMB }));
      setPhase('analyzing');
      const res = await rec.recognize(file);
      const next: Record<string, Pick> = {};
      res.suggestions.forEach((s, i) => {
        next[s.id] = { checked: i === 0 && !res.nonFood && s.prob >= CONFIDENT, servingIdx: 0, qty: '1' };
      });
      setPicks(next);
      setResult(res);
      setPhase('done');
    } catch (e) {
      console.warn('[Caltag] recognition failed', e);
      setPhase('error');
    }
  };

  const update = (id: string, patch: Partial<Pick>) => setPicks((p) => ({ ...p, [id]: { ...p[id], ...patch } }));
  const selected = result?.suggestions.filter((s) => picks[s.id]?.checked) ?? [];

  const addSelected = () => {
    let n = 0;
    for (const s of selected) {
      const food = builtinFood(s.id);
      const pick = picks[s.id];
      const q = Number(pick.qty.replace(',', '.'));
      if (!food || !(q > 0)) continue;
      const serving = food.servings[pick.servingIdx] ?? food.servings[0];
      addFoodEntry({
        date, meal, food_id: food.id, food_name: food.name, serving_label: serving.label,
        serving_grams: serving.grams, quantity: q, nutrients: nutrientsForFood(food, serving.grams, q),
      });
      n++;
    }
    if (n) {
      toast(t('ph.added', { n }));
      nav(`/?date=${date}`);
    }
  };

  const top = result?.suggestions[0];
  const unsure = result && (!top || top.prob < UNSURE);
  const confident = !!result && !result.nonFood && !!top && top.prob >= CONFIDENT;

  return (
    <>
      <TopBar back title={t('ph.title')} />
      <main className="page no-nav">
        <p className="small muted" style={{ margin: '0 4px 10px' }}>{mealLabel(meal)} · {date}</p>

        {/* capture="environment" opens the rear camera on phones */}
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden data-testid="photo-camera" onChange={(e) => { void analyze(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={galleryRef} type="file" accept="image/*" hidden data-testid="photo-gallery" onChange={(e) => { void analyze(e.target.files?.[0]); e.target.value = ''; }} />

        {preview && <img className="photo-preview" src={preview} alt="" />}

        {phase === 'idle' && (
          <div className="card center">
            <div style={{ fontSize: 48, margin: '8px 0' }}>🍽️</div>
            <div className="btn-row">
              <button className="btn" onClick={() => cameraRef.current?.click()}>{t('ph.take')}</button>
              <button className="btn ghost" onClick={() => galleryRef.current?.click()}>{t('ph.pick')}</button>
            </div>
            <p className="small muted" style={{ marginBottom: 0 }}>🔒 {t('ph.privacy')}</p>
            <p className="small muted" style={{ marginBottom: 0 }}>{t('ph.firstTime', { mb: DOWNLOAD_MB })}</p>
          </div>
        )}

        {(phase === 'loading' || phase === 'analyzing') && (
          <div className="card center" role="status" aria-live="polite">
            <div className="spinner" aria-hidden />
            <p style={{ margin: '10px 0 0' }}>
              {phase === 'analyzing'
                ? t('ph.analyzing')
                : progress && progress.total > 1
                  ? t('ph.downloading', { loaded: fmtNum(progress.loaded, 0), total: fmtNum(progress.total, 0) })
                  : t('ph.preparing')}
            </p>
            {phase === 'loading' && progress && progress.total > 1 && (
              <div className="macro" style={{ marginTop: 10 }}>
                <div className="bar" style={{ height: 8 }}><div style={{ width: Math.min(100, (progress.loaded / progress.total) * 100) + '%', background: 'var(--brand)' }} /></div>
              </div>
            )}
          </div>
        )}

        {phase === 'error' && (
          <div className="card">
            <div className="banner warn">{t('ph.error')}</div>
            <button className="btn block" onClick={() => galleryRef.current?.click()}>{t('ph.retake')}</button>
          </div>
        )}

        {phase === 'done' && result && (
          <>
            {result.nonFood ? (
              <div className="banner warn">{t('ph.noFood')}</div>
            ) : unsure ? (
              <div className="banner warn">{t('ph.lowConfidence')}</div>
            ) : null}

            <div className="section-label">{t('ph.suggestions')}</div>
            <p className="small muted" style={{ margin: '0 4px 8px' }}>{t('ph.pickHint')}</p>
            <div className="card flush" data-testid="photo-suggestions">
              <ul className="list">
                {result.suggestions.map((s) => {
                  const food = builtinFood(s.id);
                  if (!food) return null;
                  const pick = picks[s.id];
                  const serving = food.servings[pick.servingIdx] ?? food.servings[0];
                  const q = Math.max(0, Number(pick.qty.replace(',', '.')) || 0);
                  const kcal = nutrientsForFood(food, serving.grams, q).calories;
                  return (
                    <li key={s.id} data-food-id={s.id} className={'suggestion' + (pick.checked ? ' on' : '')}>
                      <label className="row" style={{ cursor: 'pointer' }}>
                        <input type="checkbox" checked={pick.checked} aria-label={t('ph.selectAria', { name: food.name })} onChange={(e) => update(s.id, { checked: e.target.checked })} />
                        <span style={{ flex: 1, minWidth: 0 }}>
                          <span className="title" style={{ display: 'block', fontWeight: 600 }}>{food.name}</span>
                          {confident && s.id === top?.id && <span className="pill ok" style={{ marginTop: 4, display: 'inline-block' }}>✓ {t('ph.best')}</span>}
                        </span>
                        <span className="value">{fmtNum(energy(kcal, profile))} {energyUnit(profile)}</span>
                      </label>
                      {pick.checked && (
                        <div className="grid-2" style={{ marginTop: 8 }}>
                          <input className="input" inputMode="decimal" value={pick.qty} aria-label={t('common.amount')} onChange={(e) => update(s.id, { qty: e.target.value })} />
                          <select className="input" value={pick.servingIdx} aria-label={t('common.serving')} onChange={(e) => update(s.id, { servingIdx: Number(e.target.value) })}>
                            {food.servings.map((sv, i) => <option key={i} value={i}>{sv.label}{/^\d+ ?g$/.test(sv.label) ? '' : ` (${fmtNum(sv.grams, 1)} g)`}</option>)}
                          </select>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>

            <p className="small muted" style={{ margin: '8px 4px' }}>⚖️ {t('ph.disclaimer')}</p>
            <button className="btn block mb" disabled={selected.length === 0} onClick={addSelected}>{t('ph.addSelected', { n: selected.length })}</button>
            <div className="btn-row">
              <button className="btn ghost" onClick={() => galleryRef.current?.click()}>{t('ph.retake')}</button>
              <Link className="btn ghost" to={`/add?meal=${meal}&date=${date}`}>{t('ph.notListed')}</Link>
            </div>
          </>
        )}
      </main>
    </>
  );
}
