import { describe, expect, test, vi } from "vitest";
import {
  anthropic,
  describeError,
  findModel,
  openai,
  type Completion,
} from "./providers";

/** A Server-Sent Events body, the way both APIs stream. */
function eventStream(events: { event: string; data: unknown }[]): Response {
  const body = events
    .map(
      ({ event, data }) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`,
    )
    .join("");
  return new Response(body, {
    status: 200,
    headers: { "content-type": "text/event-stream" },
  });
}

/** A fake fetch that answers with `events` and records the request body. */
function fakeFetch(events: { event: string; data: unknown }[]) {
  const requests: { url: string; body: Record<string, unknown> }[] = [];
  const fetcher = vi.fn<typeof fetch>(async (url, init) => {
    requests.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return eventStream(events);
  });
  return { fetcher, requests };
}

const COMPLETION: Completion = {
  model: "claude-haiku-5-5",
  system: "You are WorkBot.",
  messages: [
    { role: "user", content: "Hi" },
    { role: "assistant", content: "Hello." },
    { role: "user", content: "Who are you?" },
  ],
  maxTokens: 512,
};

const ANTHROPIC_EVENTS = [
  {
    event: "message_start",
    data: {
      type: "message_start",
      message: {
        id: "msg_1",
        type: "message",
        role: "assistant",
        model: "claude-haiku-5-5",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 42, output_tokens: 1 },
      },
    },
  },
  {
    event: "content_block_start",
    data: {
      type: "content_block_start",
      index: 0,
      content_block: { type: "text", text: "" },
    },
  },
  ...["I am ", "WorkBot", "."].map((text) => ({
    event: "content_block_delta",
    data: {
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text },
    },
  })),
  {
    event: "content_block_stop",
    data: { type: "content_block_stop", index: 0 },
  },
  {
    event: "message_delta",
    data: {
      type: "message_delta",
      delta: { stop_reason: "end_turn", stop_sequence: null },
      usage: { output_tokens: 7 },
    },
  },
  { event: "message_stop", data: { type: "message_stop" } },
];

const OPENAI_EVENTS = [
  {
    event: "response.created",
    data: {
      type: "response.created",
      sequence_number: 0,
      response: { id: "resp_1", object: "response", status: "in_progress" },
    },
  },
  ...["I am ", "WorkBot", "."].map((delta, i) => ({
    event: "response.output_text.delta",
    data: {
      type: "response.output_text.delta",
      sequence_number: i + 1,
      item_id: "msg_1",
      output_index: 0,
      content_index: 0,
      delta,
    },
  })),
  {
    event: "response.completed",
    data: {
      type: "response.completed",
      sequence_number: 4,
      response: {
        id: "resp_1",
        object: "response",
        status: "completed",
        usage: {
          input_tokens: 40,
          output_tokens: 6,
          total_tokens: 46,
          input_tokens_details: { cached_tokens: 0 },
          output_tokens_details: { reasoning_tokens: 0 },
        },
      },
    },
  },
];

describe("anthropic()", () => {
  test("streams text deltas in order and reports usage from the final message", async () => {
    const { fetcher } = fakeFetch(ANTHROPIC_EVENTS);
    const provider = anthropic({ apiKey: "test-key", fetch: fetcher });
    const chunks: string[] = [];

    const usage = await provider.stream(COMPLETION, (text) =>
      chunks.push(text),
    );

    expect(chunks).toEqual(["I am ", "WorkBot", "."]);
    expect(usage).toEqual({ inputTokens: 42, outputTokens: 7 });
  });

  test("sends system, messages, max_tokens and effort as the Messages API expects", async () => {
    const { fetcher, requests } = fakeFetch(ANTHROPIC_EVENTS);
    const provider = anthropic({ apiKey: "test-key", fetch: fetcher });

    await provider.stream({ ...COMPLETION, effort: "low" }, () => {});

    expect(requests[0].url).toContain("/v1/messages");
    expect(requests[0].body).toMatchObject({
      model: "claude-haiku-5-5",
      system: "You are WorkBot.",
      messages: COMPLETION.messages,
      max_tokens: 512,
      stream: true,
      output_config: { effort: "low" },
    });
    expect(requests[0].body).not.toHaveProperty("temperature");
  });

  test("lists Haiku first, so the small model is the default", () => {
    const provider = anthropic({ apiKey: "test-key" });

    expect(provider.models[0].id).toBe("claude-haiku-5-5");
    expect(provider.models.every((model) => model.price.input > 0)).toBe(true);
  });

  test("explains a missing key instead of failing inside the SDK", () => {
    expect(() => anthropic({ apiKey: null })).toThrow(/ANTHROPIC_API_KEY/);
  });
});

describe("openai()", () => {
  test("streams text deltas in order and reports usage from response.completed", async () => {
    const { fetcher } = fakeFetch(OPENAI_EVENTS);
    const provider = openai({ apiKey: "test-key", fetch: fetcher });
    const chunks: string[] = [];

    const usage = await provider.stream(
      { ...COMPLETION, model: "gpt-5.4-mini" },
      (text) => chunks.push(text),
    );

    expect(chunks).toEqual(["I am ", "WorkBot", "."]);
    expect(usage).toEqual({ inputTokens: 40, outputTokens: 6 });
  });

  test("sends instructions, input, max_output_tokens and the sampling settings", async () => {
    const { fetcher, requests } = fakeFetch(OPENAI_EVENTS);
    const provider = openai({ apiKey: "test-key", fetch: fetcher });

    await provider.stream(
      {
        ...COMPLETION,
        model: "gpt-5.4-mini",
        effort: "high",
        temperature: 0.2,
      },
      () => {},
    );

    expect(requests[0].url).toContain("/responses");
    expect(requests[0].body).toMatchObject({
      model: "gpt-5.4-mini",
      instructions: "You are WorkBot.",
      input: COMPLETION.messages,
      max_output_tokens: 512,
      stream: true,
      reasoning: { effort: "high" },
      temperature: 0.2,
    });
  });

  test("lists gpt-5.4-mini first, so the small model is the default", () => {
    expect(openai({ apiKey: "test-key" }).models[0].id).toBe("gpt-5.4-mini");
  });
});

describe("findModel", () => {
  test("finds a listed model and returns undefined for one that is not", () => {
    const provider = anthropic({ apiKey: "test-key" });

    expect(findModel(provider, "claude-sonnet-5-5")?.price).toEqual({
      input: 2,
      output: 10,
    });
    expect(findModel(provider, "claude-unknown")).toBeUndefined();
  });
});

describe("describeError", () => {
  test("turns API errors into one line a person can act on", () => {
    expect(describeError({ status: 401, message: "x" })).toMatch(/API key/);
    expect(describeError({ status: 429, message: "x" })).toMatch(/rate limit/i);
    expect(describeError({ status: 529, message: "x" })).toMatch(/overloaded/i);
    expect(describeError(new Error("socket hang up"))).toBe("socket hang up");
  });
});

test("OpenAI returns function results by call_id and continues the loop", async () => {
  const requests: Record<string, unknown>[] = [];
  const fetcher = vi.fn<typeof fetch>(async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)));
    return eventStream(
      requests.length === 1
        ? [
            {
              event: "response.completed",
              data: {
                type: "response.completed",
                sequence_number: 0,
                response: {
                  id: "r1",
                  object: "response",
                  status: "completed",
                  output: [
                    {
                      type: "function_call",
                      id: "fc1",
                      call_id: "call1",
                      name: "double",
                      arguments: '{"number":4}',
                      status: "completed",
                    },
                  ],
                  usage: {
                    input_tokens: 10,
                    output_tokens: 5,
                    total_tokens: 15,
                  },
                },
              },
            },
          ]
        : [
            {
              event: "response.output_text.delta",
              data: {
                type: "response.output_text.delta",
                sequence_number: 0,
                item_id: "m1",
                output_index: 0,
                content_index: 0,
                delta: "8",
              },
            },
            {
              event: "response.completed",
              data: {
                type: "response.completed",
                sequence_number: 1,
                response: {
                  id: "r2",
                  object: "response",
                  status: "completed",
                  output: [],
                  usage: {
                    input_tokens: 12,
                    output_tokens: 2,
                    total_tokens: 14,
                  },
                },
              },
            },
          ],
    );
  });
  const { tool } = await import("./tools");
  const { z } = await import("zod");
  const provider = openai({ apiKey: "test-key", fetch: fetcher });
  const text: string[] = [];
  const called: string[] = [];
  const usage = await provider.stream(
    {
      ...COMPLETION,
      model: "gpt-5.4-mini",
      tools: [
        tool(
          "double",
          "Double",
          z.object({ number: z.number() }),
          ({ number }) => number * 2,
        ),
      ],
    },
    {
      text: (delta) => text.push(delta),
      tool: (call) => called.push(call.name),
    },
  );
  expect(text).toEqual(["8"]);
  expect(called).toEqual(["double"]);
  expect(usage).toEqual({ inputTokens: 22, outputTokens: 7 });
  expect(requests[1].input).toEqual(
    expect.arrayContaining([
      { type: "function_call_output", call_id: "call1", output: "8" },
    ]),
  );
});
