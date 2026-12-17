import fs from "node:fs";
import matter from "gray-matter";
const quote = JSON.stringify;
const { mcpServers } = JSON.parse(fs.readFileSync(".mcp.json", "utf8"));
const mcp = {};
let toml = 'approval_policy = "on-request"\nsandbox_mode = "workspace-write"\n';
for (const [name, server] of Object.entries(mcpServers)) {
  const remote = server.type === "http";
  mcp[name] = remote
    ? { type: "remote", url: server.url }
    : { type: "local", command: [server.command, ...server.args] };
  toml += "\n[mcp_servers." + name + "]\n";
  for (const key of remote ? ["url"] : ["command", "args"])
    toml += key + " = " + quote(server[key]) + "\n";
}
function sync(path, text) {
  if (process.argv.includes("--check")) {
    if (fs.readFileSync(path, "utf8") !== text)
      throw Error("Regenerate " + path);
  } else fs.writeFileSync(path, text);
}
sync(".codex/config.toml", toml);
sync(
  "opencode.jsonc",
  quote(
    {
      instructions: [
        "brain/README.md",
        "site/AGENTS.md",
        "content/knowledge/AGENTS.md",
        "src/app/api/AGENTS.md",
      ],
      mcp,
      permission: {
        read: { "*": "allow", "*.env": "deny", "*.env.local": "deny" },
        bash: {
          "*": "ask",
          "pnpm check": "allow",
          "git status*": "allow",
          "rm -rf*": "deny",
        },
      },
    },
    null,
    2,
  ) + "\n",
);
for (const skill of fs.readdirSync(".claude/skills")) {
  const { data, content } = matter.read(
    ".claude/skills/" + skill + "/SKILL.md",
  );
  sync(
    ".opencode/commands/" + skill + ".md",
    "---\ndescription: " +
      quote(data.description) +
      "\n---\n\n" +
      content.trim() +
      "\n",
  );
}
