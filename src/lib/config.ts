// The only module that reads process.env. Everything else imports from here.
// `||` (not `??`) so an empty variable falls back too.
export const config = {
  ticketPrincipal: process.env.WORKBOT_TICKET_PRINCIPAL,
  githubMcpToken: process.env.GITHUB_MCP_TOKEN,
  routes: process.env.ROUTES || "",
  outage: process.env.OUTAGE,
  modelIds: {
    anthropic: { small: "claude-haiku-5-5", large: "claude-sonnet-4-6" },
    openai: { small: "gpt-5.4-nano", large: "gpt-5.4-mini" },
  },
  alertDaily: Number(process.env.ALERT_DAILY_DOLLARS || 5),
  promptAdmin: process.env.PROMPT_ADMIN_KEY,
  inputRate: process.env.INPUT_USD_PER_MILLION,
  outputRate: process.env.OUTPUT_USD_PER_MILLION,
  inngestEvent: process.env.INNGEST_EVENT_KEY,
  inngestSigning: process.env.INNGEST_SIGNING_KEY,
  environment: process.env.VERCEL_ENV || "development",
  isVercel: Boolean(process.env.VERCEL),
  commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
  // Postgres. Without it, a local run uses embedded PGlite in .data/pg;
  // on Vercel it is required (see src/lib/db.ts).
  databaseUrl: process.env.DATABASE_URL || null,
  // For the database MCP server: a role that can only SELECT
  // (mcp/readonly-role.sql). Falls back to DATABASE_URL, read-only per query.
  databaseReadonlyUrl: process.env.DATABASE_READONLY_URL || null,
  // PostHog. Without POSTHOG_KEY, analytics events are not sent.
  posthog: process.env.POSTHOG_KEY
    ? {
        key: process.env.POSTHOG_KEY,
        host: process.env.POSTHOG_HOST || "https://us.i.posthog.com",
      }
    : null,
  // Read access for the PostHog MCP server (mcp/posthog.ts). The project key
  // above only writes events; reading them needs a personal API key.
  posthogApi:
    process.env.POSTHOG_PROJECT_ID && process.env.POSTHOG_PERSONAL_KEY
      ? {
          projectId: process.env.POSTHOG_PROJECT_ID,
          personalKey: process.env.POSTHOG_PERSONAL_KEY,
          host: process.env.POSTHOG_API_HOST || "https://us.posthog.com",
        }
      : null,
  // Model providers (src/lib/providers.ts). Each is optional: a provider
  // without its key cannot be selected.
  chatProvider: process.env.CHAT_PROVIDER || null,
  chatModel: process.env.CHAT_MODEL || null,
  braveSearchKey: process.env.BRAVE_SEARCH_API_KEY || null,
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || null,
  openaiApiKey: process.env.OPENAI_API_KEY || null,
};
