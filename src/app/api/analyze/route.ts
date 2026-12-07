import type { ImageMediaType } from "@/lib/extract";
import { isLang } from "@/lib/i18n";
import { MAX_IMAGES } from "@/lib/limits";
import { analyzeAndRespond, fail } from "@/lib/respond";

// Çok sayfalı menülerde model okuması birkaç dakika sürebilir.
export const maxDuration = 300;

const ALLOWED: ImageMediaType[] = ["image/jpeg", "image/png", "image/webp", "image/gif"];
// Vercel fonksiyon gövdesi 4,5 MB ile sınırlı; istemci görselleri küçültüp gönderiyor.
const MAX_TOTAL_BYTES = 4.4 * 1024 * 1024;

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const files = (form?.getAll("image") ?? []).filter((f): f is File => f instanceof File);
  const langRaw = form?.get("lang");
  const lang = typeof langRaw === "string" && isLang(langRaw) ? langRaw : "tr";

  if (files.length === 0) return fail("no_image", 400);
  if (files.length > MAX_IMAGES) return fail("too_many", 413);
  if (files.some((f) => !ALLOWED.includes(f.type as ImageMediaType))) return fail("bad_type", 415);
  if (files.reduce((n, f) => n + f.size, 0) > MAX_TOTAL_BYTES) return fail("too_large", 413);

  return analyzeAndRespond(async () => ({
    kind: "images",
    images: await Promise.all(
      files.map(async (f) => ({
        mediaType: f.type as ImageMediaType,
        data: Buffer.from(await f.arrayBuffer()).toString("base64"),
      })),
    ),
  }), lang);
}
