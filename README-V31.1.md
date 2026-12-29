# WassGo V31.1 — Ses komutu doğruluğu ve mikrofon ölçümü

Kullanıcı V31'de kısık sesin tanınmadığını ve görüntülü arama testinde ilgisiz cümlelerin kabul/ret ürettiğini bildirdi.

- Vosk çağrı/mesaj komutları artık kısıtlı gramer yerine tam kelime hazinesiyle çözümlenir. Yalnızca sonlandırılmış tanıma sonucu kullanılır. Kelime güven skorunun minimumu, tek kelimede 0.93 ve çok kelimede 0.80 eşiği ile denetlenir. Eşikler gerçek cihaz testine göre yeniden ayarlanabilir; güven skoru kesin doğruluğu garanti etmez. Komutlar birebir eşleşir; "mesajı oku", "tamam", "anladım" gibi cümleler aramayı değiştirmez. Dokunma yolu aynı kaldı.
- Yerel giriş iki Android AudioRecord kaynağını destekler: MIC (yeni varsayılan) ve VOICE_RECOGNITION (V31'deki kaynak). Kaynak Aramalar sayfasındaki mikrofon testinde seçilebilir, geçerli seçim arama/mesaj için saklanır. Başlatılamayan kaynak için diğer kaynak denenir.
- Kısık ses için PCM gain üst sınırı 12 kat genliğe ve daha düşük eşiklere getirildi. Sinyalin ortam sesinden ayrılması ve Vosk tanıma başarısı gerçek cihazda kontrol edilmelidir. Fısıltının her ortamda tanınacağı vaat edilmez.
- Aramalar > Mikrofon testi: ham ve işlenmiş RMS dBFS, en yüksek değer, yerel tanınan metin ve model güven skoru. 60 saniye sonunda ya da ekran değiştiğinde/arka planda durur. Test metni/ses kaydedilmez, komut çalıştırılmaz.
- Asistanın Android SpeechRecognizer yolu, Nova'nın görseli/ses çıkışı, kullanıcı kimliği, imza ve Firebase verisi değişmedi. Arama ve holografik mesaj testlerinin gerçek iletişim işlevi kapsamı değişmedi.

versionName 31.1, versionCode 35. V31 ayrı dalda korunur.
