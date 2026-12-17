import { expect, test } from "vitest";
import { explain } from "./explainer";

test("approves a sourced refund reply with observable handoffs and zero model cost", async () => {
  const result = await explain("Why was my refund only $200 when I paid $250?");
  expect(result.approved).toBe(true);
  expect(result.reply).toContain("$200");
  expect(result.reply).toContain("[/policies/refunds]");
  expect(
    result.trace
      .filter(({ event }) => ["start", "draft", "review"].includes(event))
      .map(({ stage }) => stage),
  ).toEqual(["researcher", "writer", "editor"]);
  expect(result.cost).toBe(0);
});

test("returns the last draft and review edits after two revisions", async () => {
  let drafts = 0;
  const result = await explain(
    "Refund?",
    {},
    {
      async research() {
        return [{ text: "Policy excerpt", source: "/policies/refunds" }];
      },
      async write() {
        return `Draft ${++drafts}`;
      },
      async review() {
        return { approved: false, edits: ["1. Fix the citation."] };
      },
    },
  );
  expect(result).toMatchObject({ approved: false, turns: 7 });
  expect(result.reply).toContain("Draft 3");
  expect(result.reply).toContain("1. Fix the citation.");
});

test("fails closed when research fails or returns an unsourced claim", async () => {
  for (const research of [
    async () => {
      throw new Error("offline");
    },
    async () => [{ text: "Policy excerpt", source: "" }],
  ]) {
    const result = await explain(
      "Refund?",
      {},
      {
        research,
        async write() {
          throw new Error("writer should not run");
        },
        async review() {
          throw new Error("editor should not run");
        },
      },
    );
    expect(result.approved).toBe(false);
    expect(result.trace.map(({ stage }) => stage)).toEqual(["researcher"]);
  }
});
