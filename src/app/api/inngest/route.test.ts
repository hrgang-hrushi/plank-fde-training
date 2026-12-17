import { expect, test, vi } from "vitest";
import { GET } from "./route";
import { NextRequest } from "next/server";
vi.mock("@/lib/config", () => ({ config: {} }));
test("no unsigned workflow endpoint without keys", async () => {
  const res = await GET(new NextRequest("https://example.test/api/inngest"), {
    params: Promise.resolve({}),
  });
  expect(res.status).toBe(404);
});
