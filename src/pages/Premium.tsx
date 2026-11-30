import { Link } from 'react-router-dom';
import { TopBar } from '../components/ui';
import { signOut } from '../lib/auth';
import { fmtDate } from '../lib/format';
import { useAccess, useT } from '../lib/hooks';
import { useStore } from '../lib/store';
import { PRICE_LABEL, TRIAL_DAYS } from '../lib/subscription';
import { isCloudEnabled } from '../lib/firebase';
import type { TKey } from '../i18n';

const FEATURES: TKey[] = ['pr.f1', 'pr.f2', 'pr.f3', 'pr.f4', 'pr.f5', 'pr.f6', 'pr.f7', 'pr.f8'];

/**
 * Subscription status page / paywall.
 * Purchases happen through the App Store / Google Play (to be wired with RevenueCat in the mobile build);
 * the subscription state is read from Firestore `subscriptions/{uid}`.
 */
export default function Premium() {
  const t = useT();
  const access = useAccess();
  const cloud = useStore((s) => s.cloud);
  const locked = !access.hasAccess;
  const period = t('pr.period');

  return (
    <>
      <TopBar back={locked ? undefined : true} title={t('pr.title')} />
      <main className="page no-nav">
        <div className="hero">
          {access.isPremium ? (
            <>
              <h2>{t('pr.youArePremium')}</h2>
              <p style={{ margin: 0 }}>
                {access.subscriptionStatus === 'canceled' ? t('pr.canceledUntil') : t('pr.nextRenewal')}{' '}
                <b>{access.periodEnd ? fmtDate(access.periodEnd) : '-'}</b>
              </p>
            </>
          ) : locked ? (
            <>
              <h2>{t('pr.trialOverTitle')}</h2>
              <p style={{ margin: 0 }}>{t('pr.trialOverText', { days: TRIAL_DAYS })}</p>
            </>
          ) : (
            <>
              <h2>{t('pr.daysLeftTitle', { n: access.daysLeft })}</h2>
              <p style={{ margin: 0 }}>{t('pr.trialEndsText', { d: fmtDate(access.trialEndsAt) })}</p>
            </>
          )}
        </div>

        <div className="card center">
          <div className="muted small">{t('pr.firstFree', { n: Math.round(TRIAL_DAYS / 30) })}</div>
          <div className="price">{PRICE_LABEL}<span style={{ fontSize: 18, fontWeight: 600 }}>/{period}</span></div>
          <div className="muted small">{t('pr.cancelAnytime')}</div>
        </div>

        <div className="card">
          <h3 className="mb">{t('pr.included')}</h3>
          <ul className="check-list">{FEATURES.map((f) => <li key={f}>{t(f)}</li>)}</ul>
        </div>

        {!isCloudEnabled ? (
          <div className="banner warn">{t('pr.notConfigured')}</div>
        ) : access.isPremium ? (
          <div className="banner info">{t('pr.manageStore')}</div>
        ) : (
          <div className="banner info">{t('pr.storeOnly')}</div>
        )}

        <p className="small muted center mt">{t('pr.secure')}</p>
        {!locked && <Link className="btn ghost block mt" to="/">{t('common.backToDiary')}</Link>}
        {locked && cloud && <button className="btn ghost block mt" onClick={() => void signOut()}>{t('pr.signOut')}</button>}
      </main>
    </>
  );
}
