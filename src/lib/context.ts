import { generateText, type LanguageModel, type UIMessage } from "ai";

/** A rough preflight estimate; JSON includes tool inputs, results, and metadata. */
export function sizeOf(message: UIMessage): number {
  return Math.ceil(JSON.stringify(message.parts).length / 4);
}

export function fitContext(
  messages: UIMessage[],
  budget: number,
): { kept: UIMessage[]; dropped: UIMessage[] } {
  if (!messages.length) return { kept: [], dropped: [] };
  if (messages.reduce((sum, message) => sum + sizeOf(message), 0) <= budget)
    return { kept: messages, dropped: [] };
  // Each user message starts a turn. Keep whole turns, including their tool results.
  const turns: UIMessage[][] = [];
  for (const message of messages.slice(1)) {
    if (message.role === "user" || !turns.length) turns.push([]);
    turns.at(-1)!.push(message);
  }
  const recent: UIMessage[][] = [];
  let used = sizeOf(messages[0]);
  for (const turn of turns.reverse()) {
    const cost = turn.reduce((sum, message) => sum + sizeOf(message), 0);
    if (recent.length && used + cost > budget) break;
    recent.unshift(turn);
    used += cost;
  }
  const kept = [messages[0], ...recent.flat()];
  return {
    kept,
    dropped: messages.filter((message) => !kept.includes(message)),
  };
}

function localSummary(dropped: UIMessage[]): string {
  const text = dropped
    .flatMap((message) =>
      message.parts.map((part) =>
        part.type === "text"
          ? `${message.role}: ${part.text}`
          : JSON.stringify(part),
      ),
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return text.split(" ").slice(0, 100).join(" ").slice(0, 600);
}

export async function summarize(
  model: LanguageModel | undefined,
  dropped: UIMessage[],
): Promise<string> {
  if (!dropped.length) return "";
  if (!model) return localSummary(dropped);
  const result = await generateText({
    model,
    system:
      "Summarize the earlier conversation in under 150 words. Retain decisions, facts, unresolved questions and tool results. Do not add facts.",
    prompt: dropped
      .map((message) => `${message.role}: ${JSON.stringify(message.parts)}`)
      .join("\n"),
    maxOutputTokens: 200,
  });
  return result.text.trim().split(/\s+/).slice(0, 150).join(" ").slice(0, 600);
}

export async function compact(
  messages: UIMessage[],
  budget: number,
  model?: LanguageModel,
): Promise<{ kept: UIMessage[]; dropped: UIMessage[]; summary: string }> {
  let fitted = fitContext(messages, budget);
  if (!fitted.dropped.length) return { ...fitted, summary: "" };
  // Reserve room for the summary in the same context budget.
  fitted = fitContext(messages, Math.max(1, budget - 200));
  return { ...fitted, summary: await summarize(model, fitted.dropped) };
}
