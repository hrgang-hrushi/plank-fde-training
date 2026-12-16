import { MockLanguageModelV4 } from "ai/test";
import { expect, test } from "vitest";
import { z } from "zod";
import { runAgent } from "./agent";
import { investigate } from "./investigate";
import { tool } from "./tools";

const usage = {
  inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 },
  outputTokens: { total: 10, text: 10, reasoning: 0 },
};
const reply = (toolName: string, toolCallId: string) => ({
  content: [{ type: "tool-call" as const, toolName, toolCallId, input: "{}" }],
  finishReason: { unified: "tool-calls" as const, raw: undefined },
  usage,
  warnings: [],
});
const inputs = {
  task: "Investigate",
  system: "Use the available tools.",
  done: "done",
  tools: [
    tool("read", "Read source", z.object({}), () => {
      throw new Error("Source unavailable");
    }),
    tool("done", "Finish", z.object({}), () => "Report ready"),
  ],
};

test("returns tool failure to the model and continues to completion", async () => {
  const model = new MockLanguageModelV4({
    modelId: "claude-haiku-5-5",
    doGenerate: [reply("read", "one"), reply("done", "two")],
  });
  const result = await runAgent({ ...inputs, model });
  expect(result.stopped).toBe("answered");
  expect(result.history.map((call) => call.isError)).toEqual([true, false]);
  expect(JSON.stringify(model.doGenerateCalls[1].prompt)).toContain(
    "Source unavailable",
  );
});

test("stops at the actual usage cost limit", async () => {
  const model = new MockLanguageModelV4({
    modelId: "claude-haiku-5-5",
    doGenerate: reply("done", "one"),
  });
  const result = await runAgent({
    ...inputs,
    model,
    limits: { dollars: 0.000001 },
  });
  expect(result.stopped).toBe("dollars");
  expect(result.history).toEqual([]);
});

test("deadline bounds a slow model call", async () => {
  const model = new MockLanguageModelV4({
    modelId: "claude-haiku-5-5",
    doGenerate: () => new Promise(() => {}),
  });
  expect(
    (await runAgent({ ...inputs, model, limits: { ms: 30 } })).stopped,
  ).toBe("time");
});

test("deadline bounds a slow tool call", async () => {
  const result = await runAgent({
    ...inputs,
    model: () => ({ text: "", call: { toolName: "slow", input: {} } }),
    tools: [
      tool("slow", "Slow tool", z.object({}), () => new Promise(() => {})),
    ],
    limits: { ms: 30 },
  });
  expect(result.stopped).toBe("time");
});

test("refund investigation cites the policy and preserves findings on step cutoff", async () => {
  const question = "Can a support agent approve a $250 refund alone?";
  const full = await investigate(question);
  expect(full.stopped).toBe("answered");
  expect(full.report).toMatch(/No\.[\s\S]*\$200[\s\S]*\/policies\/refunds/);
  const partial = await investigate(question, { limits: { steps: 3 } });
  expect(partial.report).toContain("stopped (steps)");
  expect(partial.findings).toEqual(full.findings);
});
