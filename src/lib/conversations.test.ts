import { expect, test } from "vitest";
import type { UIMessage } from "ai";
import {
  deleteConversation,
  getConversations,
  getServerConversations,
  upsertConversation,
} from "./conversations";

test("conversation snapshots stay stable and the latest chat moves to the front", () => {
  expect(getServerConversations()).toBe(getServerConversations());
  const first: UIMessage[] = [
    {
      id: "u1",
      role: "user",
      parts: [{ type: "text", text: "First question" }],
    },
  ];
  const second: UIMessage[] = [
    {
      id: "u2",
      role: "user",
      parts: [{ type: "text", text: "Second question" }],
    },
  ];
  upsertConversation("first", first);
  upsertConversation("second", second);
  upsertConversation("first", [
    ...first,
    { id: "a1", role: "assistant", parts: [{ type: "text", text: "Answer" }] },
  ]);
  expect(
    getConversations()
      .map(({ id }) => id)
      .slice(0, 2),
  ).toEqual(["first", "second"]);
  expect(getConversations()[0].title).toBe("First question");
  deleteConversation("first");
  deleteConversation("second");
});
