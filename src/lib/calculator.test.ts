import { describe, expect, test } from "vitest";
import { calculate } from "./calculator";

describe("calculate", () => {
  test("respects precedence, parentheses, unary signs, and right-associative powers", () => {
    expect(calculate("2 + 3 * (4 + 1) ^ 2")).toBe(77);
    expect(calculate("2 ^ 3 ^ 2")).toBe(512);
    expect(calculate("-2 ^ 2")).toBe(-4);
    expect(calculate("10 % 3 + 8 / 4")).toBe(3);
  });
  test("rejects invalid or non-finite expressions", () => {
    expect(() => calculate("2 + xyz")).toThrow();
    expect(() => calculate("(2 + 3")).toThrow();
    expect(() => calculate("1 / 0")).toThrow(/finite/);
  });
});
