# WassGo V31.6 — Kişisel tanıma ve açıklanabilir ayrım

V31.5 cihazda fısıltıya yakın konuşmayı örnek olarak kabul etti, ancak sınıflandırıcı eşik içinde görünen uzaklığa rağmen komutu reddetti. Önceki ekranda uzaklık en yakın sınıfa ait olabiliyordu; bunun komut mu yoksa farklı ses mi olduğu belirsizdi. Bu ekran tek başına kesin hata nedenini vermiyordu.

- Eğitim ve canlı örneklerde sessiz uçları aynı göreli yöntemle kırpma, düşük enerjili çerçevelerden ihtiyatlı spektral gürültü tahmini, log-mel spektral hareket ve göreli enerji eğrisi. DTW yolu adım sayısına göre normalleştirilir; süre farkı için küçük ceza korunur. Mikrofon giriş ve kayıt eşikleri, 2,4 saniyelik örnek toplama ve canlı bölümleme değiştirilmedi.
- Komutlar en yakın iki öğretim örneğiyle karşılaştırılır; ikinci örneğin kendi sınıf sınırını aşması reddedilir. Heterojen "diğer sesler" ayrı bir en yakın negatif karşılaştırma olarak kalır. Diğer ses en yakın komut örneğinden yakınsa veya ayrım belirsizse reddedilir; ikinci komutla çakışma ayrıca reddedilir. Bu bir genel Türkçe/fısıltı ASR modeli değildir.
- Her denemede en yakın komut, her sınıfın uzaklığı, ikinci örnek, sınır ve karar gerekçesi görünür. Eğitim sırasında örnekler kendi kendileriyle eşleştirilmeden ayrım kontrol edilir; bu gerçek kullanım doğruluğu değildir.
- Sürekli deney duraklatılıp aynı eğitimle tek örnek/yeniden sürekli deney yapılabilir. Mikrofon tekrar açılıp kapanmaz; duraklatılmış testte komut tanıma kapalıdır, oturum açık kalır. Bitir ve sil tüm örnekleri temizler.
- Sentetik düşük seviye, farklı zaman yapıları, arka plan ve kenar sessizliği, negatif örnekler, örtüşen komut/negatif sınıf ve eğitim ayrımı test edildi. Gerçek Türkçe fısıltı tanıma başarısı ancak cihazda doğrulanabilir.
- Mevcut aramalar, mesajlaşma, Nova görünümü, Android ses motoru tercihi, imza/paket kimliği ve saklanan veriler değiştirilmedi. Bu modül hiçbir gerçek komut çalıştırmaz. V31.5 korunur.

Android versionName 31.6 / versionCode 40.
