import { expect, test, vi } from "vitest";
import { getRequest } from "@/lib/requests/store";
import { POST } from "./route";

vi.mock("next/server", () => ({ connection: async () => {} }));

const call = (turns: { role: string; text: string }[]) =>
  POST(
    new Request("http://localhost/api/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ turns }),
    }),
  );

test("asks a follow-up and files the caller's report after an answer", async () => {
  const first = { role: "caller", text: "The warehouse label printer failed." };
  const followUp = await call([first]);
  expect(followUp.status).toBe(200);
  const { say } = await followUp.json();
  const response = await call([
    first,
    { role: "workbot", text: say },
    { role: "caller", text: "It blocks dispatch from dock 4." },
  ]);
  expect(response.status).toBe(201);
  const result = await response.json();
  const stored = await getRequest(result.requestId);
  expect(stored).toMatchObject({ team: "operations", title: first.text });
  expect(stored?.details).toContain("dock 4");
  expect(stored?.details).not.toContain(say);
});
