import { expect, test } from "vitest";
import { initialVoice, next } from "./voice-model";

test("handles a caller turn, a reply and interruption", () => {
  const listening = next(initialVoice, { type: "start" });
  const thinking = next(listening, {
    type: "heard",
    text: "The printer is broken",
    final: true,
  });
  expect(thinking.phase).toBe("thinking");
  const speaking = next(thinking, { type: "reply", text: "Which printer?" });
  expect(next(speaking, { type: "spoken" }).phase).toBe("listening");
  expect(
    next(speaking, { type: "heard", text: "Warehouse", final: false }),
  ).toMatchObject({ phase: "listening", interim: "Warehouse" });
  expect(
    next(thinking, { type: "heard", text: "Duplicate", final: true }),
  ).toBe(thinking);
});
