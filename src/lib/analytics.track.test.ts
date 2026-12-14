import { beforeEach, describe, expect, test, vi } from "vitest";

const next = vi.hoisted(() => ({
  after: vi.fn(),
  connection: vi.fn(),
  cookies: vi.fn(),
}));
vi.mock("next/server", () => ({
  after: next.after,
  connection: next.connection,
}));
vi.mock("next/headers", () => ({ cookies: next.cookies }));
vi.mock("@/lib/config", () => ({
  config: { posthog: { key: "phc_test", host: "https://eu.i.posthog.com" } },
}));

const { track } = await import("./analytics");

const PROPS = { requestId: "r-1", team: "finance", priority: "high" } as const;

beforeEach(() => {
  next.after.mockReset();
  next.connection.mockReset();
  next.cookies.mockReset();
  next.cookies.mockResolvedValue({ get: () => ({ value: "visitor-1" }) });
});

describe("track", () => {
  test("schedules the event once a real request has arrived", async () => {
    next.connection.mockResolvedValue(undefined);

    await track("request_submitted", PROPS);

    expect(next.after).toHaveBeenCalledOnce();
  });

  test("sends nothing from a prerender, which never gets past connection()", async () => {
    // A prerender (including a runtime prefetch) never resolves connection().
    next.connection.mockReturnValue(new Promise(() => {}));

    void track("request_submitted", PROPS);
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect(next.after).not.toHaveBeenCalled();
  });
});
