import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // PGlite ships WebAssembly and data files; load it from node_modules.
  serverExternalPackages: ["@electric-sql/pglite"],
  partialPrefetching: true,
  // src/lib/policies.ts reads these at runtime for slugs not prerendered.
  outputFileTracingIncludes: {
    "/policies/*": ["./content/knowledge/policies/**/*"],
    "/api/chat": ["./content/knowledge/**/*"],
    "/requests/*": ["./content/knowledge/**/*"],
    "/api/generate": ["./content/knowledge/policies/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
