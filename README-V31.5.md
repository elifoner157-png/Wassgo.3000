# WassGo V31.5 — Süreli kişisel komut öğretme

V31.4 gerçek cihazda öğretim sayacı 0/3 kaldı. Önceki otomatik ses başlangıcı ve bitişine bağlı öğretme kaldırıldı. Kesintisiz tek AudioRecord oturumunda her buton dokunuşu 2,4 saniyelik 16 kHz mono PCM örneği alır. Düşük seviye eşiği kaydı başlatmaz veya durdurmaz. Ancak kayıt tamamlandıktan sonra yetersiz sinyal, ortamla ayrılamama, kısa/bozuk örnek, taşma veya model yetersizliği gerekçesiyle reddedilebilir. Boş örnek sayaca eklenmez.

Aramalar > Nova · Kişisel ses testi > Ses testini başlat. İlk saniye sessiz kal. Aç öğret düğmesine bas; "Şimdi söyle" yazınca bir kez Aç de. 2,4 saniye sonra sonuç ve tepe/ortam dBFS görünür. Aynı düğmeyle 3 ayrı örnek. Diğer ses öğret ile sırayla Tamam, Anladım, Merhaba. Tek örnekle tanımayı dene (aynı sabit kayıt penceresi) ve Kesintisiz tanımayı dene (otomatik düşük eşikli bölümleme) ayrıdır. Yalnızca test sonuçları; hiçbir arama veya mesaj eylemi yok.

Sabit pencere ve zayıf sinyal doğrulama sentetik örneklerle test edildi. Bu doğal Türkçe fısıltı başarısını kanıtlamaz. 8 saniyelik sonuç zaman aşımı, mikrofon verisi gelmezse sessiz beklemeyi sonlandırır. Model ve örnekler oturumluk RAM'dedir, kalıcı veri yok. Eski modüller, arama/mesaj motoru tercihi, Nova, paket, imza ve Firebase korunur. V31.4 dalı korunur.

versionName 31.5, versionCode 39.
