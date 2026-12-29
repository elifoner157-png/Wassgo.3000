# WassGo V30 — modüler geçiş, test dalı
V29 sabit referans: 5aed09f920dfcf4c907c19ca318ab9b81e56855f. Ana dal ve V29 değiştirilmez.
Tek APK: com.wassgo.mobile, Android versionCode 30, versionName 30.0, mevcut Firebase ve CI imzası.
## Yapı
- www/index.html: ekran iskeleti, sıralı CSS ve klasik JS modülleri
- www/core: ortak durum, navigasyon, DOM, yaşam döngüsü, başlangıç
- www/services: Firebase/Android bağlantılarına erişim
- www/modules: kimlik, profil, profil hareketleri, gerçek mesajlaşma, arama simülasyonu, Nova gövdesi/yanıtları, ses ve hafıza
- www/modules/holograms: arka plan, iletişim odağı, el nokta verileri, mesaj simülasyonu
- www/styles: V29 stil blokları aynı içerik ve sırayla
- www/hologram.js ve branding kaynak görselleri: aynı; değiştirilmez.
Klasik script'lerin ortak lexical kapsamı bu ilk geçişte kasıtlı korunur; tamamen bağımsız ES modüllerine geçiş ayrı regresyon aşaması gerektirir.
## Yaşam döngüsü
Arka plana geçiş render/init/selamlama yapmaz. Ön plandaki Nova görüşmesi beklemeye alınır, kayıt kesilir ve aynı hesap/sayfa/izin olduğunda ön planda tekrar başlatılır. Demo arama ve mesaj sahneleri bellekte korunur; mesaj animasyon zamanlayıcıları bekletilir.
OS süreç öldürürse desteklenen sayfa ve gerçek sohbet kimliği/taslak/konum kullanıcıya özel wg:view:v1:<UID> anahtarından geri yüklenir. Mevcut wg:<UID> verisi ve Firestore yolları aynıdır. Taslak mevcut yerel veri gibi şifresizdir; OTP/token/ham ses saklanmaz. Süreç ölümünde mikrofon otomatik açılmaz ve canlı arama kurtarma garantisi yoktur. Eski hesap çıkışında yalnızca yeni UI checkpoint kaldırılır.
## Test
- node --test tests/check-structure.cjs (5 test; yapı/sözdizimi, kimlik, checkpoint, yaşam döngüsü)
- tests/browser-regression.py: gerçek kullanıcı verisi olmadan taklit Firebase ve ses köprüleriyle tarayıcı testi. Python Playwright/Chromium ve HTTP sunucu gerekir; yerel yürütücüde Chromium çalıştırılabilir dosyası bulunmadığı için henüz çalıştırılamadı.
- CI ile APK derleme, test telefonda V29 üstüne kurulum (aynı sertifika), Firebase iki cihaz, mikrofon izinleri, Android arka plan/ekran kilidi, erişilebilirlik/görsel karşılaştırma beklenir.
- Gerçek video/sesli arama, FCM bildirimi, genel yapay zekâ, erişilebilir komutlar ve E2EE bu yapısal geçişte gerçek servis olarak eklenmemiştir. V29 simülasyonları korunur, sonra ayrı modüllerde geliştirilir.
