import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { tool } from "ai";
import { config } from "@/lib/config";
import { customerSections, knowledgeTools } from "@/lib/retrieval-tools";
import { availableTools } from "@/lib/tools";

/** Paid providers are opt-in; the default web chat uses local demo rules. */
function providerModel(size: "default" | "small" = "default") {
  if (config.chatProvider === "anthropic" && config.anthropicApiKey)
    return createAnthropic({ apiKey: config.anthropicApiKey })(
      size === "small"
        ? "claude-haiku-5-5"
        : (config.chatModel ?? "claude-haiku-5-5"),
    );
  if (config.chatProvider === "openai" && config.openaiApiKey)
    return createOpenAI({ apiKey: config.openaiApiKey })(
      size === "small" ? "gpt-5.4-nano" : (config.chatModel ?? "gpt-5.4-mini"),
    );
  throw new Error("A chat provider has not been configured.");
}

export function chatTools() {
  return Object.fromEntries(
    [
      ...availableTools().filter(
        ({ name }) => name === "calculator" || name === "read_url",
      ),
      ...knowledgeTools(customerSections),
    ].map((item) => [
      item.name,
      tool({
        description: item.description,
        inputSchema: item.schema,
        execute: async (input) => item.run(input as never),
      }),
    ]),
  );
}

import { wrapLanguageModel } from "ai";
import { trace } from "./tracing";
export function chatModel(
  size: "small" | "default" = "default",
  tenant = "background",
  version = 0,
) {
  const model = providerModel(size);
  return wrapLanguageModel({
    model,
    middleware: {
      specificationVersion: "v4",
      async wrapGenerate({ doGenerate }) {
        const report = reporter();
        try {
          const result = await doGenerate();
          await report(true, result.usage);
          return result;
        } catch (error) {
          await report(false);
          throw error;
        }
      },
      async wrapStream({ doStream }) {
        const report = reporter();
        try {
          const result = await doStream();
          return {
            ...result,
            stream: result.stream.pipeThrough(
              new TransformStream({
                async transform(part, controller) {
                  if (part.type === "finish") await report(true, part.usage);
                  if (part.type === "error") await report(false);
                  controller.enqueue(part);
                },
                async flush() {
                  await report(false);
                },
              }),
            ),
          };
        } catch (error) {
          await report(false);
          throw error;
        }
      },
    },
  });
  function reporter() {
    const start = Date.now();
    let recorded = false;
    return async (
      ok: boolean,
      usage?: {
        inputTokens: { total?: number; cacheRead?: number };
        outputTokens: { total?: number };
      },
    ) => {
      if (recorded) return;
      recorded = true;
      const input = usage?.inputTokens.total ?? 0,
        output = usage?.outputTokens.total ?? 0;
      const price =
        input * Number(config.inputRate) + output * Number(config.outputRate);
      await trace(
        tenant,
        version,
        model.modelId,
        Date.now() - start,
        ok,
        input,
        output,
        usage?.inputTokens.cacheRead ?? 0,
        Number.isFinite(price) ? price / 1000000 : null,
      ).catch(() => console.error("Unable to record model trace"));
    };
  }
}
