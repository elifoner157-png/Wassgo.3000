# WassGo V31 — Sesli komut altyapısı, aşama 1

V30.3 tabanından ayrı dal. APK package com.wassgo.mobile, versionName 31.0, versionCode 34. Mevcut Firebase verisi, imza, arayüz, Nova görseli ve ses çıkışı değişmez.

- Arama ve holografik mesaj testlerinde kullanılan yerel Vosk girişine ortak adaptif PCM gain eklendi. Mesaj diktesi de aynı yerel girişten yararlanır.
- Sessizlikten ses üretmez; kısa başlangıç kalibrasyonu ve düşük seviyeli ortama göre gain uygular. En fazla 5 kat genlik, tepe sınırı ve normal/yüksek seste birim gain. Mikrofondan alınan PCM kayıt edilmez.
- Mikrofon oturumu ve arama/mesaj komut kapsamları değişmedi. Uygulama arka planda dinlemez.
- Asistanın Android SpeechRecognizer yolu şimdilik değişmedi; bu motorun mikrofon PCM girişi uygulamanın kontrolünde değil. Bir sonraki ses aşamasında isteğe bağlı yerel asistan tanıması gerçek cihaz karşılaştırmasıyla değerlendirilebilir.

Sentetik PCM testleri gain davranışını ölçer; bunlar gerçek konuşma tanıma doğruluğunu veya fısıltıyı garanti etmez. Kullanıcının cihazında normal ses, kısık ses ve arka plan gürültüsüyle test yapılmalıdır. Gerçek arama ve holografik mesaj demosu/prototip kapsamı değişmedi.
