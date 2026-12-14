import { beforeEach, describe, expect, test } from "vitest";
import {
  createRequest,
  getRequest,
  listRequests,
  resetRequests,
  updateRequestStatus,
} from "./store";

const valid = { title: "Order laptops", team: "operations" };

beforeEach(async () => {
  await resetRequests();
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

async function created() {
  const result = await createRequest(valid);
  if (!result.ok) throw new Error("setup failed");
  return result.request;
}

describe("updateRequestStatus", () => {
  test("changes the status and stores it", async () => {
    const request = await created();

    const result = await updateRequestStatus(request.id, "in_progress");

    expect(result).toEqual({
      ok: true,
      request: { ...request, status: "in_progress" },
      from: "open",
    });
    expect((await getRequest(request.id))?.status).toBe("in_progress");
  });

  test("returns a frozen request and leaves the old one unchanged", async () => {
    const request = await created();

    const result = await updateRequestStatus(request.id, "done");

    if (!result.ok) throw new Error("expected ok");
    expect(Object.isFrozen(result.request)).toBe(true);
    expect(request.status).toBe("open");
  });

  test("rejects a status that does not exist", async () => {
    const request = await created();

    const result = await updateRequestStatus(request.id, "archived");

    expect(result).toEqual({ ok: false, reason: "invalid_status" });
    expect((await getRequest(request.id))?.status).toBe("open");
  });

  test("reports an unknown id", async () => {
    expect(await updateRequestStatus("missing", "done")).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  test.each(["done", "cancelled"] as const)(
    "refuses to move a %s request back to open",
    async (closed) => {
      const request = await created();
      await updateRequestStatus(request.id, closed);

      const result = await updateRequestStatus(request.id, "open");

      expect(result).toEqual({
        ok: false,
        reason: "invalid_transition",
        from: closed,
        to: "open",
      });
      expect((await getRequest(request.id))?.status).toBe(closed);
    },
  );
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

describe("updateRequestStatus under concurrent changes", () => {
  test("re-checks the transition rule when another change wins the race", async () => {
    const request = await created();
    await updateRequestStatus(request.id, "in_progress");

    const [toDone, toOpen] = await Promise.all([
      updateRequestStatus(request.id, "done"),
      updateRequestStatus(request.id, "open"),
    ]);

    expect(toDone.ok).toBe(true);
    expect(toOpen).toMatchObject({ ok: false, reason: "invalid_transition" });
    expect((await getRequest(request.id))?.status).toBe("done");
    expect(await listRequests()).toHaveLength(1);
  });
});
