import { beforeEach, describe, expect, test, vi } from "vitest";
import { createRequest, getRequest, resetRequests } from "@/lib/requests/store";
import { changeStatus } from "./actions";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ refresh }));

beforeEach(async () => {
  await resetRequests();
  refresh.mockClear();
});

async function createdId(): Promise<string> {
  const result = await createRequest({
    title: "Order laptops",
    team: "people",
  });
  if (!result.ok) throw new Error("setup failed");
  return result.request.id;
}

describe("changeStatus", () => {
  test("updates the request and refreshes the page", async () => {
    const id = await createdId();

    await changeStatus(id, "in_progress");

    expect((await getRequest(id))?.status).toBe("in_progress");
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("leaves a done request done when asked to reopen it", async () => {
    const id = await createdId();
    await changeStatus(id, "done");

    await changeStatus(id, "open");

    expect((await getRequest(id))?.status).toBe("done");
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});
