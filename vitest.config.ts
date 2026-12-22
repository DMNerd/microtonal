import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defineConfig } from "vitest/config";

// microtonal fork: tests import every workspace package from its source, so
// each package has one instance and global settings (setEdoSpelling) reach
// all of them. From the built files, a package could load another one twice
// (as ESM and as CommonJS), each copy with its own settings.
const alias = Object.fromEntries(
  ["packages", "integrations", "ml"].flatMap((dir) =>
    existsSync(dir)
      ? readdirSync(dir)
          .map((name) => join(dir, name))
          .filter((path) => existsSync(join(path, "index.ts")))
          .map((path) => [
            JSON.parse(readFileSync(join(path, "package.json"), "utf8")).name,
            resolve(path, "index.ts"),
          ])
      : [],
  ),
);

export default defineConfig({
  resolve: { alias },
  test: {
    include: [
      "packages/**/test.ts",
      "packages/**/*.test.ts",
      "integrations/**/test.ts",
      "integrations/**/*.test.ts",
      "ml/**/test.ts",
      "ml/**/*.test.ts",
    ],
    typecheck: {
      enabled: true,
      include: ["packages/**/*.test-d.ts"],
      tsconfig: "./tsconfig.typecheck.json",
    },
    coverage: {
      provider: "v8",
      exclude: ["node_modules/", "dist/", "build/", "coverage/", "site/**"],
    },
  },
});
