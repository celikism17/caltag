// Stripe webhook: abonelik durumunu `subscriptions` tablosuna yazar.
// Stripe Dashboard > Developers > Webhooks: bu fonksiyonun URL'sini ekleyin ve şu olayları seçin:
//   checkout.session.completed, customer.subscription.created,
//   customer.subscription.updated, customer.subscription.deleted
// Bu fonksiyon JWT doğrulaması OLMADAN deploy edilmelidir: --no-verify-jwt
import Stripe from 'npm:stripe@17.7.0';
import { admin, stripe } from '../_shared/stripe.ts';

const cryptoProvider = Stripe.createSubtleCryptoProvider();

async function userIdFor(sub: Stripe.Subscription): Promise<string | null> {
  const fromMeta = sub.metadata?.supabase_user_id;
  if (fromMeta) return fromMeta;
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const { data } = await admin.from('profiles').select('id').eq('stripe_customer_id', customerId).maybeSingle();
  if (data?.id) return data.id as string;
  const customer = await stripe.customers.retrieve(customerId);
  if (!customer.deleted) return (customer.metadata?.supabase_user_id as string | undefined) ?? null;
  return null;
}

async function upsertSubscription(sub: Stripe.Subscription) {
  const userId = await userIdFor(sub);
  if (!userId) {
    console.warn('Kullanıcı bulunamadı, abonelik:', sub.id);
    return;
  }
  const item = sub.items.data[0];
  // Stripe API sürümüne göre dönem sonu abonelikte veya kalemde olabilir
  const periodEnd = (sub as unknown as { current_period_end?: number }).current_period_end
    ?? (item as unknown as { current_period_end?: number })?.current_period_end
    ?? sub.trial_end
    ?? null;
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id;
  const { error } = await admin.from('subscriptions').upsert({
    user_id: userId,
    stripe_subscription_id: sub.id,
    stripe_customer_id: customerId,
    status: sub.status,
    price_id: item?.price?.id ?? null,
    current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
    cancel_at_period_end: sub.cancel_at_period_end,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
  await admin.from('profiles').update({ stripe_customer_id: customerId }).eq('id', userId);
}

Deno.serve(async (req) => {
  const signature = req.headers.get('Stripe-Signature');
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!signature || !secret) return new Response('İmza eksik', { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(body, signature, secret, undefined, cryptoProvider);
  } catch (e) {
    console.error('İmza doğrulanamadı', (e as Error).message);
    return new Response('Geçersiz imza', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const s = event.data.object as Stripe.Checkout.Session;
        if (s.mode === 'subscription' && s.subscription) {
          const sub = await stripe.subscriptions.retrieve(typeof s.subscription === 'string' ? s.subscription : s.subscription.id);
          if (!sub.metadata?.supabase_user_id && s.client_reference_id) sub.metadata = { ...sub.metadata, supabase_user_id: s.client_reference_id };
          await upsertSubscription(sub);
        }
        break;
      }
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await upsertSubscription(event.data.object as Stripe.Subscription);
        break;
      default:
        break;
    }
    return new Response(JSON.stringify({ received: true }), { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    console.error(e);
    return new Response('İşleme hatası', { status: 500 });
  }
});
