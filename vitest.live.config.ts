import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** KEY=value lines from .env.local (quotes optional); comments and blanks skipped. */
function readEnvFile(file: string): Record<string, string> {
  if (!existsSync(file)) return {};
  const lines = readFileSync(file, "utf8").split("\n");
  const pairs = lines.map((line) =>
    line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/),
  );
  const found = pairs.filter(
    (match): match is RegExpMatchArray => match !== null,
  );
  return Object.fromEntries(
    found.map((m) => [m[1], m[2].replace(/^(['"])(.*)\1$/, "$2")]),
  );
}

// The live suite: a few tests that call the real APIs on the small models.
// Run it with `pnpm test:live` after changing the system prompt or a provider.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.live.test.ts"],
    env: readEnvFile(".env.local"),
    testTimeout: 180_000,
  },
});
