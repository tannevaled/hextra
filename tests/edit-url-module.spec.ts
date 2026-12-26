import { test, expect } from "@playwright/test";
import { createHash } from "node:crypto";
import { crc32 } from "node:zlib";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

// "Edit this page" for content that belongs to a module or a theme. The edit
// base is then that module's repository root, so the link is the file path
// below the module root, as it was before `.FileInfo.Meta` closed (Hugo 0.173).

const page = "---\ntitle: Guide\n---\n\n## Section\n\nText.\n";
const repo = "https://github.com/owner/repo/edit/main";
const params = (base: string) => `params:\n  search:\n    enable: false\n  editURL:\n    enable: true\n    base: ${base}\n`;
const imports = (path: string, extra = "") => `module:\n  imports:\n    - path: ${path}\n${extra}`;
const mount = (source: string) => `      mounts:\n        - source: ${source}\n          target: content\n`;
const vendored = {
  "go.mod": "module example.com/site\n\ngo 1.21\n\nrequire example.com/mod v1.0.0\n",
  "_vendor/modules.txt": "# example.com/mod v1.0.0\n",
};

// Files are written relative to the site directory, so "../x" lands outside the project.
function editLinks(config: (fixtureDir: string) => string, files: Record<string, string | Buffer>, pages: string[]) {
  const fixtureDir = mkdtempSync(join(tmpdir(), "hextra-edit-module-"));
  try {
    const siteDir = join(fixtureDir, "site");
    const themesDir = join(siteDir, "themes");
    mkdirSync(themesDir, { recursive: true });
    // A directory symlink needs Developer Mode on Windows; a junction needs no privilege.
    symlinkSync(process.cwd(), join(themesDir, "hextra"), process.platform === "win32" ? "junction" : "dir");
    for (const [file, body] of Object.entries(files)) {
      mkdirSync(dirname(join(siteDir, file)), { recursive: true });
      writeFileSync(join(siteDir, file), body);
    }
    writeFileSync(join(siteDir, "hugo.yaml"), `title: Test\nbaseURL: https://example.org/\ntheme: hextra\n${config(fixtureDir)}`);

    const result = spawnSync("hugo", ["--source", siteDir, "--themesDir", themesDir, "--destination", join(siteDir, "public")], {
      encoding: "utf8",
      // An empty cache, so the fixture proxy is really used. It cannot serve a
      // Go toolchain, so the go command keeps the one it is.
      env: { ...process.env, HUGO_CACHEDIR: join(fixtureDir, "cache"), GOTOOLCHAIN: "local" },
    });
    expect(result.status, `${result.stdout}${result.stderr}`).toBe(0);
    return pages.map((p) => {
      const html = readFileSync(join(siteDir, "public", p), "utf8");
      return html.match(/href="?(https:\/\/github\.com\/owner\/repo\/edit\/[^" >]*)/)?.[1];
    });
  } finally {
    rmSync(fixtureDir, { recursive: true, force: true });
  }
}

// A module zip with stored (uncompressed) entries, enough for the go command.
function zip(entries: Record<string, string>) {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const [name, body] of Object.entries(entries)) {
    const n = Buffer.from(name);
    const data = Buffer.from(body);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(n.length, 26);
    const header = Buffer.alloc(46);
    header.writeUInt32LE(0x02014b50, 0);
    header.writeUInt16LE(20, 4);
    local.copy(header, 6, 4, 30);
    header.writeUInt32LE(offset, 42);
    locals.push(local, n, data);
    central.push(header, n);
    offset += local.length + n.length + data.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(central.length / 2, 8);
  end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(Buffer.concat(central).length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...central, end]);
}

// The "h1:" hash of go.sum. It is in the fixture's go.sum, so the go command
// does not ask the checksum database about this made-up module.
function h1(entries: Record<string, string>) {
  const sha = (s: string) => createHash("sha256").update(s);
  const lines = Object.keys(entries)
    .sort()
    .map((name) => `${sha(entries[name]).digest("hex")}  ${name}\n`);
  return `h1:${sha(lines.join("")).digest("base64")}`;
}

// The files a module proxy serves for one version of a module, and the go.sum
// lines that go with them.
function moduleFiles(mod: string, version: string, content: Record<string, string>) {
  const gomod = `module ${mod}\n\ngo 1.21\n`;
  const entries = Object.fromEntries(Object.entries({ "go.mod": gomod, ...content }).map(([name, body]) => [`${mod}@${version}/${name}`, body]));
  const proxy = `../proxy/${mod.replace(/[A-Z]/g, (c) => `!${c.toLowerCase()}`)}/@v`;
  return {
    sum: `${mod} ${version} ${h1(entries)}\n${mod} ${version}/go.mod ${h1({ "go.mod": gomod })}\n`,
    files: {
      [`${proxy}/list`]: `${version}\n`,
      [`${proxy}/${version}.info`]: `{"Version":"${version}","Time":"2020-01-01T00:00:00Z"}`,
      [`${proxy}/${version}.mod`]: gomod,
      [`${proxy}/${version}.zip`]: zip(entries),
    },
  };
}

// go.mod replaces the module by a fork. Without the fork's hash in go.sum, Hugo
// mounts the original.
for (const [name, forkInSum] of [
  ["a module replaced by another version links below the replacement's root", true],
  ["a replaced module missing from go.sum links below the original's root", false],
] as const) {
  test(name, () => {
    const original = moduleFiles("example.com/mod", "v1.0.0", { "docs/original.md": page });
    const fork = moduleFiles("example.com/fork", "v1.0.1", { "docs/fork.md": page });
    const links = editLinks(
      (dir) => `${params(repo)}${imports("example.com/mod", mount("docs"))}  proxy: ${pathToFileURL(join(dir, "proxy")).href}\n`,
      {
        "go.mod": "module example.com/site\n\ngo 1.21\n\nrequire example.com/mod v1.0.0\n\nreplace example.com/mod => example.com/fork v1.0.1\n",
        "go.sum": original.sum + (forkInSum ? fork.sum : ""),
        ...original.files,
        ...fork.files,
      },
      [forkInSum ? "fork/index.html" : "original/index.html"]
    );

    expect(links).toEqual([`${repo}/docs/${forkInSum ? "fork" : "original"}.md`]);
  });
}

test("a module from the module cache links below its root", () => {
  // The capital letter is stored as "!m" in the module cache.
  const mod = "example.com/Mod";
  const gomod = `module ${mod}\n\ngo 1.21\n`;
  const entries = { [`${mod}@v1.0.0/go.mod`]: gomod, [`${mod}@v1.0.0/docs/guide.md`]: page };
  const proxy = "../proxy/example.com/!mod/@v";

  const links = editLinks(
    (dir) => `${params(repo)}${imports(mod, mount("docs"))}  proxy: ${pathToFileURL(join(dir, "proxy")).href}\n`,
    {
      "go.mod": `module example.com/site\n\ngo 1.21\n\nrequire ${mod} v1.0.0\n`,
      "go.sum": `${mod} v1.0.0 ${h1(entries)}\n${mod} v1.0.0/go.mod ${h1({ "go.mod": gomod })}\n`,
      [`${proxy}/list`]: "v1.0.0\n",
      [`${proxy}/v1.0.0.info`]: `{"Version":"v1.0.0","Time":"2020-01-01T00:00:00Z"}`,
      [`${proxy}/v1.0.0.mod`]: gomod,
      [`${proxy}/v1.0.0.zip`]: zip(entries),
    },
    ["guide/index.html"]
  );

  expect(links).toEqual([`${repo}/docs/guide.md`]);
});

test("a vendored module links below its root", () => {
  const links = editLinks(() => `${params(repo)}${imports("example.com/mod")}`, { ...vendored, "_vendor/example.com/mod/content/docs/guide.md": page }, ["docs/guide/index.html"]);

  expect(links).toEqual([`${repo}/content/docs/guide.md`]);
});

test("a vendored module with another source directory links below its root", () => {
  const links = editLinks(() => `${params(repo)}${imports("example.com/mod", mount("docs/en"))}`, { ...vendored, "_vendor/example.com/mod/docs/en/guide.md": page }, ["guide/index.html"]);

  expect(links).toEqual([`${repo}/docs/en/guide.md`]);
});

// The path of "mod" is a prefix of the path of "mod/sub", which is imported first.
test("a vendored module nested in another links below its own root", () => {
  const links = editLinks(
    () => `${params(repo)}module:\n  imports:\n    - path: example.com/mod/sub\n    - path: example.com/mod\n`,
    {
      "go.mod": "module example.com/site\n\ngo 1.21\n\nrequire (\n\texample.com/mod v1.0.0\n\texample.com/mod/sub v1.0.0\n)\n",
      "_vendor/modules.txt": "# example.com/mod/sub v1.0.0\n# example.com/mod v1.0.0\n",
      "_vendor/example.com/mod/sub/content/s.md": page,
      "_vendor/example.com/mod/content/m.md": page,
    },
    ["s/index.html", "m/index.html"]
  );

  expect(links).toEqual([`${repo}/content/s.md`, `${repo}/content/m.md`]);
});

test("a theme under themes/ links below its root", () => {
  const links = editLinks(() => `${params(repo)}${imports("extra")}`, { "themes/extra/content/docs/guide.md": page }, ["docs/guide/index.html"]);

  expect(links).toEqual([`${repo}/content/docs/guide.md`]);
});

// The base ends in content/en and the module holds content/en/. The base check
// is about the project's own layout, so it must not fail on module content.
test("a module holding content/<lang> does not fail the base check", () => {
  const links = editLinks(() => `${params(`${repo}/content/en`)}${imports("example.com/mod")}`, { ...vendored, "_vendor/example.com/mod/content/en/guide.md": page }, ["en/guide/index.html"]);

  expect(links).toEqual([`${repo}/content/en/content/en/guide.md`]);
});

// A known limit: Hugo tells templates nothing about where a module replaced by a
// local directory has its root, so the link is the path below `content`.
test("a locally replaced module links to its logical content path, without failing the base check", () => {
  const replaced = `module:\n  replacements: "example.com/mod -> ../../mod"\n  imports:\n    - path: example.com/mod\n`;
  const links = editLinks(() => `${params(`${repo}/content/en`)}${replaced}`, { "../mod/content/en/guide.md": page }, ["en/guide/index.html"]);

  expect(links).toEqual([`${repo}/content/en/en/guide.md`]);
});
