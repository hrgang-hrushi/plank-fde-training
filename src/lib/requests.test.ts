import { beforeEach, describe, expect, test } from "vitest";
import { requestSummary } from "./requests";
import { createRequest, resetRequests } from "./requests/store";

beforeEach(async () => {
  await resetRequests();
});

describe("requestSummary", () => {
  test("returns zero-filled groups when there are no requests", async () => {
    const summary = await requestSummary();
    expect(summary.total).toBe(0);
    expect(summary.byStatus).toEqual({
      open: 0,
      in_progress: 0,
      done: 0,
      cancelled: 0,
    });
    expect(summary.latest).toEqual([]);
  });

  test("counts real requests and includes the latest title", async () => {
    await createRequest({
      title: "Prepare onboarding",
      team: "people",
      priority: "high",
    });
    const summary = await requestSummary();
    expect(summary.total).toBe(1);
    expect(summary.byTeam.people).toBe(1);
    expect(summary.byPriority.high).toBe(1);
    expect(summary.latest[0].title).toBe("Prepare onboarding");
  });
});
