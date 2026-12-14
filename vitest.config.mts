import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Tests always use an in-memory database, never a configured Postgres.
    env: { VERCEL: "", DATABASE_URL: "memory://", POSTHOG_KEY: "" },
    // The first query in each file (often in a beforeEach) starts PGlite
    // (WebAssembly) and runs the schema: several seconds when every file
    // starts at once on a busy machine.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
