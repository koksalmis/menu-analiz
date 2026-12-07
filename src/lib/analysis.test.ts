import { describe, expect, it } from "vitest";
import doner from "../../docs/ornekler/doner-menu-1.json";
import { analyzeMenu } from "./analysis";
import { MenuSchema } from "./menu-schema";

// Beklenen sonuçlar: docs/ornekler/doner-menu-1.md
const menu = MenuSchema.parse(doner);
const analysis = analyzeMenu(menu);
const r2 = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100);

describe("doner-menu-1", () => {
  it("gram başına fiyat", () => {
    const durum = analysis.items.find((i) => i.name === "Dürüm Döner")!;
    const kasarli = analysis.items.find((i) => i.name === "Kaşarlı Dürüm Döner")!;
    expect(durum.variants.map((v) => r2(v.perGram))).toEqual([3.5, 3.44, 3.33, 3.15, 3.0]);
    expect(kasarli.variants.map((v) => r2(v.perGram))).toEqual([4.5, 4.24, 4.0, 3.65, 3.4]);
  });

  it("marjinal fiyat tüm ürünlerde aynı", () => {
    for (const item of analysis.items) {
      expect(item.variants.map((v) => r2(v.marginalPerGram))).toEqual([null, 3.2, 2.8, 2.6, 2.4]);
    }
  });

  it("en ucuz gram fiyatı her üründe 250 g", () => {
    for (const item of analysis.items) expect(item.bestPerGramLabel).toBe("250 g");
    const best = analysis.insights.filter((i) => i.kind === "best_value");
    expect(best).toHaveLength(2);
    for (const b of best) expect(b.grams).toBe(250);
  });

  it("öne çıkan 200 g kaşarlı yerine 250 g", () => {
    const up = analysis.insights.find((i) => i.kind === "highlight_upgrade");
    expect(up).toMatchObject({
      item: "Kaşarlı Dürüm Döner",
      fromGrams: 200,
      toGrams: 250,
      extraPrice: 120,
      extraGrams: 50,
    });
    if (up?.kind !== "highlight_upgrade") throw new Error();
    expect(r2(up.marginalPerGram)).toBe(2.4);
    expect(r2(up.perGramFrom)).toBe(3.65);
    expect(r2(up.perGramTo)).toBe(3.4);
  });

  it("kaşar sabit +100 TL, oransal etkisi küçük porsiyonda büyük", () => {
    const addons = analysis.insights.filter((i) => i.kind === "fixed_addon");
    expect(addons).toHaveLength(1);
    const a = addons[0];
    if (a.kind !== "fixed_addon") throw new Error();
    expect(a).toMatchObject({ base: "Dürüm Döner", withAddon: "Kaşarlı Dürüm Döner", diff: 100 });
    expect(Math.round(a.bySize[0].pct)).toBe(29);
    expect(Math.round(a.bySize.at(-1)!.pct)).toBe(13);
  });

  it("dürüm, sandviç, tombik aynı fiyatta", () => {
    const same = analysis.insights.find((i) => i.kind === "identical_prices");
    expect(same?.items).toEqual(["Dürüm Döner", "Sandviç Döner", "Tombik Döner"]);
  });
});
