import { test, expect } from "@playwright/test";

// The collapsible "On this page" block sits inside .content, so it must opt out
// of the prose styles (disc bullets, indent, blue underlined links) and look
// like the sidebar table of contents.
test("inline table of contents is not styled as prose", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/docs/guide/markdown/", { waitUntil: "load" });
  const details = page.locator("details.hextra-toc-inline");
  await expect(details).toBeVisible();
  await details.locator("summary").click();

  const ul = details.locator("ul").first();
  await expect(ul).toHaveCSS("list-style-type", "none");
  await expect(ul).toHaveCSS("padding-left", "0px");
  await expect(ul).toHaveCSS("margin-left", "0px");
  const link = details.locator("a").first();
  await expect(link).toHaveCSS("text-decoration-line", "none");

  // It follows the page title.
  const order = await page.evaluate(() => {
    const h = document.querySelector("h1")!;
    const d = document.querySelector("details.hextra-toc-inline")!;
    return !!(h.compareDocumentPosition(d) & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  expect(order).toBe(true);
});
