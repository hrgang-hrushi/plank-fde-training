import {
  convertToModelMessages,
  safeValidateUIMessages,
  stepCountIs,
  streamText,
} from "ai";
import { config } from "@/lib/config";
import { demoChatResponse } from "@/lib/demo-chat";
import { chatModel, chatTools } from "@/lib/chat";
import { SYSTEM_PROMPT } from "@/lib/system-prompt";
import { ChatBody } from "./types";

export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  if (Number(request.headers.get("content-length")) > 100_000)
    return Response.json(
      {
        error: "Invalid request",
        issues: [
          { code: "too_big", message: "Chat request is too large.", path: [] },
        ],
      },
      { status: 400 },
    );
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 100_000) throw new Error("Request too large");
    body = JSON.parse(raw);
  } catch {
    return Response.json(
      {
        error: "Invalid request",
        issues: [{ code: "invalid_json", message: "Invalid JSON.", path: [] }],
      },
      { status: 400 },
    );
  }
  const parsed = ChatBody.safeParse(body);
  if (!parsed.success)
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 },
    );
  const tools = chatTools();
  const validated = await safeValidateUIMessages({
    messages: parsed.data.messages,
    tools,
  });
  if (!validated.success)
    return Response.json(
      {
        error: "Invalid request",
        issues: [
          {
            code: "invalid_messages",
            message: validated.error.message,
            path: [],
          },
        ],
      },
      { status: 400 },
    );
  if (!config.chatProvider) return demoChatResponse(validated.data);
  const result = streamText({
    model: await chatModel(),
    system: SYSTEM_PROMPT,
    messages: await convertToModelMessages(validated.data),
    tools,
    stopWhen: stepCountIs(8),
    maxOutputTokens: 1024,
  });
  return result.toUIMessageStreamResponse();
}
