import Anthropic from "@anthropic-ai/sdk";
import { analyzeMenu } from "@/lib/analysis";
import { ExtractionError, extractMenu, type ImageMediaType } from "@/lib/extract";
import { isLang } from "@/lib/i18n";

// Uzun menülerde model okuması bir dakikayı geçebilir.
export const maxDuration = 120;

const ALLOWED: ImageMediaType[] = ["image/jpeg", "image/png", "image/webp", "image/gif"];
// Vercel fonksiyon gövdesi 4,5 MB ile sınırlı; istemci görseli küçültüp gönderiyor.
const MAX_BYTES = 4 * 1024 * 1024;

type ErrorCode = "no_image" | "bad_type" | "too_large" | "refusal" | "truncated" | "unparsed" | "upstream";

function fail(code: ErrorCode, status: number) {
  return Response.json({ error: code }, { status });
}

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const file = form?.get("image");
  const langRaw = form?.get("lang");
  const lang = typeof langRaw === "string" && isLang(langRaw) ? langRaw : "tr";

  if (!(file instanceof File)) return fail("no_image", 400);
  if (!ALLOWED.includes(file.type as ImageMediaType)) return fail("bad_type", 415);
  if (file.size > MAX_BYTES) return fail("too_large", 413);

  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

  try {
    const menu = await extractMenu(base64, file.type as ImageMediaType, lang);
    return Response.json({ menu, analysis: analyzeMenu(menu) });
  } catch (error) {
    if (error instanceof ExtractionError) return fail(error.code, 422);
    if (error instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${error.status}:`, error.message);
      return fail("upstream", 502);
    }
    throw error;
  }
}
