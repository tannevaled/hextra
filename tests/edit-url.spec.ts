import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// Builds small sites and checks where "Edit this page" points. The cases are
// those of imfing/hextra#1094: the path comes from the source file name,
// relative to the project, without `.FileInfo.Meta` (closed in Hugo 0.173).

const page = "---\ntitle: Guide\n---\n\n## Section\n\nText.\n";
const home = "---\ntitle: Home\n---\n";

// Files are written relative to the site directory, so "../x" lands outside the project.
function editLinks(config: string, content: Record<string, string>, pages: string[]) {
  const fixtureDir = mkdtempSync(join(tmpdir(), "hextra-edit-path-"));
  try {
    const siteDir = join(fixtureDir, "site");
    const themesDir = join(siteDir, "themes");
    mkdirSync(themesDir, { recursive: true });
    // A directory symlink needs Developer Mode on Windows; a junction needs no privilege.
    symlinkSync(process.cwd(), join(themesDir, "hextra"), process.platform === "win32" ? "junction" : "dir");
    writeFileSync(join(siteDir, "hugo.yaml"), `title: Test\nbaseURL: https://example.org/\ntheme: hextra\n${config}`);
    for (const [file, body] of Object.entries(content)) {
      mkdirSync(dirname(join(siteDir, file)), { recursive: true });
      writeFileSync(join(siteDir, file), body);
    }

    const result = spawnSync("hugo", ["--source", siteDir, "--themesDir", themesDir, "--destination", join(siteDir, "public")], {
      encoding: "utf8",
    });
    expect(result.status, `${result.stdout}${result.stderr}`).toBe(0);
    return pages.map((p) => {
      const html = readFileSync(join(siteDir, "public", p), "utf8");
      // The link text is translated, so find the edit link by its target.
      return html.match(/href="?(https:\/\/github\.com\/owner\/repo\/edit\/[^" >]*)/)?.[1];
    });
  } finally {
    rmSync(fixtureDir, { recursive: true, force: true });
  }
}

const repo = "https://github.com/owner/repo/edit/main";

// Search is off so the build does not need to download FlexSearch.
const params = (base: string) => `params:\n  search:\n    enable: false\n  editURL:\n    enable: true\n    base: ${base}\n`;

const mounts = (source: string, target: string) => `module:\n  mounts:\n    - source: content\n      target: content\n    - source: ${source}\n      target: ${target}\n`;

test("the link points at the page source under the content directory", () => {
  const links = editLinks(params(`${repo}/content`), { "content/_index.md": home, "content/docs/guide.md": page, "content/docs/bundle/index.md": page }, [
    "docs/guide/index.html",
    "docs/bundle/index.html",
  ]);

  expect(links).toEqual([`${repo}/content/docs/guide.md`, `${repo}/content/docs/bundle/index.md`]);
});

test("the language directory of a per-language contentDir is kept", () => {
  const links = editLinks(
    `${params(`${repo}/content`)}defaultContentLanguage: en\nlanguages:\n  en:\n    contentDir: content/en\n  fr:\n    contentDir: content/fr\n`,
    { "content/en/docs/guide.md": page, "content/fr/docs/guide.md": page },
    ["docs/guide/index.html", "fr/docs/guide/index.html"]
  );

  expect(links).toEqual([`${repo}/content/en/docs/guide.md`, `${repo}/content/fr/docs/guide.md`]);
});

// For other content roots the edit base is the repository root.

test("a directory mounted at another content path links to its source", () => {
  const links = editLinks(params(repo) + mounts("extra/x", "content/docs/x"), { "content/_index.md": home, "extra/x/guide.md": page }, ["docs/x/guide/index.html"]);

  expect(links).toEqual([`${repo}/extra/x/guide.md`]);
});

test("a renamed file mount links to the original file name", () => {
  const links = editLinks(params(repo) + mounts("README.md", "content/docs/guide.md"), { "content/_index.md": home, "README.md": page }, ["docs/guide/index.html"]);

  expect(links).toEqual([`${repo}/README.md`]);
});

test("a contentDir that only begins with 'content' is kept whole", () => {
  const links = editLinks(`${params(repo)}contentDir: content-en\n`, { "content-en/docs/guide.md": page }, ["docs/guide/index.html"]);

  expect(links).toEqual([`${repo}/content-en/docs/guide.md`]);
});

test("a mount outside the project falls back to the logical page path", () => {
  const links = editLinks(params(`${repo}/content`) + mounts("../site-external", "content/docs/external"), { "content/_index.md": home, "../site-external/guide.md": page }, [
    "docs/external/guide/index.html",
  ]);

  expect(links).toEqual([`${repo}/content/docs/external/guide.md`]);
});
