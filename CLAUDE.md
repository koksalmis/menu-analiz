# Menü Analiz — Proje Bağlamı

> Bu dosya projenin "hafızası". Her yeni oturumda önce bu dosyayı oku.
> **Kural:** Projede yapılan her anlamlı değişiklikte (özellik, teknik karar, yapı değişikliği)
> bu dosyayı ve en alttaki **Değişiklik Günlüğü**'nü aynı commit içinde güncelle.
> Dosya ile kod arasında fark kalmamalı.

## 1. Ürün özeti

Kullanıcı bir restoranın menüsünü uygulamaya verir, uygulama menüyü analiz edip
"fiyatına göre en mantıklı seçim hangisi" gibi sorulara cevap verir.

### Menü girdi yolları
1. **Fotoğraf yükleme:** Galeriden menü fotoğrafı.
2. **Kamera:** Menüyü uygulama içinden çekmek.
3. **QR kod:** Masadaki menü QR'ını okutmak → QR'daki link (HTML sayfa, PDF ya da görsel) çekilip analiz edilir.

### Analiz (ilk sürüm)
- Menüdeki ürünleri, porsiyon/gramaj seçeneklerini ve fiyatları yapılandırılmış veriye çevir.
- **Gram başına fiyat** ve **marjinal fiyat** (bir üst porsiyona geçince eklenen her gramın fiyatı).
- Aynı ürünün varyantları arasındaki farkları göster (ör. kaşarlı = +100 TL sabit).
- **Kategori bazlı analiz:** Ör. sağlıklı bowl'larda içerik listesi varsa içerik + fiyata göre
  "en mantıklısı şu" önerisi. (Protein kaynağı, porsiyon, malzeme sayısı vb.)
- Özellik seti zamanla genişleyecek.

### AI
- Menü okuma ve analiz backend'de bir AI aracına (görsel okuyabilen bir LLM) sorulacak.
- Hesaplamalar (gram başı fiyat, marj) LLM'e bırakılmaz, LLM'in çıkardığı yapılandırılmış veri
  üzerinden kodda yapılır. LLM: okuma + yorum. Kod: matematik.

### Paylaşımlı analiz (optimizasyon)
- Aynı mekanı farklı kullanıcılar benzer zamanlarda analiz ettirirse, yeniden AI çağrısı
  yapmadan **mevcut analizi göster**.
- Mekan eşleştirme için aday sinyaller: QR link URL'si, konum + mekan adı, görsel benzerliği (hash).
- Analizlere bir **tazelik süresi** olmalı (fiyatlar değişir). Kullanıcı isterse yeniden analiz edebilir.

## 2. Yol haritası

- [x] **Faz 0:** Repo + bu doküman
- [ ] **Faz 1:** Web MVP (fotoğraf yükle → analiz → sonuç ekranı), Vercel'de yayında
- [ ] **Faz 2:** Kamera + QR girdisi, paylaşımlı analiz önbelleği
- [ ] **Faz 3:** iOS uygulaması

## 3. Teknik kararlar

| Konu | Karar | Durum |
|---|---|---|
| Kod deposu | GitHub `koksalmis/menu-analiz` (private) | ✅ Kesin |
| Yayın | Vercel (team: koksalmis' projects), GitHub push → otomatik deploy | ✅ Kesin |
| Önce platform | Web, sonra iOS | ✅ Kesin |
| Frontend/Backend çatısı | — | ⏳ Faz 1 başında karar verilecek |
| AI sağlayıcı | — | ⏳ Karar verilecek |
| Veritabanı (paylaşımlı analizler) | — | ⏳ Karar verilecek |

## 4. Açık sorular

- Kullanıcı girişi olacak mı, yoksa anonim mi başlıyoruz?
- Paylaşımlı analizin tazelik süresi ne olmalı (ör. 7 gün)?
- Mekan eşleştirmede hangi sinyal birincil olacak?
- Arayüz dili: yalnızca Türkçe mi, Türkçe + İngilizce mi?

## 5. Örnek veri

`docs/ornekler/` altında gerçek menü fotoğrafları ve beklenen analiz sonuçları durur.
Bunlar ileride test verisi olarak kullanılacak.

- `doner-menu-1.jpg` → beklenen analiz: `doner-menu-1.md`

## 6. Çalışma düzeni

- Mac'teki yer: `~/Desktop/workspace/menu-analiz`
- Sahip telefondan çalışıyor olabilir; iletişim Türkçe.
- Her değişiklik: kod + bu dosya + Değişiklik Günlüğü → tek commit → push (Vercel otomatik deploy eder).

## 7. Mevcut durum ve sıradaki adımlar

Son güncelleme: 2026-12-07 (mobil Claude oturumundan Claude Code CLI'a devir)

**Durum**
- Bu klasör git deposu; `main` dalı GitHub'a (`https://github.com/koksalmis/menu-analiz`, private) pushlandı.
  İçerikte henüz kod yok: sadece doküman ve örnek veri.
- Vercel: hesap `koksalmis`, team `koksalmis' projects` (`team_AwkZILLEjMLL4AeI09fZBmMz`), Hobby plan.
  GitHub hesabı Vercel'e bağlı. Bu repo için Vercel projesi **henüz oluşturulmadı**.

**Sıradaki adımlar**
1. ~~Git kurulumu + ilk push~~ ✅ (2026-12-07)
2. Faz 1 için teknik kararları ver (çatı, AI sağlayıcı, veritabanı), §3'teki tabloyu güncelle.
   Kullanıcıya kısa seçenekler sunup onay al.
3. Web MVP iskeletini kur: fotoğraf yükleme → backend'de AI ile menüyü yapılandırılmış veriye çevirme →
   kodda gram başı/marjinal fiyat hesabı → sonuç ekranı. `docs/ornekler/doner-menu-1` beklenen sonucu vermeli.
4. Repoyu Vercel'e bağla (dashboard'dan "Import Project" ya da `vercel link`), AI anahtarını Vercel ortam değişkeni olarak ekle.
5. Her adımda bu dosyayı ve Değişiklik Günlüğü'nü güncelle.

## 8. Değişiklik Günlüğü

- **2026-12-07** — Repo oluşturuldu. Ürün tanımı, yol haritası, açık sorular ve ilk örnek menü
  (döner menüsü + beklenen analiz) eklendi.
- **2026-12-07** — CLI'a devir için "Mevcut durum ve sıradaki adımlar" bölümü eklendi.
- **2026-12-07** — Git deposu kuruldu (`main`), ilk commit GitHub'a pushlandı. §7 durumu güncellendi.
