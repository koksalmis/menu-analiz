import { z } from "zod";

/**
 * LLM'in menü görselinden çıkardığı yapılandırılmış veri.
 * Hesap (gram başı fiyat, marj) burada YOK: onlar `analysis.ts` içinde kodda yapılır.
 */
export const VariantSchema = z.object({
  /** Menüde yazdığı gibi porsiyon etiketi, ör. "100 g", "Büyük", "Tek". */
  label: z.string(),
  /** Gramaj belliyse gram cinsinden; değilse null. */
  grams: z.number().nullable(),
  /** Fiyat, menüdeki para biriminde. */
  price: z.number(),
  /** Menünün bu seçeneği öne çıkarma notu, ör. "en çok tercih edilen"; yoksa null. */
  highlight: z.string().nullable(),
});

export const ItemSchema = z.object({
  name: z.string(),
  category: z.string().nullable(),
  description: z.string().nullable(),
  /** Menüde yazıyorsa içerik listesi (bowl, salata vb.); yoksa boş. */
  ingredients: z.array(z.string()),
  variants: z.array(VariantSchema),
});

export const CommentarySchema = z.object({
  title: z.string(),
  detail: z.string(),
});

export const MenuSchema = z.object({
  restaurant_name: z.string().nullable(),
  /** ISO 4217, ör. "TRY". */
  currency: z.string(),
  items: z.array(ItemSchema),
  /** Kategori bazlı nitel yorumlar (ör. bowl'larda içerik/fiyat dengesi). Sayısal gram hesabı içermez. */
  commentary: z.array(CommentarySchema),
  /** Okunamayan ya da belirsiz kısımlar; yoksa null. */
  reading_notes: z.string().nullable(),
});

export type Variant = z.infer<typeof VariantSchema>;
export type MenuItem = z.infer<typeof ItemSchema>;
export type Menu = z.infer<typeof MenuSchema>;
