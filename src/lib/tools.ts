import { z } from "zod";
import { calculate } from "@/lib/calculator";
import { config } from "@/lib/config";
import { saveNote } from "@/lib/notes";
import { readPage, searchWeb } from "@/lib/web";

export type Tool = {
  name: string;
  description: string;
  schema: z.ZodType;
  run(input: never): Promise<unknown> | unknown;
};
export function tool<S extends z.ZodType>(
  name: string,
  description: string,
  schema: S,
  run: (input: z.infer<S>) => Promise<unknown> | unknown,
): Tool {
  return { name, description, schema, run: run as Tool["run"] };
}
export function availableTools(): Tool[] {
  const tools = [
    tool(
      "calculator",
      "Call for any calculation, including arithmetic in a user's question. Use an expression such as 1234 * 5678.",
      z.object({ expression: z.string().min(1) }),
      ({ expression }) => calculate(expression),
    ),
    tool(
      "read_url",
      "Call to read the text of a public web page when its URL is known. Do not use for private addresses.",
      z.object({ url: z.url() }),
      ({ url }) => readPage(url),
    ),
    tool(
      "save_note",
      "Call when the user asks you to remember or save a note for later.",
      z.object({ text: z.string().min(1).max(10000) }),
      ({ text }) => saveNote(text),
    ),
  ];
  if (config.braveSearchKey)
    tools.push(
      tool(
        "web_search",
        "Call to find current public web pages when you need information not in the conversation.",
        z.object({ query: z.string().min(1) }),
        ({ query }) => searchWeb(query),
      ),
    );
  return tools;
}
export type ToolCall = {
  name: string;
  input: unknown;
  result: unknown;
  isError: boolean;
};
export async function runTool(
  tools: readonly Tool[],
  name: string,
  input: unknown,
): Promise<ToolCall> {
  try {
    const selected = tools.find((item) => item.name === name);
    if (!selected)
      throw new Error(`Unknown tool ${name}. Choose an available tool.`);
    const parsed = selected.schema.parse(input);
    return {
      name,
      input,
      result: await selected.run(parsed as never),
      isError: false,
    };
  } catch (error) {
    return {
      name,
      input,
      result: error instanceof Error ? error.message : String(error),
      isError: true,
    };
  }
}

/** OpenAI strict function schemas use a limited JSON Schema subset. */
export function functionSchema(schema: z.ZodType): Record<string, unknown> {
  const unsupported = new Set([
    "$schema",
    "minLength",
    "maxLength",
    "format",
    "pattern",
    "minimum",
    "maximum",
  ]);
  function clean(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(clean);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value)
          .filter(([key]) => !unsupported.has(key))
          .map(([key, entry]) => [key, clean(entry)]),
      );
    }
    return value;
  }
  return clean(z.toJSONSchema(schema)) as Record<string, unknown>;
}
