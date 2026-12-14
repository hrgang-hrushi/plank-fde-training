import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

/** Read access to one PostHog project. The personal key reads; it never writes. */
export type PostHogApi = {
  host: string;
  projectId: string;
  personalKey: string;
};

type Options = {
  fetcher?: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => Date;
};

type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

type RawEvent = {
  event: string;
  distinct_id: string;
  timestamp: string;
  properties?: Record<string, unknown>;
};

type RawDefinition = { name: string; last_seen_at: string | null };

type DefinitionPage = { next: string | null; results: RawDefinition[] };

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const DEFAULT_WINDOW_MINUTES = 60;
const MAX_WINDOW_MINUTES = 7 * 24 * 60;
const CHECK_WINDOW_MINUTES = 10;
const DEFINITIONS_LIMIT = 500;
const MAX_DEFINITION_PAGES = 10;
const REQUEST_TIMEOUT_MS = 10_000;
const MS_PER_MINUTE = 60_000;

/** PostHog's own properties ($lib, $ip, ...) are noise for this; drop them. */
function withoutBuiltIns(
  properties: Record<string, unknown> = {},
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(properties).filter(([key]) => !key.startsWith("$")),
  );
}

function ok(value: unknown): ToolResult {
  const text =
    typeof value === "string" ? value : JSON.stringify(value, null, 2);
  return { content: [{ type: "text", text }] };
}

function fail(error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text", text: message }], isError: true };
}

const minutesSchema = (fallback: number) =>
  z
    .number()
    .int()
    .min(1)
    .max(MAX_WINDOW_MINUTES)
    .default(fallback)
    .describe("How far back to look, in minutes");

/**
 * An MCP server over PostHog's project API: get-events,
 * get-event-definitions and check-event-fired. Read-only by construction: it
 * only sends GET requests.
 */
export function posthogServer(
  api: PostHogApi,
  { fetcher = fetch, now = () => new Date() }: Options = {},
): McpServer {
  const server = new McpServer({ name: "workbot-posthog", version: "1.0.0" });

  async function fetchJson<T>(url: URL): Promise<T> {
    // The personal key goes only to the configured PostHog host.
    if (url.origin !== new URL(api.host).origin) {
      throw new Error(`Refusing to send the PostHog key to ${url.origin}.`);
    }
    const response = await fetcher(url.toString(), {
      headers: { authorization: `Bearer ${api.personalKey}` },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      const detail = (await response.text()).slice(0, 200);
      throw new Error(
        `PostHog answered ${response.status} for ${url.pathname}: ${detail}`,
      );
    }
    return (await response.json()) as T;
  }

  function get<T>(
    path: string,
    params: Record<string, string | undefined>,
  ): Promise<T> {
    const url = new URL(`/api/projects/${api.projectId}/${path}`, api.host);
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) url.searchParams.set(key, value);
    }
    return fetchJson<T>(url);
  }

  /** Every page of event definitions, up to MAX_DEFINITION_PAGES. */
  async function definitions(): Promise<{
    results: RawDefinition[];
    complete: boolean;
  }> {
    let page = await get<DefinitionPage>("event_definitions/", {
      limit: String(DEFINITIONS_LIMIT),
    });
    const results = [...page.results];
    for (let fetched = 1; page.next; fetched += 1) {
      if (fetched === MAX_DEFINITION_PAGES) return { results, complete: false };
      page = await fetchJson<DefinitionPage>(new URL(page.next));
      results.push(...page.results);
    }
    return { results, complete: true };
  }

  function since(minutes: number): string {
    return new Date(now().getTime() - minutes * MS_PER_MINUTE).toISOString();
  }

  async function events(params: {
    event?: string;
    distinctId?: string;
    minutes: number;
    limit: number;
  }): Promise<RawEvent[]> {
    const body = await get<{ results: RawEvent[] }>("events/", {
      event: params.event,
      distinct_id: params.distinctId,
      after: since(params.minutes),
      limit: String(params.limit),
    });
    return body.results;
  }

  server.registerTool(
    "get-events",
    {
      title: "Recent PostHog events",
      description:
        "Lists recent events, newest first, filtered by event name, visitor (distinct id) and time window. PostHog's own $ properties are left out.",
      inputSchema: {
        event: z
          .string()
          .optional()
          .describe("Event name, e.g. request_viewed"),
        distinctId: z.string().optional().describe("Visitor id"),
        minutes: minutesSchema(DEFAULT_WINDOW_MINUTES),
        limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
      },
      annotations: { readOnlyHint: true },
    },
    async (args) => {
      try {
        const results = await events(args);
        return ok(
          results.map((raw) => ({
            event: raw.event,
            distinctId: raw.distinct_id,
            timestamp: raw.timestamp,
            properties: withoutBuiltIns(raw.properties),
          })),
        );
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    "get-event-definitions",
    {
      title: "Event names",
      description:
        "Lists the custom event names the project has seen, with when each was last seen. PostHog's own $ events are left out. complete is false if the list was cut short.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      try {
        const { results, complete } = await definitions();
        return ok({
          // false: there were more pages than were read; an event missing
          // from this list may still exist.
          complete,
          events: results
            .filter((definition) => !definition.name.startsWith("$"))
            .map((definition) => ({
              name: definition.name,
              lastSeenAt: definition.last_seen_at,
            }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    "check-event-fired",
    {
      title: "Did an event fire?",
      description:
        "Answers in one sentence whether an event was captured in the last N minutes, how often, and when last.",
      inputSchema: {
        event: z.string().min(1).describe("Event name"),
        minutes: minutesSchema(CHECK_WINDOW_MINUTES),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ event, minutes }) => {
      try {
        const results = await events({ event, minutes, limit: MAX_LIMIT });
        if (results.length === 0) {
          return ok(
            `No: ${event} was not captured in the last ${minutes} minutes.`,
          );
        }
        const count =
          results.length === MAX_LIMIT
            ? `at least ${MAX_LIMIT}`
            : results.length;
        return ok(
          `Yes: ${event} was captured ${count} times in the last ${minutes} minutes, most recently at ${results[0].timestamp}.`,
        );
      } catch (error) {
        return fail(error);
      }
    },
  );

  return server;
}
