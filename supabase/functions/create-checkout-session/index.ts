// Stripe Checkout oturumu oluşturur ($9.90 abonelik).
// Kullanıcının 90 günlük ücretsiz süresi bitmemişse, ilk ücretlendirme deneme bitimine ertelenir.
import { TRIAL_DAYS, cors, ensureCustomer, getUser, json, stripe } from '../_shared/stripe.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const user = await getUser(req);
    if (!user) return json({ error: 'Oturum geçersiz' }, 401);

    const priceId = Deno.env.get('STRIPE_PRICE_ID');
    if (!priceId) return json({ error: 'STRIPE_PRICE_ID tanımlı değil' }, 500);

    const { success_url, cancel_url } = (await req.json().catch(() => ({}))) as { success_url?: string; cancel_url?: string };
    const origin = Deno.env.get('APP_ORIGIN');
    // Açık yönlendirmeyi önlemek için dönüş adresleri uygulamanın kendi adresi olmalı
    const safe = (u: string | undefined, fallback: string) => (u && (!origin || u.startsWith(origin)) ? u : fallback);
    const base = origin ?? 'http://localhost:5173';

    const { customerId, trialStartedAt } = await ensureCustomer(user.id, user.email);

    // Zaten aktif bir abonelik varsa yeni oturum açma
    const existing = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 10 });
    if (existing.data.some((s) => ['active', 'trialing', 'past_due'].includes(s.status))) {
      return json({ error: 'Zaten aktif bir aboneliğiniz var' }, 409);
    }

    const trialEnd = Math.floor(new Date(trialStartedAt).getTime() / 1000) + TRIAL_DAYS * 86400;
    const now = Math.floor(Date.now() / 1000);
    // Stripe, trial_end'in en az 48 saat ileride olmasını şart koşar
    const subscription_data: Record<string, unknown> = { metadata: { supabase_user_id: user.id } };
    if (trialEnd > now + 48 * 3600) subscription_data.trial_end = trialEnd;

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data,
      allow_promotion_codes: true,
      success_url: safe(success_url, base + '/#/premium?status=success'),
      cancel_url: safe(cancel_url, base + '/#/premium?status=cancel'),
      metadata: { supabase_user_id: user.id },
    });

    return json({ url: session.url });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
