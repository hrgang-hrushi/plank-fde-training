import { beforeEach, describe, expect, test } from "vitest";
import { createRequest, resetRequests } from "@/lib/requests/store";
import { ErrorResponseSchema, PatchResponseSchema } from "../types";
import { PATCH } from "./route";

function patch(id: string, body: string) {
  const request = new Request(`http://localhost/api/requests/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body,
  });
  return PATCH(request, { params: Promise.resolve({ id }) });
}

async function createdId(): Promise<string> {
  const result = await createRequest({
    title: "Order laptops",
    team: "people",
  });
  if (!result.ok) throw new Error("setup failed");
  return result.request.id;
}

beforeEach(async () => {
  await resetRequests();
});

describe("PATCH /api/requests/[id]", () => {
  test("updates the status and returns 200 with the request", async () => {
    const id = await createdId();

    const response = await patch(id, JSON.stringify({ status: "in_progress" }));

    expect(response.status).toBe(200);
    const body = PatchResponseSchema.parse(await response.json());
    expect(body).toMatchObject({ id, status: "in_progress" });
  });

  test("returns 400 for a status that does not exist", async () => {
    const id = await createdId();

    const response = await patch(id, JSON.stringify({ status: "archived" }));

    expect(response.status).toBe(400);
    const body = ErrorResponseSchema.parse(await response.json());
    expect(body.issues?.[0]?.path).toEqual(["status"]);
  });

  test("returns 400 for a body that is not JSON", async () => {
    const response = await patch(await createdId(), "{not json");

    expect(response.status).toBe(400);
    ErrorResponseSchema.parse(await response.json());
  });

  test("returns 404 for an unknown id", async () => {
    const response = await patch("missing", JSON.stringify({ status: "done" }));

    expect(response.status).toBe(404);
    expect(ErrorResponseSchema.parse(await response.json())).toEqual({
      error: "Not found",
    });
  });

  test("returns 409 when a done request is moved back to open", async () => {
    const id = await createdId();
    await patch(id, JSON.stringify({ status: "done" }));

    const response = await patch(id, JSON.stringify({ status: "open" }));

    expect(response.status).toBe(409);
    expect(ErrorResponseSchema.parse(await response.json())).toMatchObject({
      error: "Conflict",
      issues: [{ code: "invalid_transition", path: ["status"] }],
    });
  });
});
