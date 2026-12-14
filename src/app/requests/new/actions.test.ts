import { beforeEach, describe, expect, test, vi } from "vitest";
import { EMPTY_REQUEST_FORM } from "@/lib/requests/form";
import { listRequests, resetRequests } from "@/lib/requests/store";
import { submitRequest, type SubmitState } from "./actions";

const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
);
vi.mock("next/navigation", () => ({ redirect }));
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics", () => ({ track }));

const START: SubmitState = { ...EMPTY_REQUEST_FORM, attempt: 0 };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

beforeEach(async () => {
  await resetRequests();
  redirect.mockClear();
  track.mockClear();
});

describe("submitRequest", () => {
  test("files the request, tracks it by id, team and priority, and redirects", async () => {
    await expect(
      submitRequest(
        START,
        form({ title: "Order laptops", team: "finance", priority: "high" }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT");

    const [request] = await listRequests();
    expect(request.title).toBe("Order laptops");
    expect(track).toHaveBeenCalledExactlyOnceWith("request_submitted", {
      requestId: request.id,
      team: "finance",
      priority: "high",
    });
    expect(redirect).toHaveBeenCalledWith("/requests");
  });

  test("tracks nothing when the form is invalid", async () => {
    const state = await submitRequest(
      START,
      form({ title: "x", team: "finance" }),
    );

    expect(state.attempt).toBe(1);
    expect(track).not.toHaveBeenCalled();
  });
});
