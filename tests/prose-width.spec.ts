import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

// Running text spans the content column unless params.page.proseWidth caps it.
// Builds a small site per case, serves it from memory on the site's own origin
// and reads the computed max-width of a paragraph on a wide viewport.

const origin = "https://example.org";
const mime: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml" };

function build(pageParams: string): { dir: string; done: () => void } {
  const siteDir = mkdtempSync(join(tmpdir(), "hextra-prose-width-"));
  const contentDir = join(siteDir, "content");
  const publishDir = join(siteDir, "public");
  const themesDir = join(siteDir, "themes");
  mkdirSync(join(contentDir, "docs"), { recursive: true });
  mkdirSync(themesDir);
  symlinkSync(process.cwd(), join(themesDir, "hextra"), "dir");
  writeFileSync(join(siteDir, "hugo.yaml"), `title: Test\nbaseURL: ${origin}/\ntheme: hextra\n${pageParams}`);
  writeFileSync(join(contentDir, "_index.md"), "---\ntitle: Home\n---\n");
  writeFileSync(join(contentDir, "docs", "_index.md"), "---\ntitle: Docs\n---\n");
  const sentence = "Running text is long enough to fill a wide content column and to wrap on several lines. ";
  writeFileSync(join(contentDir, "docs", "prose.md"), `---\ntitle: Prose\n---\n\n${sentence.repeat(40)}\n`);
  execFileSync("hugo", ["--source", siteDir, "--themesDir", themesDir, "--destination", publishDir], { cwd: process.cwd(), stdio: "pipe" });
  return { dir: publishDir, done: () => rmSync(siteDir, { recursive: true, force: true }) };
}

async function paragraphMaxWidth(page: import("@playwright/test").Page, dir: string): Promise<{ maxWidth: string; width: number }> {
  await page.route(`${origin}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    let file = join(dir, decodeURIComponent(path));
    if (path.endsWith("/")) file = join(file, "index.html");
    if (!existsSync(file)) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: mime[extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
  });
  await page.setViewportSize({ width: 1920, height: 900 });
  await page.goto(`${origin}/docs/prose/`, { waitUntil: "load" });
  const p = page.locator(".content p").first();
  await expect(p).toBeAttached();
  const maxWidth = await p.evaluate((el) => getComputedStyle(el).maxWidth);
  const box = await p.boundingBox();
  return { maxWidth, width: box?.width ?? 0 };
}

test("proseWidth unset: a paragraph has no max-width cap and spans the column", async ({ page }) => {
  const s = build("");
  try {
    const r = await paragraphMaxWidth(page, s.dir);
    expect(r.maxWidth).toBe("none");
    // Wider than 80ch (about 806 px at the default font size).
    expect(r.width).toBeGreaterThan(900);
  } finally {
    s.done();
  }
});

test("proseWidth: 80ch caps a paragraph", async ({ page }) => {
  const s = build("params:\n  page:\n    proseWidth: 80ch\n");
  try {
    const r = await paragraphMaxWidth(page, s.dir);
    expect(r.maxWidth).not.toBe("none");
    const cap = parseFloat(r.maxWidth);
    expect(cap).toBeGreaterThan(0);
    expect(cap).toBeLessThan(900);
    expect(r.width).toBeLessThanOrEqual(cap + 1);
  } finally {
    s.done();
  }
});
