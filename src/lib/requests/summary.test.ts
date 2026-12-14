import { describe, expect, test } from "vitest";
import { TEAMS, type Status, type Team, type WorkRequest } from "./schema";
import {
  LATEST_LIMIT,
  openRequestsPerTeam,
  summarizeRequests,
} from "./summary";

function request(
  n: number,
  status: Status = "open",
  team: Team = "support",
): WorkRequest {
  return {
    id: `r${n}`,
    title: `Request ${n}`,
    details: "",
    team,
    priority: "medium",
    status,
    assignee: null,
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

describe("openRequestsPerTeam", () => {
  test("counts only open requests, one entry per team in schema order", () => {
    const requests = [
      request(1, "open", "finance"),
      request(2, "open", "finance"),
      request(3, "open", "support"),
      request(4, "in_progress", "support"),
      request(5, "done", "people"),
    ];

    expect(openRequestsPerTeam(requests)).toEqual(
      TEAMS.map((team) => ({
        team,
        count: team === "finance" ? 2 : team === "support" ? 1 : 0,
      })),
    );
  });

  test("shows every team as zero when nothing is open", () => {
    expect(openRequestsPerTeam([request(1, "cancelled")])).toEqual(
      TEAMS.map((team) => ({ team, count: 0 })),
    );
  });
});
