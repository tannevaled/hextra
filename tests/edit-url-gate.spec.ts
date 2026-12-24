import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Builds small two-language sites (content/en, content/fr) and checks that a
// broken github.com editURL.base fails the build, and that nothing else does.

type Result = { status: number | null; log: string; html: string };

function build(base: string): Result {
  const siteDir = mkdtempSync(join(tmpdir(), "hextra-edit-url-"));
  try {
    const publishDir = join(siteDir, "public");
    const themesDir = join(siteDir, "themes");
    mkdirSync(themesDir);
    // A directory symlink needs Developer Mode on Windows; a junction needs no privilege.
    symlinkSync(process.cwd(), join(themesDir, "hextra"), process.platform === "win32" ? "junction" : "dir");
    writeFileSync(
      join(siteDir, "hugo.yaml"),
      `title: Test
baseURL: https://example.org/
theme: hextra
defaultContentLanguage: en
languages:
  en:
    contentDir: content/en
  fr:
    contentDir: content/fr
params:
  editURL:
    enable: true
    base: "${base}"
`
    );
    for (const lang of ["en", "fr"]) {
      const docs = join(siteDir, "content", lang, "docs");
      mkdirSync(docs, { recursive: true });
      writeFileSync(join(docs, "_index.md"), "---\ntitle: Docs\n---\n");
      writeFileSync(join(docs, "a.md"), "---\ntitle: A\n---\n\ntext\n");
    }
    const r = spawnSync("hugo", ["--source", siteDir, "--themesDir", themesDir, "--destination", publishDir], { encoding: "utf8" });
    const html = r.status === 0 ? readFileSync(join(publishDir, "docs", "a", "index.html"), "utf8") : "";
    return { status: r.status, log: `${r.stdout}${r.stderr}`, html };
  } finally {
    rmSync(siteDir, { recursive: true, force: true });
  }
}

test("a correct base builds and links to the source file", () => {
  const r = build("https://github.com/org/repo/edit/main/content");
  expect(r.status, r.log).toBe(0);
  expect(r.html).toContain('href="https://github.com/org/repo/edit/main/content/en/docs/a.md"');
});

for (const base of ["https://github.com/org/repo/edit/main/content/en", "https://github.com/org/repo/edit/main/content/fr/"]) {
  test(`a base ending in a language fails the build: ${base}`, () => {
    const r = build(base);
    expect(r.status, r.log).not.toBe(0);
    expect(r.log).toContain("ends with /content/");
    expect(r.log).toContain('Set it to "https://github.com/org/repo/edit/main/content".');
  });
}

test("a base without the repository name fails the build", () => {
  const r = build("https://github.com/org/edit/main/content");
  expect(r.status, r.log).not.toBe(0);
  expect(r.log).toContain("has no repository name");
  expect(r.log).toContain('Set it to "https://github.com/org/<repo>/edit/main/content"');
});

// Not judged: a repository named "edit", other hosts, other layouts.
for (const base of [
  "https://github.com/org/edit/edit/main/content",
  "https://gitlab.com/org/repo/-/edit/main/content/en",
  "https://example.org/org/edit/main/content",
  "https://github.com/org/repo/edit/main/docs/content",
  "https://github.com/org/repo/edit/main/content/handbook",
]) {
  test(`not refused: ${base}`, () => {
    const r = build(base);
    expect(r.status, r.log).toBe(0);
  });
}
