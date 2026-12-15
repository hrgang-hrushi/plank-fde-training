import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Live tests call the real APIs; they run only with `pnpm test:live`.
    exclude: ["**/node_modules/**", "src/**/*.live.test.ts"],
    // Tests always use an in-memory database, never a configured Postgres.
    // and never a real API key: model calls in unit tests use a fake fetch.
    env: {
      VERCEL: "",
      DATABASE_URL: "memory://",
      POSTHOG_KEY: "",
      ANTHROPIC_API_KEY: "",
      OPENAI_API_KEY: "",
    },
    // The first query in each file (often in a beforeEach) starts PGlite
    // (WebAssembly) and runs the schema: several seconds when every file
    // starts at once on a busy machine.
    maxWorkers: 2,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
