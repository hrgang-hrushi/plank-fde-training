import { describe, expect, test } from "vitest";
import { config } from "@/lib/config";
import { anthropic, openai, type Provider } from "./providers";
import { createSession } from "./session";

// Calls the real APIs on the small models: run with `pnpm test:live`.
const QUESTION = "What color is a clear daytime sky?";
const SYSTEM = "Answer in one word.";
const MAX_DOLLARS = 0.01;

async function askTheSky(provider: Provider, model: string) {
  const session = createSession({
    provider,
    model,
    system: SYSTEM,
    settings: { maxTokens: 1024, effort: "low" },
  });
  const reply = await session.send(QUESTION, () => {});
  return { reply, cost: session.cost() };
}

describe("live providers", () => {
  test("claude-haiku-5-5 answers through anthropic().stream", async () => {
    const { reply, cost } = await askTheSky(anthropic(), "claude-haiku-5-5");

    expect(reply.toLowerCase()).toContain("blue");
    expect(cost.inputTokens).toBeGreaterThan(0);
    expect(cost.outputTokens).toBeGreaterThan(0);
    expect(cost.dollars).toBeLessThan(MAX_DOLLARS);
  });

  test.skipIf(!config.openaiApiKey)(
    "gpt-5.4-mini answers through openai().stream",
    async () => {
      const { reply, cost } = await askTheSky(openai(), "gpt-5.4-mini");

      expect(reply.toLowerCase()).toContain("blue");
      expect(cost.inputTokens).toBeGreaterThan(0);
      expect(cost.outputTokens).toBeGreaterThan(0);
      expect(cost.dollars).toBeLessThan(MAX_DOLLARS);
    },
  );
});
