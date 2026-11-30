import { Link } from 'react-router-dom';
import { Empty, TopBar } from '../components/ui';
import { energy, energyUnit, fmtNum } from '../lib/format';
import { recipeToFood, useT } from '../lib/hooks';
import { scaleNutrients } from '../lib/nutrition';
import { useStore } from '../lib/store';

export default function Recipes() {
  const t = useT();
  const recipes = useStore((s) => s.recipes);
  const profile = useStore((s) => s.profile);
  const list = Object.values(recipes).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <TopBar back title={t('rc.title')} right={<Link to="/recipe" className="icon-btn" aria-label={t('rc.new')}>＋</Link>} />
      <main className="page no-nav">
        <div className="card flush">
          {list.length === 0 ? (
            <Empty icon="📖">
              {t('rc.empty')}
              <div className="mt"><Link className="btn" to="/recipe">{t('rc.create')}</Link></div>
            </Empty>
          ) : (
            <ul className="list">
              {list.map((r) => {
                const f = recipeToFood(r);
                const n = scaleNutrients(f.per100, f.servings[0].grams);
                return (
                  <li key={r.id}>
                    <Link className="list-item" to={`/recipe/${r.id}`}>
                      <div className="grow">
                        <div className="title">{r.name}</div>
                        <div className="sub">{t('rc.meta', { s: r.servings, i: r.ingredients.length })}{r.prep_minutes ? ` · ${t('ex.minN', { n: r.prep_minutes })}` : ''}</div>
                      </div>
                      <span className="value">{fmtNum(energy(n.calories, profile))} {energyUnit(profile)}<div className="small muted">{t('rc.perServingShort')}</div></span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>
    </>
  );
}
