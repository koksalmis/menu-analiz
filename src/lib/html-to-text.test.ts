import { describe, expect, it } from "vitest";
import { decodeEntities, extractFromHtml } from "./html-to-text";

const BASE = "https://qr.example.com/r/kebapci/";

describe("extractFromHtml", () => {
  const html = `<!doctype html><html><head><title>Kebap&ccedil;ı &amp; Döner</title>
    <style>.x{color:red}</style>
    <script>window.track()</script>
    <script id="__NEXT_DATA__" type="application/json">{"menu":[{"n":"Adana","p":450}]}</script>
    </head><body>
    <h1>Menü</h1>
    <ul><li>Dürüm Döner <span>100 g</span> 350 ₺</li><li>İskender&nbsp;200&nbsp;g 720 ₺</li></ul>
    <a href="files/menu.pdf?v=2">PDF menü</a>
    <img src="/img/kapak.jpg"><img src="logo.svg"><img src="data:image/png;base64,xx">
    </body></html>`;
  const out = extractFromHtml(html, BASE);

  it("başlık ve görünen metin", () => {
    expect(out.title).toBe("Kebapçı & Döner");
    expect(out.text).toContain("Dürüm Döner 100 g 350 ₺");
    expect(out.text).toContain("İskender 200 g 720 ₺");
    expect(out.text).not.toContain("track");
    expect(out.text).not.toContain("color:red");
  });

  it("gömülü JSON", () => {
    expect(out.embeddedJson).toContain('"Adana"');
  });

  it("PDF ve görsel linkleri mutlak URL", () => {
    expect(out.pdfLinks).toEqual(["https://qr.example.com/r/kebapci/files/menu.pdf?v=2"]);
    expect(out.imageUrls).toEqual(["https://qr.example.com/img/kapak.jpg"]);
  });
});

describe("decodeEntities", () => {
  it("sayısal ve adlandırılmış", () => {
    expect(decodeEntities("&#304;&#x15F;&uuml;&lt;b&gt;")).toBe("İşü<b>");
  });
});
