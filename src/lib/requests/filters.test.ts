import { describe, expect, test } from "vitest";
import {
  filterHref,
  filterRequests,
  parseRequestFilters,
  type RequestFilters,
} from "./filters";
import type { Status, Team, WorkRequest } from "./schema";

function request(id: string, team: Team, status: Status): WorkRequest {
  return Object.freeze({
    id,
    title: `Request ${id}`,
    details: "",
    team,
    priority: "medium",
    status,
    createdAt: new Date(2026, 0, 1).toISOString(),
  });
}

const REQUESTS = [
  request("a", "support", "open"),
  request("b", "finance", "open"),
  request("c", "support", "done"),
] as const;

describe("parseRequestFilters", () => {
  test("reads a known team and status", () => {
    expect(parseRequestFilters({ team: "support", status: "done" })).toEqual({
      team: "support",
      status: "done",
    });
  });

  test("returns no filters when nothing is given", () => {
    expect(parseRequestFilters({})).toEqual({});
  });

  test("ignores an unknown team or status", () => {
    expect(parseRequestFilters({ team: "marketing", status: "open" })).toEqual({
      status: "open",
    });
    expect(parseRequestFilters({ team: "finance", status: "lost" })).toEqual({
      team: "finance",
    });
  });

  test("ignores repeated values and unrelated keys", () => {
    expect(
      parseRequestFilters({ team: ["support", "finance"], page: "2" }),
    ).toEqual({});
  });

  test("reads URLSearchParams", () => {
    const params = new URLSearchParams("team=people&status=in_progress");

    expect(parseRequestFilters(params)).toEqual({
      team: "people",
      status: "in_progress",
    });
  });
});

describe("filterRequests", () => {
  test("returns every request when there are no filters", () => {
    expect(filterRequests(REQUESTS, {})).toEqual(REQUESTS);
  });

  test("keeps only the requests of a team", () => {
    const ids = filterRequests(REQUESTS, { team: "support" }).map((r) => r.id);

    expect(ids).toEqual(["a", "c"]);
  });

  test("keeps only the requests with a status", () => {
    const ids = filterRequests(REQUESTS, { status: "open" }).map((r) => r.id);

    expect(ids).toEqual(["a", "b"]);
  });

  test("combines team and status", () => {
    const filters: RequestFilters = { team: "support", status: "open" };

    expect(filterRequests(REQUESTS, filters).map((r) => r.id)).toEqual(["a"]);
  });

  test("returns an empty list when nothing matches", () => {
    expect(filterRequests(REQUESTS, { team: "people" })).toEqual([]);
  });

  test("does not change the list it is given", () => {
    const input = [...REQUESTS];

    filterRequests(input, { team: "finance" });

    expect(input).toEqual(REQUESTS);
  });
});

describe("filterHref", () => {
  test("links to the plain list when there are no filters", () => {
    expect(filterHref({})).toBe("/requests");
  });

  test("sets team and status in a stable order", () => {
    expect(filterHref({ status: "done", team: "support" })).toBe(
      "/requests?team=support&status=done",
    );
  });

  test("leaves out a field that is not set", () => {
    expect(filterHref({ status: "open" })).toBe("/requests?status=open");
  });
});
