import type { ImageMediaType, MenuSource } from "./extract";
import { extractFromHtml } from "./html-to-text";
import { safeFetch } from "./safe-fetch";

export class SourceError extends Error {
  constructor(public code: "qr_unreadable" | "unsupported") {
    super(code);
  }
}

const IMAGE_TYPES: ImageMediaType[] = ["image/jpeg", "image/png", "image/webp", "image/gif"];
/** API'ye base64 gönderilecek en büyük görsel; daha büyükse URL olarak veririz. */
const MAX_INLINE_IMAGE = 4 * 1024 * 1024;
/** Sayfada anlamlı metin sayılması için en az karakter. */
const MIN_TEXT = 200;
const MAX_PAGE_IMAGES = 6;

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

function sniffType(contentType: string, url: string): "html" | "pdf" | ImageMediaType | null {
  if (contentType === "text/html" || contentType === "application/xhtml+xml") return "html";
  if (contentType === "application/pdf") return "pdf";
  if ((IMAGE_TYPES as string[]).includes(contentType)) return contentType as ImageMediaType;
  if (contentType === "image/jpg") return "image/jpeg";
  // Bazı sunucular türü yanlış/boş gönderir: uzantıya bak.
  const path = new URL(url).pathname.toLowerCase();
  if (path.endsWith(".pdf")) return "pdf";
  if (/\.(jpe?g)$/.test(path)) return "image/jpeg";
  if (path.endsWith(".png")) return "image/png";
  if (path.endsWith(".webp")) return "image/webp";
  if (contentType.startsWith("text/") || contentType === "") return "html";
  return null;
}

/** QR'dan gelen linki çeker ve modele verilecek kaynağa çevirir. */
export async function menuSourceFromUrl(rawUrl: string): Promise<MenuSource> {
  const res = await safeFetch(rawUrl);
  const kind = sniffType(res.contentType, res.url);

  if (kind === "pdf") return { kind: "pdf", data: b64(res.bytes), url: res.url };
  if (kind && kind !== "html") {
    return {
      kind: "images",
      images: [res.bytes.byteLength <= MAX_INLINE_IMAGE ? { mediaType: kind, data: b64(res.bytes) } : { url: res.url }],
    };
  }
  if (kind !== "html") throw new SourceError("unsupported");

  const html = new TextDecoder("utf-8").decode(res.bytes);
  const page = extractFromHtml(html, res.url);
  const hasText = page.text.length + page.embeddedJson.length >= MIN_TEXT;

  if (hasText) {
    return { kind: "page", url: res.url, title: page.title, text: page.text, embeddedJson: page.embeddedJson };
  }

  // Metin yoksa: sayfa bir PDF'e bağlanıyorsa onu, yoksa sayfadaki görselleri dene.
  if (page.pdfLinks.length > 0) {
    const pdf = await safeFetch(page.pdfLinks[0]);
    if (sniffType(pdf.contentType, pdf.url) === "pdf") return { kind: "pdf", data: b64(pdf.bytes), url: pdf.url };
  }
  if (page.imageUrls.length > 0) {
    return { kind: "images", images: page.imageUrls.slice(0, MAX_PAGE_IMAGES).map((url) => ({ url })) };
  }

  // Menüyü tarayıcıda JavaScript ile çizen sayfalar: sunucudan okunamıyor.
  throw new SourceError("qr_unreadable");
}
