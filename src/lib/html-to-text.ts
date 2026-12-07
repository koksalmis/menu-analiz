/**
 * QR menü sayfasının HTML'inden modele verilecek metni ve aday menü dosyalarını çıkarır.
 * Bağımlılıksız, kaba ama yeterli: amaç ekranda görünen metin + sayfaya gömülü JSON veriler
 * (birçok QR menü sağlayıcısı menüyü `__NEXT_DATA__` vb. içinde JSON olarak taşır).
 */

export type HtmlExtract = {
  title: string | null;
  text: string;
  /** Sayfa içindeki gömülü JSON (menü verisi olabilir). */
  embeddedJson: string;
  /** Sayfadan bağlantı verilen PDF'ler (mutlak URL). */
  pdfLinks: string[];
  /** Sayfadaki görseller (mutlak URL), menü fotoğrafı olabilir. */
  imageUrls: string[];
};

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ccedil: "ç",
  Ccedil: "Ç",
  ouml: "ö",
  Ouml: "Ö",
  uuml: "ü",
  Uuml: "Ü",
  euro: "€",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code] ?? m;
  });
}

function absolutize(href: string, base: string): string | null {
  try {
    const u = new URL(decodeEntities(href.trim()), base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const MAX_TEXT = 150_000;
const MAX_JSON = 150_000;

export function extractFromHtml(html: string, baseUrl: string): HtmlExtract {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];

  // Gömülü JSON: application/json, ld+json ve __NEXT_DATA__ benzeri script'ler.
  const jsonParts: string[] = [];
  for (const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = m[1];
    const body = m[2].trim();
    if (!body) continue;
    if (/type\s*=\s*["']?application\/(ld\+)?json/i.test(attrs) || /id\s*=\s*["']__NEXT_DATA__/i.test(attrs)) {
      jsonParts.push(body);
    }
  }

  const pdfLinks = new Set<string>();
  for (const m of html.matchAll(/<(?:a|iframe|embed|object)\b[^>]*?(?:href|src|data)\s*=\s*["']([^"']+)["']/gi)) {
    const abs = absolutize(m[1], baseUrl);
    if (abs && /\.pdf(?:$|[?#])/i.test(abs)) pdfLinks.add(abs);
  }

  const imageUrls = new Set<string>();
  for (const m of html.matchAll(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) {
    const abs = absolutize(m[1], baseUrl);
    if (abs && !/\.svg(?:$|[?#])/i.test(abs) && !/^data:/i.test(abs)) imageUrls.add(abs);
  }

  const text = decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6]|\/section|\/article)\b[^>]*>/gi, "\n")
      .replace(/<(td|th)\b[^>]*>/gi, " \t ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v ]+/g, " ")
    .replace(/ *\n[\s]*/g, "\n")
    .trim();

  return {
    title: title ? decodeEntities(title).trim() || null : null,
    text: text.slice(0, MAX_TEXT),
    embeddedJson: jsonParts.join("\n\n").slice(0, MAX_JSON),
    pdfLinks: [...pdfLinks],
    imageUrls: [...imageUrls],
  };
}
