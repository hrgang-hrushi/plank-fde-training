import { beforeEach, describe, expect, test, vi } from "vitest";
import { resetRequests } from "@/lib/requests/store";
import { GET, POST } from "./route";
import {
  ErrorResponseSchema,
  GetResponseSchema,
  PostResponseSchema,
} from "./types";

// connection() needs a Next.js request scope; outside one it is a no-op here.
vi.mock("next/server", () => ({ connection: async () => {} }));

const URL = "http://localhost/api/requests";

function post(body: string): Request {
  return new Request(URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

function get(query = ""): Request {
  return new Request(`${URL}${query}`);
}

beforeEach(async () => {
  await resetRequests();
});

describe("GET /api/requests", () => {
  test("returns an empty list when there are no requests", async () => {
    const response = await GET(get());

    expect(response.status).toBe(200);
    expect(GetResponseSchema.parse(await response.json())).toEqual({
      requests: [],
    });
  });

  test("returns created requests newest first", async () => {
    await POST(post(JSON.stringify({ title: "First", team: "support" })));
    await POST(post(JSON.stringify({ title: "Second", team: "finance" })));

    const body = GetResponseSchema.parse(await (await GET(get())).json());
    expect(body.requests.map((r) => r.title)).toEqual(["Second", "First"]);
  });

  test("filters by team and status", async () => {
    await POST(post(JSON.stringify({ title: "Support", team: "support" })));
    await POST(post(JSON.stringify({ title: "Finance", team: "finance" })));

    const byTeam = GetResponseSchema.parse(
      await (await GET(get("?team=support&status=open"))).json(),
    );
    const byStatus = GetResponseSchema.parse(
      await (await GET(get("?status=done"))).json(),
    );

    expect(byTeam.requests.map((r) => r.title)).toEqual(["Support"]);
    expect(byStatus.requests).toEqual([]);
  });

  test("searches title and details together with the filters", async () => {
    await POST(post(JSON.stringify({ title: "New laptop", team: "support" })));
    await POST(
      post(
        JSON.stringify({
          title: "Refund",
          details: "Laptop sleeve",
          team: "finance",
        }),
      ),
    );
    await POST(post(JSON.stringify({ title: "Payroll", team: "finance" })));

    const all = GetResponseSchema.parse(
      await (await GET(get("?q=LAPTOP"))).json(),
    );
    const finance = GetResponseSchema.parse(
      await (await GET(get("?q=laptop&team=finance"))).json(),
    );

    expect(all.requests.map((r) => r.title)).toEqual(["Refund", "New laptop"]);
    expect(finance.requests.map((r) => r.title)).toEqual(["Refund"]);
  });

  test("ignores unknown filter values", async () => {
    await POST(post(JSON.stringify({ title: "Support", team: "support" })));

    const body = GetResponseSchema.parse(
      await (await GET(get("?team=marketing&status=lost"))).json(),
    );

    expect(body.requests.map((r) => r.title)).toEqual(["Support"]);
  });
});

describe("POST /api/requests", () => {
  test("creates a request and returns 201", async () => {
    const response = await POST(
      post(JSON.stringify({ title: " Book travel ", team: "people" })),
    );

    expect(response.status).toBe(201);
    const body = PostResponseSchema.parse(await response.json());
    expect(body).toMatchObject({
      title: "Book travel",
      team: "people",
      priority: "medium",
      status: "open",
    });
  });

  test("returns 400 with issues for invalid input", async () => {
    const response = await POST(post(JSON.stringify({ title: "x" })));

    expect(response.status).toBe(400);
    const body = ErrorResponseSchema.parse(await response.json());
    expect(body.issues?.length).toBeGreaterThan(0);
  });

  test("returns 400 for a body that is not JSON", async () => {
    const response = await POST(post("{not json"));

    expect(response.status).toBe(400);
    ErrorResponseSchema.parse(await response.json());
  });
});
