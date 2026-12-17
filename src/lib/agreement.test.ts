import { test, expect } from "vitest";
import { agreement } from "./agreement";
test("no agreement claim before twenty binary human grades", () => {
  const all = Array.from({ length: 20 }, (_, i) => ({
    model: i % 2,
    human: 1,
  }));
  expect(agreement(all.slice(0, 19))).toBeNull();
  expect(
    agreement([...all.slice(0, 19), { model: 1, human: null }]),
  ).toBeNull();
  expect(agreement(all)).toBe(0.5);
});
