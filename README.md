# Caltag — Kalori Sayacı

Kalori, makro, egzersiz, su, kilo ve aralıklı oruç takibi yapan, mobil uyumlu bir web uygulaması. **Ana dil İngilizce**; Türkçe, İspanyolca ve Almanca seçilebilir (PWA — telefona "Ana ekrana ekle" ile uygulama gibi kurulur).

**İş modeli:** İlk 3 ay (90 gün) ücretsiz → sonra **$9.90/ay** abonelik (Stripe).

## Özellikler

| Alan | Neler var |
|---|---|
| Dil | İngilizce (varsayılan), Türkçe, İspanyolca, Almanca — karşılama ekranı, giriş ekranı ve Ayarlar'dan anında değişir; yiyecek, egzersiz, porsiyon adları ve tarih/sayı biçimleri de çevrilir |
| Günlük | Kahvaltı, Kuşluk ara öğünü, Öğle, İkindi ara öğünü, Akşam, Gece ara öğünü (6 bölüm), kalan kalori halkası (Hedef − Besin + Egzersiz), makro çubukları, tarih gezinme, 5 hafta kilo tahmini |
| Yiyecek | ~170 yerleşik Türk/genel yiyecek, Open Food Facts ile markalı ürün araması, **barkod tarayıcı** (kamera + elle giriş), hızlı kalori ekleme, porsiyon/miktar seçimi, besin değerleri tablosu, A–E besin notu |
| Listeler | Son eklenenler, favoriler, kendi yiyeceklerim, tariflerim (porsiyon başı otomatik hesap), kayıtlı öğünler |
| Öğün araçları | Başka günden kopyala, yarına kopyala, öğünü şablon olarak kaydet, öğünü temizle |
| Egzersiz | 47 aktivite (MET tabanlı, kiloya göre kalori), özel aktivite |
| Kilo | Kayıt, grafik (1 ay / 3 ay / 1 yıl / tümü), hedef çizgisi, ilerleme, VKİ |
| Raporlar | Hafta / ay / 3 ay: kalori grafiği, makro pastası, öğün dağılımı, 15 besin ögesinin ortalaması, en çok kalori gelen yiyecekler, su ortalaması |
| Su | Bardak bardak takip, ayarlanabilir bardak boyu, özel miktar (100–1000 ml), kalan miktar ve hedef bildirimi, raporlarda günlük su grafiği |
| Diğer | aralıklı oruç zamanlayıcısı (12:12 … 24 sa), günlük notları + ruh hali, topluluk akışı (bildir/otomatik gizle), seri (streak) |
| Ayarlar | Hedefler (otomatik Mifflin-St Jeor veya elle), makro yüzdeleri + hazır şablonlar (keto vb.), kg/lb, kcal/kJ, cm/ft, açık/koyu tema, hatırlatıcı bildirimleri, CSV/JSON dışa aktarma, tüm veriyi silme |
| Hesap | E-posta ile kayıt/giriş, şifre sıfırlama, tüm cihazlarda bulut senkronizasyonu, çevrimdışı çalışma |
| Abonelik | 90 gün deneme, son 14 günde uyarı, süre bitince kilit, Stripe Checkout ile ödeme, müşteri portalı (iptal/kart değişimi). Kural sunucuda da (RLS) zorlanır |

## Hızlı başlangıç (yerel)

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # birim testleri
npm run build      # dist/ klasörüne üretim çıktısı
```

`.env.local` boşsa uygulama **yerel modda** çalışır: veriler sadece tarayıcıda saklanır, ödeme kapalıdır.

## Canlıya alma

### 1) Supabase (veritabanı + giriş)
1. https://supabase.com → yeni proje: **caltag**.
2. **SQL Editor** → `supabase/migrations/20261130000000_caltag_init.sql` dosyasının tamamını yapıştırıp çalıştırın.
3. **Authentication → URL Configuration**: Site URL = uygulamanızın adresi (ör. `https://caltag.app`).
4. **Project Settings → API** sayfasındaki değerleri `.env.local` dosyasına yazın:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
   (`anon` anahtarı tarayıcıda görünmek için tasarlanmıştır; güvenlik RLS ile sağlanır. **service_role anahtarını asla buraya koymayın.**)

### 2) Stripe (ödeme)
1. Stripe Dashboard → **Product catalog** → ürün "Caltag Premium", **Recurring, $9.90 / month** fiyat oluşturun → `price_...` kimliğini alın.
2. Edge Function'ları deploy edin ve gizli anahtarları tanımlayın:
   ```bash
   npx supabase login
   npx supabase link --project-ref <proje-ref>
   npx supabase secrets set STRIPE_SECRET_KEY=sk_live_... STRIPE_PRICE_ID=price_... APP_ORIGIN=https://caltag.app TRIAL_DAYS=90
   npx supabase functions deploy create-checkout-session
   npx supabase functions deploy customer-portal
   npx supabase functions deploy stripe-webhook --no-verify-jwt
   ```
3. Stripe → **Developers → Webhooks → Add endpoint**:
   `https://<proje-ref>.supabase.co/functions/v1/stripe-webhook`
   Olaylar: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.
   Verilen `whsec_...` değerini kaydedin: `npx supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...`
4. Stripe → **Settings → Billing → Customer portal**'ı etkinleştirin (iptal izni açık).

Deneme süresi bitmeden abone olan kullanıcıdan ilk ücret, 90 günlük süre dolunca alınır.

### 3) Yayınlama
`npm run build` → `dist/` klasörünü Vercel, Netlify, Cloudflare Pages veya herhangi bir statik barındırmaya yükleyin (HashRouter kullanıldığı için ek yönlendirme ayarı gerekmez).

### App Store / Google Play
Uygulama PWA olarak çalışır. Mağazalara koymak için Capacitor ile sarmalanabilir; ancak Apple ve Google, uygulama içi dijital abonelikler için kendi ödeme sistemlerini (StoreKit / Play Billing, ör. RevenueCat ile) zorunlu tutar — mağaza sürümünde Stripe yerine bunlar kullanılmalıdır.

## Proje yapısı
```
src/
  data/        yerleşik yiyecekler ve egzersizler
  lib/         hesaplamalar, depolama + senkronizasyon, abonelik, Supabase, Open Food Facts
  pages/       ekranlar
  components/  ortak arayüz bileşenleri
supabase/
  migrations/  veritabanı şeması + RLS
  functions/   Stripe checkout, portal, webhook
```

## Notlar
- Besin değerleri yaklaşık ortalamalardır; tıbbi tavsiye değildir.
- Markalı ürün verileri Open Food Facts'ten (ODbL lisansı) gelir; uygulamada kaynak belirtilmiştir.
