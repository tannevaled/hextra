import { test, expect } from "@playwright/test";

// In the responsive default the sidebar table of contents, which carries the
// "Edit this page" link, appears from 2xl (1536 px) only. Below it the link is
// repeated at the foot of the article. At every width exactly one copy must be
// visible: never none (the link lost between xl and 2xl), never two.
for (const width of [390, 768, 1024, 1280, 1400, 1535, 1536, 1920]) {
  test(`exactly one visible "Edit this page" link at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/docs/guide/markdown/", { waitUntil: "load" });
    const links = page.locator('a[href*="/edit/main/docs/content/"]');
    await expect(links.first()).toBeAttached();
    const visible = await links.evaluateAll(
      (els) =>
        els.filter((el) => {
          const r = (el as HTMLElement).getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
        }).length
    );
    expect(visible).toBe(1);
  });
}
