import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { tool } from "ai";
import { config } from "@/lib/config";
import { customerSections, knowledgeTools } from "@/lib/retrieval-tools";
import { availableTools } from "@/lib/tools";

/** Paid providers are opt-in; the default web chat uses local demo rules. */
export function chatModel(size: "default" | "small" = "default") {
  if (config.chatProvider === "anthropic" && config.anthropicApiKey)
    return createAnthropic({ apiKey: config.anthropicApiKey })(
      size === "small"
        ? "claude-haiku-5-5"
        : (config.chatModel ?? "claude-haiku-5-5"),
    );
  if (config.chatProvider === "openai" && config.openaiApiKey)
    return createOpenAI({ apiKey: config.openaiApiKey })(
      size === "small" ? "gpt-5.4-nano" : (config.chatModel ?? "gpt-5.4-mini"),
    );
  throw new Error("A chat provider has not been configured.");
}

export function chatTools() {
  return Object.fromEntries(
    [
      ...availableTools().filter(
        ({ name }) => name === "calculator" || name === "read_url",
      ),
      ...knowledgeTools(customerSections),
    ].map((item) => [
      item.name,
      tool({
        description: item.description,
        inputSchema: item.schema,
        execute: async (input) => item.run(input as never),
      }),
    ]),
  );
}
