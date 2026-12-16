import { expect, test, vi } from "vitest";
import { listMemories, forgetAll } from "@/lib/memory";
import { POST } from "./route";

const state = vi.hoisted(() => ({
  visitor: "day-ten-test-visitor",
  callbacks: [] as (() => Promise<unknown>)[],
}));
vi.mock("@/lib/config", () => ({
  config: { chatProvider: null, databaseUrl: null, isVercel: false },
}));
vi.mock("@/lib/visitor", () => ({ visitorId: async () => state.visitor }));
vi.mock("next/server", () => ({
  connection: async () => {},
  after: (callback: () => Promise<unknown>) => {
    state.callbacks.push(callback);
  },
}));

function post(text: string): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      id: crypto.randomUUID(),
      messages: [
        {
          id: crypto.randomUUID(),
          role: "user",
          parts: [{ type: "text", text }],
        },
      ],
    }),
  });
}

test("no-cost chat saves facts after reply and recalls them next conversation", async () => {
  await forgetAll(state.visitor);
  const first = await POST(
    post("My team is finance and I prefer short answers."),
  );
  expect(await first.text()).toContain("remember");
  for (const callback of state.callbacks.splice(0)) await callback();
  expect(await listMemories(state.visitor)).toHaveLength(2);
  const second = await POST(post("What do you remember about me?"));
  const answer = (await second.text())
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => {
      try {
        const event = JSON.parse(line.slice(6));
        return event.type === "text-delta" ? event.delta : "";
      } catch {
        return "";
      }
    })
    .join("");
  expect(answer).toContain("finance team");
  expect(answer).toContain("short answers");
  await forgetAll(state.visitor);
});
