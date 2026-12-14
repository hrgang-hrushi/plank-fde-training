// The only module that reads process.env. Everything else imports from here.
// `||` (not `??`) so an empty variable falls back too.
export const config = {
  environment: process.env.VERCEL_ENV || "development",
  isVercel: Boolean(process.env.VERCEL),
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // Postgres. Without it, a local run uses embedded PGlite in .data/pg;
  // on Vercel it is required (see src/lib/db.ts).
  databaseUrl: process.env.DATABASE_URL || null,
  // For the database MCP server: a role that can only SELECT
  // (mcp/readonly-role.sql). Falls back to DATABASE_URL, read-only per query.
  databaseReadonlyUrl: process.env.DATABASE_READONLY_URL || null,
};
