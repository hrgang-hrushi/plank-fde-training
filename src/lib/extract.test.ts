import { MockLanguageModelV4 } from "ai/test";
import { expect, test } from "vitest";
import { z } from "zod";
import { extract, extractLocal } from "./extract";

test("classifies a damaged delivery email as a complaint and marks inferred fields", () => {
  const result = extractLocal(
    "From: customer@example.test\nTo: support@example.test\nSubject: Damaged delivery\n\nThe box was damaged. Please send a replacement.",
  );
  expect(result.kind).toBe("email");
  expect(result.data).toMatchObject({
    intent: "complaint",
    subject: "Damaged delivery",
  });
  expect(result.review).toContain("intent");
});

test("extracts stated invoice totals and flags missing fields", () => {
  const result = extractLocal(
    "Invoice: INV-3321\nVendor: Example Supply\nCurrency: USD\nTotal: $1,200.00",
  );
  expect(result.data).toMatchObject({
    number: "INV-3321",
    vendor: "Example Supply",
    total: 1200,
    dueDate: null,
  });
  expect(result.review).toContain("dueDate");
});

test("retries a validation error with the bad answer and feedback", async () => {
  const reply = (total: string | number) => ({
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({
          data: { total },
          confidence: [{ field: "total", score: 0.8 }],
        }),
      },
    ],
    finishReason: { unified: "stop" as const, raw: undefined },
    usage: {
      inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 10, text: 10, reasoning: 0 },
    },
    warnings: [],
  });
  const model = new MockLanguageModelV4({
    doGenerate: [reply("invalid"), reply(200)],
  });
  expect(
    await extract("Total: 200", z.object({ total: z.number() }), model),
  ).toMatchObject({ data: { total: 200 }, attempts: 2, review: [] });
  expect(JSON.stringify(model.doGenerateCalls[1].prompt)).toContain(
    "That did not match the schema",
  );
});
