import { test, expect } from "@playwright/test";

// A prose table whose cells hold inline code must fit a phone screen: the
// code may break inside, so no column is held wider than the screen by one
// identifier. Numbers in plain text keep their digits together.
test("prose table with inline code fits a 390px screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto("/docs/guide/markdown/", { waitUntil: "load" });

  const m = await page.evaluate(() => {
    const host = document.querySelector(".content")!;
    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <table id="narrow-probe">
        <thead><tr><th>Package</th><th>Format</th><th>Headline</th></tr></thead>
        <tbody>
          <tr><td><a href="#"><code>deflate</code></a></td><td>DEFLATE (RFC 1951)</td>
            <td>wire-compatible with <code>compress/flate</code>, about twice
            <code>compress/flate</code> / <code>compress/zlib</code> on small streams</td></tr>
          <tr><td><a href="#"><code>lzfsec</code></a></td><td>LZFSE/LZVN CLI</td>
            <td>cobra CLI over <code>lzfse</code> — <code>compress</code>/<code>decompress</code>, stdin/stdout by default</td></tr>
          <tr><td>n</td><td><span id="narrow-number">1234567</span></td><td>plain 1234567890 number</td></tr>
        </tbody>
      </table>`;
    host.appendChild(wrap);
    const t = document.getElementById("narrow-probe") as HTMLElement;
    const num = document.getElementById("narrow-number")!;
    return {
      client: t.clientWidth,
      scroll: t.scrollWidth,
      // one line box per line the inline span occupies
      numberLines: num.getClientRects().length,
      wrap: getComputedStyle(t.querySelector("td code")!).overflowWrap,
    };
  });

  expect(m.scroll).toBeLessThanOrEqual(m.client);
  expect(m.numberLines).toBe(1);
  expect(m.wrap).toBe("anywhere");
});
