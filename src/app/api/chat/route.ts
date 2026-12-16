import {
  convertToModelMessages,
  safeValidateUIMessages,
  stepCountIs,
  streamText,
} from "ai";
import { after, connection } from "next/server";
import { config } from "@/lib/config";
import { compact } from "@/lib/context";
import { demoChatResponse } from "@/lib/demo-chat";
import { chatModel, chatTools } from "@/lib/chat";
import {
  extractMemories,
  extractMemoriesLocally,
  listMemories,
  memoryNote,
  remember,
} from "@/lib/memory";
import { SYSTEM_PROMPT } from "@/lib/system-prompt";
import { visitorId } from "@/lib/visitor";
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
  await connection();
  const visitor = await visitorId();
  const memories = visitor ? await listMemories(visitor) : [];
  const note = memoryNote(memories);
  const question =
    validated.data
      .at(-1)
      ?.parts.filter((part) => part.type === "text")
      .map((part) => part.text)
      .join(" ") ?? "";
  const budget = Math.max(
    500,
    4_000 - Math.ceil((SYSTEM_PROMPT.length + note.length) / 4) - 1_024,
  );
  const context = await compact(
    validated.data,
    budget,
    config.chatProvider ? chatModel("small") : undefined,
  );
  const system = [
    SYSTEM_PROMPT,
    note,
    context.summary && `Earlier in this conversation: ${context.summary}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  if (!config.chatProvider) {
    if (visitor && question) {
      const facts = extractMemoriesLocally(question, memories);
      if (facts.length) after(() => remember(visitor, facts));
    }
    return demoChatResponse(context.kept, {
      memories,
      summary: context.summary,
    });
  }
  let finish!: (answer: string | null) => void;
  const finished = new Promise<string | null>((resolve) => {
    finish = resolve;
  });
  if (visitor && question) {
    after(async () => {
      const answer = await finished;
      if (!answer) return;
      try {
        const facts = await extractMemories(
          chatModel("small"),
          { user: question, assistant: answer },
          memories,
        );
        await remember(visitor, facts);
      } catch (error) {
        console.error("[memory] extraction failed", error);
      }
    });
  }
  const result = streamText({
    model: await chatModel(),
    system,
    messages: await convertToModelMessages(context.kept),
    tools,
    stopWhen: stepCountIs(8),
    maxOutputTokens: 1024,
  });
  return result.toUIMessageStreamResponse({
    onEnd({ responseMessage, outcome }) {
      finish(
        outcome.status === "completed"
          ? responseMessage.parts
              .filter((part) => part.type === "text")
              .map((part) => part.text)
              .join(" ")
          : null,
      );
    },
  });
}
