import { updateRequestStatus } from "@/lib/requests/store";
import { errorResponse, readJson, toIssues } from "../errors";
import { PatchRequestSchema, type PatchResponse } from "../types";

export async function PATCH(
  request: Request,
  ctx: RouteContext<"/api/requests/[id]">,
) {
  const input = await readJson(request);
  if (!input.ok) return input.response;

  const parsed = PatchRequestSchema.safeParse(input.value);
  if (!parsed.success) {
    return errorResponse(400, "Invalid request", toIssues(parsed.error));
  }

  const { id } = await ctx.params;
  const result = await updateRequestStatus(id, parsed.data.status);
  if (result.ok) {
    const body: PatchResponse = result.request;
    return Response.json(body);
  }

  switch (result.reason) {
    case "not_found":
      return errorResponse(404, "Request not found");
    case "invalid_transition":
      return errorResponse(
        409,
        `A ${result.from} request cannot move to ${result.to}`,
      );
    case "invalid_status":
      // Already rejected by PatchRequestSchema above.
      return errorResponse(400, "Invalid request");
  }
}
