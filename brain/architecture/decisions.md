# Decisions

- D1. Separate read-only MCP access from application writes (mcp/readonly-role.sql).
- D2. Read environment values through src/lib/config.ts.
- D3. Parse tool input before execution in src/lib/tools.ts.
- D4. Stream chat over the UI message protocol (src/app/api/chat).
- D5. Scope memory by browser ID (src/lib/visitor.ts).
- D6. Bound investigation by steps, time and cost (src/lib/agent.ts).
- D7. Keep source Markdown alongside the search index (src/lib/knowledge.ts).
- D8. Publish reviewed documents once per inbox ID (src/lib/inbox.ts).
- D9. Trace usage without message text (src/lib/tracing.ts).
- D10. Keep model access opt-in and the default chat local (src/lib/demo-chat.ts).
- D11. Derive CLI settings from shared sources and check drift (scripts/sync-commands.mjs).

- D12. Prefer LangGraph for interrupted policy research. The checkpoint exposes saved evidence and conditional edges make the stop rule explicit. Use the simpler local handlers for single-step chat.

- D13. Keep local rules as the default. Provider fallback must be explicitly configured and may only switch before a stream opens. See docs/routing.md.

- D14. Gate releases on task scores and mandatory safety and tool checks. Use a separate local judge for diagnostics. Do not infer human agreement from model grades. This supersedes the optional judge route in D13 for CI.
