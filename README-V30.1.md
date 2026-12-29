# WassGo V30.1 — ortak mimari
V30 kaynak referansı: f53c70b52a25ddc75fca2e69555abd87128ca985.
Tek APK aynı com.wassgo.mobile kimliği, aynı Firebase projesi ve aynı CI imza yapılandırması: versionName 30.1, monoton versionCode 31. V30 ve V29 korunur.
## Geliştirilen altyapı
- Bağımsız fabrikalar: command router (ses/dokunma/klavye girişi), microphone lease, Firestore adapter, sohbet veri sözleşmesi. Ortak global durum ile uyumluluk ilk aşamada korunuyor, bütün modüller ES module/DI yapısına geçirilmiş değildir.
- Komutlar sahneye göre yönlendirilir. Asistan, demo arama ve demo holografik mesaj birbirlerinin komutunu alamaz. Kapalı/arka plan sahnesi işlem yürütmez. Eski kayıt temizliği yeni komut kaydını iptal etmez.
- Tek mikrofon sahibi; asistan, çağrı demo ve mesaj demo birbirinin oturumunu alamaz. Geçersiz token yeni oturumu kapatamaz. Native stop beklenir; cihazda yarış ve izin testleri ayrıca gerekir.
- Firestore adapter: kullanıcı kimliği, ikili sohbet ID/üyelik doğrulama, geçersiz mesaj yolu/gönderen kontrolü, eski listener callback engelleme. Aynı chats/{id}/messages şeması ve veri yolu, aynı wg:<uid> depolama anahtarı.
- Profil alias nesnesi prototype-free. Hesap değişirse geç gelen sohbet oluşturma işlemi yeni hesaba alias kaydetmez. Ekran snapshot tekrarları engellenir, scroll checkpoint yavaşlatılır ve yerel veri silme komutu UI checkpoint'i de kaldırır.
- Nova görselleri, CSS, holografik el verisi, native Vosk dosyası ve gerçek/demo ayrımı aynı.
## Testler
node --test tests/*.cjs: 12 yerel bağımsız yapı/komut, mikrofon sahipliği, Firestore, yaşam döngüsü testleri.
browser-regression ayrı CI işi yalnızca V30.1 dalında, test kimlikli taklit Firebase ve yerel ses köprüsüyle; üretim kullanıcı verisine bağlanmaz. Gerçek Android cihaz testi ayrı gereklidir.
## Güvenlik sınırı
Yerel istemci sözleşmesi sunucu güvenlik kuralı değildir. Firestore kuralları, gerçek hesap erişim sınırları, uçtan uca şifreleme ve yerel veri şifreleme henüz doğrulanıp uygulanmadı. Firebase üretim ayarı değiştirilmedi. Sunucu kuralları yedeklenip test projesinde üye/üye olmayan erişimi ile doğrulanmadan üretime uygulanmamalı.
Gerçek aramalar, gerçek holografik mesaj gönderme, bildirim push altyapısı, fısıltı tanıma, yapay zekâ ve engelsiz iletişim sonraki modül işidir. Bu sürüm görünüm ve temel altyapıyı geliştirir.
