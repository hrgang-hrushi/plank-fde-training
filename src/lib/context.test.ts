import { expect, test } from "vitest";
import type { UIMessage } from "ai";
import { compact, fitContext, sizeOf } from "./context";

const message = (
  id: string,
  role: "user" | "assistant",
  text: string,
): UIMessage => ({
  id,
  role,
  parts: [{ type: "text", text }],
});

test("a history within budget is untouched", async () => {
  const messages = [
    message("1", "user", "Initial goal"),
    message("2", "assistant", "Ready"),
  ];
  expect(fitContext(messages, 100)).toEqual({ kept: messages, dropped: [] });
  expect(await compact(messages, 100)).toEqual({
    kept: messages,
    dropped: [],
    summary: "",
  });
});

test("over budget keeps first and latest whole turn and summarizes only dropped middle", async () => {
  const messages = [
    message("1", "user", "Initial goal"),
    message("2", "assistant", "First answer ".repeat(80)),
    message("3", "user", "Middle question ".repeat(80)),
    message("4", "assistant", "Middle answer ".repeat(80)),
    message("5", "user", "Latest question"),
  ];
  const result = await compact(messages, 250);
  expect(result.kept.map((item) => item.id)).toEqual(["1", "5"]);
  expect(result.dropped.map((item) => item.id)).toEqual(["2", "3", "4"]);
  expect(result.summary).toContain("First answer");
  expect(result.summary).not.toContain("Initial goal");
  expect(result.summary).not.toContain("Latest question");
});

test("size counts tool inputs and outputs", () => {
  const plain = message("1", "assistant", "Done");
  const withTool: UIMessage = {
    id: "2",
    role: "assistant",
    parts: [
      {
        type: "tool-calculator",
        toolCallId: "call",
        state: "output-available",
        input: { expression: "1+2" },
        output: "x".repeat(1000),
      },
    ],
  };
  expect(sizeOf(withTool)).toBeGreaterThan(sizeOf(plain) + 200);
});
