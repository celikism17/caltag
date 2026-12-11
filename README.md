# Caltag — Kalori Sayacı

Kalori, makro, egzersiz, su, kilo ve aralıklı oruç takibi yapan, mobil uyumlu bir web uygulaması. **Ana dil İngilizce**; Türkçe, İspanyolca ve Almanca seçilebilir (PWA — telefona "Ana ekrana ekle" ile uygulama gibi kurulur).

**İş modeli:** İlk 3 ay (90 gün) ücretsiz → sonra **$9.90/ay** abonelik (App Store / Google Play).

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
| Fotoğrafla tanıma | Fotoğraf çek / galeriden seç → cihaz üzerinde çalışan açık kaynak model (CLIP, MIT) en olası 5 yiyeceği önerir → kullanıcı seçer ve porsiyonu onaylar. Fotoğraf hiçbir yere yüklenmez. İlk kullanımda model (~64 MB) bir kez indirilir |
| Su | Bardak bardak takip, ayarlanabilir bardak boyu, özel miktar (100–1000 ml), kalan miktar ve hedef bildirimi, raporlarda günlük su grafiği |
| Diğer | aralıklı oruç zamanlayıcısı (12:12 … 24 sa), günlük notları + ruh hali, topluluk akışı (bildir/otomatik gizle), seri (streak) |
| Ayarlar | Hedefler (otomatik Mifflin-St Jeor veya elle), makro yüzdeleri + hazır şablonlar (keto vb.), kg/lb, kcal/kJ, cm/ft, açık/koyu tema, hatırlatıcı bildirimleri, CSV/JSON dışa aktarma, tüm veriyi silme |
| Hesap | E-posta ile kayıt/giriş (Firebase), şifre sıfırlama, tüm cihazlarda bulut senkronizasyonu, çevrimdışı çalışma |
| Abonelik | 90 gün deneme (sunucu saatine göre), son 14 günde uyarı, süre bitince kilit; ödeme App Store / Google Play üzerinden (RevenueCat ile eklenecek) |

## Hızlı başlangıç (yerel)

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # birim testleri (hesaplamalar, abonelik, 4 dil)
npm run test:rules   # Firestore güvenlik kuralı testleri (emülatörde)
npm run build        # dist/ klasörüne üretim çıktısı
```

`.env.local` boşsa uygulama **yerel modda** çalışır: veriler sadece cihazda saklanır.

## Bulut: Firebase

1. https://console.firebase.google.com → **Proje oluştur** → `caltag`.
2. **Authentication → Sign-in method → E-posta/Şifre**'yi etkinleştirin.
3. **Firestore Database → Veritabanı oluştur** → konum `europe-west3 (Frankfurt)` → üretim modu.
4. **Firestore → Kurallar** sekmesine bu depodaki `firestore.rules` dosyasının içeriğini yapıştırıp **Yayınla** deyin
   (veya: `npx firebase login` → `npx firebase deploy --only firestore:rules --project <proje-id>`).
5. **Proje ayarları → Uygulamalarınız → Web (`</>`)** ile bir web uygulaması kaydedin ve `firebaseConfig` değerlerini
   `.env.local` dosyasına yazın (`.env.example`'a bakın). Bu değerler herkese açık tanımlayıcılardır; güvenlik kurallarla sağlanır.

### Veri modeli
| Yol | İçerik | Kim yazar |
|---|---|---|
| `users/{uid}` | ad, `trial_started_at` (sunucu saati, değiştirilemez) | kullanıcı (bir kez) |
| `users/{uid}/records/{koleksiyon~id}` | günlük, kilo, su, tarif… | kullanıcı (deneme/abonelik süresince) |
| `subscriptions/{uid}` | `status`, `active_until` | yalnızca sunucu (RevenueCat) |
| `community_posts`, `community_reports` | topluluk | kullanıcı |

**90 gün kuralı sunucuda zorlanır:** Deneme süresi bitince ve aktif abonelik yoksa Firestore yeni veri yazılmasını reddeder.
Kullanıcı kendi verisini her zaman okuyabilir ve silebilir.

## Fotoğrafla yiyecek tanıma

**Nasıl çalışır:** OpenAI CLIP ViT-B/32 (MIT lisansı, 4-bit ONNX, ~64 MB) telefonda/tarayıcıda çalışır.
Her yiyeceğin metin karşılığı önceden hesaplanmıştır (`public/models/food-embeddings.json`); 25 Türk yemeği için
TurkishFoods-25 (Apache-2.0) eğitim fotoğraflarından çıkarılmış örnek "parmak izleri" eklenmiştir
(`public/models/food-prototypes.json`, 200 KB). Uygulama **asla otomatik kayıt yapmaz**: öneri sunar, kullanıcı onaylar.

**Ölçülen doğruluk** (ayar sırasında hiç kullanılmamış test fotoğrafları):

| Test seti | 1. öneri doğru | İlk 3'te | İlk 5'te |
|---|---|---|---|
| TurkishFoods-25 test, 25 yemek, 1.147 foto | %83,8 | %92,3 | %94,1 |
| Food-101 (pizza, hamburger, humus, biftek, 2 salata), 750 foto | %87,6 | %94,9 | %96,4 |
| Tarayıcıda 250 foto (aynı test seti) | %82,0 | %92,8 | %95,2 |

"En iyi eşleşme" etiketi ve ön seçim yalnızca model yeterince eminken gösterilir (bu durumda doğruluk %91 / %98).
**Porsiyon fotoğraftan ölçülemez**; kalori kullanıcının seçtiği porsiyondan hesaplanır.
Zayıf kalan yemekler (çiğ köfte, mantı, aşure gibi) için daha fazla örnek fotoğrafla iyileştirme yapılabilir.

**Yeniden üretme:** `npm run build:food-embeddings` (yemek listesi değişince), `scripts/eval-food-recognition.ts`,
`scripts/embed-images.ts`, `scripts/parity-check.ts`. Model dosyaları varsayılan olarak Hugging Face'ten indirilir;
kendi sunucunuzdan sunmak için `VITE_MODEL_HOST` ayarlayın.

## Ödeme: App Store ve Google Play

Uygulama mağazalarda yayınlanacağı için abonelik Apple/Google ödeme sistemiyle alınır (Stripe kullanılmaz).
Planlanan yapı: **Capacitor** ile iOS/Android paketi + **RevenueCat** (iki mağazayı tek yerden yönetir).
RevenueCat'in webhook'u `subscriptions/{uid}` belgesini yazacak; bunun için Firebase'in Blaze planı (kart gerekir,
küçük kullanımda genelde ücretsiz) veya RevenueCat'in Firebase eklentisi kullanılır.

## Proje yapısı
```
src/
  i18n/        4 dil sözlüğü (en, tr, es, de)
  data/        yerleşik yiyecekler ve egzersizler (4 dilde)
  lib/         hesaplamalar, depolama + senkronizasyon, Firebase, abonelik, Open Food Facts
  pages/       ekranlar
  components/  ortak arayüz bileşenleri
tests/         Firestore güvenlik kuralı testleri
firestore.rules
```

## Notlar
- Besin değerleri yaklaşık ortalamalardır; tıbbi tavsiye değildir.
- Markalı ürün verileri Open Food Facts'ten (ODbL lisansı) gelir; uygulamada kaynak belirtilmiştir.
