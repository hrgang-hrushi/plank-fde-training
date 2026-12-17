import { Principal, authorize } from "@/lib/workspace-access";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { ticketTools } from "@/lib/ticket-integration";
import { runTool } from "@/lib/tools";
import { config } from "@/lib/config";
import { closeAppDatabase } from "@/lib/db";

async function main() {
  const [name = "ticket_status", text = '{"number":101}'] =
    process.argv.slice(2);
  const client = new Client({ name: "workbot-tickets", version: "1" });
  const { githubMcpToken: token, ticketPrincipal } = config;
  const actor = Principal.parse(JSON.parse(ticketPrincipal ?? "null"));

  const source = {
    async call(name: string, args: Record<string, unknown>) {
      const response = await client.callTool({ name, arguments: args });
      if (response.isError) throw Error("GitHub MCP tool failed");
      if (response.structuredContent) return response.structuredContent;
      if (!Array.isArray(response.content))
        throw Error("Unexpected GitHub MCP response");
      const block = response.content.find((block) => block.type === "text");
      if (!block || block.type !== "text")
        throw Error("No GitHub data returned");
      return JSON.parse(block.text);
    },
  };
  try {
    if (name !== "draft_ticket_comment") {
      authorize(actor, actor.workspace, "read");
      if (!token)
        throw Error("Set GITHUB_MCP_TOKEN for a read-only GitHub connection");
      await client.connect(
        new StreamableHTTPClientTransport(
          new URL("https://api.githubcopilot.com/mcp/"),
          {
            requestInit: {
              headers: {
                Authorization: "Bearer " + token,
                "X-MCP-Readonly": "true",
              },
            },
          },
        ),
      );
    }
    const result = await runTool(
      ticketTools(source, actor.workspace, actor),
      name,
      JSON.parse(text),
    );
    console.log(JSON.stringify(result, null, 2));
    if (result.isError) process.exitCode = 1;
  } finally {
    await client.close();
    await closeAppDatabase();
  }
}
void main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Ticket integration failed",
  );
  process.exitCode = 1;
});
