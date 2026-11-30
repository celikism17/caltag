import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Empty, Seg, Sheet, TopBar, toast } from '../components/ui';
import { addDays, fmtNum, fmtWeight, longDate, shortDate, todayISO, weightIn, weightOut } from '../lib/format';
import { useT } from '../lib/hooks';
import { bmi, bmiCategory } from '../lib/nutrition';
import { remove, setWeight, useStore } from '../lib/store';

type Range = '30' | '90' | '365' | 'all';

export default function Weight() {
  const t = useT();
  const weights = useStore((s) => s.weights);
  const profile = useStore((s) => s.profile);
  const [range, setRange] = useState<Range>('90');
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayISO());
  const [val, setVal] = useState('');
  const [note, setNote] = useState('');

  const sorted = useMemo(() => Object.values(weights).sort((a, b) => a.date.localeCompare(b.date)), [weights]);
  const latest = sorted[sorted.length - 1];
  const current = latest?.weight_kg ?? profile.start_weight_kg;
  const start = profile.start_weight_kg;
  const goal = profile.goal_weight_kg;
  const lost = start - current;
  const toGo = Math.abs(current - goal);
  const progress = start !== goal ? Math.max(0, Math.min(100, ((start - current) / (start - goal)) * 100)) : 100;
  const b = bmi(current, profile.height_cm);

  const from = range === 'all' ? '0000-00-00' : addDays(todayISO(), -Number(range));
  const data = sorted.filter((w) => w.date >= from).map((w) => ({ date: w.date, label: shortDate(w.date), v: weightOut(w.weight_kg, profile) }));

  const openAdd = (d = todayISO()) => {
    setDate(d);
    const ex = weights[d];
    setVal(ex ? String(weightOut(ex.weight_kg, profile)) : latest ? String(weightOut(latest.weight_kg, profile)) : '');
    setNote(ex?.note ?? '');
    setOpen(true);
  };

  return (
    <>
      <TopBar title={t('wt.title')} right={<button className="icon-btn" aria-label={t('wt.add')} onClick={() => openAdd()}>＋</button>} />
      <main className="page">
        <div className="stat-grid mb">
          <div className="stat"><div className="k">{t('wt.current')}</div><div className="v">{fmtWeight(current, profile)}</div></div>
          <div className="stat"><div className="k">{lost >= 0 ? t('wt.lost') : t('wt.gained')}</div><div className="v" style={{ color: (profile.goal === 'gain' ? lost <= 0 : lost >= 0) ? 'var(--ok)' : 'var(--bad)' }}>{fmtWeight(Math.abs(lost), profile)}</div></div>
          <div className="stat"><div className="k">{t('wt.toGo')}</div><div className="v">{fmtWeight(toGo, profile)}</div></div>
        </div>

        <div className="card">
          <div className="row between small"><span>{t('wt.start')} <b>{fmtWeight(start, profile)}</b></span><span>{t('wt.goal')} <b>{fmtWeight(goal, profile)}</b></span></div>
          <div className="macro"><div className="bar" style={{ height: 10 }}><div style={{ width: progress + '%', background: 'var(--ok)' }} /></div></div>
          <div className="small muted">{t('wt.progress', { p: Math.round(progress), b: fmtNum(b, 1), c: bmiCategory(b) })}</div>
        </div>

        <div className="card">
          <div className="card-title"><h3>{t('wt.chart')}</h3></div>
          <Seg<Range> value={range} onChange={setRange} options={[{ value: '30', label: t('wt.r1m') }, { value: '90', label: t('wt.r3m') }, { value: '365', label: t('wt.r1y') }, { value: 'all', label: t('wt.all') }]} />
          {data.length < 2 ? (
            <Empty icon="📈">{t('wt.needTwo')}</Empty>
          ) : (
            <div className="chart-box mt">
              <ResponsiveContainer>
                <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--ink-3)' }} tickLine={false} axisLine={false} minTickGap={20} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} tick={{ fontSize: 11, fill: 'var(--ink-3)' }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip formatter={(v) => [`${v} ${profile.units.weight}`, t('wt.tooltip')]} contentStyle={{ background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 10 }} />
                  <ReferenceLine y={weightOut(goal, profile)} stroke="var(--ok)" strokeDasharray="4 4" label={{ value: t('wt.goalLine'), fontSize: 11, fill: 'var(--ok)', position: 'insideTopRight' }} />
                  <Line type="monotone" dataKey="v" stroke="var(--brand)" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="section-label">{t('wt.history')}</div>
        <div className="card flush">
          {sorted.length === 0 ? <Empty icon="⚖️">{t('wt.empty')}</Empty> : (
            <ul className="list">
              {[...sorted].reverse().map((w, i, arr) => {
                const prev = arr[i + 1];
                const diff = prev ? w.weight_kg - prev.weight_kg : 0;
                return (
                  <li key={w.id}>
                    <button className="list-item" onClick={() => openAdd(w.date)}>
                      <div className="grow">
                        <div className="title">{fmtWeight(w.weight_kg, profile)}</div>
                        <div className="sub">{longDate(w.date)}{w.note ? ' · ' + w.note : ''}</div>
                      </div>
                      {prev && <span className={'pill ' + (diff < 0 ? 'ok' : diff > 0 ? 'bad' : '')}>{diff > 0 ? '+' : ''}{fmtNum(weightOut(diff, profile), 1)}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </main>

      <Sheet open={open} onClose={() => setOpen(false)} title={t('wt.entryTitle')}>
        <label className="field"><span>{t('common.date')}</span><input className="input" type="date" max={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field"><span>{t('wt.weight', { unit: profile.units.weight })}</span><input className="input" type="number" step="0.1" inputMode="decimal" autoFocus value={val} onChange={(e) => setVal(e.target.value)} /></label>
        <label className="field"><span>{t('common.note')}</span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('wt.notePh')} /></label>
        <div className="btn-row">
          <button className="btn" disabled={!(Number(val) > 0)} onClick={() => {
            setWeight(date, weightIn(Number(val), profile), note.trim() || undefined);
            setOpen(false);
            toast(t('wt.saved'));
          }}>{t('common.save')}</button>
          {weights[date] && <button className="btn danger" style={{ flex: 'none' }} onClick={() => { remove('weights', date); setOpen(false); toast(t('common.deleted')); }}>{t('common.delete')}</button>}
        </div>
      </Sheet>
    </>
  );
}
