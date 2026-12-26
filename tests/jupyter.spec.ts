import { test, expect } from "@playwright/test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// A notebook writes the name of an attachment in a Markdown cell in several
// spellings. Each must be replaced by the attachment's data URI.

// Go's url.PathEscape: letters, digits and -_.~$&+=:@ stay, the rest is %XX.
const pathEscape = (s: string) => [...Buffer.from(s, "utf8")].map((b) => (/[A-Za-z0-9\-_.~$&+=:@]/.test(String.fromCharCode(b)) ? String.fromCharCode(b) : `%${b.toString(16).toUpperCase().padStart(2, "0")}`)).join("");

const names = ["plain.png", "my image.png", "a+b=c&d$e:f@g.png", "h,i;j?k#l (m)!'n.png", "50% é~.png", "lit%24+x.png"];
const payload = (i: number) => Buffer.from(`image ${i}`).toString("base64");

test("every spelling of an attachment name is replaced", () => {
  const fixtureDir = mkdtempSync(join(tmpdir(), "hextra-jupyter-"));
  try {
    const themesDir = join(fixtureDir, "themes");
    mkdirSync(themesDir);
    // A directory symlink needs Developer Mode on Windows; a junction needs no privilege.
    symlinkSync(process.cwd(), join(themesDir, "hextra"), process.platform === "win32" ? "junction" : "dir");

    const notebook = {
      cells: [
        {
          cell_type: "markdown",
          metadata: {},
          attachments: Object.fromEntries(names.map((name, i) => [name, { "image/png": payload(i) }])),
          source: names.map((name) => `- \`attachment:${pathEscape(name)}\`\n`),
        },
      ],
      metadata: {},
      nbformat: 4,
      nbformat_minor: 5,
    };
    mkdirSync(join(fixtureDir, "content", "nb"), { recursive: true });
    writeFileSync(join(fixtureDir, "content", "nb", "index.md"), '---\ntitle: Notebook\n---\n\n{{< jupyter "n.ipynb" >}}\n');
    writeFileSync(join(fixtureDir, "content", "nb", "n.ipynb"), JSON.stringify(notebook));
    writeFileSync(join(fixtureDir, "hugo.yaml"), "title: Test\nbaseURL: https://example.org/\ntheme: hextra\nparams:\n  search:\n    enable: false\n");

    const result = spawnSync("hugo", ["--source", fixtureDir, "--themesDir", themesDir, "--destination", join(fixtureDir, "public")], { encoding: "utf8" });
    expect(result.status, `${result.stdout}${result.stderr}`).toBe(0);

    const html = readFileSync(join(fixtureDir, "public", "nb", "index.html"), "utf8");
    const items = [...html.matchAll(/<li><code>([^<]*)<\/code><\/li>/g)].map((m) => m[1]);
    expect(items).toEqual(names.map((_, i) => `data:image/png;base64,${payload(i)}`));
  } finally {
    rmSync(fixtureDir, { recursive: true, force: true });
  }
});
