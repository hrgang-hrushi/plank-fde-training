import { expect, test } from "vitest";
import { allow, trace, traceSummary, watch } from "./tracing";
import { promptOf } from "./prompts";
import { notifications } from "./inbox";
import { golden, judge, answer } from "./eval";
test("emits two deduplicated alerts for error rate and cost", async () => {
  for (let i = 0; i < 11; i++)
    await trace("demo", 1, "fake", i, i > 1, 2, 1, 1, 0.5);
  expect(await watch()).toHaveLength(2);
  await watch();
  expect(await notifications("ops")).toHaveLength(2);
  expect(await traceSummary(1)).toMatchObject({
    calls: 11,
    errors: 2,
    cached: 11,
    p50: 5,
    dollars: 5.5,
  });
});
test("rate limit and prompt assignment are visitor specific", async () => {
  expect(await allow("a", 1)).toBe(true);
  expect(await allow("a", 1)).toBe(false);
  expect(await allow("b", 1)).toBe(true);
  expect(await promptOf("a")).toEqual(await promptOf("a"));
});
test.each([1, 2])("offline evaluation for chat version %i", async (version) => {
  for (const c of golden)
    expect(judge(c, await answer(c[1], version)), c[1]).toBe(1);
  expect(judge(golden[0], "$200 $500 /policies/refunds")).toBe(0);
});
