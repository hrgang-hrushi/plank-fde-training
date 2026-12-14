// The database MCP server, run by Claude Code over stdio (see .mcp.json).
// It opens DATABASE_URL read-only, so Postgres rejects any write the model
// sends, whatever the SQL. stdout carries the protocol; log to stderr only.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "@/lib/config";
import { openDatabase } from "@/lib/db";
import { databaseServer } from "@/mcp/database";

if (!config.databaseUrl) {
  console.error(
    "DATABASE_URL is not set. Add it to .env.local, e.g. postgres://localhost/workbot.",
  );
  process.exit(1);
}

// tsx compiles this file as CommonJS (package.json has no "type": "module"),
// which forbids top-level await, so startup runs inside main().
async function main(databaseUrl: string): Promise<void> {
  const database = await openDatabase(databaseUrl, { readOnly: true });
  const server = databaseServer((text, params) => database.query(text, params));
  await server.connect(new StdioServerTransport());
  // The open connection would keep the process alive after the client goes.
  process.stdin.on("close", () => {
    database.close().finally(() => process.exit(0));
  });
  console.error("workbot-database MCP server ready (read-only)");
}

main(config.databaseUrl).catch((error: unknown) => {
  console.error("workbot-database MCP server failed to start:", error);
  process.exit(1);
});
