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
| Frontend/Backend çatısı | Next.js (App Router, v16) + TypeScript + Tailwind; backend = Route Handler (`/api/analyze`) | ✅ Kesin |
| AI sağlayıcı | Claude (Anthropic API, `@anthropic-ai/sdk`), model `claude-opus-5-5`, yapılandırılmış çıktı (zod şeması), ret durumunda sunucu tarafı yedek model (`fallbacks: "default"`) | ✅ Kesin |
| Veritabanı (paylaşımlı analizler) | Faz 1'de yok (analiz anlık). Faz 2'de önbellek için Supabase (Postgres) düşünülüyor | ✅ Faz 1 için kesin |
| Arayüz dili | Türkçe + İngilizce (sağ üstte TR/EN, varsayılan tarayıcı dili). Metinler `src/lib/i18n.ts` | ✅ Kesin |
| Test | Vitest; hesap motoru `docs/ornekler/*.json` üzerinden test edilir (`npm test`) | ✅ Kesin |

## 4. Açık sorular

- Kullanıcı girişi olacak mı, yoksa anonim mi başlıyoruz?
- Paylaşımlı analizin tazelik süresi ne olmalı (ör. 7 gün)?
- Mekan eşleştirmede hangi sinyal birincil olacak?

## 5. Örnek veri

`docs/ornekler/` altında gerçek menü fotoğrafları ve beklenen analiz sonuçları durur.
Bunlar ileride test verisi olarak kullanılacak.

- `doner-menu-1.jpg` → beklenen analiz: `doner-menu-1.md`, LLM'den beklenen yapılandırılmış veri: `doner-menu-1.json`
  (`src/lib/analysis.test.ts` bu JSON'dan beklenen analizi doğrular).

## 6. Çalışma düzeni

- Mac'teki yer: `~/Desktop/workspace/menu-analiz`
- Sahip telefondan çalışıyor olabilir; iletişim Türkçe.
- Her değişiklik: kod + bu dosya + Değişiklik Günlüğü → tek commit → push (Vercel otomatik deploy eder).

## 7. Mevcut durum ve sıradaki adımlar

Son güncelleme: 2026-12-07

**Kod yapısı (Faz 1 iskeleti)**
- `src/lib/menu-schema.ts` — LLM çıktısının zod şeması (ürün, porsiyon/gram, fiyat, öne çıkarma notu, içerik, nitel yorumlar).
- `src/lib/extract.ts` — Claude çağrısı (görsel → şema). Matematik yok.
- `src/lib/analysis.ts` — saf hesap: gram başı fiyat, marjinal fiyat, en ucuz gram, "öne çıkan yerine bir üstü",
  sabit ek ücret (ör. kaşar +100 TL), aynı fiyatlı ürünler.
- `src/lib/i18n.ts` — TR/EN metinler ve tespitlerin cümleye çevrilmesi. `src/lib/use-lang.ts` dil tercihi.
- `src/app/api/analyze/route.ts` — POST (multipart `image`, `lang`) → `{ menu, analysis }`. Hata kodları: `no_image`, `bad_type`,
  `too_large`, `refusal`, `truncated`, `unparsed`, `upstream`.
- `src/components/menu-analyzer.tsx` — tek sayfa arayüz. Fotoğraf tarayıcıda ~2000 px JPEG'e küçültülür (Vercel 4,5 MB gövde sınırı).

**Durum**
- Faz 1 iskeleti `worktree-faz1-mvp` dalında; build, lint ve testler geçiyor.
- Gerçek AI çağrısı henüz denenmedi (geliştirme makinesinde Anthropic anahtarı yok).
- Vercel: hesap `koksalmis`, team `koksalmis' projects` (`team_AwkZILLEjMLL4AeI09fZBmMz`), Hobby plan.
  Bu repo için Vercel projesi **henüz oluşturulmadı**.

**Sıradaki adımlar**
1. ~~Git kurulumu + ilk push~~ ✅
2. ~~Faz 1 teknik kararları~~ ✅
3. ~~Web MVP iskeleti~~ ✅ — dalı `main`'e birleştir.
4. Repoyu Vercel'e bağla, `ANTHROPIC_API_KEY`'i Vercel ortam değişkeni olarak ekle.
5. `doner-menu-1.jpg` ile canlı uçtan uca deneme; LLM çıktısını `doner-menu-1.json` ile karşılaştır.
6. Her adımda bu dosyayı ve Değişiklik Günlüğü'nü güncelle.

## 8. Değişiklik Günlüğü

- **2026-12-07** — Repo oluşturuldu. Ürün tanımı, yol haritası, açık sorular ve ilk örnek menü
  (döner menüsü + beklenen analiz) eklendi.
- **2026-12-07** — CLI'a devir için "Mevcut durum ve sıradaki adımlar" bölümü eklendi.
- **2026-12-07** — Git deposu kuruldu (`main`), ilk commit GitHub'a pushlandı. §7 durumu güncellendi.
- **2026-12-07** — Faz 1 kararları: Next.js + TS, Claude (Anthropic API), veritabanı Faz 2'ye, arayüz TR + EN.
  Web MVP iskeleti kuruldu: fotoğraf yükleme → Claude ile yapılandırılmış veri → kodda gram/marj hesabı → sonuç ekranı.
  Döner örneği için JSON fikstür + Vitest testleri eklendi.
