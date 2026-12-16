import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { config } from "@/lib/config";
import { functionSchema, runTool, type Tool, type ToolCall } from "@/lib/tools";
import { z } from "zod";

/**
 * One interface over the Anthropic and OpenAI SDKs. Every model call in
 * WorkBot goes through a Provider, so the rest of the app never sees either
 * SDK's request or response shapes.
 */

export type ProviderName = "anthropic" | "openai";

export type Message = { role: "user" | "assistant"; content: string };

/** How hard a reasoning model thinks; both providers accept these three. */
export type Effort = "low" | "medium" | "high";
export const EFFORTS: readonly Effort[] = ["low", "medium", "high"];

export type Completion = {
  model: string;
  system: string;
  messages: readonly Message[];
  maxTokens: number;
  effort?: Effort;
  /** 0 to 1. Models with `rejectsTemperature` refuse it. */
  temperature?: number;
  tools?: readonly Tool[];
};

export type Usage = { inputTokens: number; outputTokens: number };

export type Model = {
  id: string;
  /** Published price in US dollars per million tokens. */
  price: { input: number; output: number };
  /** The current Claude models answer a temperature with a 400. */
  rejectsTemperature?: boolean;
};

export type Provider = {
  name: ProviderName;
  /** The first model is the default. */
  models: readonly Model[];
  /** Streams one reply, calling onText per chunk; resolves with the tokens used. */
  stream(
    completion: Completion,
    on:
      | ((text: string) => void)
      | { text(delta: string): void; tool?(call: ToolCall): void },
  ): Promise<Usage>;
};

type Options = {
  apiKey?: string | null;
  /** For tests: answer the SDK's requests without the network. */
  fetch?: typeof fetch;
};

/** The SDKs retry 429s, 529s and 5xx responses with exponential backoff. */
const MAX_RETRIES = 3;

// Prices from each provider's pricing page (December 2026), in $ per 1M tokens.
const ANTHROPIC_MODELS: readonly Model[] = [
  {
    id: "claude-haiku-5-5",
    price: { input: 0.1, output: 0.5 },
    rejectsTemperature: true,
  },
  {
    id: "claude-sonnet-5-5",
    price: { input: 2, output: 10 },
    rejectsTemperature: true,
  },
  {
    id: "claude-opus-5-5",
    price: { input: 4, output: 20 },
    rejectsTemperature: true,
  },
];

const OPENAI_MODELS: readonly Model[] = [
  { id: "gpt-5.4-mini", price: { input: 0.75, output: 4.5 } },
  { id: "gpt-5.4-nano", price: { input: 0.2, output: 1.25 } },
  { id: "gpt-5.4", price: { input: 2.5, output: 15 } },
];

function requireKey(key: string | null | undefined, variable: string): string {
  if (!key)
    throw new Error(`Set ${variable} in .env.local to use this provider.`);
  return key;
}

export function anthropic(options: Options = {}): Provider {
  const apiKey = requireKey(
    options.apiKey === undefined ? config.anthropicApiKey : options.apiKey,
    "ANTHROPIC_API_KEY",
  );
  const client = new Anthropic({
    apiKey,
    maxRetries: MAX_RETRIES,
    fetch: options.fetch,
  });

  return {
    name: "anthropic",
    models: ANTHROPIC_MODELS,
    async stream(completion, on) {
      const events = typeof on === "function" ? { text: on } : on;
      const tools = completion.tools ?? [];
      const messages: Anthropic.MessageParam[] = completion.messages.map(
        (message) => ({ ...message }),
      );
      let total: Usage = { inputTokens: 0, outputTokens: 0 };
      for (let round = 0; round < 8; round++) {
        const stream = client.messages.stream({
          model: completion.model,
          system: completion.system,
          messages,
          max_tokens: completion.maxTokens,
          ...(tools.length && {
            tools: tools.map((item) => ({
              name: item.name,
              description: item.description,
              input_schema: z.toJSONSchema(
                item.schema,
              ) as Anthropic.Tool["input_schema"],
            })),
          }),
          ...(completion.effort && {
            output_config: { effort: completion.effort },
          }),
          ...(completion.temperature !== undefined && {
            temperature: completion.temperature,
          }),
        });
        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          )
            events.text(event.delta.text);
        }
        const final = await stream.finalMessage();
        total = {
          inputTokens: total.inputTokens + final.usage.input_tokens,
          outputTokens: total.outputTokens + final.usage.output_tokens,
        };
        if (final.stop_reason !== "tool_use") return total;
        const calls = final.content.filter(
          (block): block is Anthropic.ToolUseBlock => block.type === "tool_use",
        );
        if (!calls.length) return total;
        messages.push({ role: "assistant", content: final.content });
        const results = await Promise.all(
          calls.map(async (call) => {
            const result = await runTool(tools, call.name, call.input);
            events.tool?.(result);
            return {
              type: "tool_result" as const,
              tool_use_id: call.id,
              content: JSON.stringify(result.result),
              is_error: result.isError,
            };
          }),
        );
        messages.push({ role: "user", content: results });
      }
      throw new Error("Tool loop reached the 8-round limit.");
    },
  };
}

export function openai(options: Options = {}): Provider {
  const apiKey = requireKey(
    options.apiKey === undefined ? config.openaiApiKey : options.apiKey,
    "OPENAI_API_KEY",
  );
  const client = new OpenAI({
    apiKey,
    maxRetries: MAX_RETRIES,
    fetch: options.fetch,
  });

  return {
    name: "openai",
    models: OPENAI_MODELS,
    async stream(completion, on) {
      const events = typeof on === "function" ? { text: on } : on;
      const tools = completion.tools ?? [];
      const input: OpenAI.Responses.ResponseInput = completion.messages.map(
        (message) => ({ ...message }),
      );
      let total: Usage = { inputTokens: 0, outputTokens: 0 };
      for (let round = 0; round < 8; round++) {
        const stream = await client.responses.create({
          model: completion.model,
          instructions: completion.system,
          input,
          max_output_tokens: completion.maxTokens,
          stream: true,
          ...(tools.length && {
            tools: tools.map((item) => ({
              type: "function" as const,
              name: item.name,
              description: item.description,
              parameters: functionSchema(item.schema),
              strict: true,
            })),
          }),
          ...(completion.effort && {
            reasoning: { effort: completion.effort },
          }),
          ...(completion.temperature !== undefined && {
            temperature: completion.temperature,
          }),
        });
        let response: OpenAI.Responses.Response | null = null;
        for await (const event of stream) {
          if (event.type === "response.output_text.delta")
            events.text(event.delta);
          if (
            event.type === "response.completed" ||
            event.type === "response.incomplete"
          )
            response = event.response;
        }
        if (!response?.usage)
          throw new Error("OpenAI ended the stream without reporting usage.");
        total = {
          inputTokens: total.inputTokens + response.usage.input_tokens,
          outputTokens: total.outputTokens + response.usage.output_tokens,
        };
        if (response.status !== "completed") return total;
        const calls = (response.output ?? []).filter(
          (item): item is OpenAI.Responses.ResponseFunctionToolCall =>
            item.type === "function_call",
        );
        if (!calls.length) return total;
        input.push(...(response.output as OpenAI.Responses.ResponseInput));
        const results = await Promise.all(
          calls.map(async (call) => {
            let args: unknown;
            try {
              args = JSON.parse(call.arguments);
            } catch {
              args = null;
            }
            const result = await runTool(tools, call.name, args);
            events.tool?.(result);
            return {
              type: "function_call_output" as const,
              call_id: call.call_id,
              output: JSON.stringify(result.result),
            };
          }),
        );
        input.push(...results);
      }
      throw new Error("Tool loop reached the 8-round limit.");
    },
  };
}

export const PROVIDERS: Record<ProviderName, (options?: Options) => Provider> =
  {
    anthropic,
    openai,
  };

export function findModel(provider: Provider, id: string): Model | undefined {
  return provider.models.find((model) => model.id === id);
}

/**
 * One line for the terminal. Both SDKs' errors carry the HTTP status; by the
 * time one reaches here the SDK has already retried it MAX_RETRIES times.
 */
export function describeError(error: unknown): string {
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? (error as { status?: unknown }).status
      : undefined;
  switch (status) {
    case 401:
      return "The API key was refused. Check it in .env.local.";
    case 429:
      return `Still over the rate limit after ${MAX_RETRIES} retries. Wait a minute and try again.`;
    case 529:
    case 503:
      return `The provider is overloaded, even after ${MAX_RETRIES} retries. Try again shortly.`;
  }
  return error instanceof Error ? error.message : String(error);
}

export function priceOf(modelId: string): Model["price"] | undefined {
  return [...ANTHROPIC_MODELS, ...OPENAI_MODELS].find(
    (model) => model.id === modelId,
  )?.price;
}
