// Stripe müşteri portalı: kart güncelleme, faturalar, abonelik iptali
import { cors, ensureCustomer, getUser, json, stripe } from '../_shared/stripe.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const user = await getUser(req);
    if (!user) return json({ error: 'Oturum geçersiz' }, 401);
    const { return_url } = (await req.json().catch(() => ({}))) as { return_url?: string };
    const origin = Deno.env.get('APP_ORIGIN');
    const ret = return_url && (!origin || return_url.startsWith(origin)) ? return_url : (origin ?? 'http://localhost:5173') + '/#/premium';
    const { customerId } = await ensureCustomer(user.id, user.email);
    const session = await stripe.billingPortal.sessions.create({ customer: customerId, return_url: ret });
    return json({ url: session.url });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
