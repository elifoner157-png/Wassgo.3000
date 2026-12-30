# WassGo V31.4 — Nova kişisel ses laboratuvarı (deneysel)

V31.3 gerçek cihazda güvenilir olmadı, Android dinleme pencereleri tekrar ederken ses çıkardı. Bu sürüm, önceki arama/mesaj ve asistan modüllerine bağlanmayan bağımsız ses deneyi sunar.

## Kullanım
Aramalar > Nova · Kişisel ses testi. Başlat, ilk saniye ortam ölçümü için sus. "Aç öğret" seç ve **kullanmaya çalıştığın kısık sesle** üç ayrı örnek söyle (örnekler arasında bir saniye dur). "Diğer ses öğret" seç ve üç ayrı ilgisiz söz söyle (tamam, anladım, merhaba). İstenirse Kapat ve Oku için ayrı üçer örnek öğret. "Tanımayı dene" seç; hem öğretilen hem ilgisiz sesler üret. Test sadece algılama sonucunu gösterir, hiçbir komut çalıştırmaz. Bitir ve sil, ekrandan ayrılma, arka plana geçiş veya dört dakikalık süre sonu oturumu kapatır.

## Mimari
- Tek 16 kHz PCM AudioRecord(MIC) oturumu. SpeechRecognizer.start, sesli uyarı ve TTS kullanılmaz. Cihazın kendi sistem davranışı ayrıca sınanmalıdır.
- İlk saniye ortam tabanı, uyarlanan düşük ses eşiği, kısa ön tampon ve sessizlik sonlandırması. Uzun gürültü/eksik örnek reddedilir. Sabit sınırlar kaynak kısıtları için seçilmiştir.
- Göreli log-mel spektral özellikleri, ses düzeyinden bağımsız karşılaştırma ve zaman esnetmeli DTW. Üç kişisel örneğin ikisine yakınlık gerekir; ilgisiz örneklere yakınlık, yetersiz eşleşme veya belirsizlik reddedilir. Mesafe güven puanı değildir. Bu bir kelime sınıflandırıcısı; genel Türkçe metin tanıma veya hazır fısıltı ASR modeli değildir.
- Ses örnekleri ve özellikler sadece çalışma belleğinde, oturum içinde; dosyaya/servise gönderilmez. Uygulama ses veya kişisel şablon kaydetmez.
- Yeni bağımsız modül mevcut mikrofon sahipliği ve yaşam döngüsü ile entegredir. Arama, mesaj, Nova görünümü, Firebase ve paket/imzalama kodları değiştirilmedi. V31.3 seçili motoru değiştirilmez; eski aramalarda Android motoru seçiliyse onun ses çıkarması hâlâ mümkündür.
- Sentetik sinyallerin sınıflandırma, zayıf amplitüd, sessizlik, negatif sınıf ve uzun gürültü testleri gerçek fısıltı başarısını ispatlamaz. Gerçek cihazdaki yanlış kabul/ret ve gecikme ölçülmeden arama/mesaja bağlanmaz.
- İleri seçenek olarak çok dilli Whisper veya fısıltıya uyarlanmış model araştırıldı (https://k2-fsa.github.io/sherpa/onnx/pretrained_models/whisper/tiny.en.html, https://arxiv.org/abs/2407.21211). Genel Whisper'ın Türkçe fısıltı tanıması doğrulanmamıştır. Büyük ağırlıkları eklemek yerine bu sürüm kişisel kısa komut yöntemini test eder; harici model veya ağ bağımlılığı eklenmedi.

Android versionName 31.4, versionCode 38.
