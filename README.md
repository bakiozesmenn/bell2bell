# BELL2BELL

_İlk gongdan son gonga._

Kişisel antrenman ve beslenme takip uygulaması. iPhone'da Safari'den **Paylaş → Ana Ekrana Ekle** ile uygulama gibi kurulur, internetsiz de çalışır.

- **Bugün:** sıradaki antrenman (A → B → C → D), haftalık şerit, su takibi, günün öğünleri (ev / ofis günü)
- **Program:** 4 haftalık plan, hareket videoları, form ipuçları
- **Antrenman:** set set kilo/tekrar kaydı, geçen seferin değerleri, dinlenme sayacı (sesli uyarı)
- **Beslenme:** makro hedefleri, öğün planı, akşam rotasyonu, pazar hazırlığı, alışveriş listesi
- **Kayıt:** hacim grafiği, ölçüler, en iyiler, geçmiş, yedek al / yükle

## Güncelleme

Program ve beslenme `data.js` içinde. Değişiklikten sonra `sw.js` içindeki `VERSION` artırılıp gönderilir;
telefon bir sonraki açılışta yeni sürümü yükler. Kayıtlar telefonda (localStorage) saklanır, güncellemeden etkilenmez.

## Haftalık PDF

`print.html?w=1…4` yazdırma sayfasından üretilir; data.js her değiştiğinde:

```bash
bash tools/make-pdf.sh
```

## Yerelde çalıştırma

```bash
python3 -m http.server 8765
```

## Kaynaklar

- Hareket videoları: [wger.de](https://wger.de) (CC BY-SA 4.0), kısaltılıp sıkıştırıldı — kısaltılmış videolar da CC BY-SA 4.0.
- Fotoğraf döngüleri: [free-exercise-db](https://github.com/yuhonas/free-exercise-db) (Unlicense).
- Ayrıntılı liste: `media/credits.json`.
- Logo: Rocky heykeli fotoğrafından silüet — Horcrux, Wikimedia Commons, CC BY-SA 4.0 (uyarlama da CC BY-SA 4.0).
- Fontlar: Barlow & Barlow Condensed (SIL Open Font License 1.1).
