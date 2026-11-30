// Ortak yardımcılar: Stripe istemcisi, Supabase admin istemcisi, CORS
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.50.0';

export const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2025-02-24.acacia',
  httpClient: Stripe.createFetchHttpClient(),
});

export const admin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  { auth: { persistSession: false } },
);

export const TRIAL_DAYS = Number(Deno.env.get('TRIAL_DAYS') ?? '90');

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('APP_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

/** İstekteki JWT'den kullanıcıyı doğrular */
export async function getUser(req: Request) {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

/** Kullanıcı için Stripe müşterisini bulur veya oluşturur */
export async function ensureCustomer(userId: string, email: string | undefined) {
  const { data: profile } = await admin.from('profiles').select('stripe_customer_id, trial_started_at').eq('id', userId).maybeSingle();
  if (profile?.stripe_customer_id) return { customerId: profile.stripe_customer_id as string, trialStartedAt: profile.trial_started_at as string };
  const customer = await stripe.customers.create({ email, metadata: { supabase_user_id: userId } });
  await admin.from('profiles').upsert({ id: userId, stripe_customer_id: customer.id }, { onConflict: 'id' });
  return { customerId: customer.id, trialStartedAt: (profile?.trial_started_at as string | undefined) ?? new Date().toISOString() };
}
