import Anthropic from "@anthropic-ai/sdk";
import { analyzeMenu } from "./analysis";
import { ExtractionError, extractMenu, type MenuSource } from "./extract";
import type { ErrorKey, Lang } from "./i18n";
import { SourceError } from "./menu-source";
import { FetchBlockedError } from "./safe-fetch";

export function fail(code: ErrorKey, status: number) {
  return Response.json({ error: code }, { status });
}

/** Kaynağı oku + analiz et; bilinen hataları istemcinin anlayacağı koda çevir. */
export async function analyzeAndRespond(getSource: () => Promise<MenuSource>, lang: Lang) {
  try {
    const menu = await extractMenu(await getSource(), lang);
    return Response.json({ menu, analysis: analyzeMenu(menu) });
  } catch (error) {
    if (error instanceof ExtractionError) return fail(error.code, 422);
    if (error instanceof SourceError) return fail(error.code, 422);
    if (error instanceof FetchBlockedError) {
      const code: ErrorKey =
        error.reason === "bad_url" || error.reason === "blocked_host"
          ? "bad_url"
          : error.reason === "too_large"
            ? "too_large"
            : "fetch_failed";
      return fail(code, 422);
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${error.status}:`, error.message);
      return fail("upstream", 502);
    }
    console.error("analyze failed:", error);
    return fail("upstream", 500);
  }
}
