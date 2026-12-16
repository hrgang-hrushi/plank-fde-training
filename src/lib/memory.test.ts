import { MockLanguageModelV4 } from "ai/test";
import { expect, test } from "vitest";
import {
  extractMemories,
  extractMemoriesLocally,
  forget,
  forgetAll,
  listMemories,
  memoryNote,
  remember,
} from "./memory";

test("memories dedupe by text and stay scoped to a visitor", async () => {
  const a = crypto.randomUUID();
  const b = crypto.randomUUID();
  const fact = {
    kind: "entity" as const,
    text: "The person works on the finance team.",
  };
  await remember(a, [fact, { ...fact, kind: "preference" }]);
  await remember(b, [fact]);
  expect(await listMemories(a)).toMatchObject([fact]);
  expect(await listMemories(b)).toMatchObject([fact]);
  await forget(a, fact.text);
  expect(await listMemories(a)).toEqual([]);
  expect(await listMemories(b)).toHaveLength(1);
  await forgetAll(b);
  expect(await listMemories(b)).toEqual([]);
});

test("memory note and local extractor keep explicit durable facts", () => {
  const facts = extractMemoriesLocally(
    "My team is finance and I prefer short answers. We use Salesforce.",
    [],
  );
  expect(facts).toEqual([
    { kind: "entity", text: "The person works on the finance team." },
    { kind: "preference", text: "The person prefers short answers." },
    { kind: "entity", text: "The person uses Salesforce." },
  ]);
  expect(memoryNote(facts)).toContain("The person prefers short answers.");
  expect(extractMemoriesLocally("My team is finance", facts)).toEqual([]);
  expect(
    extractMemoriesLocally("I work in finance and want short answers.", []),
  ).toHaveLength(2);
  expect(extractMemoriesLocally("How much can I refund?", [])).toEqual([]);
});

test("structured extractor sends exchange and filters known facts", async () => {
  const model = new MockLanguageModelV4({
    doGenerate: {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            memories: [
              { kind: "entity", text: "The person works on the finance team." },
              { kind: "preference", text: "The person prefers short answers." },
            ],
          }),
        },
      ],
      finishReason: { unified: "stop", raw: undefined },
      usage: {
        inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 10, text: 10, reasoning: 0 },
      },
      warnings: [],
    },
  });
  const known = [
    { kind: "entity" as const, text: "The person works on the finance team." },
  ];
  const result = await extractMemories(
    model,
    { user: "I prefer short answers", assistant: "Okay" },
    known,
  );
  expect(result).toEqual([
    { kind: "preference", text: "The person prefers short answers." },
  ]);
  expect(JSON.stringify(model.doGenerateCalls)).toContain(
    "I prefer short answers",
  );
});
