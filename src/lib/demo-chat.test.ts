import { expect, test } from "vitest";
import { demoChatResponse } from "./demo-chat";

function ask(text: string) {
  return demoChatResponse([
    { id: "u1", role: "user", parts: [{ type: "text", text }] },
  ]);
}

test("no-cost demo streams a calculator call and its answer", async () => {
  const response = ask("What is 1234 * 5678?");
  expect(response.status).toBe(200);
  const body = await response.text();
  expect(body).toContain('"type":"tool-input-available"');
  expect(body).toContain('"type":"tool-output-available"');
  expect(body).toContain("7006652");
});

test("no-cost demo cites the refunds policy", async () => {
  const body = await ask(
    "How much can support refund without approval?",
  ).text();
  expect(body).toContain("$200");
  expect(body).toContain("/policies/refunds");
});
