import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MEALS, type Nutrients } from '../types';
import { Seg, TopBar } from '../components/ui';
import { addDays, dayShort, energy, energyUnit, fmtNum, shortDate, todayISO } from '../lib/format';
import { entryName, mealLabel, useGoals, useT } from '../lib/hooks';
import { NUTRIENT_KEYS, NUTRIENT_LABELS, emptyNutrients, macroCaloriePct, nutrientLabel, sumNutrients } from '../lib/nutrition';
import { useStore } from '../lib/store';

type Period = '7' | '30' | '90';

const MEAL_COLORS = ['#ff9a3d', '#f4c542', '#3b82f6', '#14b8a6', '#a855f7', '#17a673'];

export default function Reports() {
  const t = useT();
  const [period, setPeriod] = useState<Period>('7');
  const [end, setEnd] = useState(todayISO());
  const entries = useStore((s) => s.entries);
  const exercises = useStore((s) => s.exercises);
  const water = useStore((s) => s.water);
  const profile = useStore((s) => s.profile);
  const goals = useGoals(end);
  const days = Number(period);
  const start = addDays(end, -(days - 1));

  const r = useMemo(() => {
    const list = Object.values(entries).filter((e) => e.date >= start && e.date <= end);
    const ex = Object.values(exercises).filter((e) => e.date >= start && e.date <= end);
    const byDay: { date: string; label: string; kcal: number; burn: number; water: number }[] = [];
    for (let i = 0; i < days; i++) {
      const d = addDays(start, i);
      const de = list.filter((e) => e.date === d);
      const tot = de.length ? sumNutrients(de.map((e) => e.nutrients)) : emptyNutrients();
      byDay.push({
        date: d,
        label: days <= 7 ? dayShort(d) : shortDate(d),
        kcal: Math.round(energy(tot.calories, profile)),
        burn: Math.round(energy(ex.filter((e) => e.date === d).reduce((a, e) => a + e.calories, 0), profile)),
        water: Math.round(((water[d]?.ml ?? 0) / 1000) * 100) / 100,
      });
    }
    const loggedDays = byDay.filter((d) => d.kcal > 0).length;
    const total: Nutrients = list.length ? sumNutrients(list.map((e) => e.nutrients)) : emptyNutrients();
    const avg = (v: number) => (loggedDays ? v / loggedDays : 0);
    const perMeal = MEALS.map((m) => ({
      key: m.key,
      value: Math.round(list.filter((e) => e.meal === m.key).reduce((a, e) => a + e.nutrients.calories, 0)),
    }));
    const topFoods = Object.values(
      list.reduce<Record<string, { name: string; kcal: number; n: number }>>((acc, e) => {
        acc[e.food_id] ??= { name: entryName(e), kcal: 0, n: 0 };
        acc[e.food_id].kcal += e.nutrients.calories;
        acc[e.food_id].n += 1;
        return acc;
      }, {}),
    ).sort((a, b) => b.kcal - a.kcal).slice(0, 8);
    const waterDays = byDay.filter((d) => d.water > 0);
    const waterAvg = waterDays.length ? waterDays.reduce((a, d) => a + d.water, 0) / waterDays.length : 0;
    const waterGoalDays = byDay.filter((d) => d.water * 1000 >= profile.water_goal_ml).length;
    const daysUnder = byDay.filter((d) => d.kcal > 0 && d.kcal <= energy(goals.calories, profile) + d.burn).length;
    return { byDay, loggedDays, total, avg, perMeal, topFoods, waterAvg, waterGoalDays, burnTotal: ex.reduce((a, e) => a + e.calories, 0), daysUnder };
  }, [entries, exercises, water, start, end, days, profile, goals.calories]);

  const pct = macroCaloriePct(r.total);
  const macroPie = [
    { name: t('common.carbs'), value: pct.carbs, color: 'var(--carbs)' },
    { name: t('common.protein'), value: pct.protein, color: 'var(--protein)' },
    { name: t('common.fat'), value: pct.fat, color: 'var(--fat)' },
  ];
  const unit = energyUnit(profile);
  const tooltipStyle = { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 };
  const mealTotal = r.perMeal.reduce((a, x) => a + x.value, 0);

  return (
    <>
      <TopBar title={t('rp.title')} />
      <main className="page">
        <Seg<Period> value={period} onChange={setPeriod} options={[{ value: '7', label: t('rp.week') }, { value: '30', label: t('rp.month') }, { value: '90', label: t('rp.3m') }]} />
        <div className="datenav mt">
          <button className="icon-btn" aria-label={t('rp.prev')} onClick={() => setEnd(addDays(end, -days))}>‹</button>
          <span className="label">{shortDate(start)} – {shortDate(end)}</span>
          <button className="icon-btn" aria-label={t('rp.next')} disabled={end >= todayISO()} onClick={() => setEnd(addDays(end, days) > todayISO() ? todayISO() : addDays(end, days))}>›</button>
        </div>

        <div className="stat-grid mb">
          <div className="stat"><div className="k">{t('rp.avgIn')}</div><div className="v">{fmtNum(energy(r.avg(r.total.calories), profile))}</div><div className="k">{t('rp.perDay', { unit })}</div></div>
          <div className="stat"><div className="k">{t('rp.goal')}</div><div className="v">{fmtNum(energy(goals.calories, profile))}</div><div className="k">{t('rp.perDay', { unit })}</div></div>
          <div className="stat"><div className="k">{t('rp.onTarget')}</div><div className="v">{r.daysUnder}/{r.loggedDays}</div><div className="k">{t('rp.days')}</div></div>
        </div>

        <div className="card">
          <div className="card-title"><h3>{t('rp.calories')}</h3><span className="muted small">{unit}</span></div>
          <div className="chart-box">
            <ResponsiveContainer>
              <BarChart data={r.byDay} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-3)' }} tickLine={false} axisLine={false} minTickGap={8} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-3)' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${fmtNum(Number(v))} ${unit}`, n === 'kcal' ? t('rp.in') : t('rp.burned')]} />
                <ReferenceLine y={energy(goals.calories, profile)} stroke="var(--ok)" strokeDasharray="4 4" />
                <Bar dataKey="kcal" fill="var(--brand)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="burn" fill="var(--ok)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="small muted" style={{ margin: 0 }}>{t('rp.legend')}</p>
        </div>

        <div className="card" data-testid="water-report">
          <div className="card-title"><h3>💧 {t('rp.water')}</h3><span className="muted small">{r.waterGoalDays}/{days} ✓</span></div>
          <div className="chart-box" style={{ height: 180 }}>
            <ResponsiveContainer>
              <BarChart data={r.byDay} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-3)' }} tickLine={false} axisLine={false} minTickGap={8} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-3)' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${fmtNum(Number(v), 2)} L`, t('rp.water')]} />
                <ReferenceLine y={profile.water_goal_ml / 1000} stroke="var(--water)" strokeDasharray="4 4" />
                <Bar dataKey="water" fill="var(--water)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="small muted" style={{ margin: 0 }}>{t('rp.waterLegend')}</p>
        </div>

        <div className="card">
          <div className="card-title"><h3>{t('rp.macros')}</h3></div>
          {r.total.calories === 0 ? <p className="muted small">{t('rp.noData')}</p> : (
            <div className="row">
              <div style={{ width: 140, height: 140 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={macroPie} dataKey="value" innerRadius={40} outerRadius={64} paddingAngle={2} isAnimationActive={false}>
                      {macroPie.map((m) => <Cell key={m.name} fill={m.color} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ flex: 1 }}>
                {macroPie.map((m) => (
                  <div key={m.name} className="row between" style={{ padding: '4px 0' }}>
                    <span><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 3, background: m.color, marginRight: 6 }} />{m.name}</span>
                    <b>{m.value}%</b>
                  </div>
                ))}
                <div className="small muted">{t('rp.goalMacros', { c: profile.macro_pct.carbs, p: profile.macro_pct.protein, f: profile.macro_pct.fat })}</div>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-title"><h3>{t('rp.byMeal')}</h3></div>
          {mealTotal === 0 ? <p className="muted small">{t('rp.noData')}</p> : r.perMeal.map((m, i) => (
            <div key={m.key} className="macro" style={{ marginBottom: 8 }}>
              <div className="name"><span>{mealLabel(m.key)}</span><span>{Math.round((m.value / mealTotal) * 100)}%</span></div>
              <div className="bar"><div style={{ width: (m.value / mealTotal) * 100 + '%', background: MEAL_COLORS[i] }} /></div>
            </div>
          ))}
        </div>

        <div className="card flush">
          <div className="card-title" style={{ padding: '16px 16px 0' }}><h3>{t('rp.avgNutrients')}</h3></div>
          <ul className="list">
            {NUTRIENT_KEYS.filter((k) => r.total[k] !== undefined).map((k) => {
              const meta = NUTRIENT_LABELS[k];
              const v = r.avg(r.total[k] ?? 0);
              return (
                <li key={k} className="list-item" style={{ cursor: 'default', padding: '9px 16px' }}>
                  <span className="grow">{nutrientLabel(k)}</span>
                  <span className="value">{k === 'calories' ? `${fmtNum(energy(v, profile))} ${unit}` : `${fmtNum(v, meta.unit === 'mg' ? 0 : 1)} ${meta.unit}`}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="card flush">
          <div className="card-title" style={{ padding: '16px 16px 0' }}><h3>{t('rp.topFoods')}</h3></div>
          {r.topFoods.length === 0 ? <p className="muted small" style={{ padding: 16 }}>{t('rp.noData')}</p> : (
            <ul className="list">
              {r.topFoods.map((f) => (
                <li key={f.name} className="list-item" style={{ cursor: 'default' }}>
                  <div className="grow"><div className="title">{f.name}</div><div className="sub">{t('rp.times', { n: f.n })}</div></div>
                  <span className="value">{fmtNum(energy(f.kcal, profile))} {unit}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="stat-grid">
          <div className="stat"><div className="k">{t('rp.totalEx')}</div><div className="v">{fmtNum(energy(r.burnTotal, profile))}</div><div className="k">{unit}</div></div>
          <div className="stat"><div className="k">{t('rp.avgWater')}</div><div className="v">{fmtNum(r.waterAvg, 1)}</div><div className="k">{t('rp.lPerDay')}</div></div>
          <div className="stat"><div className="k">{t('rp.loggedDays')}</div><div className="v">{r.loggedDays}</div><div className="k">/{days}</div></div>
        </div>
      </main>
    </>
  );
}
