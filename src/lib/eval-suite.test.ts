import { expect, test } from "vitest";
import { suites, evaluate, detectable, stats } from "./eval-suite";
import { judge } from "./eval";
test("each dataset contains 30 distinct examples", () => {
  for (const rows of Object.values(suites))
    expect(
      new Set(rows.map((c) => JSON.stringify(c))).size,
    ).toBeGreaterThanOrEqual(30);
});
test("calculator text alone cannot pass an action", () => {
  expect(judge(suites.chat[12], "156", [])).toBe(0);
  expect(judge(suites.chat[12], "156", ["calculator"])).toBe(1);
});
test("refusal regression blocks an otherwise passing smoke suite", async () => {
  expect(
    await evaluate("chat", {
      smoke: true,
      runs: 1,
      version: 1,
      negative: true,
    }),
  ).toMatchObject({ mean: 0.9, hard: 1, pass: false });
});
test("standard error and detectable change use independent samples", () => {
  expect(stats([0, 1])).toMatchObject({ mean: 0.5, se: 0.5 });
  expect(detectable(0.3, 0.4)).toBeCloseTo(0.98);
});
