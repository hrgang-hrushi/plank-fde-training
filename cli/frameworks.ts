import topics from "../content/eval/topics.json";
import { research } from "@/lib/frameworks/researcher";
import { writeFileSync } from "node:fs";
import { closeAppDatabase } from "@/lib/db";
async function main() {
  const rows = [];
  for (const name of ["langgraph", "claude", "openai"] as const) {
    for (const topic of topics) {
      const r = await research(name, topic.question);
      rows.push({
        ...r,
        ok:
          r.calls === 4 &&
          r.report.includes(topic.source) &&
          r.report.includes(topic.expected),
      });
    }
  }
  console.table(rows.map((r) => [r.name, r.question, r.ms, r.ok]));
  writeFileSync(
    "content/eval/framework-results.json",
    JSON.stringify(rows, null, 2) + "\n",
  );
  if (rows.some((r) => !r.ok)) process.exitCode = 1;
}
void main().finally(closeAppDatabase);
