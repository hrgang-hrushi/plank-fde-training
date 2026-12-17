import { execFileSync } from "node:child_process";
import { readdirSync, realpathSync, readFileSync } from "node:fs";
import { test, expect } from "vitest";
test("CLI commands and server definitions match their sources", () => {
  execFileSync(process.execPath, ["scripts/sync-commands.mjs", "--check"]);
  expect(
    Object.keys(JSON.parse(readFileSync(".mcp.json", "utf8")).mcpServers),
  ).toHaveLength(5);
  expect(realpathSync(".agents/skills")).toEqual(
    realpathSync(".claude/skills"),
  );
  expect(readdirSync(".opencode/commands").sort()).toEqual(
    readdirSync(".claude/skills")
      .sort()
      .map((s) => s + ".md"),
  );
});
