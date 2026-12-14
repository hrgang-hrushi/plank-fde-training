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
  },
});
