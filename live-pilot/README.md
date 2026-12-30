# Nova Engine · V32.2 bağımsız GPT-Live-1.2 pilotu

Bu dizin APK, mevcut Whisper, Nova görünümü ve arama/mesaj işlevlerinden bağımsızdır. Üretim sürümüne entegre edilmemiştir. Varsayılan durum kapalıdır; bu kodu hazırlamak API oturumu başlatmaz.

## Yerel kontrol
Node 22+; `npm test` dış bağlantı gerektirmeyen politika testlerini çalıştırır.
`npm install` ve `npm start` kapalı durumdaki sayfayı sunar. Gerçek mikrofon ve model testi henüz yapılmadı.

## Etkinleştirme önkoşulları (ayrı onaydan sonra)
- GPT-Live-1.2 erişimi olan ayrı OpenAI API projesi, anahtar ve faturalama kontrolü. Anahtar yalnızca sunucu Secret Manager üzerinden verilmeli; istemciye, sohbete veya Git'e yazılmamalı.
- HTTPS ve WebSocket destekli ayrı sunucu (ör. Cloud Run). Bağımlılıkları ve kilit dosyasını doğrula; HTTPS kökeni, servis hesabı ve Firestore erişim kurallarını doğrula. Firestore `_novaLivePilot` koleksiyonunun doğrudan istemci okuma/yazması engellenmeli. Mevcut uygulama kurallarını bozmadan yönetici erişimini sınırla.
- `NOVA_LIVE_ENABLED` varsayılan kapalı; `NOVA_LIVE_ORIGIN` tam HTTPS kökeni; `NOVA_LIVE_PILOT_ID` her açıkça onaylanan deneme için ayrı kimlik; `NOVA_LIVE_TOKEN` en az 32 karakter rastgele tek-deneme erişim kodu; `OPENAI_API_KEY` yalnız sunucuda.
- Tek pilot kimliğine yalnız bir Firestore rezervasyonu yapılır. Bağlantı hatasında rezervasyon otomatik iade edilmez; yeniden deneme için yeni onay gerekir. Sunucu, bağlantı açılışından itibaren 120 saniyede kapatır; API ve altyapı ücretleri ayrıca değerlendirilmelidir. Bu süre sınırı kesin para harcama sınırı değildir.
- Tek test hesabı, güvenli kod dağıtımı, hizmet kotası, sınırlı örnek sayısı, bağlantı kaybı ve sunucu kapanışı senaryolarını gerçek ücretli testten önce doğrula.
- Ses yalnız onay sonrası aktarılır; uygulama ses/metin saklamaz, sadece rezervasyon zamanını yazar. OpenAI API veri işleme koşullarını ayrıca kontrol et. Mikrofon ortam konuşmalarını da yakalayabilir. Kullanıcı sesini kesin tanıma veya ayırma garantisi yoktur.
- Android Chrome 24 kHz AudioContext ve AudioWorklet desteği cihazda doğrulanmalı. Gürültü azaltma ve yankı engelleme açık, otomatik kazanç kapalı; bunlar pilot tercihidir ve fısıltı etkisi henüz ölçülmemiştir.

## İlk canlı test
120 saniye içinde 15 saniye sessizlik, doğal kısık sesle üç kez “Aç”, “Kapat”, “Tamam”, ardından aynı sözcükleri fısıltıyla söyle; rızalı ortam konuşması varken tekrarla. Beklenen, duyulan ve modelin tekrar ettiği kelimeleri ayrı ayrı not et. Sessizlikte yanlış yanıtları ve komutların kaçırılmasını kaydet. Bu pilot hiçbir gerçek komutu çalıştırmaz.

API referansı: https://developers.openai.com/api/reference/resources/live/primary-websocket
