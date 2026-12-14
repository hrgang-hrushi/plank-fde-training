import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { describe, expect, test, vi } from "vitest";
import { posthogServer } from "./posthog";

const API = {
  host: "https://eu.posthog.com",
  projectId: "4242",
  personalKey: "phx_secret",
};
const NOW = new Date("2026-12-14T10:00:00.000Z");

const SUBMITTED = {
  id: "e1",
  event: "request_submitted",
  distinct_id: "visitor-1",
  timestamp: "2026-12-14T09:58:00.000Z",
  properties: {
    requestId: "r-1",
    team: "finance",
    $lib: "web",
    $process_person_profile: false,
  },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

function fakeFetch(body: unknown, status = 200) {
  return vi.fn<Fetch>(async () => json(body, status));
}

async function connect(fetcher: ReturnType<typeof fakeFetch>) {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await posthogServer(API, { fetcher, now: () => NOW }).connect(serverSide);
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientSide);
  return client;
}

async function call(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
) {
  const result = (await client.callTool({ name, arguments: args })) as {
    isError?: boolean;
    content: { text: string }[];
  };
  return { isError: Boolean(result.isError), text: result.content[0].text };
}

function requestedUrl(fetcher: ReturnType<typeof fakeFetch>): URL {
  return new URL(String((fetcher.mock.calls[0] as unknown[])[0]));
}

describe("the PostHog MCP server", () => {
  test("lists its 3 tools", async () => {
    const client = await connect(fakeFetch({ results: [] }));

    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "check-event-fired",
      "get-event-definitions",
      "get-events",
    ]);
  });

  test("get-events filters by name, visitor and window, with the personal key", async () => {
    const fetcher = fakeFetch({ results: [SUBMITTED] });
    const client = await connect(fetcher);

    const result = await call(client, "get-events", {
      event: "request_submitted",
      distinctId: "visitor-1",
      minutes: 30,
    });

    const url = requestedUrl(fetcher);
    expect(url.origin + url.pathname).toBe(
      "https://eu.posthog.com/api/projects/4242/events/",
    );
    expect(Object.fromEntries(url.searchParams)).toEqual({
      event: "request_submitted",
      distinct_id: "visitor-1",
      after: "2026-12-14T09:30:00.000Z",
      limit: "20",
    });
    const init = (fetcher.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer phx_secret",
    );
    expect(JSON.parse(result.text)).toEqual([
      {
        event: "request_submitted",
        distinctId: "visitor-1",
        timestamp: "2026-12-14T09:58:00.000Z",
        // PostHog's own $ properties are stripped.
        properties: { requestId: "r-1", team: "finance" },
      },
    ]);
  });

  test("get-event-definitions lists event names and when each was last seen", async () => {
    const fetcher = fakeFetch({
      next: null,
      results: [
        { name: "request_viewed", last_seen_at: "2026-12-14T09:59:00Z" },
        { name: "$pageview", last_seen_at: "2026-12-14T09:00:00Z" },
        { name: "request_form_viewed", last_seen_at: null },
      ],
    });
    const client = await connect(fetcher);

    const result = await call(client, "get-event-definitions");

    expect(requestedUrl(fetcher).pathname).toBe(
      "/api/projects/4242/event_definitions/",
    );
    expect(JSON.parse(result.text)).toEqual({
      complete: true,
      events: [
        { name: "request_form_viewed", lastSeenAt: null },
        { name: "request_viewed", lastSeenAt: "2026-12-14T09:59:00Z" },
      ],
    });
  });

  test("get-event-definitions follows every page", async () => {
    const next = `${API.host}/api/projects/4242/event_definitions/?limit=500&offset=500`;
    const fetcher = vi.fn<Fetch>(async (url) =>
      url === next
        ? json({
            next: null,
            results: [{ name: "request_submitted", last_seen_at: null }],
          })
        : json({
            next,
            results: [{ name: "request_viewed", last_seen_at: null }],
          }),
    );
    const client = await connect(fetcher);

    const result = await call(client, "get-event-definitions");

    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(JSON.parse(result.text)).toEqual({
      complete: true,
      events: [
        { name: "request_submitted", lastSeenAt: null },
        { name: "request_viewed", lastSeenAt: null },
      ],
    });
  });

  test("get-event-definitions never sends the key to another host", async () => {
    const fetcher = fakeFetch({
      next: "https://elsewhere.example/api/projects/4242/event_definitions/?offset=500",
      results: [{ name: "request_viewed", last_seen_at: null }],
    });
    const client = await connect(fetcher);

    const result = await call(client, "get-event-definitions");

    expect(fetcher).toHaveBeenCalledOnce();
    expect(result.isError).toBe(true);
  });

  test("get-event-definitions says when it stopped before the last page", async () => {
    let page = 0;
    const fetcher = vi.fn<Fetch>(async () => {
      page += 1;
      return json({
        next: `${API.host}/api/projects/4242/event_definitions/?offset=${page * 500}`,
        results: [{ name: `event_${page}`, last_seen_at: null }],
      });
    });
    const client = await connect(fetcher);

    const result = await call(client, "get-event-definitions");

    expect(fetcher).toHaveBeenCalledTimes(10);
    expect(JSON.parse(result.text).complete).toBe(false);
  });

  test("check-event-fired answers yes in one sentence", async () => {
    const fetcher = fakeFetch({ results: [SUBMITTED, SUBMITTED] });
    const client = await connect(fetcher);

    const result = await call(client, "check-event-fired", {
      event: "request_submitted",
      minutes: 10,
    });

    expect(requestedUrl(fetcher).searchParams.get("after")).toBe(
      "2026-12-14T09:50:00.000Z",
    );
    expect(result.text).toBe(
      "Yes: request_submitted was captured 2 times in the last 10 minutes, most recently at 2026-12-14T09:58:00.000Z.",
    );
  });

  test("check-event-fired answers no in one sentence", async () => {
    const client = await connect(fakeFetch({ results: [] }));

    const result = await call(client, "check-event-fired", {
      event: "request_viewed",
      minutes: 5,
    });

    expect(result.text).toBe(
      "No: request_viewed was not captured in the last 5 minutes.",
    );
  });

  test("reports a PostHog error as a tool error, without the key", async () => {
    const client = await connect(fakeFetch({ detail: "Invalid token" }, 401));

    const result = await call(client, "get-events", {});

    expect(result.isError).toBe(true);
    expect(result.text).toContain("401");
    expect(result.text).not.toContain("phx_secret");
  });
});
