import { test, expect, Page } from "@playwright/test";

// `toc: inline` keeps "On this page" in the page at every width from md up and
// removes the sidebar table of contents together with its 256 px column.
// `toc: false` removes the column too. A page without either keeps the sidebar
// from 1536 px.

const widths = [1280, 1536, 1920, 2560];

async function contentWidth(page: Page): Promise<number> {
  return page.evaluate(() => document.querySelector(".content")!.getBoundingClientRect().width);
}

for (const w of widths) {
  test(`toc: inline at ${w}px has no rail and shows the inline list`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto("/toc-inline-fixture/", { waitUntil: "load" });
    await expect(page.locator("nav.hextra-toc")).toHaveCount(0);
    await expect(page.locator("details.hextra-toc-inline")).toBeVisible();
    await expect(page.locator("details.hextra-toc-inline a")).toHaveCount(3);
  });

  test(`toc: false at ${w}px has no rail column`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto("/toc-false-fixture/", { waitUntil: "load" });
    await expect(page.locator("nav.hextra-toc")).toHaveCount(0);
  });
}

test("toc: inline gives the content the 256 px of the rail at 1920px", async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto("/docs/guide/markdown/", { waitUntil: "load" });
  await expect(page.locator("nav.hextra-toc")).toBeVisible();
  const normal = await contentWidth(page);
  await page.goto("/toc-inline-fixture/", { waitUntil: "load" });
  const inline = await contentWidth(page);
  expect(inline - normal).toBeGreaterThanOrEqual(255);
});

test("a normal page is unchanged: rail from 1536px, inline list below", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/docs/guide/markdown/", { waitUntil: "load" });
  await expect(page.locator("nav.hextra-toc")).toBeHidden();
  await expect(page.locator("details.hextra-toc-inline")).toBeVisible();
  await page.setViewportSize({ width: 1536, height: 900 });
  await expect(page.locator("nav.hextra-toc")).toBeVisible();
  await expect(page.locator("details.hextra-toc-inline")).toBeHidden();
});
