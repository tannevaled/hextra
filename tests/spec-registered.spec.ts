import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Every npm script names its specs explicitly, so a spec named by no script
// is never run by CI. This guard fails when such an orphan exists.
test("every tests/*.spec.ts is named by an npm script", () => {
  const root = process.cwd();
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const scripts = Object.values(pkg.scripts as Record<string, string>).join(
    "\n",
  );

  const specs = readdirSync(join(root, "tests")).filter((f) =>
    f.endsWith(".spec.ts"),
  );
  expect(specs.length).toBeGreaterThan(0);

  const orphans = specs.filter((f) => !scripts.includes(`tests/${f}`));
  expect(
    orphans,
    `specs named by no npm script (CI never runs them): ${orphans.join(", ")}`,
  ).toEqual([]);
});
