# WassGo V31.2 — Hassasiyet, kalibrasyon, motor karşılaştırması

V31.1 geri bildirimi: gerçek telefonda düşük ses / fısıltı tanıma yetersiz, normal komutlar da bazı denemelerde yanlış tanınıyor. Ölçümde mikrofon sinyali görüldü; "aramayı aç" başka sözler olarak çözümlendi. Asistan normal sesle doğru cevap verdi, kısık ses başarısı doğrulanmadı.

- Aramalar > Mikrofon testi içinde gerçek yerel Vosk ve Asistan'ın kullandığı Android SpeechRecognition ayrı ayrı sınanabilir. Android testinde ses sinyali verilmez, tanınan söz gösterilir. Android servisi internet kullanabilir ve cihaz dinleme sesi çıkarabilir. Motorlar aynı anda mikrofon kullanmaz; testlerden arama/mesaj komutu çalıştırılmaz.
- Yerel normal, kısık (V31.1 ile aynı varsayılan) ve deneysel fısıltı profilleri seçilebilir. Maksimum gain 4/12/24 kat genlik, tepe sınırı ve ortam tabanına göre farklı RMS eşikleri. Bunlar ses işleme profilleridir, fısıltıya özel eğitilmiş yeni tanıma modeli değildir.
- Kalibrasyon: 3 saniye ortam, 5 saniye konuşma; yeterli örnek ve en az 6 dB seviye farkı yoksa kayıt yapılmaz. Kayıt yalnızca kaynak bazında sayısal dBFS ölçüleri ve profil önerisidir. Kalibre edilmiş ortam tabanı ilk karelere uygulanır, güncel ortama kademeli uyarlanır. Android sistem motoru için uygulama gain/kalibrasyon uygulayamaz.
- Komutlar halen yerel tanıma yolunda ve V31.1 güvenlik filtrelerinde. Asistan/arama/mesaj çıkış sesi, Nova görseli, APK kimliği, Firebase ve imza korunur. Sonuca göre bir sonraki sürümde motor tercihi değerlendirilecektir.
- Gerçek telefonda fısıltı/normal ses komutlarının doğru tanınması henüz doğrulanmadı. Testler sentetik PCM ve taklit servis davranışını doğrular.

Android versionName 31.2, versionCode 36; V31.1 dalı korunur.
