import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { MenuSchema, type Menu } from "./menu-schema";
import type { Lang } from "./i18n";

export const MODEL = "claude-opus-5-5";

export type ImageMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

const SYSTEM = `You read restaurant menus from photos and return their contents as structured data.

Reading rules:
- Copy item names, portion labels and prices exactly as printed. Do not invent items or prices.
- One item per distinct dish. Each portion/size/weight option of a dish is a variant.
- If a variant states a weight (e.g. "150 gr", "200g", "0,5 kg"), put it in grams in "grams"; otherwise null.
- Prices are plain numbers in the menu's currency (e.g. "1.250 TL" -> 1250). Use ISO 4217 for currency ("TRY" for TL/₺).
- If the menu marks an option as special ("en çok tercih edilen", "popular", "chef's pick"), copy that note into "highlight".
- If the menu lists ingredients/contents for an item, put them in "ingredients".
- Note anything unreadable or ambiguous in "reading_notes".

Commentary:
- Price-per-gram and marginal-price math is done by our code, not by you. Do not compute or quote per-gram prices.
- Use "commentary" for qualitative, category-level observations a diner would value: e.g. for bowls/salads with ingredient lists, which one gives the most for its price (protein source, number of ingredients, portion), or notable trade-offs. Keep each item short and concrete. Leave it empty if there is nothing useful to add.`;

export class ExtractionError extends Error {
  constructor(
    public code: "refusal" | "truncated" | "unparsed",
    message: string,
  ) {
    super(message);
  }
}

export async function extractMenu(
  imageBase64: string,
  mediaType: ImageMediaType,
  lang: Lang,
): Promise<Menu> {
  const client = new Anthropic();
  const language = lang === "tr" ? "Turkish" : "English";

  const response = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    // Ret durumunda sunucu tarafı yedek modele geçiş.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: {
      effort: "medium",
      format: betaZodOutputFormat(MenuSchema),
    },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
          {
            type: "text",
            text: `Extract this menu. Keep item names in the menu's own language; write "commentary" and "reading_notes" in ${language}.`,
          },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new ExtractionError("refusal", "The model declined to read this image.");
  }
  if (response.stop_reason === "max_tokens") {
    throw new ExtractionError("truncated", "The menu was too long to read in one pass.");
  }
  if (!response.parsed_output) {
    throw new ExtractionError("unparsed", "Could not parse the menu.");
  }
  return response.parsed_output;
}
