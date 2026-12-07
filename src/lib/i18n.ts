import type { Insight } from "./analysis";

export const LANGS = ["tr", "en"] as const;
export type Lang = (typeof LANGS)[number];

export function isLang(x: string): x is Lang {
  return (LANGS as readonly string[]).includes(x);
}

const locale = (lang: Lang) => (lang === "tr" ? "tr-TR" : "en-US");

export function fmtMoney(n: number, currency: string, lang: Lang) {
  try {
    return new Intl.NumberFormat(locale(lang), {
      style: "currency",
      currency,
      maximumFractionDigits: Number.isInteger(n) ? 0 : 2,
    }).format(n);
  } catch {
    return `${fmtNum(n, lang)} ${currency}`;
  }
}

export function fmtNum(n: number, lang: Lang, digits = 2) {
  return new Intl.NumberFormat(locale(lang), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

export function fmtPerGram(n: number, currency: string, lang: Lang) {
  const sym = currency === "TRY" ? "TL" : currency;
  return `${fmtNum(n, lang)} ${sym}/g`;
}

const dict = {
  tr: {
    title: "Menü Analiz",
    tagline: "Menünün fotoğrafını yükle; fiyatına göre en mantıklı seçimi söyleyelim.",
    pick: "Menü fotoğrafı seç",
    change: "Fotoğrafları değiştir",
    addMore: "Fotoğraf ekle",
    photoCount: (n: number, max: number) => `${n}/${max} fotoğraf · hepsi tek menü olarak okunur`,
    tabPhotos: "Fotoğraf",
    tabQr: "QR / Link",
    scanQr: "Kamerayla QR okut",
    stopScan: "Kamerayı kapat",
    scanning: "QR kodu çerçeveye getir…",
    cameraDenied: "Kameraya erişilemedi. Linki aşağıya yapıştırabilirsin.",
    urlPlaceholder: "Menü linki (QR'daki adres)",
    found: "QR okundu:",
    remove: "Kaldır",
    analyze: "Analiz et",
    analyzing: "Menü okunuyor… (30-90 sn sürebilir)",
    insights: "Öne çıkanlar",
    items: "Ürünler",
    commentary: "Yorumlar",
    readingNotes: "Okuma notları",
    portion: "Porsiyon",
    price: "Fiyat",
    perGram: "Gram başı",
    marginal: "Eklenen gram",
    best: "en ucuz gram",
    noGrams: "Gramaj yazmıyor; gram başı hesap yapılamadı.",
    ingredients: "İçerik",
    noInsights: "Bu menüde gramaj bilgisi olmadığı için sayısal karşılaştırma çıkmadı.",
    marginalHint: "Eklenen gram: bir önceki porsiyondan buna geçince eklenen her gramın fiyatı.",
    errors: {
      no_image: "Önce bir fotoğraf seç.",
      bad_type: "Bu dosya türü desteklenmiyor (JPEG, PNG, WebP).",
      too_large: "Dosya çok büyük. Daha az fotoğrafla dene.",
      too_many: "En fazla 8 fotoğraf seçebilirsin.",
      bad_url: "Bu link geçersiz ya da erişime kapalı.",
      fetch_failed: "Menü sayfası açılamadı. Linki kontrol et ya da menünün fotoğrafını çek.",
      qr_unreadable: "Bu QR menü sayfası içeriğini tarayıcıda oluşturuyor, sunucudan okunamadı. Menünün ekran görüntüsünü ya da fotoğrafını yükle.",
      unsupported: "Bu linkteki dosya türü desteklenmiyor.",
      no_menu: "Bu kaynakta menü bulunamadı.",
      refusal: "Bu görsel okunamadı.",
      truncated: "Menü tek seferde okunamayacak kadar uzun. Daha az sayfa içeren bir fotoğraf dene.",
      unparsed: "Menü okunamadı. Daha net bir fotoğraf dene.",
      upstream: "Yapay zeka servisine ulaşılamadı. Biraz sonra tekrar dene.",
      network: "Bağlantı hatası. Tekrar dene.",
    },
  },
  en: {
    title: "Menu Analyzer",
    tagline: "Upload a photo of the menu; we'll tell you the best pick for the price.",
    pick: "Choose menu photos",
    change: "Change photos",
    addMore: "Add photo",
    photoCount: (n: number, max: number) => `${n}/${max} photos · read together as one menu`,
    tabPhotos: "Photo",
    tabQr: "QR / Link",
    scanQr: "Scan QR with camera",
    stopScan: "Close camera",
    scanning: "Point the camera at the QR code…",
    cameraDenied: "Couldn't access the camera. You can paste the link below.",
    urlPlaceholder: "Menu link (the QR's address)",
    found: "QR read:",
    remove: "Remove",
    analyze: "Analyze",
    analyzing: "Reading the menu… (may take 30-90 s)",
    insights: "Highlights",
    items: "Items",
    commentary: "Comments",
    readingNotes: "Reading notes",
    portion: "Portion",
    price: "Price",
    perGram: "Per gram",
    marginal: "Added gram",
    best: "cheapest per gram",
    noGrams: "No weight listed; per-gram price can't be computed.",
    ingredients: "Contents",
    noInsights: "No weights on this menu, so there's no numeric comparison.",
    marginalHint: "Added gram: the price of each extra gram when stepping up from the previous portion.",
    errors: {
      no_image: "Choose a photo first.",
      bad_type: "This file type isn't supported (JPEG, PNG, WebP).",
      too_large: "The file is too large. Try fewer photos.",
      too_many: "You can choose up to 8 photos.",
      bad_url: "This link is invalid or not reachable.",
      fetch_failed: "Couldn't open the menu page. Check the link or take a photo of the menu.",
      qr_unreadable: "This QR menu page builds its content in the browser, so we couldn't read it. Upload a screenshot or photo of the menu instead.",
      unsupported: "The file type at this link isn't supported.",
      no_menu: "No menu found in this source.",
      refusal: "This image couldn't be read.",
      truncated: "The menu is too long to read in one go. Try a photo with fewer pages.",
      unparsed: "Couldn't read the menu. Try a sharper photo.",
      upstream: "Couldn't reach the AI service. Try again shortly.",
      network: "Connection error. Try again.",
    },
  },
} as const;

export type Dict = (typeof dict)["tr"];
export type ErrorKey = keyof Dict["errors"];

export function t(lang: Lang): Dict {
  return dict[lang] as Dict;
}

function list(items: string[], lang: Lang) {
  return new Intl.ListFormat(locale(lang), { type: "conjunction" }).format(items);
}

/** Kodda hesaplanan tespitleri okunur cümleye çevirir. */
export function describeInsight(ins: Insight, currency: string, lang: Lang): { title: string; detail: string } {
  const money = (n: number) => fmtMoney(n, currency, lang);
  const pg = (n: number) => fmtPerGram(n, currency, lang);
  const tr = lang === "tr";

  switch (ins.kind) {
    case "best_value":
      return tr
        ? {
            title: `En ucuz gram fiyatı: ${ins.grams} g`,
            detail: `${list(ins.items, lang)} için gram başı en düşük fiyat ${ins.grams} g porsiyonda (${pg(ins.perGram)}).`,
          }
        : {
            title: `Cheapest per gram: ${ins.grams} g`,
            detail: `For ${list(ins.items, lang)}, the ${ins.grams} g portion has the lowest price per gram (${pg(ins.perGram)}).`,
          };
    case "highlight_upgrade":
      return tr
        ? {
            title: `"${ins.highlight}" ${ins.fromGrams} g yerine ${ins.toGrams} g`,
            detail: `${ins.item}: +${money(ins.extraPrice)} ile +${ins.extraGrams} g (eklenen gram ${pg(ins.marginalPerGram)}). Gram başı ${pg(ins.perGramFrom)} → ${pg(ins.perGramTo)}.`,
          }
        : {
            title: `"${ins.highlight}" ${ins.fromGrams} g → take ${ins.toGrams} g`,
            detail: `${ins.item}: +${money(ins.extraPrice)} for +${ins.extraGrams} g (each added gram ${pg(ins.marginalPerGram)}). Per gram ${pg(ins.perGramFrom)} → ${pg(ins.perGramTo)}.`,
          };
    case "fixed_addon": {
      const first = ins.bySize[0];
      const last = ins.bySize[ins.bySize.length - 1];
      const pct = (n: number) => `%${Math.round(n)}`;
      const pctEn = (n: number) => `${Math.round(n)}%`;
      return tr
        ? {
            title: `${ins.withAddon} = ${ins.base} + ${money(ins.diff)} sabit`,
            detail: `Fark her porsiyonda aynı. Küçük porsiyonda oransal olarak pahalı: ${first.grams} g'da +${pct(first.pct)}, ${last.grams} g'da +${pct(last.pct)}.`,
          }
        : {
            title: `${ins.withAddon} = ${ins.base} + flat ${money(ins.diff)}`,
            detail: `Same difference at every size, so it's relatively pricey on small portions: +${pctEn(first.pct)} at ${first.grams} g, +${pctEn(last.pct)} at ${last.grams} g.`,
          };
    }
    case "identical_prices":
      return tr
        ? {
            title: "Aynı fiyat",
            detail: `${list(ins.items, lang)} aynı fiyatta; seçim tamamen tercih meselesi.`,
          }
        : {
            title: "Same prices",
            detail: `${list(ins.items, lang)} cost the same; pick whichever you prefer.`,
          };
  }
}
