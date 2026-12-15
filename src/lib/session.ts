import {
  findModel,
  type Effort,
  type Message,
  type Model,
  type Provider,
  type ProviderName,
  type Usage,
} from "@/lib/providers";

/**
 * One conversation with WorkBot: the provider and model in use, the system
 * prompt, the message history and what each turn cost. The terminal (and
 * later the web chat) is a thin loop around it.
 */

export type Settings = {
  maxTokens: number;
  effort?: Effort;
  temperature?: number;
};

type Turn = {
  model: string;
  usage: Usage;
  /** The answering model's price, or null when it has none published. */
  price: Model["price"] | null;
};

export type Cost = {
  turns: number;
  inputTokens: number;
  outputTokens: number;
  /** Priced turns only; see `unpriced`. */
  dollars: number;
  /** Models that answered but have no published price. */
  unpriced: string[];
};

export type Session = {
  /** Streams one reply. A turn that fails leaves the history as it was. */
  send(
    text: string,
    onText: (text: string) => void,
    onTool?: (call: import("@/lib/tools").ToolCall) => void,
  ): Promise<string>;
  /** Switches provider and model; the conversation carries on. */
  use(provider: Provider, model?: string): void;
  current(): { provider: ProviderName; model: string };
  system(): string;
  setSystem(text: string): void;
  cost(): Cost;
  provider(): Provider;
  record(model: string, usage: Usage): void;
};

const PER_MILLION = 1_000_000;

export function createSession(options: {
  provider: Provider;
  model?: string;
  system: string;
  settings: Settings;
}): Session {
  let provider = options.provider;
  let model = options.model ?? provider.models[0].id;
  let system = options.system;
  let history: readonly Message[] = [];
  let turns: readonly Turn[] = [];
  const { settings } = options;

  return {
    async send(text, onText, onTool) {
      const listed = findModel(provider, model);
      if (settings.temperature !== undefined && listed?.rejectsTemperature) {
        throw new Error(
          `${model} does not accept a temperature. Use --effort instead, or switch models.`,
        );
      }
      const messages: readonly Message[] = [
        ...history,
        { role: "user", content: text },
      ];
      let reply = "";
      const usage = await provider.stream(
        {
          model,
          system,
          messages,
          tools: (await import("@/lib/tools")).availableTools(),
          ...settings,
        },
        {
          text(chunk) {
            reply += chunk;
            onText(chunk);
          },
          tool: onTool,
        },
      );
      // Only a completed turn joins the history and the bill.
      history = [...messages, { role: "assistant", content: reply }];
      this.record(model, usage);
      return reply;
    },

    use(next, nextModel) {
      provider = next;
      model = nextModel ?? next.models[0].id;
    },

    current: () => ({ provider: provider.name, model }),
    provider: () => provider,
    record(model, usage) {
      turns = [
        ...turns,
        { model, usage, price: findModel(provider, model)?.price ?? null },
      ];
    },
    system: () => system,
    setSystem(text) {
      system = text;
    },

    cost() {
      const unpriced = new Set<string>();
      let dollars = 0;
      for (const turn of turns) {
        if (!turn.price) {
          unpriced.add(turn.model);
          continue;
        }
        dollars +=
          (turn.usage.inputTokens * turn.price.input +
            turn.usage.outputTokens * turn.price.output) /
          PER_MILLION;
      }
      return {
        turns: turns.length,
        inputTokens: turns.reduce(
          (sum, turn) => sum + turn.usage.inputTokens,
          0,
        ),
        outputTokens: turns.reduce(
          (sum, turn) => sum + turn.usage.outputTokens,
          0,
        ),
        dollars,
        unpriced: [...unpriced],
      };
    },
  };
}

export function formatCost(cost: Cost): string {
  const tokens = `${cost.inputTokens.toLocaleString("en-US")} input + ${cost.outputTokens.toLocaleString("en-US")} output tokens`;
  const lines = [
    `${cost.turns} ${cost.turns === 1 ? "turn" : "turns"} · ${tokens} · $${Number(cost.dollars.toPrecision(3))}`,
  ];
  if (cost.unpriced.length > 0) {
    lines.push(
      `No published price for ${cost.unpriced.join(", ")}; its turns are not in the total.`,
    );
  }
  return lines.join("\n");
}
