import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Builds small two-language sites (content/en, content/fr) and checks that a
// broken github.com editURL.base fails the build, and that nothing else does.

type Result = { status: number | null; log: string; html: string; noFile: string; override: string };

// single: one language, pages under content/ itself.
function build(base: string, frBase?: string, single = false): Result {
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
${
  single
    ? ""
    : `defaultContentLanguage: en
languages:
  en:
    contentDir: content/en
  fr:
    contentDir: content/fr
${frBase ? `    params:\n      editURL:\n        enable: true\n        base: "${frBase}"\n` : ""}`
}params:
  editURL:
    enable: true
    base: "${base}"
`
    );
    const roots = single ? [join(siteDir, "content")] : ["en", "fr"].map((lang) => join(siteDir, "content", lang));
    for (const root of roots) {
      const docs = join(root, "docs");
      mkdirSync(docs, { recursive: true });
      writeFileSync(join(docs, "_index.md"), "---\ntitle: Docs\n---\n");
      writeFileSync(join(docs, "a.md"), "---\ntitle: A\ntags: [alpha]\n---\n\ntext\n");
    }
    // A section without _index.md: Hugo renders /misc/ with no source file.
    const misc = join(roots[0], "misc");
    mkdirSync(misc, { recursive: true });
    writeFileSync(join(misc, "page.md"), "---\ntitle: Page\n---\n\ntext\n");
    writeFileSync(join(roots[0], "docs", "b.md"), '---\ntitle: B\neditURL: "https://example.org/elsewhere"\n---\n\ntext\n');
    const r = spawnSync("hugo", ["--source", siteDir, "--themesDir", themesDir, "--destination", publishDir], { encoding: "utf8" });
    const read = (...p: string[]) => (r.status === 0 ? readFileSync(join(publishDir, ...p, "index.html"), "utf8") : "");
    return { status: r.status, log: `${r.stdout}${r.stderr}`, html: read("docs", "a"), noFile: read("misc"), override: read("docs", "b") };
  } finally {
    rmSync(siteDir, { recursive: true, force: true });
  }
}

test("a correct base builds and links to the source file", () => {
  const r = build("https://github.com/org/repo/edit/main/content");
  expect(r.status, r.log).toBe(0);
  expect(r.html).toContain('href="https://github.com/org/repo/edit/main/content/en/docs/a.md"');
});

test("a page without a source file has no edit link; a front-matter editURL still renders", () => {
  const r = build("https://github.com/org/repo/edit/main/content");
  expect(r.status, r.log).toBe(0);
  // The section page is rendered with its sidebar, and links to no bare directory.
  expect(r.noFile).toContain("hextra-toc");
  expect(r.noFile).not.toContain("Edit this page");
  expect(r.override).toContain('href="https://example.org/elsewhere"');
});

test("a single-language site with a docs section may end its base in content/docs", () => {
  const r = build("https://github.com/org/repo/edit/main/content/docs", undefined, true);
  expect(r.status, r.log).toBe(0);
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

test("a per-language base is judged for its own language", () => {
  const r = build("https://github.com/org/repo/edit/main/content", "https://github.com/org/repo/edit/main/content/fr//");
  expect(r.status, r.log).not.toBe(0);
  expect(r.log).toContain("ends with /content/fr");
  expect(r.log).toContain('Set it to "https://github.com/org/repo/edit/main/content".');
});

test("both faults at once: the suggested value fixes both", () => {
  const r = build("https://github.com/org/edit/main/content/en");
  expect(r.status, r.log).not.toBe(0);
  expect(r.log).toContain('Set it to "https://github.com/org/<repo>/edit/main/content"');
});

// Not judged: a repository named "edit", a section or branch that merely looks
// like the pattern, other hosts, other layouts.
for (const base of [
  "https://github.com/org/edit/edit/main/content",
  "https://github.com/org/edit/raw/main/content",
  "https://github.com/org/repo/edit/content/en",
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
