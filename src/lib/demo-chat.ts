import {
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from "ai";
import { loadPolicies } from "@/lib/policies";
import { extractMemoriesLocally, type MemoryFact } from "@/lib/memory";
import { availableTools, runTool } from "@/lib/tools";

function expression(text: string): string | null {
  const multiplied =
    /(?:multiply|product of)\s+(-?\d+(?:\.\d+)?)\s+(?:by|and)\s+(-?\d+(?:\.\d+)?)/i.exec(
      text,
    );
  if (multiplied) return `${multiplied[1]} * ${multiplied[2]}`;
  const arithmetic =
    /(-?(?:\d+(?:\.\d+)?|\.\d+)\s*[-+*/%^]\s*-?(?:\d+(?:\.\d+)?|\.\d+))/i.exec(
      text,
    );
  return arithmetic?.[1] ?? null;
}

export function demoChatResponse(
  messages: UIMessage[],
  options: { memories?: MemoryFact[]; summary?: string } = {},
): Response {
  const question =
    messages
      .at(-1)
      ?.parts.filter((part) => part.type === "text")
      .map((part) => part.text)
      .join(" ") ?? "";
  const stream = createUIMessageStream({
    async execute({ writer }) {
      let answer: string;
      const math = expression(question);
      if (math) {
        const toolCallId = crypto.randomUUID();
        const input = { expression: math };
        writer.write({
          type: "tool-input-start",
          toolCallId,
          toolName: "calculator",
        });
        writer.write({
          type: "tool-input-available",
          toolCallId,
          toolName: "calculator",
          input,
        });
        const call = await runTool(availableTools(), "calculator", input);
        writer.write(
          call.isError
            ? {
                type: "tool-output-error",
                toolCallId,
                errorText: String(call.result),
              }
            : {
                type: "tool-output-available",
                toolCallId,
                output: call.result,
              },
        );
        answer = call.isError
          ? `I couldn't calculate that: ${call.result}`
          : `${math} = **${call.result}**.`;
      } else if (/refund/i.test(question)) {
        const policy = (await loadPolicies()).find(
          (item) => item.slug === "refunds",
        );
        answer = policy
          ? `A support agent can issue a refund of up to **$200** without approval. Refunds over $200 need the Support manager's approval. [Refunds policy](/policies/refunds).`
          : "I couldn't find the refunds policy.";
      } else if (
        /\b(?:what do you remember|what do you know about me)\b/i.test(question)
      ) {
        answer = options.memories?.length
          ? `You told me: ${options.memories.map((memory) => memory.text).join(" ")}`
          : "I don't have any saved facts about you yet.";
      } else if (
        extractMemoriesLocally(question, options.memories ?? []).length
      ) {
        answer =
          "Got it. I'll remember that for our next conversation. You can review or forget it in Settings.";
      } else if (
        /\b(?:first|earlier)\b/i.test(question) &&
        messages.length > 1
      ) {
        const first = messages[0].parts
          .filter((part) => part.type === "text")
          .map((part) => part.text)
          .join(" ");
        answer = `You started by saying: ${first.slice(0, 300)}${options.summary ? ` Earlier context: ${options.summary}` : ""}`;
      } else {
        answer = options.memories?.some((memory) =>
          /prefers (?:short|brief|concise) answers/i.test(memory.text),
        )
          ? "I can calculate arithmetic and answer the refunds policy question."
          : "This no-cost demo can calculate arithmetic and answer the refunds approval question. You can also tell me your team, systems, cases, and answer preference; I'll remember them across conversations.";
      }
      const id = crypto.randomUUID();
      writer.write({ type: "text-start", id });
      for (const word of answer.match(/\S+\s*/g) ?? []) {
        writer.write({ type: "text-delta", id, delta: word });
        await new Promise((resolve) => setTimeout(resolve, 12));
      }
      writer.write({ type: "text-end", id });
    },
  });
  return createUIMessageStreamResponse({ stream });
}
