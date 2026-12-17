import { z } from "zod";
import { wrapLanguageModel } from "ai";
import { config } from "./config";
export const tasks = [
  "chat",
  "generate",
  "research",
  "summarize",
  "extract",
  "triage",
  "read",
  "judge",
] as const;
export type Task = (typeof tasks)[number];
const target = z.templateLiteral([
  z.enum(["anthropic", "openai"]),
  "/",
  z.enum(["small", "large"]),
]);
export type Target = z.infer<typeof target>;
export function routes(provider: string | null | undefined, raw = "") {
  const primary = z
    .enum(["anthropic", "openai"])
    .parse(provider ?? "anthropic");
  const table = Object.fromEntries(
    tasks.map((task) => [
      task,
      [
        target.parse(
          primary +
            "/" +
            (["judge", "generate", "research"].includes(task)
              ? "large"
              : "small"),
        ),
      ],
    ]),
  ) as Record<Task, Target[]>;
  const seen = new Set<string>();
  for (const pair of raw.trim() ? raw.split(",") : []) {
    const [name, value] = z
      .tuple([z.enum(tasks), z.string()])
      .parse(pair.trim().split("="));
    const order = value.split(">").map((t) => target.parse(t));
    if (seen.has(name) || new Set(order).size !== order.length)
      throw Error("Duplicate task or target");
    seen.add(name);
    table[name] = order;
  }
  return table;
}
export const table = routes(config.chatProvider, config.routes);
type Model = ReturnType<typeof wrapLanguageModel>;
export function transient(error: unknown) {
  if (!(error instanceof Error) || error.name === "AbortError") return false;
  const code = Reflect.get(error, "statusCode");
  return (
    code === 429 ||
    code === 408 ||
    (typeof code === "number" && code >= 500 && code < 600) ||
    error.name === "TimeoutError"
  );
}
export function chain(
  models: Model[],
  outage?: string,
  onSwitch: (from: string, to: string) => Promise<void> = async () => {},
) {
  if (!models.length) throw Error("No configured model");
  async function attempt<T>(run: (m: Model) => PromiseLike<T>) {
    for (const [i, m] of models.entries()) {
      try {
        if (
          outage &&
          (m.modelId === outage || m.provider.split(".")[0] === outage)
        )
          throw Object.assign(Error("Simulated outage"), { statusCode: 503 });
        return await run(m);
      } catch (error) {
        const next = models[i + 1];
        if (!next || !transient(error)) throw error;
        await onSwitch(m.modelId, next.modelId);
      }
    }
    throw Error("No route");
  }
  return wrapLanguageModel({
    model: models[0],
    middleware: {
      specificationVersion: "v4",
      wrapGenerate: ({ params }) => attempt((m) => m.doGenerate(params)),
      wrapStream: ({ params }) => attempt((m) => m.doStream(params)),
    },
  });
}
