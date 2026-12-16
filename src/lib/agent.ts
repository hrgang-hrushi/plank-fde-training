import {
  generateText,
  tool,
  type LanguageModel,
  type ModelMessage,
  type ToolModelMessage,
} from "ai";
import { priceOf, type Usage } from "./providers";
import { runTool, type Tool, type ToolCall } from "./tools";

type Call = { toolCallId: string; toolName: string; input: unknown };
export type LocalPlanner = (history: readonly ToolCall[]) => {
  text: string;
  call?: Omit<Call, "toolCallId">;
};
export type AgentEvents = {
  thought?(text: string): void;
  tool?(call: ToolCall): void;
};
export type AgentLimits = { steps?: number; dollars?: number; ms?: number };

export async function runAgent({
  model,
  system,
  task,
  tools,
  done,
  limits,
  on,
}: {
  model: LanguageModel | LocalPlanner;
  system: string;
  task: string;
  tools: Tool[];
  done: string;
  limits?: AgentLimits;
  on?: AgentEvents;
}) {
  const signal = AbortSignal.timeout(limits?.ms ?? 60_000);
  const messages: ModelMessage[] = [{ role: "user", content: task }];
  const history: ToolCall[] = [];
  const usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let dollars = 0;
  let text = "";
  const finish = (stopped: "answered" | "steps" | "dollars" | "time") => ({
    stopped,
    usage,
    dollars,
    text,
    history,
  });
  const definitions = Object.fromEntries(
    tools.map((item) => [
      item.name,
      tool({ description: item.description, inputSchema: item.schema }),
    ]),
  );
  const price =
    typeof model === "function" || typeof model === "string"
      ? undefined
      : priceOf(model.modelId);
  if (typeof model !== "function" && !price)
    throw new Error("The investigation model needs a known price.");
  let abort: () => void = () => {};
  const deadline = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
  });
  try {
    for (let step = 0; step < Math.min(15, limits?.steps ?? 15); step++) {
      if (signal.aborted) return finish("time");
      if (dollars >= (limits?.dollars ?? 0.1)) return finish("dollars");
      let calls: Call[];
      if (typeof model === "function") {
        const next = model(history);
        text = next.text;
        calls = next.call ? [{ ...next.call, toolCallId: String(step) }] : [];
      } else {
        const result = await Promise.race([
          deadline,
          generateText({
            model,
            system,
            messages,
            tools: definitions,
            abortSignal: signal,
            maxRetries: 0,
            maxOutputTokens: 1024,
          }),
        ]);
        text = result.text;
        calls = result.toolCalls;
        messages.push(...result.response.messages);
        const input = result.usage.inputTokens ?? 0;
        const output = result.usage.outputTokens ?? 0;
        usage.inputTokens += input;
        usage.outputTokens += output;
        dollars += (input * price!.input + output * price!.output) / 1_000_000;
      }
      if (text) on?.thought?.(text);
      if (dollars >= (limits?.dollars ?? 0.1)) return finish("dollars");
      if (!calls.length) return finish("answered");
      const content: ToolModelMessage["content"] = [];
      for (const call of calls) {
        signal.throwIfAborted();
        const outcome = await Promise.race([
          deadline,
          runTool(tools, call.toolName, call.input),
        ]);
        history.push(outcome);
        on?.tool?.(outcome);
        const result = JSON.stringify(outcome.result) ?? "null";
        content.push({
          type: "tool-result",
          toolCallId: call.toolCallId,
          toolName: call.toolName,
          output: outcome.isError
            ? { type: "error-text", value: result }
            : { type: "text", value: result },
        });
        if (call.toolName === done && !outcome.isError)
          return finish("answered");
      }
      messages.push({ role: "tool", content });
    }
    return finish("steps");
  } catch (error) {
    if (signal.aborted) return finish("time");
    throw error;
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
