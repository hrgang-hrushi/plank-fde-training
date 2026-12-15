import { beforeEach, describe, expect, test, vi } from "vitest";
import { createRequest, resetRequests } from "@/lib/requests/store";
import { POST } from "./route";

vi.mock("next/server", () => ({ connection: async () => {} }));
const url = "http://localhost/api/generate";
function post(body: string) {
  return new Request(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
}

beforeEach(async () => {
  await resetRequests();
});

describe("POST /api/generate", () => {
  test("streams patches with a root, a chart and the request title", async () => {
    await createRequest({ title: "Order replacement laptop", team: "support" });
    const response = await POST(
      post(JSON.stringify({ prompt: "Show an operations dashboard" })),
    );
    expect(response.status).toBe(200);
    const lines = (await response.text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(lines[0]).toMatchObject({ path: "/root", value: "page" });
    expect(
      lines.some((patch) => JSON.stringify(patch).includes("BarChart")),
    ).toBe(true);
    expect(
      lines.some((patch) =>
        JSON.stringify(patch).includes("Order replacement laptop"),
      ),
    ).toBe(true);
  });

  test("rejects invalid prompt and JSON", async () => {
    expect((await POST(post(JSON.stringify({ prompt: "" })))).status).toBe(400);
    expect((await POST(post("{"))).status).toBe(400);
  });

  test("rejects an oversized body without a content-length header", async () => {
    const request = post(
      JSON.stringify({
        prompt: "x",
        currentSpec: {
          root: "page",
          elements: {},
          state: { padding: "x".repeat(100_000) },
        },
      }),
    );
    request.headers.delete("content-length");
    expect((await POST(request)).status).toBe(400);
  });
});
