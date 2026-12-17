import { Agent, handoff, RunContext, tool } from "@openai/agents-core";
import { execute, input, names } from "./tools";
export async function openai(value: string) {
  const tools = names.map((name) =>
    tool({
      name,
      description: name,
      parameters: input,
      execute: ({ value }) => execute(name, value),
    }),
  );
  const writer = new Agent({ name: "Writer", tools: [tools[3]] });
  const transfer = handoff(writer);
  const researcher = new Agent({
    name: "Researcher",
    tools: tools.slice(0, 3),
    handoffs: [transfer],
  });
  const context = new RunContext();
  for (const tool of researcher.tools) {
    if (tool.type !== "function") throw Error("Unexpected tool");
    value = String(await tool.invoke(context, JSON.stringify({ value })));
  }
  const next = await transfer.onInvokeHandoff(context, "{}");
  const write = next.tools[0];
  if (write.type !== "function") throw Error("Missing writer");
  return String(await write.invoke(context, JSON.stringify({ value })));
}
