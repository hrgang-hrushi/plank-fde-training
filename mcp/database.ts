// The database MCP server, run by Claude Code over stdio (see .mcp.json).
// Two layers keep it read-only, both enforced by Postgres, not by prompts:
// - DATABASE_READONLY_URL connects as a role that can only SELECT
//   (mcp/readonly-role.sql), whatever SQL the model sends;
// - every query runs alone in a READ ONLY transaction, capped at MAX_ROWS.
// stdout carries the protocol; log to stderr only.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "@/lib/config";
import { openDatabase } from "@/lib/db";
import { MAX_ROWS, databaseServer } from "@/mcp/database";

const url = config.databaseReadonlyUrl ?? config.databaseUrl;
if (!url) {
  console.error(
    "Set DATABASE_READONLY_URL (or DATABASE_URL) in .env.local. See mcp/readonly-role.sql.",
  );
  process.exit(1);
}
// Embedded PGlite is for tests and the dev server: one process at a time,
// and its read-only mode doesn't bound results at the source.
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error("The database MCP server needs a postgres:// URL.");
  process.exit(1);
}
if (!config.databaseReadonlyUrl) {
  console.error(
    "DATABASE_READONLY_URL is not set: using DATABASE_URL, read-only per query only. See mcp/readonly-role.sql.",
  );
}

// tsx compiles this file as CommonJS (package.json has no "type": "module"),
// which forbids top-level await, so startup runs inside main().
async function main(databaseUrl: string): Promise<void> {
  const database = await openDatabase(databaseUrl, {
    readOnly: true,
    // One more than the tool returns, so it can say the result was cut.
    maxRows: MAX_ROWS + 1,
  });
  const server = databaseServer((text, params) => database.query(text, params));
  await server.connect(new StdioServerTransport());
  // The open connection would keep the process alive after the client goes.
  process.stdin.on("close", () => {
    database.close().finally(() => process.exit(0));
  });
  console.error("workbot-database MCP server ready (read-only)");
}

main(url).catch((error: unknown) => {
  console.error("workbot-database MCP server failed to start:", error);
  process.exit(1);
});
