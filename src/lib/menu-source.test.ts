import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FetchedResource } from "./safe-fetch";

const pages = new Map<string, FetchedResource>();

vi.mock("./safe-fetch", async (orig) => ({
  ...(await orig<typeof import("./safe-fetch")>()),
  safeFetch: vi.fn(async (url: string) => {
    const r = pages.get(url);
    if (!r) throw new Error(`unexpected fetch ${url}`);
    return r;
  }),
}));

const { menuSourceFromUrl, SourceError } = await import("./menu-source");

const enc = (s: string) => new TextEncoder().encode(s);
const page = (url: string, contentType: string, body: string | Uint8Array) =>
  pages.set(url, { url, contentType, bytes: typeof body === "string" ? enc(body) : body });

beforeEach(() => pages.clear());

describe("menuSourceFromUrl", () => {
  it("metinli HTML sayfası -> page", async () => {
    const items = Array.from({ length: 20 }, (_, i) => `<li>Ürün ${i} — ${100 + i} TL</li>`).join("");
    page("https://m.example.com/", "text/html", `<title>Kafe</title><ul>${items}</ul>`);
    const src = await menuSourceFromUrl("https://m.example.com/");
    expect(src.kind).toBe("page");
    if (src.kind === "page") {
      expect(src.title).toBe("Kafe");
      expect(src.text).toContain("Ürün 19 — 119 TL");
    }
  });

  it("doğrudan PDF -> pdf", async () => {
    page("https://m.example.com/menu.pdf", "application/pdf", "%PDF-1.7");
    const src = await menuSourceFromUrl("https://m.example.com/menu.pdf");
    expect(src).toMatchObject({ kind: "pdf", data: Buffer.from("%PDF-1.7").toString("base64") });
  });

  it("doğrudan görsel -> base64 image", async () => {
    page("https://m.example.com/menu.jpg", "image/jpeg", new Uint8Array([1, 2, 3]));
    const src = await menuSourceFromUrl("https://m.example.com/menu.jpg");
    expect(src).toEqual({ kind: "images", images: [{ mediaType: "image/jpeg", data: "AQID" }] });
  });

  it("boş sayfa PDF'e bağlanıyorsa PDF'i çeker", async () => {
    page("https://m.example.com/", "text/html", `<a href="/dl/menu.pdf">Menü</a>`);
    page("https://m.example.com/dl/menu.pdf", "application/pdf", "%PDF");
    const src = await menuSourceFromUrl("https://m.example.com/");
    expect(src.kind).toBe("pdf");
  });

  it("boş sayfada görseller varsa URL olarak verir", async () => {
    page("https://m.example.com/", "text/html", `<img src="/a.jpg"><img src="/b.png">`);
    const src = await menuSourceFromUrl("https://m.example.com/");
    expect(src).toEqual({
      kind: "images",
      images: [{ url: "https://m.example.com/a.jpg" }, { url: "https://m.example.com/b.png" }],
    });
  });

  it("JS ile çizilen boş sayfa -> qr_unreadable", async () => {
    page("https://m.example.com/", "text/html", `<div id="root"></div><script src="/app.js"></script>`);
    await expect(menuSourceFromUrl("https://m.example.com/")).rejects.toBeInstanceOf(SourceError);
  });
});
