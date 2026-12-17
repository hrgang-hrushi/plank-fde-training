import { connection } from "next/server";
import { intake } from "@/lib/intake";
import { errorResponse, readJson, toIssues } from "../requests/errors";
import { VoiceBody } from "./types";

export async function POST(request: Request) {
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const input = VoiceBody.safeParse(json.value);
  if (!input.success)
    return errorResponse(400, "Invalid request", toIssues(input.error));
  const messages = input.data.turns.filter((turn) => turn.role === "caller");
  const body = messages.map((turn) => turn.text).join("\n");
  if (messages.length === 1)
    return Response.json({
      say: "Where is the problem happening, or what work is blocked?",
    });
  await connection();
  const created = await intake(body);
  if (!created.ok)
    return errorResponse(400, "Invalid request", toIssues(created.error));
  return Response.json(
    {
      say: `I filed “${created.request.title}” for ${created.request.team}.`,
      requestId: created.request.id,
    },
    { status: 201 },
  );
}
