import type { Menu, MenuItem } from "./menu-schema";

export type VariantStat = {
  label: string;
  grams: number | null;
  price: number;
  highlight: string | null;
  /** Fiyat / gram. Gramaj yoksa null. */
  perGram: number | null;
  /** Bir önceki (daha küçük) gramajdan buna geçince eklenen her gramın fiyatı. */
  marginalPerGram: number | null;
};

export type ItemAnalysis = {
  name: string;
  category: string | null;
  description: string | null;
  ingredients: string[];
  variants: VariantStat[];
  /** En düşük gram fiyatlı seçeneğin etiketi (en az 2 gramajlı seçenek varsa). */
  bestPerGramLabel: string | null;
};

export type Insight =
  | {
      kind: "best_value";
      items: string[];
      grams: number;
      perGram: number;
    }
  | {
      kind: "identical_prices";
      items: string[];
    }
  | {
      kind: "fixed_addon";
      base: string;
      withAddon: string;
      diff: number;
      bySize: { grams: number; pct: number }[];
    }
  | {
      kind: "highlight_upgrade";
      item: string;
      highlight: string;
      fromGrams: number;
      toGrams: number;
      extraPrice: number;
      extraGrams: number;
      marginalPerGram: number;
      perGramFrom: number;
      perGramTo: number;
    };

export type Analysis = {
  restaurantName: string | null;
  currency: string;
  items: ItemAnalysis[];
  insights: Insight[];
  commentary: Menu["commentary"];
  readingNotes: string | null;
};

const EPS = 1e-9;

function gramVariants(item: MenuItem) {
  return item.variants
    .filter((v): v is typeof v & { grams: number } => v.grams !== null && v.grams > 0)
    .sort((a, b) => a.grams - b.grams);
}

export function analyzeItem(item: MenuItem): ItemAnalysis {
  const sortedGram = gramVariants(item);
  const marginal = new Map<(typeof item.variants)[number], number>();
  for (let i = 1; i < sortedGram.length; i++) {
    const prev = sortedGram[i - 1];
    const cur = sortedGram[i];
    const dg = cur.grams - prev.grams;
    if (dg > 0) marginal.set(cur, (cur.price - prev.price) / dg);
  }

  // Gramajlı seçenekler küçükten büyüğe, gramajsızlar menüdeki sırayla sonda.
  const gramSet = new Set<(typeof item.variants)[number]>(sortedGram);
  const ordered = [...sortedGram, ...item.variants.filter((v) => !gramSet.has(v))];
  const variants: VariantStat[] = ordered.map((v) => ({
    label: v.label,
    grams: v.grams,
    price: v.price,
    highlight: v.highlight,
    perGram: v.grams && v.grams > 0 ? v.price / v.grams : null,
    marginalPerGram: marginal.get(v) ?? null,
  }));

  let bestPerGramLabel: string | null = null;
  if (sortedGram.length >= 2) {
    let best = sortedGram[0];
    for (const v of sortedGram) if (v.price / v.grams < best.price / best.grams - EPS) best = v;
    bestPerGramLabel = best.label;
  }

  return {
    name: item.name,
    category: item.category,
    description: item.description,
    ingredients: item.ingredients,
    variants,
    bestPerGramLabel,
  };
}

/** Gramaj -> fiyat eşlemesinin imzası; aynı fiyat merdivenine sahip ürünleri gruplamak için. */
function ladderKey(item: MenuItem): string | null {
  const g = gramVariants(item);
  if (g.length === 0) return null;
  return g.map((v) => `${v.grams}:${v.price}`).join("|");
}

function nameTokens(name: string): string[] {
  return name
    .toLocaleLowerCase("tr")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** `small`ın tüm kelimeleri `big` içinde geçiyor ve `big` daha uzun mu? (ör. "Dürüm Döner" ⊂ "Kaşarlı Dürüm Döner") */
function isNameExtension(small: string, big: string): boolean {
  const s = nameTokens(small);
  const b = nameTokens(big);
  return b.length > s.length && s.every((t) => b.includes(t));
}

function findFixedAddons(items: MenuItem[]): Insight[] {
  const out: Insight[] = [];
  for (const base of items) {
    for (const other of items) {
      if (base === other || !isNameExtension(base.name, other.name)) continue;
      const baseByGram = new Map(gramVariants(base).map((v) => [v.grams, v.price]));
      const pairs = gramVariants(other)
        .filter((v) => baseByGram.has(v.grams))
        .map((v) => ({ grams: v.grams, basePrice: baseByGram.get(v.grams)!, price: v.price }));
      if (pairs.length < 2) continue;
      const diff = pairs[0].price - pairs[0].basePrice;
      if (diff <= 0 || !pairs.every((p) => Math.abs(p.price - p.basePrice - diff) < EPS)) continue;
      out.push({
        kind: "fixed_addon",
        base: base.name,
        withAddon: other.name,
        diff,
        bySize: pairs.map((p) => ({ grams: p.grams, pct: (diff / p.basePrice) * 100 })),
      });
    }
  }
  return out;
}

function findHighlightUpgrades(items: MenuItem[]): Insight[] {
  const out: Insight[] = [];
  for (const item of items) {
    const g = gramVariants(item);
    for (let i = 0; i < g.length - 1; i++) {
      const cur = g[i];
      if (!cur.highlight) continue;
      const next = g[i + 1];
      const perGramFrom = cur.price / cur.grams;
      const perGramTo = next.price / next.grams;
      if (perGramTo >= perGramFrom - EPS) continue;
      const extraGrams = next.grams - cur.grams;
      const extraPrice = next.price - cur.price;
      out.push({
        kind: "highlight_upgrade",
        item: item.name,
        highlight: cur.highlight,
        fromGrams: cur.grams,
        toGrams: next.grams,
        extraPrice,
        extraGrams,
        marginalPerGram: extraPrice / extraGrams,
        perGramFrom,
        perGramTo,
      });
    }
  }
  return out;
}

export function analyzeMenu(menu: Menu): Analysis {
  const items = menu.items.map(analyzeItem);
  const insights: Insight[] = [];

  // Aynı fiyat merdivenine sahip ürünleri grupla.
  const groups = new Map<string, MenuItem[]>();
  for (const item of menu.items) {
    const key = ladderKey(item);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }

  // Her fiyat merdiveni için en ucuz gram fiyatı.
  for (const group of groups.values()) {
    const g = gramVariants(group[0]);
    if (g.length < 2) continue;
    let best = g[0];
    for (const v of g) if (v.price / v.grams < best.price / best.grams - EPS) best = v;
    insights.push({
      kind: "best_value",
      items: group.map((i) => i.name),
      grams: best.grams,
      perGram: best.price / best.grams,
    });
  }

  insights.push(...findHighlightUpgrades(menu.items));
  insights.push(...findFixedAddons(menu.items));

  for (const group of groups.values()) {
    if (group.length >= 2) insights.push({ kind: "identical_prices", items: group.map((i) => i.name) });
  }

  return {
    restaurantName: menu.restaurant_name,
    currency: menu.currency,
    items,
    insights,
    commentary: menu.commentary,
    readingNotes: menu.reading_notes,
  };
}
