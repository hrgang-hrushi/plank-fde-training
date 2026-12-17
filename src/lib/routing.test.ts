import { test, expect, vi } from "vitest";
import { MockLanguageModelV4 } from "ai/test";
import { routes, tasks, chain } from "./routing";
test("overrides only named tasks, rejects invalid pairs", () => {
  const table = routes("openai", "chat=anthropic/large>openai/small");
  expect(Object.keys(table)).toEqual([...tasks]);
  expect(table.chat).toEqual(["anthropic/large", "openai/small"]);
  expect(table.triage).toEqual(["openai/small"]);
  for (const bad of [
    "typo=openai/small",
    "chat=unknown/small",
    "chat=openai/small>openai/small",
  ])
    expect(() => routes(null, bad)).toThrow();
});
test.each([400, 429, 503])("fallback decision for %i", async (statusCode) => {
  const first = new MockLanguageModelV4({
    doGenerate: async () => {
      throw Object.assign(Error(), { statusCode });
    },
  });
  const second = new MockLanguageModelV4({
    doGenerate: async () => {
      throw Error("secondary");
    },
  });
  const onSwitch = vi.fn(async () => {});
  await expect(
    chain([first, second], undefined, onSwitch).doGenerate({ prompt: [] }),
  ).rejects.toThrow();
  expect(onSwitch).toHaveBeenCalledTimes(statusCode === 400 ? 0 : 1);
  expect(second.doGenerateCalls).toHaveLength(statusCode === 400 ? 0 : 1);
});
test("stream switches before first output only", async () => {
  const a = new MockLanguageModelV4({ modelId: "offline" });
  const b = new MockLanguageModelV4({
    doStream: {
      stream: new ReadableStream({
        start(c) {
          c.close();
        },
      }),
    },
  });
  const result = await chain([a, b], "offline").doStream({ prompt: [] });
  expect((await result.stream.getReader().read()).done).toBe(true);
  expect(a.doStreamCalls).toHaveLength(0);
  expect(b.doStreamCalls).toHaveLength(1);
});
