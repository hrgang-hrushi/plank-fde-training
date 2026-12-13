import { beforeEach, describe, expect, test } from "vitest";
import { createRequest, listRequests, resetRequests } from "./store";

const valid = { title: "Order laptops", team: "operations" };

beforeEach(() => {
  resetRequests();
});

describe("createRequest", () => {
  test("trims title and details", () => {
    const result = createRequest({
      ...valid,
      title: "  Order laptops  ",
      details: "  for new hires \n",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.request.title).toBe("Order laptops");
    expect(result.request.details).toBe("for new hires");
  });

  test("applies defaults for details, priority and status", () => {
    const result = createRequest(valid);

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

  test("rejects invalid input with issues and stores nothing", () => {
    const result = createRequest({ title: "  x ", team: "marketing" });

    expect(result.ok).toBe(false);
    if (result.ok) return;
    const fields = result.error.issues.map((issue) => issue.path[0]);
    expect(fields).toEqual(expect.arrayContaining(["title", "team"]));
    expect(listRequests()).toHaveLength(0);
  });

  test("rejects a title over 120 characters", () => {
    const result = createRequest({ ...valid, title: "a".repeat(121) });

    expect(result.ok).toBe(false);
  });

  test("ignores a status supplied by the caller", () => {
    const result = createRequest({ ...valid, status: "done" });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.request.status).toBe("open");
  });
});

describe("listRequests", () => {
  test("returns requests newest first", () => {
    createRequest({ ...valid, title: "First" });
    createRequest({ ...valid, title: "Second" });

    expect(listRequests().map((r) => r.title)).toEqual(["Second", "First"]);
  });

  test("returns a copy that callers cannot use to change the store", () => {
    createRequest(valid);
    const list = listRequests() as unknown[];
    list.length = 0;

    expect(listRequests()).toHaveLength(1);
  });

  test("returns requests that cannot be changed in place", () => {
    createRequest(valid);
    const [request] = listRequests();

    expect(() => {
      (request as { status: string }).status = "done";
    }).toThrow(TypeError);
    expect(listRequests()[0].status).toBe("open");
  });
});
