import { createAnthropic } from "@ai-sdk/anthropic";
import { expect, test } from "vitest";
import { config } from "./config";
import { investigate } from "./investigate";

test.skipIf(!config.anthropicApiKey)(
  "Claude investigates refund approval with policy citations",
  async () => {
    const model = createAnthropic({ apiKey: config.anthropicApiKey! })(
      "claude-haiku-5-5",
    );
    const result = await investigate(
      "Can a support agent approve a $250 refund alone?",
      {
        model,
        limits: { steps: 10, dollars: 0.1, ms: 150_000 },
      },
    );
    expect(result.history.at(-1)).toMatchObject({
      name: "write_report",
      isError: false,
    });
    expect(result.report).toContain("$200");
    expect(result.report).toContain("/policies/refunds");
  },
  155_000,
);
