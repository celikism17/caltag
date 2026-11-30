/**
 * Abonelik / deneme süresi mantığı.
 * Kural: Uygulama ilk 3 ay (90 gün) ücretsiz. Sonrasında $9.90 abonelik gerekir.
 * Sunucu tarafında aynı kural Supabase'deki `has_access()` fonksiyonu ve RLS ile zorlanır.
 */
export const TRIAL_DAYS = Number(import.meta.env.VITE_TRIAL_DAYS ?? 90) || 90;
export const PRICE_LABEL = (import.meta.env.VITE_PRICE_LABEL as string | undefined) || '$9.90';


export type SubStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'incomplete' | 'unpaid' | 'none';

export interface AccessState {
  /** Uygulamayı kullanabilir mi? */
  hasAccess: boolean;
  /** Ücretsiz deneme süresinde mi? */
  inTrial: boolean;
  /** Ücretli abonelik aktif mi? */
  isPremium: boolean;
  trialEndsAt: Date;
  daysLeft: number;
  subscriptionStatus: SubStatus;
  periodEnd: Date | null;
}

export function trialEnd(trialStartedAt: string | Date, days = TRIAL_DAYS): Date {
  const d = new Date(trialStartedAt);
  return new Date(d.getTime() + days * 86400000);
}

export function computeAccess(
  trialStartedAt: string | Date,
  sub: { status: SubStatus; current_period_end: string | null } | null,
  now: Date = new Date(),
  days = TRIAL_DAYS,
): AccessState {
  const end = trialEnd(trialStartedAt, days);
  const msLeft = end.getTime() - now.getTime();
  const inTrial = msLeft > 0;
  const periodEnd = sub?.current_period_end ? new Date(sub.current_period_end) : null;
  const status: SubStatus = sub?.status ?? 'none';
  // İptal edilmiş olsa bile ödenmiş dönem bitene kadar erişim devam eder.
  const paidPeriodValid = periodEnd !== null && periodEnd.getTime() > now.getTime();
  const isPremium = (status === 'active' || status === 'trialing' || status === 'past_due' || status === 'canceled') && paidPeriodValid;
  return {
    hasAccess: inTrial || isPremium,
    inTrial,
    isPremium,
    trialEndsAt: end,
    daysLeft: Math.max(0, Math.ceil(msLeft / 86400000)),
    subscriptionStatus: status,
    periodEnd,
  };
}
