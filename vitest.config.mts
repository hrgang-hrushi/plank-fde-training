import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    // Tests always use an in-memory database, never a configured Postgres.
    env: { VERCEL: "", DATABASE_URL: "memory://" },
    // The first query in each file starts PGlite (WebAssembly) and runs the
    // schema, which can take several seconds when every file starts at once.
    testTimeout: 20_000,
  },
});
