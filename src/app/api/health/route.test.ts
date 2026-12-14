import { beforeEach, describe, expect, test, vi } from "vitest";
import { checkDatabase } from "@/lib/db";
import { GET } from "./route";

vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("@/lib/db", () => ({ checkDatabase: vi.fn() }));

describe("GET /api/health", () => {
  beforeEach(() => {
    vi.mocked(checkDatabase).mockReset();
  });

  test("answers 200 and reports the database when it is reachable", async () => {
    vi.mocked(checkDatabase).mockResolvedValue(true);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      status: "ok",
      database: "ok",
    });
  });

  test("answers 503 when the database is unreachable", async () => {
    vi.mocked(checkDatabase).mockResolvedValue(false);

    const response = await GET();

    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({
      status: "error",
      database: "unreachable",
    });
  });
});
