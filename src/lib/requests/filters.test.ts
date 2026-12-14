import { describe, expect, test } from "vitest";
import {
  MAX_QUERY_LENGTH,
  filterHref,
  filterRequests,
  parseRequestFilters,
  type RequestFilters,
} from "./filters";
import type { Status, Team, WorkRequest } from "./schema";

function request(
  id: string,
  team: Team,
  status: Status,
  text: { title?: string; details?: string } = {},
): WorkRequest {
  return Object.freeze({
    id,
    title: text.title ?? `Request ${id}`,
    details: text.details ?? "",
    team,
    priority: "medium",
    status,
    assignee: null,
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

  test("reads a search, trimmed", () => {
    expect(parseRequestFilters({ q: "  laptop  " })).toEqual({ q: "laptop" });
  });

  test("ignores an empty, blank, repeated or too-long search", () => {
    expect(parseRequestFilters({ q: "" })).toEqual({});
    expect(parseRequestFilters({ q: "   " })).toEqual({});
    expect(parseRequestFilters({ q: ["a", "b"] })).toEqual({});
    expect(
      parseRequestFilters({ q: "x".repeat(MAX_QUERY_LENGTH + 1) }),
    ).toEqual({});
  });

  test("reads URLSearchParams", () => {
    const params = new URLSearchParams(
      "team=people&status=in_progress&q=new+laptop",
    );

    expect(parseRequestFilters(params)).toEqual({
      team: "people",
      status: "in_progress",
      q: "new laptop",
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

describe("filterRequests with a search", () => {
  const SEARCHABLE = [
    request("laptop", "engineering", "open", { title: "New LAPTOP for Ana" }),
    request("refund", "finance", "open", {
      title: "Customer refund",
      details: "Order 42 arrived broken; laptop sleeve missing",
    }),
    request("payroll", "people", "done", { title: "Payroll question" }),
  ] as const;

  test("matches the title, ignoring case", () => {
    const ids = filterRequests(SEARCHABLE, { q: "laptop" }).map((r) => r.id);

    expect(ids).toEqual(["laptop", "refund"]);
  });

  test("matches the details", () => {
    const ids = filterRequests(SEARCHABLE, { q: "ORDER 42" }).map((r) => r.id);

    expect(ids).toEqual(["refund"]);
  });

  test("combines a search with team and status", () => {
    const filters: RequestFilters = { q: "laptop", team: "finance" };

    expect(filterRequests(SEARCHABLE, filters).map((r) => r.id)).toEqual([
      "refund",
    ]);
    expect(
      filterRequests(SEARCHABLE, { q: "payroll", status: "open" }),
    ).toEqual([]);
  });

  test("treats the search as plain text, not a pattern", () => {
    expect(filterRequests(SEARCHABLE, { q: "." })).toEqual([]);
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

  test("keeps the search with the filters", () => {
    expect(filterHref({ team: "support", q: "new laptop" })).toBe(
      "/requests?team=support&q=new+laptop",
    );
  });

  test("leaves out a field that is not set", () => {
    expect(filterHref({ status: "open" })).toBe("/requests?status=open");
  });
});
