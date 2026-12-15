import { expect, test } from "vitest";
import type { Provider, Completion } from "./providers";
import { research } from "./research";

test("research retries an invalid plan, cites a policy, and reports every call", async () => {
  const responses = [
    "oops",
    '{"policies":["refunds"],"searches":[]}',
    "A support agent may refund up to $200 without approval [1].",
    "A support agent may refund up to $200 without approval. [1]\\n\\nSources\\n[1] /policies/refunds",
  ];
  const calls: Completion[] = [];
  const provider: Provider = {
    name: "anthropic",
    models: [
      { id: "small", price: { input: 1, output: 1 } },
      { id: "large", price: { input: 2, output: 2 } },
    ],
    async stream(completion, on) {
      calls.push(completion);
      const reply = responses.shift()!;
      (typeof on === "function" ? on : on.text)(reply);
      return { inputTokens: 10, outputTokens: 10 };
    },
  };
  const steps: string[] = [];
  const spends: string[] = [];
  let streamed = "";
  const report = await research(
    "How much can a support agent refund without approval?",
    provider,
    {
      step: (message) => steps.push(message),
      text: (delta) => {
        streamed += delta;
      },
      spend: (model) => spends.push(model),
    },
  );
  expect(steps).toEqual([
    "Planning sources",
    "Reading sources",
    "Extracting facts",
    "Writing report",
  ]);
  expect(calls.map((call) => call.model)).toEqual([
    "small",
    "small",
    "large",
    "large",
  ]);
  expect(calls[2].messages[0].content).toContain("$200");
  expect(report).toContain("[1]");
  expect(streamed).toBe(report);
  expect(spends).toHaveLength(4);
});
