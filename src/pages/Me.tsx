import { Link } from 'react-router-dom';
import { TopBar } from '../components/ui';
import { addDays, fmtEnergy, fmtWeight, todayISO } from '../lib/format';
import { useAccess, useGoals, useT } from '../lib/hooks';
import { bmi, bmiCategory, goalLabel } from '../lib/nutrition';
import type { TKey } from '../i18n';
import { useStore } from '../lib/store';

export default function Me() {
  const t = useT();
  const profile = useStore((s) => s.profile);
  const cloud = useStore((s) => s.cloud);
  const entries = useStore((s) => s.entries);
  const goals = useGoals();
  const access = useAccess();

  // Art arda kayıt girilen gün sayısı (seri). Bugün henüz kayıt yoksa seri dünden sayılır.
  const dates = new Set(Object.values(entries).map((e) => e.date));
  let streak = 0;
  let cursor = dates.has(todayISO()) ? todayISO() : addDays(todayISO(), -1);
  while (dates.has(cursor) && streak < 3650) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  const b = bmi(goals.weightKg, profile.height_cm);
  const items: { to: string; icon: string; label: TKey; sub?: string }[] = [
    { to: '/settings#goals', icon: '🎯', label: 'me.goals', sub: `${goalLabel(profile.goal)} · ${fmtEnergy(goals.calories, profile)}` },
    { to: '/weight', icon: '⚖️', label: 'me.weight', sub: `${fmtWeight(goals.weightKg, profile)} → ${fmtWeight(profile.goal_weight_kg, profile)}` },
    { to: '/recipes', icon: '📖', label: 'me.recipes' },
    { to: '/add?tab=mine', icon: '🥫', label: 'me.foods' },
    { to: '/add?tab=meals', icon: '🍱', label: 'me.meals' },
    { to: '/add?tab=favorites', icon: '⭐', label: 'me.favorites' },
    { to: '/journal', icon: '📝', label: 'me.journal' },
    { to: '/fasting', icon: '⏱️', label: 'me.fasting' },
    { to: '/community', icon: '👥', label: 'me.community' },
    { to: '/reports', icon: '📊', label: 'me.reports' },
    { to: '/settings', icon: '⚙️', label: 'me.settings' },
  ];

  return (
    <>
      <TopBar title={t('me.title')} />
      <main className="page">
        <div className="card row">
          <div className="avatar" style={{ width: 56, height: 56, fontSize: 22 }}>{(profile.name || cloud?.email || 'C').slice(0, 1).toLocaleUpperCase()}</div>
          <div style={{ flex: 1 }}>
            <h2 style={{ fontSize: 18 }}>{profile.name || t('me.defaultName')}</h2>
            <div className="small muted">{cloud?.email ?? t('me.local')}</div>
          </div>
        </div>

        <div className="stat-grid mb">
          <div className="stat"><div className="k">{t('me.streak')}</div><div className="v">🔥 {streak}</div><div className="k">{t('common.days')}</div></div>
          <div className="stat"><div className="k">{t('me.bmi')}</div><div className="v">{b}</div><div className="k">{bmiCategory(b)}</div></div>
          <div className="stat"><div className="k">{t('me.loggedDays')}</div><div className="v">{dates.size}</div><div className="k">{t('me.total')}</div></div>
        </div>

        <Link to="/premium" className="card row" style={{ color: 'inherit' }}>
          <span style={{ fontSize: 26 }}>{access.isPremium ? '👑' : '🎁'}</span>
          <div style={{ flex: 1 }}>
            <b>{access.isPremium ? t('me.premiumActive') : access.inTrial ? t('me.trialLeft', { n: access.daysLeft }) : t('me.trialOver')}</b>
            <div className="small muted">{access.isPremium ? t('me.manage') : t('me.details')}</div>
          </div>
          <span className="chev">›</span>
        </Link>

        <div className="card flush">
          <ul className="list">
            {items.map((i) => (
              <li key={i.to}>
                <Link to={i.to} className="list-item" style={{ color: 'inherit' }}>
                  <span style={{ fontSize: 20 }}>{i.icon}</span>
                  <div className="grow"><div className="title">{t(i.label)}</div>{i.sub && <div className="sub">{i.sub}</div>}</div>
                  <span className="chev">›</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </>
  );
}
