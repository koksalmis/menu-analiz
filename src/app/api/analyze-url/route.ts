import { isLang } from "@/lib/i18n";
import { menuSourceFromUrl } from "@/lib/menu-source";
import { analyzeAndRespond, fail } from "@/lib/respond";

// Linki çekme + uzun QR menüyü okuma birkaç dakika sürebilir.
export const maxDuration = 300;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { url?: unknown; lang?: unknown } | null;
  const url = typeof body?.url === "string" ? body.url.trim() : "";
  const lang = typeof body?.lang === "string" && isLang(body.lang) ? body.lang : "tr";

  if (!url || url.length > 2048) return fail("bad_url", 400);

  return analyzeAndRespond(() => menuSourceFromUrl(url), lang);
}
