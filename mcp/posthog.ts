// The PostHog MCP server, run by Claude Code over stdio (see .mcp.json).
// Reads POSTHOG_PROJECT_ID and POSTHOG_PERSONAL_KEY (and optionally
// POSTHOG_API_HOST) from .env.local. It only sends GET requests.
// stdout carries the protocol; log to stderr only.
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { config } from "@/lib/config";
import { posthogServer } from "@/mcp/posthog";

const api = config.posthogApi;
if (!api) {
  console.error(
    "Set POSTHOG_PROJECT_ID and POSTHOG_PERSONAL_KEY in .env.local (PostHog > Settings > Personal API keys).",
  );
  process.exit(1);
}

// tsx compiles this file as CommonJS, which forbids top-level await.
posthogServer(api)
  .connect(new StdioServerTransport())
  .then(() => console.error("workbot-posthog MCP server ready"))
  .catch((error: unknown) => {
    console.error("workbot-posthog MCP server failed to start:", error);
    process.exit(1);
  });
