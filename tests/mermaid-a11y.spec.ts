import { test, expect } from "@playwright/test";

// Mermaid builds its <svg> in the browser; every rendered diagram must carry an
// accessible name (axe rule svg-img-alt, WCAG 1.1.1).
test("rendered mermaid diagrams have an accessible name", async ({ page }) => {
  await page.goto("/docs/guide/diagrams/", { waitUntil: "load" });
  const svgs = page.locator(".mermaid svg");
  await expect(svgs.first()).toBeVisible({ timeout: 30_000 });

  const count = await svgs.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const svg = svgs.nth(i);
    await expect(svg).toHaveAttribute("role", "img");
    await expect(svg).toHaveAttribute("aria-label", /\S/);
  }
});
