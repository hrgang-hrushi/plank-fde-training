import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { config } from "@/lib/config";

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
    onText: (text: string) => void,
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
    async stream(completion, onText) {
      const stream = client.messages.stream({
        model: completion.model,
        system: completion.system,
        messages: [...completion.messages],
        max_tokens: completion.maxTokens,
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
        ) {
          onText(event.delta.text);
        }
      }
      const { usage } = await stream.finalMessage();
      return {
        inputTokens: usage.input_tokens,
        outputTokens: usage.output_tokens,
      };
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
    async stream(completion, onText) {
      const stream = await client.responses.create({
        model: completion.model,
        instructions: completion.system,
        input: completion.messages.map((message) => ({ ...message })),
        max_output_tokens: completion.maxTokens,
        stream: true,
        ...(completion.effort && { reasoning: { effort: completion.effort } }),
        ...(completion.temperature !== undefined && {
          temperature: completion.temperature,
        }),
      });
      let usage: Usage | null = null;
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") onText(event.delta);
        if (event.type === "response.completed" && event.response.usage) {
          usage = {
            inputTokens: event.response.usage.input_tokens,
            outputTokens: event.response.usage.output_tokens,
          };
        }
      }
      if (!usage)
        throw new Error("OpenAI ended the stream without reporting usage.");
      return usage;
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
