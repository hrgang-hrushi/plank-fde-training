import { beforeEach, describe, expect, test, vi } from "vitest";
import { createRequest, getRequest, resetRequests } from "@/lib/requests/store";
import { changeAssignee, changeStatus } from "./actions";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ refresh }));
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track }));

beforeEach(async () => {
  await resetRequests();
  refresh.mockClear();
  track.mockClear();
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

  test("tracks the change with the request id, team and both statuses", async () => {
    const id = await createdId();

    await changeStatus(id, "in_progress");

    expect(track).toHaveBeenCalledExactlyOnceWith("request_status_changed", {
      requestId: id,
      team: "people",
      from: "open",
      to: "in_progress",
    });
  });

  test("does not track a submit that leaves the status as it was", async () => {
    const id = await createdId();
    await changeStatus(id, "in_progress");
    track.mockClear();

    await changeStatus(id, "in_progress");

    expect(track).not.toHaveBeenCalled();
  });

  test("leaves a done request done when asked to reopen it", async () => {
    const id = await createdId();
    await changeStatus(id, "done");

    await changeStatus(id, "open");

    expect((await getRequest(id))?.status).toBe("done");
    expect(refresh).toHaveBeenCalledTimes(2);
  });
});

function assigneeForm(assignee: string): FormData {
  const form = new FormData();
  form.set("assignee", assignee);
  return form;
}

describe("changeAssignee", () => {
  test("sets the assignee from the form and refreshes the page", async () => {
    const id = await createdId();

    await changeAssignee(id, assigneeForm(" Ana Diaz "));

    expect((await getRequest(id))?.assignee).toBe("Ana Diaz");
    expect(refresh).toHaveBeenCalledOnce();
  });

  test("clears the assignee when the field is empty", async () => {
    const id = await createdId();
    await changeAssignee(id, assigneeForm("Ana Diaz"));

    await changeAssignee(id, assigneeForm(""));

    expect((await getRequest(id))?.assignee).toBeNull();
  });

  test("clears the assignee when the field is missing", async () => {
    const id = await createdId();
    await changeAssignee(id, assigneeForm("Ana Diaz"));

    await changeAssignee(id, new FormData());

    expect((await getRequest(id))?.assignee).toBeNull();
  });

  test("keeps the old assignee and still refreshes when the name is too long", async () => {
    const id = await createdId();
    await changeAssignee(id, assigneeForm("Ana Diaz"));
    refresh.mockClear();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await changeAssignee(id, assigneeForm("x".repeat(81)));

    expect((await getRequest(id))?.assignee).toBe("Ana Diaz");
    expect(refresh).toHaveBeenCalledOnce();
    errorSpy.mockRestore();
  });
});
