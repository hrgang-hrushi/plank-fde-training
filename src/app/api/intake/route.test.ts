import { expect, test, vi } from "vitest";
import { POST } from "./route";

const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/analytics", () => ({ track }));

function request(message: string) {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

test("triages a printer email and creates an operations request", async () => {
  const response = await POST(
    request(
      "Hi team,\n\nThe warehouse label printer stopped working and we cannot ship.\n\nThanks, Sam",
    ),
  );
  expect(response.status).toBe(201);
  const item = await response.json();
  expect(item).toMatchObject({
    team: "operations",
    priority: "high",
    status: "open",
  });
  expect(item.title).toContain("label printer");
  expect(track).toHaveBeenCalledWith(
    "request_submitted",
    expect.objectContaining({ channel: "api", requestId: item.id }),
  );
});

test("rejects messages shorter than ten characters", async () => {
  expect((await POST(request("Help"))).status).toBe(400);
});
