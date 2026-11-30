import type { Nutrients, Profile } from '../types';
import { NUTRIENT_LABELS, nutrientLabel } from '../lib/nutrition';
import { useT } from '../lib/hooks';
import { energy, energyUnit, fmtNum } from '../lib/format';

function v(n: number | undefined, d = 1) {
  return n === undefined ? '-' : fmtNum(n, d);
}
function dv(n: number | undefined, key: keyof Nutrients) {
  const ref = NUTRIENT_LABELS[key].dv;
  if (n === undefined || !ref) return '';
  return `%${Math.round((n / ref) * 100)}`;
}

export function NutritionLabel({ n, servingText, profile }: { n: Nutrients; servingText: string; profile: Pick<Profile, 'units'> }) {
  const t = useT();
  const row = (key: keyof Nutrients, opts: { indent?: boolean; bold?: boolean; thick?: boolean } = {}) => {
    const meta = NUTRIENT_LABELS[key];
    const val = n[key];
    if (val === undefined && !['fat', 'carbs', 'protein'].includes(key)) return null;
    return (
      <div className={'r' + (opts.indent ? ' indent' : '') + (opts.bold ? ' bold' : '') + (opts.thick ? ' thick' : '')}>
        <span>{nutrientLabel(key)} {v(val, meta.unit === 'mg' ? 0 : 1)}{val !== undefined ? meta.unit : ''}</span>
        <span>{dv(val, key)}</span>
      </div>
    );
  };
  return (
    <div className="nlabel" aria-label={t('label.aria')}>
      <h3>{t('label.title')}</h3>
      <div className="r bold"><span>{t('label.serving')}</span><span>{servingText}</span></div>
      <div className="r thick bold" style={{ fontSize: 18 }}>
        <span>{t('label.energy')}</span>
        <span>{fmtNum(energy(n.calories, profile))} {energyUnit(profile)}</span>
      </div>
      <div className="r small muted" style={{ justifyContent: 'flex-end' }}><span>{t('label.dv')}</span></div>
      {row('fat', { bold: true })}
      {row('sat_fat', { indent: true })}
      {row('trans_fat', { indent: true })}
      {row('poly_fat', { indent: true })}
      {row('mono_fat', { indent: true })}
      {row('cholesterol', { bold: true })}
      {row('sodium', { bold: true })}
      {row('potassium')}
      {row('carbs', { bold: true })}
      {row('fiber', { indent: true })}
      {row('sugar', { indent: true })}
      {row('protein', { bold: true })}
      {n.calcium !== undefined && row('calcium', { thick: true })}
      {n.iron !== undefined && row('iron')}
      <p className="small muted" style={{ margin: '8px 0 0' }}>
        {t('label.footnote')}
      </p>
    </div>
  );
}
