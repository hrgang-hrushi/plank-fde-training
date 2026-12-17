import { MockLanguageModelV4 } from "ai/test";
import { beforeEach, expect, test, vi } from "vitest";
import { POST } from "./route";

const mockModel = new MockLanguageModelV4({
  doStream: {
    stream: new ReadableStream({
      start(controller) {
        controller.enqueue({ type: "stream-start", warnings: [] });
        controller.enqueue({ type: "text-start", id: "text-1" });
        controller.enqueue({
          type: "text-delta",
          id: "text-1",
          delta: "Hello",
        });
        controller.enqueue({ type: "text-end", id: "text-1" });
        controller.enqueue({
          type: "finish",
          finishReason: { unified: "stop", raw: undefined },
          usage: {
            inputTokens: { total: 1, noCache: 1, cacheRead: 0, cacheWrite: 0 },
            outputTokens: { total: 1, text: 1, reasoning: 0 },
          },
        });
        controller.close();
      },
    }),
  },
});
vi.mock("@/lib/config", () => ({
  config: { chatProvider: "anthropic", databaseUrl: "memory://" },
}));
vi.mock("next/server", () => ({ connection: async () => {}, after: () => {} }));
vi.mock("@/lib/visitor", () => ({ visitorId: async () => undefined }));
vi.mock("@/lib/chat", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/chat")>("@/lib/chat");
  return { ...actual, chatModel: () => mockModel };
});
function post(body: unknown): Request {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
const valid = {
  id: "chat-1",
  messages: [
    { id: "message-1", role: "user", parts: [{ type: "text", text: "Hi" }] },
  ],
};

beforeEach(() => {
  mockModel.doStreamCalls.length = 0;
});

test("streams a UI message from the validated request", async () => {
  const response = await POST(post(valid));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/event-stream");
  const body = await response.text();
  expect(body).toContain("Hello");
  expect(mockModel.doStreamCalls).toHaveLength(1);
});

test.each([
  { messages: valid.messages },
  { id: "chat-1", messages: [{ id: "m", role: "user" }] },
])("returns 400 for an invalid chat request", async (body) => {
  const response = await POST(post(body));
  expect(response.status).toBe(400);
  expect(await response.json()).toMatchObject({ error: "Invalid request" });
  expect(mockModel.doStreamCalls).toHaveLength(0);
});
