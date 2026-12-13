import { beforeEach, describe, expect, test } from "vitest";
import {
  createRequest,
  getRequest,
  listRequests,
  resetRequests,
} from "./store";

const valid = { title: "Order laptops", team: "operations" };

beforeEach(() => {
  resetRequests();
});

describe("createRequest", () => {
  test("trims title and details", async () => {
    const result = await createRequest({
      ...valid,
      title: "  Order laptops  ",
      details: "  for new hires \n",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.request.title).toBe("Order laptops");
    expect(result.request.details).toBe("for new hires");
  });

  test("applies defaults for details, priority and status", async () => {
    const result = await createRequest(valid);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.request).toMatchObject({
      details: "",
      priority: "medium",
      status: "open",
    });
    expect(result.request.id).toEqual(expect.any(String));
    expect(Date.parse(result.request.createdAt)).not.toBeNaN();
  });

  test("rejects invalid input with issues and stores nothing", async () => {
    const result = await createRequest({ title: "  x ", team: "marketing" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    const fields = result.error.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["title", "team"]));
    expect(await listRequests()).toHaveLength(0);
  });

  test("rejects a title over 120 characters", async () => {
    const result = await createRequest({ ...valid, title: "a".repeat(121) });

    expect(result.ok).toBe(false);
  });

  test("ignores a status supplied by the caller", async () => {
    const result = await createRequest({ ...valid, status: "done" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.request.status).toBe("open");
  });
});

describe("listRequests", () => {
  test("returns requests newest first", async () => {
    await createRequest({ ...valid, title: "First" });
    await createRequest({ ...valid, title: "Second" });

    expect((await listRequests()).map((r) => r.title)).toEqual([
      "Second",
      "First",
    ]);
  });

  test("returns a copy that callers cannot use to change the store", async () => {
    await createRequest(valid);
    const list = (await listRequests()) as unknown[];
    list.length = 0;

    expect(await listRequests()).toHaveLength(1);
  });

  test("returns requests that cannot be changed in place", async () => {
    await createRequest(valid);
    const [request] = await listRequests();

    expect(() => {
      (request as { status: string }).status = "done";
    }).toThrow(TypeError);
    expect((await listRequests())[0].status).toBe("open");
  });
});

describe("getRequest", () => {
  test("returns the stored request for its id", async () => {
    const created = await createRequest(valid);
    if (!created.ok) throw new Error("setup failed");

    expect(await getRequest(created.request.id)).toEqual(created.request);
  });

  test("returns null for an unknown id", async () => {
    await createRequest(valid);

    expect(await getRequest("no-such-id")).toBeNull();
  });
});
