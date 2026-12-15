import { describe, expect, test, vi } from "vitest";
import type { Completion, Provider, Usage } from "./providers";
import { createSession, formatCost } from "./session";

/** A provider that replies with fixed text and usage, and records each call. */
function fakeProvider(
  name: Provider["name"],
  reply: string,
  usage: Usage = { inputTokens: 1_000_000, outputTokens: 1_000_000 },
) {
  const calls: Completion[] = [];
  const provider: Provider = {
    name,
    models: [
      { id: `${name}-small`, price: { input: 1, output: 2 } },
      {
        id: `${name}-large`,
        price: { input: 10, output: 20 },
        rejectsTemperature: true,
      },
    ],
    stream: vi.fn(
      async (
        completion: Completion,
        on: ((text: string) => void) | { text(delta: string): void },
      ) => {
        calls.push(completion);
        for (const word of reply.split(" "))
          (typeof on === "function" ? on : on.text)(word + " ");
        return usage;
      },
    ),
  };
  return { provider, calls };
}

const SETTINGS = { maxTokens: 512 };

describe("Session", () => {
  test("streams a reply and keeps both messages for the next turn", async () => {
    const { provider, calls } = fakeProvider("anthropic", "Hello there");
    const session = createSession({
      provider,
      system: "Be WorkBot.",
      settings: SETTINGS,
    });
    const chunks: string[] = [];

    const reply = await session.send("Hi", (text) => chunks.push(text));
    await session.send("And again", () => {});

    expect(chunks).toEqual(["Hello ", "there "]);
    expect(reply).toBe("Hello there ");
    expect(calls[1]).toMatchObject({
      model: "anthropic-small",
      system: "Be WorkBot.",
      maxTokens: 512,
      messages: [
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello there " },
        { role: "user", content: "And again" },
      ],
    });
  });

  test("leaves nothing in the history when a turn fails", async () => {
    const { provider, calls } = fakeProvider("anthropic", "ok");
    vi.mocked(provider.stream).mockRejectedValueOnce(new Error("overloaded"));
    const session = createSession({
      provider,
      system: "s",
      settings: SETTINGS,
    });

    await expect(session.send("First", () => {})).rejects.toThrow("overloaded");
    await session.send("Second", () => {});

    expect(calls.at(-1)?.messages).toEqual([
      { role: "user", content: "Second" },
    ]);
    expect(session.cost().turns).toBe(1);
  });

  test("switches provider mid-conversation and keeps the history", async () => {
    const first = fakeProvider("anthropic", "From Claude");
    const second = fakeProvider("openai", "From GPT");
    const session = createSession({
      provider: first.provider,
      system: "s",
      settings: SETTINGS,
    });
    await session.send("One", () => {});

    session.use(second.provider, "openai-large");
    await session.send("Two", () => {});

    expect(session.current()).toEqual({
      provider: "openai",
      model: "openai-large",
    });
    expect(second.calls[0].model).toBe("openai-large");
    expect(second.calls[0].messages).toHaveLength(3);
  });

  test("defaults to the provider's first model", () => {
    const { provider } = fakeProvider("openai", "x");
    const session = createSession({
      provider,
      system: "s",
      settings: SETTINGS,
    });

    expect(session.current().model).toBe("openai-small");
  });

  test("prices each turn by the model that answered it", async () => {
    const small = fakeProvider("anthropic", "a"); // $1 + $2 per turn here
    const session = createSession({
      provider: small.provider,
      system: "s",
      settings: SETTINGS,
    });
    await session.send("One", () => {});
    session.use(small.provider, "anthropic-large"); // $10 + $20
    await session.send("Two", () => {});

    expect(session.cost()).toEqual({
      turns: 2,
      inputTokens: 2_000_000,
      outputTokens: 2_000_000,
      dollars: 33,
      unpriced: [],
    });
  });

  test("names a model without a published price instead of guessing one", async () => {
    const { provider } = fakeProvider("openai", "x");
    const session = createSession({
      provider,
      system: "s",
      settings: SETTINGS,
    });
    session.use(provider, "openai-preview");
    await session.send("Hi", () => {});

    expect(session.cost()).toMatchObject({
      dollars: 0,
      unpriced: ["openai-preview"],
    });
  });

  test("refuses a temperature the model would reject, before calling it", async () => {
    const { provider } = fakeProvider("anthropic", "x");
    const session = createSession({
      provider,
      model: "anthropic-large",
      system: "s",
      settings: { ...SETTINGS, temperature: 0.5 },
    });

    await expect(session.send("Hi", () => {})).rejects.toThrow(/temperature/);
    expect(provider.stream).not.toHaveBeenCalled();
  });

  test("replaces the system prompt for later turns", async () => {
    const { provider, calls } = fakeProvider("anthropic", "x");
    const session = createSession({
      provider,
      system: "old",
      settings: SETTINGS,
    });

    session.setSystem("new");
    await session.send("Hi", () => {});

    expect(session.system()).toBe("new");
    expect(calls[0].system).toBe("new");
  });
});

describe("formatCost", () => {
  test("reports tokens and dollars, and names unpriced models", () => {
    expect(
      formatCost({
        turns: 2,
        inputTokens: 1234,
        outputTokens: 56,
        dollars: 0.000151,
        unpriced: ["gpt-preview"],
      }),
    ).toBe(
      "2 turns · 1,234 input + 56 output tokens · $0.000151\nNo published price for gpt-preview; its turns are not in the total.",
    );
  });
});
