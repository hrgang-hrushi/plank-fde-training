import { connection } from "next/server";
import { track } from "@/lib/analytics";
import { intake } from "@/lib/intake";
import { errorResponse, readJson, toIssues } from "../requests/errors";
import { IntakeBody } from "./types";

export async function POST(request: Request) {
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const input = IntakeBody.safeParse(json.value);
  if (!input.success)
    return errorResponse(400, "Invalid request", toIssues(input.error));
  await connection();
  const result = await intake(input.data.message);
  if (!result.ok)
    return errorResponse(400, "Invalid request", toIssues(result.error));
  const { id, team, priority } = result.request;
  await track("request_submitted", {
    requestId: id,
    team,
    priority,
    channel: "api",
  });
  return Response.json(result.request, { status: 201 });
}
