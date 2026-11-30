import type { Session } from '@supabase/supabase-js';
import { flushQueue, getState, pullAndMerge, resetAllLocalData, setState } from './store';
import type { SubStatus } from './subscription';
import { supabase } from './supabase';
import { t } from '../i18n';

async function loadAccount(session: Session) {
  if (!supabase) return;
  const userId = session.user.id;
  const [{ data: prof }, { data: sub }] = await Promise.all([
    supabase.from('profiles').select('trial_started_at').eq('id', userId).maybeSingle(),
    supabase.from('subscriptions').select('status,current_period_end').eq('user_id', userId).maybeSingle(),
  ]);
  setState({
    cloud: {
      userId,
      email: session.user.email ?? '',
      // Profil satırı tetikleyici ile kayıt anında oluşturulur; yoksa hesabın oluşturulma tarihi kullanılır.
      trialStartedAt: (prof?.trial_started_at as string | undefined) ?? session.user.created_at,
      subscription: sub ? { status: sub.status as SubStatus, current_period_end: sub.current_period_end as string | null } : null,
    },
  });
}

let initialized = false;
export function initAuth(onReady: () => void) {
  if (initialized) return;
  initialized = true;
  if (!supabase) {
    onReady();
    return;
  }
  let readyCalled = false;
  const ready = () => {
    if (!readyCalled) {
      readyCalled = true;
      onReady();
    }
  };
  supabase.auth.getSession().then(async ({ data }) => {
    if (data.session) {
      await loadAccount(data.session);
      await pullAndMerge();
    }
    ready();
  }).catch(() => ready());

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_IN' && session && getState().cloud?.userId !== session.user.id) {
      // setTimeout: Supabase, bu geri çağrının içinde başka bir Supabase çağrısı beklemeyi önermez
      setTimeout(async () => {
        await loadAccount(session);
        await pullAndMerge();
        ready();
      }, 0);
    }
    if (event === 'SIGNED_OUT') {
      setState({ cloud: null });
    }
  });
}

export async function refreshSubscription() {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (data.session) await loadAccount(data.session);
}

export async function signUp(email: string, password: string, name: string) {
  if (!supabase) throw new Error(t('au.notConfigured'));
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: name }, emailRedirectTo: window.location.origin + window.location.pathname },
  });
  if (error) throw error;
  return { needsConfirmation: !data.session };
}

export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error(t('au.notConfigured'));
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function sendPasswordReset(email: string) {
  if (!supabase) throw new Error(t('au.notConfigured'));
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + window.location.pathname + '#/reset-password',
  });
  if (error) throw error;
}

export async function updatePassword(password: string) {
  if (!supabase) throw new Error(t('au.notConfigured'));
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut() {
  if (!supabase) return;
  await flushQueue();
  await supabase.auth.signOut();
  // Ortak cihazlarda başka kullanıcı verisi görünmesin diye yerel veriler temizlenir
  resetAllLocalData();
  setState({ cloud: null });
}

/** Stripe Checkout oturumu başlatır ve kullanıcıyı ödeme sayfasına yönlendirir */
export async function startCheckout() {
  if (!supabase) throw new Error(t('au.payNotConfigured'));
  const base = window.location.origin + window.location.pathname;
  const { data, error } = await supabase.functions.invoke('create-checkout-session', {
    body: { success_url: base + '#/premium?status=success', cancel_url: base + '#/premium?status=cancel' },
  });
  if (error) throw error;
  if (!data?.url) throw new Error(t('au.checkoutFail'));
  window.location.href = data.url as string;
}

/** Stripe müşteri portalı (kart değiştirme, iptal, faturalar) */
export async function openCustomerPortal() {
  if (!supabase) throw new Error(t('au.payNotConfigured'));
  const base = window.location.origin + window.location.pathname;
  const { data, error } = await supabase.functions.invoke('customer-portal', { body: { return_url: base + '#/premium' } });
  if (error) throw error;
  if (!data?.url) throw new Error(t('au.portalFail'));
  window.location.href = data.url as string;
}
