import { describe, expect, test } from "vitest";
import type { Status, WorkRequest } from "./schema";
import { LATEST_LIMIT, summarizeRequests } from "./summary";

function request(n: number, status: Status = "open"): WorkRequest {
  return {
    id: `r${n}`,
    title: `Request ${n}`,
    details: "",
    team: "support",
    priority: "medium",
    status,
    createdAt: new Date(2026, 0, n).toISOString(),
  };
}

describe("summarizeRequests", () => {
  test("counts every status, including those with no requests", () => {
    const summary = summarizeRequests([
      request(3, "open"),
      request(2, "open"),
      request(1, "done"),
    ]);

    expect(summary.counts).toEqual({
      open: 2,
      in_progress: 0,
      done: 1,
      cancelled: 0,
    });
  });

  test(`keeps only the ${LATEST_LIMIT} latest requests, in the order given`, () => {
    const newestFirst = [7, 6, 5, 4, 3, 2, 1].map((n) => request(n));

    const { latest } = summarizeRequests(newestFirst);

    expect(latest.map((r) => r.id)).toEqual(["r7", "r6", "r5", "r4", "r3"]);
  });

  test("returns zero counts and no latest requests for an empty store", () => {
    const summary = summarizeRequests([]);

    expect(Object.values(summary.counts)).toEqual([0, 0, 0, 0]);
    expect(summary.latest).toEqual([]);
  });
});
