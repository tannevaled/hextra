import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Builds small sites and reads the HTML: what `toc: inline` and `toc: false`
// emit in the responsive default and with params.page.width set.

function build(pageParams: string): { dir: string; read: (p: string) => string; done: () => void } {
  const siteDir = mkdtempSync(join(tmpdir(), "hextra-toc-inline-"));
  const done = () => rmSync(siteDir, { recursive: true, force: true });
  // The temporary site is removed on every failing path (setup or hugo);
  // on success the caller's done() removes it.
  try {
    return buildIn(siteDir, pageParams, done);
  } catch (e) {
    done();
    throw e;
  }
}

function buildIn(siteDir: string, pageParams: string, done: () => void): { dir: string; read: (p: string) => string; done: () => void } {
  const contentDir = join(siteDir, "content");
  const publishDir = join(siteDir, "public");
  const themesDir = join(siteDir, "themes");
  mkdirSync(join(contentDir, "docs"), { recursive: true });
  mkdirSync(themesDir);
  // A directory symlink needs Developer Mode on Windows; a junction needs no privilege.
  symlinkSync(process.cwd(), join(themesDir, "hextra"), process.platform === "win32" ? "junction" : "dir");
  writeFileSync(
    join(siteDir, "hugo.yaml"),
    `title: Test
baseURL: https://example.org/
theme: hextra
params:
  editURL:
    enable: true
    base: https://example.org/edit/main/content
  toc:
    displayTags: true
    displayRelated: true
${pageParams}`
  );
  writeFileSync(join(contentDir, "_index.md"), "---\ntitle: Home\n---\n");
  writeFileSync(join(contentDir, "docs", "_index.md"), "---\ntitle: Docs\n---\n");
  const page = (name: string, toc: string) => writeFileSync(join(contentDir, "docs", `${name}.md`), `---\ntitle: ${name}\ntoc: ${toc}\ntags: [alpha]\n---\n\n## One\n\ntext\n\n## Two\n\ntext\n`);
  page("inline", "inline");
  page("off", "false");
  page("normal", "true");
  // A generic section (layout list.html), with a page so the list is not empty.
  mkdirSync(join(contentDir, "notes"), { recursive: true });
  writeFileSync(join(contentDir, "notes", "_index.md"), "---\ntitle: Notes\ntags: [alpha]\n---\n");
  writeFileSync(join(contentDir, "notes", "one.md"), "---\ntitle: One\n---\n\ntext\n");
  try {
    execFileSync("hugo", ["--source", siteDir, "--themesDir", themesDir, "--destination", publishDir], { cwd: process.cwd(), stdio: "pipe" });
  } catch (e) {
    const err = e as { message: string; stderr?: Buffer; stdout?: Buffer };
    throw new Error(`hugo failed: ${err.message}\n${err.stderr?.toString() ?? ""}${err.stdout?.toString() ?? ""}`);
  }
  return {
    dir: siteDir,
    read: (p) => readFileSync(join(publishDir, "docs", p, "index.html"), "utf8"),
    done,
  };
}

const rail = '<nav class="hextra-toc ';

test("responsive default: toc inline and toc false drop the rail; inline keeps edit link and tags at the foot", () => {
  const s = build("");
  try {
    const inline = s.read("inline");
    expect(inline).not.toContain(rail);
    expect(inline).toContain("hextra-toc-inline");
    const foot = inline.slice(inline.indexOf("hextra-toc-foot"));
    expect(inline).toContain("hextra-toc-foot");
    expect(foot).toContain("Edit this page");
    expect(foot).toContain("alpha");
    // Related pages (the other pages sharing the tag) are part of the foot.
    expect(foot).toContain("hextra-related-pages");
    expect(foot).toContain("Related pages");
    expect(inline).not.toContain('id="backToTop"');

    expect(s.read("off")).not.toContain(rail);

    const normal = s.read("normal");
    expect(normal).toContain(rail);
    expect(normal).toContain("Edit this page");
    expect(normal).toContain('id="backToTop"');
    // The rail appears from 2xl only: below it the foot carries the edit link,
    // and it hides from 2xl where the rail takes over.
    const normalFoot = normal.slice(normal.indexOf("hextra-toc-foot"));
    expect(normal).toContain("hextra-toc-foot");
    expect(normalFoot).toContain("hx:2xl:hidden");
    expect(normalFoot).toContain("Edit this page");
    expect(normalFoot).toContain("alpha");
    // An inline page has no rail: its foot never hides.
    expect(inline.slice(inline.indexOf("hextra-toc-foot"), inline.indexOf("Edit this page"))).not.toContain("hx:2xl:hidden");
    // toc: false: no rail and no foot.
    expect(s.read("off")).not.toContain("hextra-toc-foot");
  } finally {
    s.done();
  }
});

test("responsive default: the home page and a generic list page also get the foot below 2xl", () => {
  const s = build("");
  try {
    for (const html of [readFileSync(join(s.dir, "public", "index.html"), "utf8"), s.read("../notes")]) {
      expect(html).toContain(rail);
      const foot = html.slice(html.indexOf("hextra-toc-foot"));
      expect(html).toContain("hextra-toc-foot");
      expect(foot).toContain("hx:2xl:hidden");
      expect(foot).toContain("Edit this page");
    }
  } finally {
    s.done();
  }
});

test("params.page.width set: toc false keeps the previous layout (empty column), inline still drops the rail", () => {
  const s = build("  page:\n    width: normal\n");
  try {
    expect(s.read("off")).toContain(rail);
    expect(s.read("inline")).not.toContain(rail);
    expect(s.read("inline")).toContain("hextra-toc-foot");
    expect(s.read("normal")).toContain(rail);
    // The previous layout: the rail from xl, no foot.
    expect(s.read("normal")).not.toContain("hextra-toc-foot");
  } finally {
    s.done();
  }
});
