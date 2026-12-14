import { describe, expect, test, vi } from "vitest";
import { captureRequest, sendEvent } from "./analytics";

const POSTHOG = { key: "phc_test", host: "https://eu.i.posthog.com" };
const NOW = new Date("2026-12-14T10:00:00.000Z");

describe("captureRequest", () => {
  test("builds a POST to the capture endpoint with key, visitor, event and properties", () => {
    const { url, init } = captureRequest(
      POSTHOG,
      "request_submitted",
      "visitor-1",
      { requestId: "r-1", team: "finance" },
      NOW,
    );

    expect(url).toBe("https://eu.i.posthog.com/i/v0/e/");
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual({
      api_key: "phc_test",
      event: "request_submitted",
      distinct_id: "visitor-1",
      timestamp: "2026-12-14T10:00:00.000Z",
      properties: {
        requestId: "r-1",
        team: "finance",
        // No person profile: the visitor id is all PostHog knows.
        $process_person_profile: false,
      },
    });
  });
});

describe("sendEvent", () => {
  test("posts the event with the given fetch", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 200 }));

    await sendEvent(
      POSTHOG,
      "request_viewed",
      "v",
      { requestId: "r" },
      fetcher,
    );

    expect(fetcher).toHaveBeenCalledOnce();
    expect(fetcher.mock.calls[0][0]).toBe("https://eu.i.posthog.com/i/v0/e/");
  });

  test("never throws when PostHog fails, and logs it", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetcher = vi.fn().mockRejectedValue(new Error("network down"));

    await expect(
      sendEvent(POSTHOG, "request_viewed", "v", {}, fetcher),
    ).resolves.toBeUndefined();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  test("logs a non-2xx answer", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetcher = vi
      .fn()
      .mockResolvedValue(new Response("bad key", { status: 401 }));

    await sendEvent(POSTHOG, "request_viewed", "v", {}, fetcher);

    expect(error).toHaveBeenCalledWith(expect.stringContaining("401"));
    error.mockRestore();
  });
});
