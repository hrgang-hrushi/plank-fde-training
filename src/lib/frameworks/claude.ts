import { createSdkMcpServer, tool } from "@anthropic-ai/claude-agent-sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { execute, input, names } from "./tools";
import { z } from "zod";
export async function claude(value: string) {
  const tools = names.map((name) =>
    tool(name, name, input.shape, async ({ value }) => ({
      content: [{ type: "text", text: await execute(name, value) }],
    })),
  );
  const { instance } = createSdkMcpServer({ name: "workbot", tools });
  const client = new Client({ name: "local-replay", version: "1" });
  const [left, right] = InMemoryTransport.createLinkedPair();
  try {
    await instance.connect(left);
    await client.connect(right);
    for (const name of names) {
      const response = await client.callTool({ name, arguments: { value } });
      if (response.isError) throw Error("MCP failed: " + name);
      value = z
        .array(z.object({ text: z.string() }))
        .parse(response.content)[0].text;
    }
    return value;
  } finally {
    await client.close();
    await instance.close();
  }
}
